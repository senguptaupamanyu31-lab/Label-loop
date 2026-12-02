import { useState, type ReactNode } from "react";
import { Cpu, Loader2, AlertTriangle, Search, RefreshCw } from "lucide-react";
import { AI_MODEL, AiStatus, searchElements, startAi, useAi } from "../lib/ai";
import { Button, Pill, StatusBadge, cx } from "./ui";

const pct = (ai: AiStatus) => Math.min(99, Math.round((ai.loaded / ai.total) * 100));
export const aiLabel = (ai: AiStatus) =>
  ai.phase === "ready" ? "AI model on this device" : ai.phase === "loading" ? `AI model loading ${pct(ai)}%` : ai.phase === "verifying" ? "AI model: checking file" :
  ai.phase === "starting" ? "AI model starting" : ai.phase === "error" ? "AI model not loaded" : "AI model not loaded yet";

/** Small status chip. Click to load (or retry) the on-device model. */
export function AiChip({ className }: { className?: string }) {
  const ai = useAi();
  const busy = ai.phase === "loading" || ai.phase === "verifying" || ai.phase === "starting";
  const title = ai.phase === "ready" ? `${AI_MODEL.id}: file verified against its pinned SHA-256, running in this tab (${ai.runtime}). Nothing is sent anywhere.` :
    ai.phase === "error" ? `${ai.error}. The lexical baseline is used instead. Click to retry.` : `${AI_MODEL.id}, ${(AI_MODEL.bytes / 1e6).toFixed(0)} MB, served by this site and run in this tab.`;
  return (
    <button type="button" onClick={() => { if (!busy && ai.phase !== "ready") startAi().catch(() => undefined); }} title={title} data-testid="ai-chip" data-phase={ai.phase}
      className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium ring-1 ring-inset whitespace-nowrap",
        ai.phase === "ready" ? "bg-ok-bg text-ok-fg ring-ok-line cursor-default" : ai.phase === "error" ? "bg-warn-bg text-warn-fg ring-warn-line hover:brightness-95" : "bg-ai-bg text-ai-fg ring-ai-line", className)}>
      {ai.phase === "ready" ? <Cpu size={13} aria-hidden /> : ai.phase === "error" ? <AlertTriangle size={13} aria-hidden /> : busy ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <Cpu size={13} aria-hidden />}
      {aiLabel(ai)}{ai.phase === "error" && <RefreshCw size={11} aria-hidden />}
    </button>
  );
}

/** What the model is, where it came from and how it is checked. */
export function ModelFacts() {
  const ai = useAi();
  const rows: [string, ReactNode][] = [
    ["Model", <span><span className="mono">{AI_MODEL.id}</span> · sentence-embedding model, 8-bit quantised ONNX export of <span className="mono">{AI_MODEL.base}</span></span>],
    ["Size", `${AI_MODEL.architecture}; ${(AI_MODEL.bytes / 1e6).toFixed(1)} MB file`],
    ["Where it runs", "In this browser tab, on this device (WebAssembly). The file is served by this site. No text is sent to any service and no API key exists."],
    ["Integrity", <span>The file must match SHA-256 <span className="mono break-all">{AI_MODEL.sha256}</span> before it is used; otherwise it is refused and the lexical baseline is used.</span>],
    ["Licence and source", <span>{AI_MODEL.license} · <span className="mono break-all">{AI_MODEL.source}</span></span>],
    ["What it may do", "Turn text into vectors so the candidate ranker can score by meaning. It only orders candidates for a person. It cannot create a link, declare an item unaffected, pass a check or release."],
    ["Status now", ai.phase === "ready" ? `Ready: file verified, loaded in ${((ai.load_ms || 0) / 1000).toFixed(1)} s, ${ai.vectors} texts embedded so far · ${ai.runtime}` : ai.phase === "error" ? `Not loaded: ${ai.error}` : aiLabel(ai)],
  ];
  return (
    <div className="divide-y divide-line" data-testid="ai-facts">
      {rows.map(([k, v]) => <div key={k} className="grid grid-cols-1 sm:grid-cols-[150px_minmax(0,1fr)] gap-x-3 gap-y-0.5 px-4 py-2 text-[12.5px]"><div className="text-ink-muted">{k}</div><div className="min-w-0">{v}</div></div>)}
    </div>
  );
}

const EXAMPLES = ["can it be used twice", "keep it cold", "expiry date", "we are switching the kit to radiation sterilising"];

