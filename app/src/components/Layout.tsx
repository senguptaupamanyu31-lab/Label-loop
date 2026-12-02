import React, { useEffect, useMemo, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, FileInput, Network, Tags, ShieldCheck, Users, Rocket, FileArchive, PlayCircle, RotateCcw, CheckCircle2, AlertTriangle, Info, X, Menu, PanelLeftClose, PanelLeftOpen, UserCircle2, Clock3 } from "lucide-react";
import { useActions, useStore } from "../lib/store";
import { STEPS } from "../lib/steps";
import { ReadinessBadge, cx, useMedia } from "./ui";
import { AiChip } from "./AiModel";
import { liveRank, useAi, useAiWarm } from "../lib/ai";

const GROUPS = [
  { name: "Workspace", items: [
    { to: "/", label: "Dashboard", icon: LayoutDashboard },
    { to: "/intake", label: "Change intake", icon: FileInput },
    { to: "/impact", label: "Impact analysis", icon: Network },
  ] },
  { name: "Label operations", items: [
    { to: "/labels", label: "Label workspace", icon: Tags },
    { to: "/verification", label: "Verification centre", icon: ShieldCheck },
  ] },
  { name: "Control & release", items: [
    { to: "/review", label: "Review & approval", icon: Users },
    { to: "/release", label: "Release readiness", icon: Rocket },
    { to: "/evidence", label: "Evidence pack", icon: FileArchive },
  ] },
  { name: "Support", items: [
    { to: "/guide", label: "Demo guide", icon: PlayCircle },
  ] },
];

