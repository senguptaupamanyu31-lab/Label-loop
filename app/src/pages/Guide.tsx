import { useNavigate } from "react-router-dom";
import { CheckCircle2, Circle, PlayCircle, ArrowRight, RotateCcw, Info } from "lucide-react";
import { useStore } from "../lib/store";
import { SCENARIOS, STEPS } from "../lib/steps";
import { useNextStep, useRunStep } from "../components/Layout";
import { Button, Card, Note, PageHead, Pill, StatusBadge, cx } from "../components/ui";

export default function Guide() {
  const { S, stretch, setStretch, reset } = useStore();
  const nav = useNavigate();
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

      <Card className="mt-4" title="Scenarios" sub="Nine seeded situations in the synthetic data (S9 is optional and run from the Label workspace). Status is read from the walkthrough steps; reset is global (one dataset)." pad={false}>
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
