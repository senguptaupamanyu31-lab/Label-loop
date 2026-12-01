import React, { useEffect, useRef, useState } from "react";
import { X, CheckCircle2, XCircle, AlertTriangle, MinusCircle, CircleDot, Lock, Rocket, Clock, HelpCircle, FlaskConical } from "lucide-react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function useMedia(query: string) {
  const get = () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : true);
  const [m, setM] = useState(get);
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(query);
    const on = () => setM(mq.matches);
    on(); mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return m;
}

/* ───────────── Surfaces ───────────── */

export function Card({ title, sub, right, children, className, pad = true, id, icon }: { title?: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; className?: string; pad?: boolean; id?: string; icon?: React.ReactNode }) {
  return (
    <section id={id} className={cx("bg-panel border border-line rounded-lg shadow-panel min-w-0 scroll-mt-28", className)} aria-labelledby={id && title ? `${id}-h` : undefined}>
      {(title || right) && (
        <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 pt-3 pb-2.5 border-b border-line">
          <div className="min-w-[min(100%,240px)] flex-1">
            <h2 id={id ? `${id}-h` : undefined} className="text-[14px] font-semibold text-ink flex items-center gap-2">{icon && <span className="text-ink-muted shrink-0">{icon}</span>}{title}</h2>
            {sub && <p className="text-[12.5px] text-ink-muted mt-0.5 leading-snug">{sub}</p>}
          </div>
          {right && <div className="flex flex-wrap items-center gap-2 shrink-0">{right}</div>}
        </header>
      )}
      <div className={pad ? "p-4" : ""}>{children}</div>
    </section>
  );
}

/* ───────────── Status system ───────────── */

export type Tone = "blue" | "green" | "amber" | "red" | "slate" | "navy" | "orange" | "violet";
const TONES: Record<Tone, string> = {
  blue: "bg-info-bg text-info-fg ring-info-line",
  green: "bg-ok-bg text-ok-fg ring-ok-line",
  amber: "bg-warn-bg text-warn-fg ring-warn-line",
  red: "bg-bad-bg text-bad-fg ring-bad-line",
  slate: "bg-neutral-bg text-neutral-fg ring-neutral-line",
  navy: "bg-navy text-white ring-navy",
  orange: "bg-sim-bg text-sim ring-sim-line",
  violet: "bg-ai-bg text-ai-fg ring-ai-line",
};

export function Pill({ tone = "slate", children, className, title, icon }: { tone?: Tone; children: React.ReactNode; className?: string; title?: string; icon?: React.ReactNode }) {
  return <span title={title} className={cx("inline-flex items-center gap-1 rounded px-1.5 py-[3px] text-[11.5px] font-semibold leading-none ring-1 ring-inset whitespace-nowrap", TONES[tone], className)}>{icon}{children}</span>;
}

const ICON = { size: 12, strokeWidth: 2.4, "aria-hidden": true } as const;
/** Every status is shown as icon + text, so colour is never the only signal. */
export function StatusBadge({ tone, children, big, title }: { tone: Tone; children: React.ReactNode; big?: boolean; title?: string }) {
  const I = { green: CheckCircle2, red: XCircle, amber: AlertTriangle, slate: MinusCircle, blue: CircleDot, navy: Rocket, orange: FlaskConical, violet: HelpCircle }[tone];
  return <Pill tone={tone} title={title} className={big ? "text-[12.5px] px-2.5 py-1.5 gap-1.5" : ""} icon={<I {...ICON} size={big ? 14 : 12} />}>{children}</Pill>;
}

export function OutcomeBadge({ row }: { row: { applicability: { status: string }; outcome: string | null } }) {
  if (row.applicability.status === "not_applicable") return <StatusBadge tone="slate">Not applicable</StatusBadge>;
  if (row.outcome === "affected") return <StatusBadge tone="blue">Affected</StatusBadge>;
  if (row.outcome === "unaffected") return <StatusBadge tone="green">Unaffected with proof</StatusBadge>;
  return <StatusBadge tone="amber">Cannot determine</StatusBadge>;
}

