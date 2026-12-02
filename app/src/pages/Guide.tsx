import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { E, BUNDLE } from "../lib/engine";
import { CheckCircle2, Circle, PlayCircle, ArrowRight, RotateCcw, Info } from "lucide-react";
import { useStore } from "../lib/store";
import { SCENARIOS, STEPS } from "../lib/steps";
import { useNextStep, useRunStep } from "../components/Layout";
import { Button, Card, Note, PageHead, Pill, StatusBadge, cx } from "../components/ui";
import { AiChip, ModelFacts } from "../components/AiModel";
import { ensureVectors, useAi, vec } from "../lib/ai";

export default function Guide() {
  const { S, stretch, setStretch, reset } = useStore();
  const nav = useNavigate();
  const [rep, setRep] = useState<any>(null);
  const ai = useAi();
  // The replay is rules-only. When the on-device model is loaded, a second pass also measures where the
  // candidate ranker places the hidden element in the cases that hide a dependency link (measurement only).
  const runReplay = async () => {
    const first = E.replay(JSON.parse(JSON.stringify(BUNDLE)));
    setRep(first);
    if (ai.phase !== "ready") return;
    try { await ensureVectors(first.ai_texts); setRep(E.replay(JSON.parse(JSON.stringify(BUNDLE)), vec)); } catch { /* keep the rules-only result */ }
  };
  const next = useNextStep();
  const run = useRunStep();
  const steps = STEPS.filter((s) => stretch || !s.stretch);
  const doneN = steps.filter((s) => s.done(S)).length;
  // Scenario progress is read from the walkthrough steps tagged with that scenario (display only).
  const scState = (id: string) => {
    const mine = STEPS.filter((s: any) => s.scenario === id || String(s.why).startsWith(id + ":"));
    if (!mine.length) {
      if (id !== "S9") return null;
      const ch = S.log.filter((l: any) => l.action === "Label layout revised").length;
      return ch >= 2 ? { tone: "green" as const, label: "Walked through" } : ch === 1 ? { tone: "amber" as const, label: "In progress 1/2" } : { tone: "slate" as const, label: "Not started · optional" };
    }
    if (mine.every((s: any) => s.stretch) && !stretch) return { tone: "slate" as const, label: "Optional · off" };
    const live = mine.filter((s: any) => stretch || !s.stretch);
    const n = live.filter((s) => s.done(S)).length;
    return n === live.length ? { tone: "green" as const, label: "Walked through" } : n > 0 ? { tone: "amber" as const, label: `In progress ${n}/${live.length}` } : { tone: "slate" as const, label: "Not started" };
  };
  return (
    <div>
      <PageHead crumb="Demo guide" title="Demo guide & scenarios"
        sub="A deterministic walkthrough of CO-1042 on the synthetic dataset. Each step calls one engine function as the fictional role that owns it; you can also do every step from its own page."
        right={<>
          <label className="text-[12.5px] text-ink-muted flex items-center gap-1.5"><input type="checkbox" checked={stretch} onChange={(e) => setStretch(e.target.checked)} className="accent-brand-600" />Include S8 (change after checks)</label>
          <Button kind="secondary" icon={<RotateCcw size={14} />} onClick={() => { if (window.confirm("Reset the demo to the initial synthetic data?")) reset(); }}>Reset demo</Button>
        </>} />
      <Note tone="blue" icon={<Info size={16} />}>Principle shown throughout: <b>AI proposes. Deterministic checks verify. Humans release.</b> All names are fictional; the company, device, registrations and decisions are synthetic.</Note>

      <Card className="mt-4" title="Scenarios" sub="Ten seeded situations in the synthetic data (S9 is optional and run from the Label workspace). Status is read from the walkthrough steps; reset is global (one dataset)." pad={false}>
        <ul className="md:hidden divide-y divide-line">
          {SCENARIOS.map((sc) => { const st = scState(sc.id); return (
            <li key={sc.id} className="px-4 py-3">
              <div className="flex flex-wrap items-center gap-2"><Pill tone="violet">{sc.id}</Pill><span className="font-semibold text-[13px]">{sc.title}</span>{st && <StatusBadge tone={st.tone}>{st.label}</StatusBadge>}</div>
              <p className="text-[12.5px] text-ink-muted mt-1">{sc.what}</p>
              <button onClick={() => nav(sc.page)} className="link text-[12px] mt-1 inline-flex items-center gap-1">Show me <ArrowRight size={12} aria-hidden /></button>
            </li>); })}
        </ul>
        <div tabIndex={0} className="scroll-x hidden md:block">
          <table className="tbl">
            <thead><tr><th>ID</th><th>Scenario</th><th>What it demonstrates</th><th>Status</th><th><span className="sr-only">Open</span></th></tr></thead>
            <tbody>{SCENARIOS.map((sc) => { const st = scState(sc.id); return (
              <tr key={sc.id}>
                <td><Pill tone="violet">{sc.id}</Pill></td>
                <td className="font-semibold whitespace-nowrap">{sc.title}</td>
                <td className="text-[12.5px] text-ink-muted min-w-[260px]">{sc.what}</td>
                <td className="whitespace-nowrap">{st ? <StatusBadge tone={st.tone}>{st.label}</StatusBadge> : <span className="text-ink-muted">–</span>}</td>
                <td><button onClick={() => nav(sc.page)} className="link text-[12px] whitespace-nowrap inline-flex items-center gap-1">Show me <ArrowRight size={12} aria-hidden /></button></td>
              </tr>); })}</tbody>
          </table>
        </div>
      </Card>

      <Card className="mt-4" title="Replay: 21 synthetic change orders" pad={false}
        sub="Runs the engine, live in your browser, over 21 generated change orders on six different attributes: 6 clean and 15 with one seeded defect each. Each starts from a fully resolved copy of the data. Reported as counts, as promised in Round 1."
        right={<Button small kind="accent" icon={<PlayCircle size={14} />} onClick={() => { runReplay(); }} testId="replay-run">{rep ? "Run again" : "Run replay"}</Button>}>
        {!rep ? <div className="p-4 text-[13px] text-ink-muted">Not run yet. Nothing here is stored; the result is computed when you press the button.</div> : (<>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4" data-testid="replay-summary">
            <div className="border border-line rounded-md p-3"><div className="eyebrow">Seeded defects blocked</div><div className="text-[22px] font-semibold num">{rep.summary.detected} / {rep.summary.seeded}</div></div>
            <div className="border border-line rounded-md p-3"><div className="eyebrow">Missed (documented limits)</div><div className="text-[22px] font-semibold num text-warn-fg">{rep.summary.seeded - rep.summary.detected}</div></div>
            <div className="border border-line rounded-md p-3"><div className="eyebrow">False alarms on clean changes</div><div className="text-[22px] font-semibold num">{rep.summary.clean_false_alarms} / {rep.summary.clean}</div></div>
            <div className="border border-line rounded-md p-3"><div className="eyebrow">Affected items = reference</div><div className="text-[22px] font-semibold num">{rep.summary.clean_affected_correct} / {rep.summary.clean}</div></div>
          </div>
          <div className="scroll-x border-t border-line"><table className="tbl" data-testid="replay-table"><thead><tr><th>ID</th><th>Attribute</th><th>Case</th><th>Result</th><th>What the engine reported</th></tr></thead>
            <tbody>{rep.cases.map((c: any) => (
              <tr key={c.id}><td className="mono whitespace-nowrap">{c.id}</td><td className="mono whitespace-nowrap">{c.attribute}</td><td className="min-w-[220px]">{c.name}</td>
                <td className="whitespace-nowrap">{!c.seeded ? (c.false_alarm ? <StatusBadge tone="red">false alarm</StatusBadge> : <StatusBadge tone="green">clean · {c.affected_items.length} items affected</StatusBadge>) : c.detected ? <StatusBadge tone="green">blocked</StatusBadge> : <StatusBadge tone="amber">missed · residual risk {c.limit}</StatusBadge>}</td>
                <td className="text-[12px] text-ink-muted min-w-[260px]">{c.seeded ? (c.detected ? c.example : "No blocking condition: the mapping data itself was wrong or absent for a free-text dependency. This is the residual risk the deck names; the control is data-owner review and the candidate ranker.") : `Affected: ${c.affected_items.join(", ")}`}
                  {c.ai && <div className={cx("mt-1", c.ai.rank <= 3 ? "text-ai-fg" : "text-warn-fg")}>Candidate ranker: hidden element <span className="mono">{c.ai.target}</span> placed {c.ai.rank} of {c.ai.candidates} (neural {c.ai.rank_neural}, lexical {c.ai.rank_lexical}).</div>}</td></tr>))}</tbody></table></div>
          {rep.ai ? (
            <div className="px-4 py-2.5 text-[12.5px] border-t border-line bg-ai-bg/40" data-testid="replay-ai"><b>Candidate ranker on the {rep.ai.hidden_link_cases} cases that hide a dependency link</b> (on-device model plus lexical baseline, measured only): hidden element ranked first in <b className="num">{rep.ai.top1}</b> of {rep.ai.hidden_link_cases}. Of the {rep.ai.missed_by_rules.length} cases the rules miss: {rep.ai.missed_by_rules.map((m: any) => `${m.id} placed ${m.rank} of ${m.candidates}`).join("; ")}. The ranker never blocks or releases; a low placing stays a residual risk.</div>
          ) : (
            <div className="px-4 py-2.5 text-[12px] text-ink-muted border-t border-line" data-testid="replay-ai-off">Candidate-ranker measurement not shown: it needs the on-device model ({ai.phase === "ready" ? "run the replay again" : ai.phase === "error" ? "not loaded on this device" : "still loading; run the replay again when it is ready"}).</div>
          )}
          <div className="px-4 py-2.5 text-[12px] text-ink-muted border-t border-line">Synthetic data and defects written by the team; the reference set is the data's own design mapping, not an independent one. The first run of this replay exposed two real gaps (an unreconciled inventory on an affected item, and a bound element with no link), which were then fixed in the engine.</div>
        </>)}
      </Card>

      <Card className="mt-4" id="ai-model" title="On-device AI model" pad={false} right={<AiChip />}
        sub="The one AI use in the prototype (T2, suggest hidden dependencies) runs on a real neural language model inside this browser tab. It is measured on the Review page and in the replay above.">
        <ModelFacts />
      </Card>

      <Card className="mt-4" title="Walkthrough" sub={`${doneN} of ${steps.length} steps done`} pad={false}
        right={next ? <Button small icon={<PlayCircle size={14} />} onClick={() => run(next)}>Run next step</Button> : <StatusBadge tone="green">Complete</StatusBadge>}>
        <div className="px-4 pt-3"><div className="h-1.5 rounded-full bg-line overflow-hidden" role="progressbar" aria-valuenow={doneN} aria-valuemin={0} aria-valuemax={steps.length} aria-label="Walkthrough progress"><div className="h-full bg-ok" style={{ width: `${(doneN / steps.length) * 100}%` }} /></div></div>
        <ol className="mt-2">
          {steps.map((s, i) => {
            const done = s.done(S), isNext = next && next.id === s.id;
            return (
              <li key={s.id} className={cx("flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-3 px-4 py-2.5 border-b border-line last:border-0", isNext && "bg-yellow-50 shadow-[inset_3px_0_0_theme(colors.brand.600)]")} data-testid={`step-${s.id}`} aria-current={isNext ? "step" : undefined}>
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <span className="mt-0.5 shrink-0">{done ? <CheckCircle2 size={18} className="text-ok" aria-label="done" /> : <Circle size={18} className={isNext ? "text-brand-600" : "text-line-strong"} aria-label={isNext ? "next" : "to do"} />}</span>
                  <div className="min-w-0">
                    <div className={cx("text-[13.5px] font-semibold", done ? "text-ink-muted" : "text-ink")}><span className="num">{i + 1}.</span> {s.title} {s.scenario && <Pill tone="violet" className="ml-1">{s.scenario}</Pill>}</div>
                    <div className="text-[12.5px] text-ink-muted">{s.why}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 pl-[30px] sm:pl-0 shrink-0">
                  <button onClick={() => nav(s.page)} className="link text-[12px] whitespace-nowrap inline-flex items-center gap-1">Open page <ArrowRight size={11} aria-hidden /></button>
                  {isNext && <Button small icon={<PlayCircle size={14} />} onClick={() => run(s)} testId="guide-do">Do this step</Button>}
                </div>
              </li>
            );
          })}
        </ol>
      </Card>
    </div>
  );
}