/** Free-text search by meaning over the label elements of the demo. Read-only; creates nothing. */
export function TryModel({ docs }: { docs: { element: string; item: string; text: string }[] }) {
  const ai = useAi();
  const [q, setQ] = useState("");
  const [res, setRes] = useState<{ q: string; rows: any[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async (text: string) => {
    const t = text.trim(); if (!t || busy) return;
    setBusy(true);
    try { const rows = await searchElements(t, docs); setRes({ q: t, rows: rows.slice(0, 5) }); } catch { setRes(null); } finally { setBusy(false); }
  };
  const ready = ai.phase === "ready";
  return (
    <div className="border border-line rounded-md" data-testid="ai-try">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 bg-[#F8FAFC] border-b border-line"><span className="eyebrow">Try the model yourself</span><Pill tone="slate">read-only · creates nothing</Pill></div>
      <div className="p-3">
        <div className="text-[12.5px] text-ink-muted mb-2">Describe a change in your own words. The on-device model finds the label elements closest in meaning among the {docs.length} elements of this demo, even when no word matches.</div>
        <form className="flex flex-col sm:flex-row gap-2" onSubmit={(e) => { e.preventDefault(); go(q); }}>
          <label className="flex-1 min-w-0"><span className="sr-only">Describe a change</span>
            <input className="field w-full" placeholder={ready ? "e.g. can it be used twice" : "Available when the model has loaded"} value={q} onChange={(e) => setQ(e.target.value)} disabled={!ready} data-testid="ai-try-input" aria-label="Describe a change" /></label>
          <Button small icon={busy ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />} disabled={!ready || !q.trim() || busy} onClick={() => go(q)} testId="ai-try-go">Find related elements</Button>
        </form>
        <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-[12px]"><span className="text-ink-muted">Examples:</span>{EXAMPLES.map((x) => <button key={x} type="button" className="link disabled:opacity-50 disabled:no-underline" disabled={!ready || busy} onClick={() => { setQ(x); go(x); }}>{x}</button>)}</div>
        {res && (
          <div className="scroll-x mt-3 border border-line rounded-md" tabIndex={0}><table className="tbl" data-testid="ai-try-results">
            <thead><tr><th>#</th><th>Element</th><th>Item</th><th>Similarity</th><th>Label text</th></tr></thead>
            <tbody>{res.rows.map((r, i) => (
              <tr key={r.element}><td className="num">{i + 1}</td><td className="mono whitespace-nowrap">{r.element}</td><td className="mono whitespace-nowrap">{r.item}</td>
                <td className="whitespace-nowrap"><span className="inline-block h-2 rounded bg-ai align-middle mr-1.5" style={{ width: `${Math.max(4, Math.round(Math.max(0, r.similarity) * 70))}px` }} /><span className="num">{r.similarity.toFixed(3)}</span></td>
                <td className="text-[12px] min-w-[220px]">{r.text}</td></tr>))}</tbody></table></div>
        )}
        {res && <div className="text-[11.5px] text-ink-muted mt-2">Closest elements to “{res.q}”, by cosine similarity of sentence embeddings. A similarity is not a decision: a person still judges whether an element depends on the change.</div>}
      </div>
    </div>
  );
}

/** Leave-one-link-out results for the lexical baseline, the neural model and the two combined. */
export function RankerEval({ ev }: { ev: any }) {
  if (!ev) return null;
  const rows: [string, any, any][] = [["Lexical baseline (TF-IDF, character 4-grams)", ev.warm, ev.cold]];
  if (ev.neural) rows.push([`Neural model (${AI_MODEL.id.split("/")[1]})`, ev.neural.warm, ev.neural.cold]);
  if (ev.hybrid) rows.push(["Combined (reciprocal rank fusion)", ev.hybrid.warm, ev.hybrid.cold]);
  const cell = (s: any) => <td className="num whitespace-nowrap"><b>{s.top1}</b> / {s.trials} first · <b>{s.top3}</b> / {s.trials} in top 3</td>;
  return (
    <div className="border-t border-line" data-testid="ranker-eval" data-neural={ev.neural ? "1" : "0"}>
      <div className="px-3 pt-2 text-[11.5px]"><b>Leave-one-link-out test, computed now in your browser.</b> Each approved link is hidden in turn and the ranker must find the hidden element among about {ev.cold.avg_candidates} candidates.</div>
      <div className="scroll-x" tabIndex={0}><table className="tbl">
        <thead><tr><th>Ranker</th><th>With a hint from other labels</th><th>From the attribute name and value alone</th></tr></thead>
        <tbody>{rows.map(([name, w, c]) => <tr key={name}><td className="min-w-[190px]">{name}</td>{cell(w)}{cell(c)}</tr>)}</tbody></table></div>
      <div className="px-3 pb-2 text-[11.5px] text-ink-muted">{!ev.neural && "The neural rows appear when the on-device model has loaded. "}{ev.note} Ties count against the ranker.</div>
    </div>
  );
}

export function LiveBadge({ live }: { live: boolean }) {
  return live ? <StatusBadge tone="green" title="Computed in this tab by the on-device model">computed on this device</StatusBadge> : null;
}