export function CheckBadge({ status }: { status: string }) {
  if (status === "PASS") return <StatusBadge tone="green">PASS</StatusBadge>;
  if (status === "FAIL") return <StatusBadge tone="red">FAIL</StatusBadge>;
  if (status === "NA") return <StatusBadge tone="slate">NOT APPLICABLE</StatusBadge>;
  return <StatusBadge tone="amber">{status}</StatusBadge>;
}

/** Readiness label text always comes from the engine's readiness() result. */
export function ReadinessBadge({ label, big }: { label: string; big?: boolean }) {
  const tone: Tone = label === "BLOCKED" ? "red" : label === "RELEASED" ? "navy" : label === "RELEASE-READY" ? "green" : "amber";
  const I = label === "BLOCKED" ? Lock : label === "RELEASED" ? Rocket : label === "RELEASE-READY" ? CheckCircle2 : Clock;
  return <Pill tone={tone} className={big ? "text-[13px] px-3 py-1.5 gap-1.5" : ""} icon={<I {...ICON} size={big ? 15 : 12} />}>{label}</Pill>;
}

export function SimTag({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex items-center gap-1 rounded px-1.5 py-[3px] text-[10.5px] font-bold tracking-[0.04em] uppercase leading-none bg-sim-bg text-sim ring-1 ring-inset ring-sim-line max-w-full"><FlaskConical size={11} strokeWidth={2.4} aria-hidden />{children}</span>;
}

/* ───────────── Controls ───────────── */

export function Button({ children, onClick, kind = "primary", disabled, title, small, icon, testId, className }: { children: React.ReactNode; onClick?: () => void; kind?: "primary" | "secondary" | "danger" | "ghost" | "accent"; disabled?: boolean; title?: string; small?: boolean; icon?: React.ReactNode; testId?: string; className?: string }) {
  const k = {
    primary: "bg-brand-600 hover:bg-brand-700 text-white border-brand-600",
    accent: "bg-navy hover:bg-navy-700 text-white border-navy",
    secondary: "bg-white hover:bg-canvas text-ink border-line-strong",
    danger: "bg-white hover:bg-bad-bg text-bad-fg border-bad-line",
    ghost: "bg-transparent hover:bg-neutral-bg text-ink border-transparent",
  }[kind];
  return (
    <button type="button" title={title} disabled={disabled} onClick={onClick} data-testid={testId}
      className={cx("inline-flex items-center justify-center gap-1.5 max-w-full whitespace-normal sm:whitespace-nowrap text-left sm:text-center rounded-md border font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed", small ? "text-[12px] px-2.5 py-1 min-h-[28px]" : "text-[13px] px-3.5 py-2 min-h-[36px]", k, className)}>
      {icon}{children}
    </button>
  );
}

export function Select({ label, value, onChange, children, testId, className, mono }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode; testId?: string; className?: string; mono?: boolean }) {
  return (
    <label className={cx("inline-flex items-center gap-1.5 text-[12px] text-ink-muted", className)}>
      <span className="whitespace-nowrap">{label}</span>
      <select className={cx("field py-1 min-w-0 max-w-full", mono && "font-mono text-[12.5px]")} value={value} onChange={(e) => onChange(e.target.value)} data-testid={testId} aria-label={label}>{children}</select>
    </label>
  );
}

/* ───────────── Content blocks ───────────── */

export function KV({ k, v, mono }: { k: React.ReactNode; v: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex flex-col sm:flex-row gap-0.5 sm:gap-3 py-1.5 border-b border-line last:border-0 text-[13px]">
      <div className="sm:w-40 shrink-0 text-ink-muted text-[12.5px]">{k}</div>
      <div className={cx("min-w-0 break-words text-ink", mono && "mono")}>{v}</div>
    </div>
  );
}

