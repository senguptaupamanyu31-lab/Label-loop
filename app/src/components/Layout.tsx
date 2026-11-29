import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, FileInput, Network, Tags, ShieldCheck, Users, Rocket, FileArchive, PlayCircle, RotateCcw, ChevronRight, CheckCircle2, AlertTriangle, Info, X } from "lucide-react";
import { useActions, useStore } from "../lib/store";
import { STEPS } from "../lib/steps";
import { ReadinessBadge, cx } from "./ui";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, n: 1 },
  { to: "/intake", label: "Change intake", icon: FileInput, n: 2 },
  { to: "/impact", label: "Impact analysis", icon: Network, n: 3 },
  { to: "/labels", label: "Label workspace", icon: Tags, n: 4 },
  { to: "/verification", label: "Verification centre", icon: ShieldCheck, n: 5 },
  { to: "/review", label: "Review & approval", icon: Users, n: 6 },
  { to: "/release", label: "Release readiness", icon: Rocket, n: 7 },
  { to: "/evidence", label: "Evidence pack", icon: FileArchive, n: 8 },
];

export function Logo({ light }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden><rect width="32" height="32" rx="8" fill={light ? "#FFFFFF" : "#0A2B5E"} /><path d="M9 16a7 7 0 0 1 12-5l2-2v6h-6l2-2a4.5 4.5 0 1 0 1 5" fill="none" stroke="#FFC20E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <div className="leading-tight">
        <div className={cx("font-bold text-[16px] tracking-tight", light ? "text-white" : "text-navy")}>Label<span className="text-accent">Loop</span></div>
        <div className={cx("text-[10px] uppercase tracking-[0.12em]", light ? "text-blue-200" : "text-slate-500")}>Change assurance</div>
      </div>
    </div>
  );
}

export function useNextStep() {
  const { S, stretch } = useStore();
  return STEPS.filter((s) => stretch || !s.stretch).find((s) => !s.done(S)) || null;
}

export function useRunStep() {
  const actions = useActions() as unknown as Record<string, (a?: unknown) => boolean>;
  const nav = useNavigate();
  return (step: (typeof STEPS)[number]) => {
    nav(step.page);
    actions[step.action](step.arg);
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const { S, d, reset, toasts, dismiss } = useStore();
  const next = useNextStep();
  const runStep = useRunStep();
  const nav = useNavigate();
  return (
    <div className="min-h-screen flex">
      <aside className="w-[236px] shrink-0 bg-navy text-blue-100 flex flex-col fixed inset-y-0 left-0 z-30 no-print">
        <div className="px-4 py-4 border-b border-white/10"><Logo light /></div>
        <nav className="flex-1 px-2.5 py-3 space-y-0.5 overflow-y-auto">
          <div className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-blue-300/70">Workflow</div>
          {NAV.map(({ to, label, icon: I, n }) => (
            <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => cx("flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] transition-colors", isActive ? "bg-white/10 text-white font-semibold shadow-[inset_3px_0_0_#FFC20E]" : "hover:bg-white/5")}>
              <span className="text-[10px] font-mono text-blue-300/60 w-3">{n}</span><I size={16} strokeWidth={2} />{label}
            </NavLink>
          ))}
          <div className="px-2 pt-4 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-blue-300/70">Demo</div>
          <NavLink to="/guide" className={({ isActive }) => cx("flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px]", isActive ? "bg-white/10 text-white font-semibold shadow-[inset_3px_0_0_#FFC20E]" : "hover:bg-white/5")}>
            <span className="w-3" /><PlayCircle size={16} />Demo guide &amp; scenarios
          </NavLink>
        </nav>
        <div className="px-3.5 py-3 border-t border-white/10 text-[11px] leading-relaxed text-blue-200/80">
          <div className="font-semibold text-accent mb-1">AI proposes · Checks verify · Humans release</div>
          Synthetic data · fictional company (LL Demo Medical Inc.) · AI output illustrative · signatures simulated. Not a validated system.
        </div>
      </aside>

      <div className="flex-1 ml-[236px] min-w-0">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 no-print">
          <div className="flex items-center gap-4 px-6 h-14">
            <div className="flex items-center gap-2 text-[13px] min-w-0">
              <span className="font-semibold text-slate-900 whitespace-nowrap">LL-100 Catheter Kit</span>
              <ChevronRight size={14} className="text-slate-300" />
              <button onClick={() => nav("/intake")} className="font-mono text-[12.5px] bg-brand-50 text-brand-700 px-2 py-0.5 rounded whitespace-nowrap">CO-1042</button>
              <span className="text-slate-600 truncate hidden 2xl:inline">Sterilisation: ethylene oxide → gamma irradiation</span>
            </div>
            <div className="ml-auto flex items-center gap-3">
              <div className="hidden lg:flex items-center gap-2 text-[12px] text-slate-500">
                {Object.values(d.readiness).map((r: any) => <span key={r.market} className="flex items-center gap-1"><b className="text-slate-700">{r.market}</b><ReadinessBadge label={r.label} /></span>)}
              </div>
              <span className="hidden md:inline text-[11.5px] text-slate-500 font-mono" title="Deterministic demo clock">⏱ {S.clock.replace("T", " ").replace("Z", " UTC")}</span>
              {next ? (
                <button onClick={() => runStep(next)} className="flex items-center gap-1.5 bg-accent hover:brightness-95 text-navy font-semibold text-[12.5px] rounded-lg px-3 py-1.5 max-w-[340px] whitespace-nowrap" title={next.why} data-testid="next-step">
                  <PlayCircle size={15} className="shrink-0" /><span className="truncate">Next step: {next.title}</span>
                </button>
              ) : <span className="text-[12px] font-semibold text-emerald-700 flex items-center gap-1"><CheckCircle2 size={15} />Walkthrough complete</span>}
              <button onClick={() => { if (window.confirm("Reset the demo to the initial synthetic data? All recorded decisions are cleared.")) reset(); }} className="flex items-center gap-1 text-[12.5px] text-slate-600 hover:text-slate-900 px-2 py-1.5 rounded-lg hover:bg-slate-100" data-testid="reset"><RotateCcw size={14} />Reset</button>
            </div>
          </div>
        </header>
        <main className="px-6 py-6 max-w-[1500px]">{children}</main>
      </div>

      <div className="fixed bottom-4 right-4 z-50 space-y-2 w-[380px] no-print" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={cx("flex items-start gap-2 rounded-lg shadow-lg border px-3.5 py-2.5 text-[13px] bg-white", t.kind === "error" ? "border-red-300" : t.kind === "ok" ? "border-emerald-300" : "border-slate-300")} data-testid={`toast-${t.kind}`}>
            {t.kind === "error" ? <AlertTriangle size={16} className="text-red-600 mt-0.5 shrink-0" /> : t.kind === "ok" ? <CheckCircle2 size={16} className="text-emerald-600 mt-0.5 shrink-0" /> : <Info size={16} className="text-slate-500 mt-0.5 shrink-0" />}
            <div className="flex-1"><div className="font-semibold text-slate-900">{t.kind === "error" ? "Blocked by the engine" : t.kind === "ok" ? "Recorded" : "Info"}</div><div className="text-slate-600">{t.text}</div></div>
            <button onClick={() => dismiss(t.id)} className="text-slate-400 hover:text-slate-700"><X size={14} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
