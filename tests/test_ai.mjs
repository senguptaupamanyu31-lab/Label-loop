// On-device model tests. Run: node tests/test_ai.mjs  (needs `npm ci` in app/ for onnxruntime-web)
// Loads the real model file that ships with the site and runs it with the same WebAssembly runtime the browser uses.
// No network. Counts below are computed here and compared with the pinned values the documents quote.
import fs from "fs"; import path from "path"; import crypto from "crypto";
import { fileURLToPath, pathToFileURL } from "url"; import { createRequire } from "module";

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, ".."), app = path.join(root, "app");
const require = createRequire(import.meta.url);
const L = require(path.join(app, "src/engine/engine.js"));
const { createEmbedder, makeTokenizer, MODEL, cosine } = await import(pathToFileURL(path.join(app, "src/engine/embedder.mjs")).href);
const ort = await import(pathToFileURL(path.join(app, "node_modules/onnxruntime-web/dist/ort.wasm.bundle.min.mjs")).href);
ort.env.wasm.numThreads = 1;
const bundle = () => JSON.parse(fs.readFileSync(path.join(root, "data/LabelLoop_synthetic_data_bundle.json"), "utf8"));
const dir = path.join(app, "public/models/all-MiniLM-L6-v2");

let pass = 0, fail = 0;
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
async function test(name, fn) { try { await fn(); pass++; console.log("ok   " + name); } catch (e) { fail++; console.log("FAIL " + name + "\n     " + (e && e.message)); } }
const must = (cond, msg) => { if (!cond) throw new Error(msg); };

for (const f of [MODEL.file, "vocab.txt"]) if (!fs.existsSync(path.join(dir, f))) {
  console.log(`FAIL model file missing: app/public/models/all-MiniLM-L6-v2/${f}\n     Upload it to the repository (it ships in the update zip). The site is not built without it, so the AI never silently disappears.`);
  process.exit(1);
}
const modelBytes = fs.readFileSync(path.join(dir, MODEL.file)), vocabBytes = fs.readFileSync(path.join(dir, "vocab.txt"));
let E = null;

await test("model and vocabulary files are byte-identical to the pinned release (SHA-256)", async () => {
  must(modelBytes.length === MODEL.bytes, `model is ${modelBytes.length} bytes, expected ${MODEL.bytes}`);
  must(crypto.createHash("sha256").update(modelBytes).digest("hex") === MODEL.sha256, "model SHA-256 differs from the pinned value");
  must(crypto.createHash("sha256").update(vocabBytes).digest("hex") === MODEL.vocab_sha256, "vocabulary SHA-256 differs from the pinned value");
  must(fs.existsSync(path.join(dir, "LICENSE.txt")), "model licence file missing");
});

await test("tokenizer reproduces the reference BERT tokenizer on fixed strings (accents, symbols, control characters)", async () => {
  // expected ids come from the Hugging Face `tokenizers` library reading the model's own tokenizer.json (run on 3 Dec 2026)
  const ref = [["Sterilisation method gamma irradiation", [101, 26261, 15928, 6648, 4118, 13091, 20868, 12173, 18963, 102]],
    ["Warning: the device may contain trace sterilant residues. Flush before use as described in section 5.", [101, 5432, 1024, 1996, 5080, 2089, 5383, 7637, 26261, 15928, 4630, 22644, 1012, 13862, 2077, 2224, 2004, 2649, 1999, 2930, 1019, 1012, 102]],
    ["Store between 5 \u00b0C and 30 \u00b0C", [101, 3573, 2090, 1019, 6362, 1998, 2382, 6362, 102]],
    ["EU-AR Demo GmbH, Beispielstra\u00dfe 1, Berlin, DE (fictional)", [101, 7327, 1011, 12098, 9703, 18289, 1010, 21388, 13102, 9257, 24967, 1015, 1010, 4068, 1010, 2139, 1006, 7214, 1007, 102]],
    ["St\u00e9rilis\u00e9 \u00e0 l'oxyde d'\u00e9thyl\u00e8ne \u2192 irradiation gamma", [101, 26261, 15928, 5562, 1037, 1048, 1005, 23060, 18124, 1040, 1005, 3802, 29598, 8625, 1585, 20868, 12173, 18963, 13091, 102]],
    ["A\tB\nC\u00a0D\u200bE  F", [101, 1037, 1038, 1039, 2139, 1042, 102]],
    ["$5.00 + 3% = 10^2 `code` <tag> a|b ~x", [101, 1002, 1019, 1012, 4002, 1009, 1017, 1003, 1027, 2184, 1034, 1016, 1036, 3642, 1036, 1026, 6415, 1028, 1037, 1064, 1038, 1066, 1060, 102]],
    ["", [101, 102]]];
  const tok = makeTokenizer(vocabBytes.toString("utf8"));
  for (const [s, ids] of ref) must(eq(tok.encode(s), ids), `token ids differ for ${JSON.stringify(s)}: ${JSON.stringify(tok.encode(s))}`);
  must(tok.encode("word ".repeat(400)).length === MODEL.max_tokens, "long input is not truncated to the model limit");
});