export function Stat({ label, value, tone = "slate", sub, onClick, icon }: { label: string; value: React.ReactNode; tone?: Tone; sub?: React.ReactNode; onClick?: () => void; icon?: React.ReactNode }) {
  const val: Record<Tone, string> = { blue: "text-info-fg", green: "text-ok-fg", amber: "text-warn-fg", red: "text-bad-fg", slate: "text-ink", navy: "text-navy", orange: "text-sim", violet: "text-ai-fg" };
  const dot: Record<Tone, string> = { blue: "bg-info", green: "bg-ok", amber: "bg-warn", red: "bg-bad", slate: "bg-neutral", navy: "bg-navy", orange: "bg-sim", violet: "bg-ai" };
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} onClick={onClick} className={cx("text-left bg-panel border border-line rounded-lg px-3.5 py-3 min-w-0", onClick && "hover:border-brand-200 hover:shadow-panel transition-colors")}>
      <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-ink-muted"><span className={cx("w-2 h-2 rounded-full shrink-0", dot[tone])} aria-hidden />{icon}<span className="truncate">{label}</span></div>
      <div className={cx("text-[24px] font-semibold leading-tight mt-1 num", val[tone])}>{value}</div>
      {sub && <div className="text-[11.5px] text-ink-muted leading-snug mt-0.5">{sub}</div>}
    </Tag>
  );
}

export function Note({ tone = "slate", children, icon }: { tone?: Tone; children: React.ReactNode; icon?: React.ReactNode }) {
  const t: Record<Tone, string> = {
    slate: "bg-neutral-bg border-neutral-line text-neutral-fg", blue: "bg-info-bg border-info-line text-[#1F4A78]", green: "bg-ok-bg border-ok-line text-ok-fg",
    amber: "bg-warn-bg border-warn-line text-warn-fg", red: "bg-bad-bg border-bad-line text-bad-fg", navy: "bg-navy text-white border-navy", orange: "bg-sim-bg border-sim-line text-[#9A3412]", violet: "bg-ai-bg border-ai-line text-ai-fg",
  };
  return <div className={cx("border rounded-md px-3 py-2.5 text-[13px] leading-snug flex gap-2.5 items-start", t[tone])}>{icon && <span className="mt-0.5 shrink-0" aria-hidden>{icon}</span>}<div className="min-w-0">{children}</div></div>;
}

