/* LabelLoop on-device embedder.
 * BERT WordPiece tokenizer + all-MiniLM-L6-v2 sentence encoder (ONNX, 8-bit quantised) + mean pooling.
 * The same file runs in the browser (ONNX Runtime Web, WebAssembly) and in the Node test suite.
 * It only turns text into vectors. It decides nothing: no link, validation, outcome or release.
 */

export const MODEL = {
  id: "Xenova/all-MiniLM-L6-v2",
  base: "sentence-transformers/all-MiniLM-L6-v2",
  file: "model_quantized.onnx",
  sha256: "afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1",
  bytes: 22972370,
  vocab_sha256: "07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3",
  architecture: "BERT encoder, 6 layers, 384 dimensions, about 22.6 million parameters",
  dims: 384,
  max_tokens: 128,
  license: "Apache-2.0",
  source: "https://huggingface.co/Xenova/all-MiniLM-L6-v2",
};

const isCjk = (cp) => (cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0x3400 && cp <= 0x4dbf) || (cp >= 0x20000 && cp <= 0x2a6df) || (cp >= 0x2a700 && cp <= 0x2b73f) ||
  (cp >= 0x2b740 && cp <= 0x2b81f) || (cp >= 0x2b820 && cp <= 0x2ceaf) || (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0x2f800 && cp <= 0x2fa1f);
const CONTROL = /[\p{Cc}\p{Cf}\p{Cn}\p{Co}]/u, SPACE = /\s/u, MARK = /\p{Mn}/gu, PUNCT = /[!-\/:-@\[-`{-~]|\p{P}/u;

/** BERT uncased tokenizer (BertNormalizer + BertPreTokenizer + WordPiece), as configured for all-MiniLM-L6-v2. */
export function makeTokenizer(vocabText) {
  const vocab = new Map();
  vocabText.replace(/\r/g, "").split("\n").forEach((t, i) => { if (!vocab.has(t)) vocab.set(t, i); });
  const UNK = vocab.get("[UNK]"), CLS = vocab.get("[CLS]"), SEP = vocab.get("[SEP]");
  if (UNK === undefined || CLS === undefined || SEP === undefined) throw new Error("Vocabulary file is not a BERT vocabulary");

  function normalise(text) {
    let out = "";
    for (const ch of String(text)) {
      const cp = ch.codePointAt(0);
      if (ch === "\t" || ch === "\n" || ch === "\r") { out += " "; continue; }
      if (cp === 0 || cp === 0xfffd || CONTROL.test(ch)) continue;
      if (SPACE.test(ch)) { out += " "; continue; }
      out += isCjk(cp) ? ` ${ch} ` : ch;
    }
    return out.normalize("NFD").replace(MARK, "").toLowerCase();
  }
  function words(text) {
    const res = []; let cur = "";
    for (const ch of normalise(text)) {
      if (ch === " ") { if (cur) res.push(cur); cur = ""; }
      else if (PUNCT.test(ch)) { if (cur) res.push(cur); res.push(ch); cur = ""; }
      else cur += ch;
    }
    if (cur) res.push(cur);
    return res;
  }
  function wordpiece(word) {
    const chars = Array.from(word);
    if (chars.length > 100) return [UNK];
    const ids = []; let start = 0;
    while (start < chars.length) {
      let end = chars.length, id;
      while (start < end) {
        const piece = (start > 0 ? "##" : "") + chars.slice(start, end).join("");
        if (vocab.has(piece)) { id = vocab.get(piece); break; }
        end--;
      }
      if (id === undefined) return [UNK];
      ids.push(id); start = end;
    }
    return ids;
  }
  /** Token ids with [CLS] and [SEP], truncated on the right to max_tokens. */
  function encode(text, maxTokens = MODEL.max_tokens) {
    const ids = [];
    for (const w of words(text)) for (const id of wordpiece(w)) ids.push(id);
    return [CLS, ...ids.slice(0, maxTokens - 2), SEP];
  }
  return { encode, words, size: vocab.size };
}

/** Cosine similarity of two L2-normalised vectors. */
export function cosine(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }

/** Mean of vectors, re-normalised to unit length. */
export function centroid(vectors) {
  const out = new Float32Array(vectors[0].length);
  for (const v of vectors) for (let i = 0; i < out.length; i++) out[i] += v[i];
  let n = 0; for (let i = 0; i < out.length; i++) n += out[i] * out[i];
  n = Math.sqrt(n) || 1; for (let i = 0; i < out.length; i++) out[i] /= n;
  return out;
}

/**
 * Create the embedder.
 * @param ort         the ONNX Runtime Web module
 * @param modelBytes  ArrayBuffer or Uint8Array holding the .onnx file
 * @param vocabText   contents of vocab.txt
 */
export async function createEmbedder(ort, modelBytes, vocabText) {
  const tok = makeTokenizer(vocabText);
  const session = await ort.InferenceSession.create(modelBytes instanceof Uint8Array ? modelBytes : new Uint8Array(modelBytes), { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
  const cache = new Map();
  let runs = 0, ms = 0;
  async function one(text) {
    const key = String(text);
    if (cache.has(key)) return cache.get(key);
    const ids = tok.encode(key), n = ids.length, t0 = Date.now();
    const big = (arr) => new ort.Tensor("int64", BigInt64Array.from(arr, (x) => BigInt(x)), [1, n]);
    const feeds = { input_ids: big(ids), attention_mask: big(ids.map(() => 1)) };
    if (session.inputNames.includes("token_type_ids")) feeds.token_type_ids = big(ids.map(() => 0));
    const res = await session.run(feeds);
    const h = res.last_hidden_state || res[session.outputNames[0]];
    const d = h.dims[2], data = h.data, v = new Float32Array(d);
    for (let t = 0; t < n; t++) for (let i = 0; i < d; i++) v[i] += data[t * d + i];
    let norm = 0; for (let i = 0; i < d; i++) { v[i] /= n; norm += v[i] * v[i]; }
    norm = Math.sqrt(norm) || 1; for (let i = 0; i < d; i++) v[i] /= norm;
    runs++; ms += Date.now() - t0;
    cache.set(key, v);
    return v;
  }
  /** Embed a list of texts. onProgress(done, total) is called between texts. */
  async function embed(texts, onProgress) {
    const out = [];
    for (let i = 0; i < texts.length; i++) { out.push(await one(texts[i])); if (onProgress) await onProgress(i + 1, texts.length); }
    return out;
  }
  return { embed, one, tokenizer: tok, stats: () => ({ runs, ms, cached: cache.size }), inputs: session.inputNames, outputs: session.outputNames };
}