await test("model loads in the WebAssembly runtime and returns unit vectors of the stated size, deterministically", async () => {
  E = await createEmbedder(ort, modelBytes, vocabBytes.toString("utf8"));
  must(eq(E.inputs, ["input_ids", "attention_mask", "token_type_ids"]) && eq(E.outputs, ["last_hidden_state"]), "unexpected model inputs or outputs");
  const [a] = await E.embed(["Sterilised using gamma irradiation."]);
  must(a.length === MODEL.dims, `vector has ${a.length} dimensions`);
  must(Math.abs(cosine(a, a) - 1) < 1e-5, "vector is not unit length");
  const E2 = await createEmbedder(ort, modelBytes, vocabBytes.toString("utf8")); const [b] = await E2.embed(["Sterilised using gamma irradiation."]);
  must(eq(Array.from(a), Array.from(b)), "two runs on the same text differ");
});

await test("meaning, not shared words: paraphrases with no word in common score above unrelated label text", async () => {
  const s = async (x, y) => cosine(await E.one(x), await E.one(y));
  must(await s("can it be used twice", "For single use only. Do not reuse.") > 0.45, "reuse paraphrase not recognised");
  must(await s("can it be used twice", "For single use only. Do not reuse.") > 2 * (await s("can it be used twice", "Store between 5 \u00b0C and 30 \u00b0C. Keep dry.")), "reuse paraphrase not separated from storage text");
  must(await s("keep it cold", "Store between 5 \u00b0C and 30 \u00b0C. Keep dry.") > (await s("keep it cold", "For single use only. Do not reuse.")), "storage paraphrase not recognised");
});

// vectors for one engine state
async function vectorsFor(texts) { const vs = await E.embed(texts); const m = new Map(texts.map((t, i) => [t, vs[i]])); return (t) => m.get(t); }
const P = bundle().demo_config.people;
const s0 = L.createState(bundle()); L.confirmIntake(s0, P.labeling_lead);
const v0 = L.loadView(s0);
let vec0 = null;

await test("S2 with the real model: IFU-RESIDUE is the top candidate by the neural score, the lexical score and the two combined", async () => {
  vec0 = await vectorsFor(L.rankerTexts(s0, v0));
  const r = L.rankCandidates(s0, v0, vec0)[0];
  must(r.neural === true && r.candidates === 60, `neural ${r.neural}, candidates ${r.candidates}`);
  const top = r.ranked[0], second = r.ranked.filter((x) => x.element !== "IFU-RESIDUE").sort((x, y) => y.neural - x.neural)[0];
  must(top.element === "IFU-RESIDUE" && top.rank === 1 && top.rank_neural === 1 && top.rank_lexical === 1, `top is ${top.element}`);
  must(top.status === "not validated (open)", "top candidate should be the open element");
  must(top.neural === 0.601, `neural score ${top.neural}, pinned 0.601`);
  must(top.neural - second.neural > 0.2, `margin over the next candidate is only ${(top.neural - second.neural).toFixed(3)}`);
  must(/Sterilised using ethylene oxide/.test(top.nearest.text) && eq(top.shared_words, ["sterilant"]), `explanation fields: ${JSON.stringify([top.nearest, top.shared_words])}`);
  // without vectors the function behaves exactly as before
  const plain = L.rankCandidates(s0, v0)[0];
  must(plain.neural === false && plain.ranked[0].element === "IFU-RESIDUE" && plain.ranked[0].score === 0.219 && plain.ranked[0].neural === undefined, "lexical-only output changed");
});

await test("leave-one-link-out with the real model reproduces the pinned counts for baseline, neural and combined", async () => {
  const ev = L.evaluateRanker(s0, v0, vec0);
  const got = { lexical: [ev.warm.top1, ev.warm.top3, ev.warm.trials, ev.cold.top1, ev.cold.top3, ev.cold.trials], neural: [ev.neural.warm.top1, ev.neural.warm.top3, ev.neural.cold.top1, ev.neural.cold.top3], combined: [ev.hybrid.warm.top1, ev.hybrid.warm.top3, ev.hybrid.cold.top1, ev.hybrid.cold.top3] };
  const pinned = { lexical: [41, 49, 55, 34, 40, 59], neural: [49, 51, 36, 41], combined: [48, 52, 36, 42] };
  must(eq(got, pinned), `computed ${JSON.stringify(got)}, pinned ${JSON.stringify(pinned)}`);
  must(L.evaluateRanker(s0, v0).neural === null, "without vectors there must be no neural result");
});

await test("replay with the real model: where the ranker places the hidden element in the five hidden-link cases", async () => {
  const first = L.replay(bundle());
  must(first.ai === null && first.ai_texts.length > 0 && first.summary.detected === 13 && first.summary.seeded === 15, "rules-only replay changed");
  const vec = await vectorsFor(first.ai_texts);
  const r = L.replay(bundle(), vec);
  must(eq(r.summary, first.summary), "measuring the ranker changed the replay result");
  must(r.ai.hidden_link_cases === 5 && r.ai.top1 === 4 && r.ai.top3 === 4, `hidden-link summary: ${JSON.stringify(r.ai)}`);
  const m = Object.fromEntries(r.ai.missed_by_rules.map((x) => [x.id, x]));
  must(m["CO-R20"].rank === 1 && m["CO-R20"].candidates === 60 && m["CO-R20"].status === "validated as unrelated", `CO-R20: ${JSON.stringify(m["CO-R20"])}`);
  must(m["CO-R21"].rank === 13 && m["CO-R21"].rank_neural === 12 && m["CO-R21"].rank_lexical === 28 && m["CO-R21"].candidates === 67, `CO-R21: ${JSON.stringify(m["CO-R21"])}`);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