export function Logo({ light, compact }: { light?: boolean; compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden className="shrink-0"><rect width="32" height="32" rx="7" fill={light ? "#FFFFFF" : "#14243A"} /><path d="M9 16a7 7 0 0 1 12-5l2-2v6h-6l2-2a4.5 4.5 0 1 0 1 5" fill="none" stroke={light ? "#14243A" : "#FFC20E"} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      {!compact && (
        <div className="leading-tight min-w-0">
          <div className={cx("font-semibold text-[15.5px] tracking-[-0.01em]", light ? "text-white" : "text-navy")}>LabelLoop</div>
          <div className={cx("text-[10.5px] tracking-[0.04em]", light ? "text-[#AEBBCD]" : "text-ink-muted")}>Label change assurance</div>
        </div>
      )}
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

function Sidebar({ rail, onNavigate }: { rail: boolean; onNavigate?: () => void }) {
  const { P } = useStore();
  return (
    <div className="h-full flex flex-col bg-navy text-[#C9D3E0]">
      <div className={cx("h-14 flex items-center border-b border-white/10 shrink-0", rail ? "justify-center" : "px-4")}><Logo light compact={rail} /></div>
      <nav className={cx("flex-1 overflow-y-auto py-3", rail ? "px-2" : "px-2.5")} aria-label="Main">
        {GROUPS.map((g) => (
          <div key={g.name} className="mb-3">
            {rail ? <div className="mx-2 mb-1.5 border-t border-white/10" aria-hidden /> : <div className="px-2.5 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#8494AA]">{g.name}</div>}
            <ul className="space-y-0.5">
              {g.items.map(({ to, label, icon: I }) => (
                <li key={to}>
                  <NavLink to={to} end={to === "/"} onClick={onNavigate} title={rail ? label : undefined} aria-label={rail ? label : undefined}
                    className={({ isActive }) => cx("flex items-center gap-2.5 rounded-md text-[13.5px] transition-colors", rail ? "justify-center h-10" : "px-2.5 py-2", isActive ? "bg-white/[0.09] text-white font-semibold shadow-[inset_3px_0_0_#7FA6CF]" : "hover:bg-white/[0.05] hover:text-white")}>
                    <I size={17} strokeWidth={2} aria-hidden className="shrink-0" />{!rail && <span className="truncate">{label}</span>}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      {!rail && (
        <div className="px-3.5 py-3 border-t border-white/10 text-[11.5px] leading-relaxed text-[#AEBBCD] shrink-0">
          <div className="flex items-center gap-1.5 text-white font-semibold text-[12px] mb-1"><UserCircle2 size={14} aria-hidden />Demo identity</div>
          No sign-in. Each action runs as the fictional role that owns it (e.g. RA: {P.ra_approver}; QA: {P.qa_approver}).
          <div className="mt-2 text-[11px] text-[#8494AA]">Synthetic data · fictional company · AI model runs on this device and only suggests · signatures simulated · not a validated system.</div>
        </div>
      )}
    </div>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const { S, d, reset, toasts, dismiss } = useStore();
  const next = useNextStep();
  const runStep = useRunStep();
  const nav = useNavigate();
  const loc = useLocation();
  const xl = useMedia("(min-width: 1280px)");
  const lg = useMedia("(min-width: 1024px)");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const rail = lg && (!xl || collapsed);
  const ai = useAi();
  useAiWarm(S, d); // loads the on-device model in the background and keeps its vectors ready for the current state
  const aiLive = useMemo(() => { if (ai.phase !== "ready") return false; const r = liveRank(S, d.v); return !!(r && r.neural); }, [d, ai.phase, ai.vectors]); // eslint-disable-line react-hooks/exhaustive-deps
  const sideW = !lg ? 0 : rail ? 64 : 240;
  useEffect(() => { setMobileOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  useEffect(() => {
    if (!mobileOpen) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setMobileOpen(false); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [mobileOpen]);
  return (
    <div className="min-h-screen">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }} className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:bg-white focus:px-3 focus:py-2 focus:rounded focus:shadow-pop">Skip to content</a>

      {lg && <aside className="fixed inset-y-0 left-0 z-30 no-print" style={{ width: sideW }}><Sidebar rail={rail} /></aside>}
      {!lg && mobileOpen && (
        <div className="fixed inset-0 z-50 flex no-print" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="w-[272px] max-w-[85vw] h-full shadow-pop relative">
            <Sidebar rail={false} onNavigate={() => setMobileOpen(false)} />
            <button onClick={() => setMobileOpen(false)} className="absolute top-3.5 right-3 p-1 rounded text-white/80 hover:bg-white/10" aria-label="Close navigation"><X size={18} /></button>
          </div>
          <div className="flex-1 bg-navy-deep/50" onClick={() => setMobileOpen(false)} aria-hidden />
        </div>
      )}

      <div className="min-w-0" style={{ marginLeft: sideW }}>
        <header className="sticky top-0 z-20 bg-panel/95 backdrop-blur border-b border-line no-print">
          <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-6 h-14">
            {!lg && <button onClick={() => setMobileOpen(true)} className="p-2 -ml-1 rounded-md hover:bg-neutral-bg text-ink" aria-label="Open navigation"><Menu size={20} /></button>}
            {lg && xl && <button onClick={() => setCollapsed((c) => !c)} className="p-1.5 -ml-2 rounded-md hover:bg-neutral-bg text-ink-muted" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>{collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</button>}
            <div className="flex items-center gap-2 text-[13px] min-w-0">
              <span className="font-semibold text-ink whitespace-nowrap hidden sm:inline">LL-100 Catheter Kit</span>
              <button onClick={() => nav("/intake")} className="font-mono text-[12px] bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100 px-1.5 py-0.5 rounded whitespace-nowrap hover:bg-brand-100" title="Open change intake">CO-1042</button>
              <span className="text-ink-muted truncate hidden 3xl:inline">Sterilisation: ethylene oxide → gamma irradiation</span>
            </div>
            <div className="ml-auto flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="hidden lg:flex items-center gap-2.5 text-[12px] text-ink-muted" aria-label="Release readiness by market">
                {Object.values(d.readiness).map((r: any) => <button key={r.market} onClick={() => nav("/release")} className="flex items-center gap-1 hover:opacity-80" title={`${r.market}: ${r.label}`}><b className="text-ink">{r.market}</b><ReadinessBadge label={r.label} /></button>)}
              </div>
              <AiChip className="hidden min-[1400px]:inline-flex" />
              <span className="sr-only" data-testid="ai-phase" data-phase={ai.phase} data-vectors={ai.vectors} data-live={aiLive ? "1" : "0"}>{ai.phase}</span>
              <span className="hidden 2xl:inline-flex items-center gap-1 text-[11.5px] text-ink-muted font-mono whitespace-nowrap" title="Deterministic demo clock"><Clock3 size={12} aria-hidden />{S.clock.replace("T", " ").replace("Z", " UTC")}</span>
              {next ? (
                <button onClick={() => runStep(next)} className="flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white font-semibold text-[12.5px] rounded-md px-2.5 sm:px-3 py-1.5 min-w-0 max-w-[48vw] lg:max-w-[300px] xl:max-w-[360px] whitespace-nowrap" title={`${next.title}. ${next.why}`} data-testid="next-step">
                  <PlayCircle size={15} className="shrink-0" aria-hidden /><span className="truncate"><span className="hidden sm:inline">Next step: {next.title}</span><span className="sm:hidden">Next step</span></span>
                </button>
              ) : <span className="text-[12px] font-semibold text-ok-fg flex items-center gap-1 whitespace-nowrap"><CheckCircle2 size={15} aria-hidden />Walkthrough complete</span>}
              <button onClick={() => { if (window.confirm("Reset the demo to the initial synthetic data? All recorded decisions are cleared.")) reset(); }} className="flex items-center gap-1 text-[12.5px] text-ink-muted hover:text-ink px-2 py-1.5 rounded-md hover:bg-neutral-bg shrink-0" data-testid="reset" aria-label="Reset demo"><RotateCcw size={14} aria-hidden /><span className="hidden md:inline">Reset</span></button>
            </div>
          </div>
        </header>
        <main id="main" tabIndex={-1} className="px-4 sm:px-6 py-5 sm:py-6 max-w-[1600px] outline-none">{children}</main>
      </div>

      <div className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 space-y-2 sm:w-[380px] no-print" aria-live="polite" role="status">
        {toasts.slice(lg ? -4 : -2).map((t) => (
          <div key={t.id} className={cx("flex items-start gap-2 rounded-lg shadow-pop border px-3.5 py-2.5 text-[13px] bg-panel", t.kind === "error" ? "border-bad-line" : t.kind === "ok" ? "border-ok-line" : "border-line-strong")} data-testid={`toast-${t.kind}`}>
            {t.kind === "error" ? <AlertTriangle size={16} className="text-bad mt-0.5 shrink-0" aria-hidden /> : t.kind === "ok" ? <CheckCircle2 size={16} className="text-ok mt-0.5 shrink-0" aria-hidden /> : <Info size={16} className="text-ink-muted mt-0.5 shrink-0" aria-hidden />}
            <div className="flex-1 min-w-0"><div className="font-semibold text-ink">{t.kind === "error" ? "Blocked by the engine" : t.kind === "ok" ? "Recorded" : "Info"}</div><div className="text-ink-muted break-words">{t.text}</div></div>
            <button onClick={() => dismiss(t.id)} className="text-ink-faint hover:text-ink" aria-label="Dismiss notification"><X size={14} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
