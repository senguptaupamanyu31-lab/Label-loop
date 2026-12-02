// On-device AI model: loading, integrity check, vector cache and the evidence handed to the engine.
// The model (all-MiniLM-L6-v2) and its runtime are served from this site and run in the browser tab.
// No text leaves the device and no outside service is called. Nothing here decides an outcome:
// the vectors only let the engine's candidate ranker add a second, meaning-based score.
import { useEffect, useSyncExternalStore } from "react";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
// @ts-ignore plain JS module shared with the Node test suite
import { createEmbedder, MODEL } from "../engine/embedder.mjs";
import { Any, E } from "./engine";

export const AI_MODEL: Any = MODEL;
export const MODEL_DIR = "models/all-MiniLM-L6-v2/";
export type AiPhase = "idle" | "loading" | "verifying" | "starting" | "ready" | "error";
export type AiStatus = { phase: AiPhase; loaded: number; total: number; error: string | null; verified: boolean; load_ms: number | null; runtime: string | null; vectors: number };

let status: AiStatus = { phase: "idle", loaded: 0, total: MODEL.bytes, error: null, verified: false, load_ms: null, runtime: null, vectors: 0 };
const subs = new Set<() => void>();
function set(p: Partial<AiStatus>) { status = { ...status, ...p }; subs.forEach((f) => f()); }
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useAi = (): AiStatus => useSyncExternalStore(subscribe, () => status);
export const aiStatus = (): AiStatus => status;

let embedder: Any = null;
let loading: Promise<Any> | null = null;
const cache = new Map<string, Float32Array>();
/** Vector for a text that has already been embedded, or undefined. */
export const vec = (t: string): Float32Array | undefined => cache.get(t);

const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");

let attempts = 0; // after a failed attempt the files are fetched again from the server, not from the browser cache
async function fetchBytes(url: string, onBytes?: (n: number) => void): Promise<ArrayBuffer> {
  const res = await fetch(url, { cache: attempts > 1 ? "reload" : "default" });
  if (!res.ok) throw new Error(`Could not fetch ${url.split("/").pop()} (HTTP ${res.status})`);
  if (!res.body || !onBytes) return res.arrayBuffer();
  const reader = res.body.getReader(); const chunks: Uint8Array[] = []; let n = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); n += value.length; onBytes(n); }
  const out = new Uint8Array(n); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
  return out.buffer;
}

/** Start loading the model. Safe to call many times; after an error it can be called again to retry. */
export function startAi(): Promise<Any> {
  if (loading) return loading;
  attempts++;
  const t0 = performance.now();
  loading = (async () => {
    if (typeof WebAssembly === "undefined" || !(globalThis.crypto && globalThis.crypto.subtle)) throw new Error("This browser cannot run the model (WebAssembly or Web Crypto is missing)");
    set({ phase: "loading", loaded: 0, error: null });
    const base = new URL(MODEL_DIR, document.baseURI).href;
    const [bytes, vocabBuf] = await Promise.all([fetchBytes(base + MODEL.file, (n) => set({ loaded: n })), fetchBytes(base + "vocab.txt")]);
    set({ phase: "verifying" });
    const [h1, h2] = await Promise.all([crypto.subtle.digest("SHA-256", bytes), crypto.subtle.digest("SHA-256", vocabBuf)]);
    // Fail closed: a model or vocabulary file that is not byte-identical to the pinned release is never used.
    if (hex(h1) !== MODEL.sha256) throw new Error("Model file does not match its pinned SHA-256, so it is not used");
    if (hex(h2) !== MODEL.vocab_sha256) throw new Error("Vocabulary file does not match its pinned SHA-256, so the model is not used");
    set({ phase: "starting", verified: true });
    const ort: Any = await import("onnxruntime-web/wasm");
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = { wasm: new URL(wasmUrl, document.baseURI).href };
    embedder = await createEmbedder(ort, new Uint8Array(bytes), new TextDecoder("utf-8").decode(vocabBuf));
    set({ phase: "ready", load_ms: Math.round(performance.now() - t0), runtime: `ONNX Runtime Web ${(ort.env.versions && ort.env.versions.web) || ""} · WebAssembly, 1 thread`.replace("  ", " ") });
    return embedder;
  })().catch((e: Any) => { loading = null; embedder = null; set({ phase: "error", error: String((e && e.message) || e), verified: false }); throw e; });
  loading.catch(() => undefined);
  return loading;
}

// One inference at a time; yields to the page between texts so the interface stays responsive.
let queue: Promise<void> = Promise.resolve();
export function ensureVectors(texts: string[]): Promise<void> {
  const run = async () => {
    const e = await startAi(); let n = 0;
    for (const t of texts) {
      if (cache.has(t)) continue;
      cache.set(t, await e.one(t));
      if (++n % 4 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    if (n) set({ vectors: cache.size });
  };
  queue = queue.then(run, run);
  return queue;
}

/** The live ranking for the current change, with neural scores when every needed vector is ready. */
export const liveRank = (S: Any, v: Any): Any => E.rankCandidates(S, v, vec)[0] || null;

/** What the on-device model showed for one element, in the form the engine stores with the reviewer's decision. */
export function modelEvidence(S: Any, v: Any, element: string): Any {
  if (status.phase !== "ready") return null;
  const r = liveRank(S, v);
  if (!r || !r.neural) return null;
  const pos = r.ranked.findIndex((x: Any) => x.element === element);
  if (pos < 0) return null;
  const x = r.ranked[pos], open = r.ranked.find((y: Any) => y.status.startsWith("not"));
  return { model: MODEL.id, sha256: MODEL.sha256, runtime: status.runtime, element, position: pos + 1, candidates: r.candidates, neural: x.neural, rank_neural: x.rank_neural, lexical: x.score, rank_lexical: x.rank_lexical, top_open_candidate: open ? open.element : null };
}

/** Keeps the model loading in the background and the vectors for the current state warm. Mounted once, in the layout. */
export function useAiWarm(S: Any, d: Any) {
  const ai = useAi();
  useEffect(() => {
    const nav: Any = navigator;
    if (nav.connection && nav.connection.saveData) return; // respect a data-saver setting: load only when the user asks
    const id = window.setTimeout(() => { startAi().catch(() => undefined); }, 1200);
    return () => window.clearTimeout(id);
  }, []);
  useEffect(() => {
    if (ai.phase !== "ready") return;
    ensureVectors(E.rankerTexts(S, d.v)).catch(() => undefined);
  }, [d, ai.phase]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Free-text search over the label elements of the current state, by meaning. Read-only. */
export async function searchElements(query: string, docs: { element: string; item: string; text: string }[]) {
  await ensureVectors([query, ...docs.map((x) => x.text)]);
  const q = cache.get(query)!;
  return docs.map((x) => { const d = cache.get(x.text)!; let s = 0; for (let i = 0; i < q.length; i++) s += q[i] * d[i]; return { ...x, similarity: s }; }).sort((a, b) => b.similarity - a.similarity);
}