export function Empty({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  return <div className="flex flex-col items-center justify-center text-center gap-2 py-8 px-4 text-[13px] text-ink-muted">{icon && <span className="text-ink-faint">{icon}</span>}<div>{children}</div></div>;
}

/* ───────────── Page structure ───────────── */

export function PageHead({ crumb, title, sub, right, meta }: { crumb: string; title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode; meta?: React.ReactNode }) {
  return (
    <div className="mb-5">
      <nav aria-label="Breadcrumb" className="text-[12px] text-ink-muted mb-1.5 flex flex-wrap items-center gap-1">
        <span>LabelLoop</span><span className="text-line-strong" aria-hidden>/</span><span>CO-1042</span><span className="text-line-strong" aria-hidden>/</span><span className="text-ink font-medium" aria-current="page">{crumb}</span>
      </nav>
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] sm:text-[24px] font-semibold text-ink tracking-[-0.01em] leading-tight">{title}</h1>
          {sub && <p className="text-[13.5px] text-ink-muted mt-1 max-w-[860px] leading-relaxed">{sub}</p>}
        </div>
        {right && <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">{right}</div>}
      </div>
      {meta && <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 bg-panel border border-line rounded-lg px-4 py-2.5 text-[12.5px]">{meta}</div>}
    </div>
  );
}

export function Meta({ k, children }: { k: string; children: React.ReactNode }) {
  return <div className="min-w-0"><div className="eyebrow !text-[10.5px]">{k}</div><div className="text-ink font-medium mt-0.5">{children}</div></div>;
}

/** In-page section navigation. Every section stays rendered (and printable); this only scrolls. */
export function JumpNav({ items }: { items: { id: string; label: string; count?: React.ReactNode }[] }) {
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter(Boolean) as HTMLElement[];
    if (!("IntersectionObserver" in window) || !els.length) return;
    const io = new IntersectionObserver((es) => { const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setActive(v.target.id); }, { rootMargin: "-120px 0px -60% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [items.map((i) => i.id).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <nav aria-label="Sections on this page" className="sticky top-14 z-10 -mx-4 sm:-mx-6 px-4 sm:px-6 mb-4 bg-canvas/95 backdrop-blur border-b border-line no-print">
      <ul className="flex gap-1 overflow-x-auto scroll-x">
        {items.map((i) => (
          <li key={i.id}>
            <button type="button" onClick={() => { setActive(i.id); document.getElementById(i.id)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
              className={cx("whitespace-nowrap px-3 py-2.5 text-[13px] border-b-2 -mb-px transition-colors", active === i.id ? "border-brand-600 text-ink font-semibold" : "border-transparent text-ink-muted hover:text-ink")}
              aria-current={active === i.id ? "true" : undefined}>
              {i.label}{i.count !== undefined && <span className="ml-1.5 text-[11px] text-ink-muted bg-neutral-bg rounded px-1.5 py-0.5 num">{i.count}</span>}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * Contextual side panel. At ≥1280 px it sits beside the content and pushes it aside (no overlap);
 * below that it opens as an overlay sheet. Escape closes it; focus moves into it on open.
 */
export function Split({ children, panel }: { children: React.ReactNode; panel: React.ReactNode }) {
  return <div className="flex gap-4 items-start">{<div className="flex-1 min-w-0">{children}</div>}{panel}</div>;
}

export function SidePanel({ open, onClose, title, children, sub }: { open: boolean; onClose: () => void; title: React.ReactNode; sub?: React.ReactNode; children: React.ReactNode }) {
  const wide = useMedia("(min-width: 1280px)");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    ref.current?.focus();
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  const body = (
    <div ref={ref} tabIndex={-1} role={wide ? "complementary" : "dialog"} aria-modal={wide ? undefined : true} aria-label="Details" className={cx("bg-panel flex flex-col outline-none", wide ? "border border-line rounded-lg shadow-panel max-h-[calc(100vh-88px)]" : "h-full shadow-pop")}>
      <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-line shrink-0">
        <div className="min-w-0"><div className="font-semibold text-ink text-[14px] break-words">{title}</div>{sub && <div className="text-[12px] text-ink-muted mt-0.5">{sub}</div>}</div>
        <button type="button" onClick={onClose} className="p-1.5 -m-1 rounded hover:bg-neutral-bg text-ink-muted" aria-label="Close details"><X size={18} /></button>
      </div>
      <div className="p-4 space-y-4 overflow-y-auto">{children}</div>
    </div>
  );
  if (wide) return <aside className="w-[400px] 2xl:w-[480px] shrink-0 sticky top-[72px] self-start">{body}</aside>;
  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div className="absolute inset-0 bg-navy-deep/40" onClick={onClose} aria-hidden />
      <div className="relative w-full max-w-[560px] h-full">{body}</div>
    </div>
  );
}

/** Kept for compatibility: an overlay-only panel. */
export const Drawer = SidePanel;

/** Small section inside a side panel. */
export function PanelSection({ title, sub, children }: { title: React.ReactNode; sub?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border border-line rounded-md">
      <div className="px-3 py-2 border-b border-line bg-[#F8FAFC]"><h3 className="text-[12.5px] font-semibold text-ink">{title}</h3>{sub && <p className="text-[11.5px] text-ink-muted leading-snug">{sub}</p>}</div>
      <div className="px-3 py-2">{children}</div>
    </section>
  );
}

export const people = (role: string) => ({ labeling_lead: "Labeling lead", labeling_specialist: "Labeling specialist", ra_approver: "Regulatory Affairs", qa_approver: "Quality Assurance", data_steward: "Data steward", data_owner_dependencies: "Data owner (dependencies)" } as Record<string, string>)[role] || role;
