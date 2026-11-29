import { useNavigate } from "react-router-dom";
import { CheckCircle2, Circle, PlayCircle, ArrowRight, RotateCcw } from "lucide-react";
import { useStore } from "../lib/store";
import { SCENARIOS, STEPS } from "../lib/steps";
import { useNextStep, useRunStep } from "../components/Layout";
import { Button, Card, Note, PageHead, Pill, cx } from "../components/ui";

export default function Guide() {
  const { S, stretch, setStretch, reset } = useStore();
  const nav = useNavigate();
  const next = useNextStep();
  const run = useRunStep();
  const steps = STEPS.filter((s) => stretch || !s.stretch);
  return (
    <div>
      <PageHead crumb="Demo guide" title="Demo guide & scenarios"
        sub="A deterministic walkthrough of CO-1042 on the synthetic dataset. Each step calls one engine function as the fictional role that owns it; you can also do every step from its own page."
        right={<>
          <label className="text-[12.5px] text-slate-600 flex items-center gap-1.5"><input type="checkbox" checked={stretch} onChange={(e) => setStretch(e.target.checked)} />Include S8 (change after checks)</label>
          <Button kind="secondary" icon={<RotateCcw size={14} />} onClick={() => { if (window.confirm("Reset the demo to the initial synthetic data?")) reset(); }}>Reset demo</Button>
        </>} />
      <Note tone="blue">Principle shown throughout: <b>AI proposes. Deterministic checks verify. Humans release.</b> All names are fictional; the company, device, registrations and decisions are synthetic.</Note>

      <div className="grid grid-cols-12 gap-4 mt-4">
        <Card className="col-span-12 xl:col-span-7" title="Walkthrough" sub={`${steps.filter((s) => s.done(S)).length} of ${steps.length} steps done`} pad={false}>
          <ol>
            {steps.map((s, i) => {
              const done = s.done(S), isNext = next && next.id === s.id;
              return (
                <li key={s.id} className={cx("flex items-start gap-3 px-4 py-2.5 border-b border-slate-100", isNext && "bg-yellow-50")} data-testid={`step-${s.id}`}>
                  <span className="mt-0.5">{done ? <CheckCircle2 size={18} className="text-emerald-600" /> : <Circle size={18} className="text-slate-300" />}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13.5px] font-semibold text-slate-900">{i + 1}. {s.title} {s.scenario && <Pill tone="violet" className="ml-1">{s.scenario}</Pill>}</div>
                    <div className="text-[12.5px] text-slate-600">{s.why}</div>
                  </div>
                  <button onClick={() => nav(s.page)} className="text-[12px] text-brand-700 whitespace-nowrap mt-0.5">Open page <ArrowRight size={11} className="inline" /></button>
                  {isNext && <Button small icon={<PlayCircle size={14} />} onClick={() => run(s)} testId="guide-do">Do this step</Button>}
                </li>
              );
            })}
          </ol>
        </Card>
        <div className="col-span-12 xl:col-span-5 space-y-3">
          {SCENARIOS.map((sc) => (
            <Card key={sc.id} title={<span className="flex items-center gap-2"><Pill tone="violet">{sc.id}</Pill><span className="normal-case">{sc.title}</span></span>} right={<button onClick={() => nav(sc.page)} className="text-[12px] text-brand-700">Show me <ArrowRight size={11} className="inline" /></button>}>
              <div className="text-[13px] text-slate-700">{sc.what}</div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
