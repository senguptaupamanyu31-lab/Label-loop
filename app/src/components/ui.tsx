import React from "react";
import { X } from "lucide-react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function Card({ title, sub, right, children, className, pad = true, id }: { title?: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; className?: string; pad?: boolean; id?: string }) {
  return (
    <section id={id} className={cx("bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)]", className)}>
      {(title || right) && (
        <header className="flex items-start justify-between gap-3 px-4 pt-3.5 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-[13px] font-semibold text-slate-900 uppercase tracking-wide">{title}</h3>
            {sub && <p className="text-[12.5px] text-slate-500 mt-0.5">{sub}</p>}
          </div>
          {right && <div className="flex items-center gap-2 shrink-0">{right}</div>}
        </header>
      )}
      <div className={pad ? "p-4" : ""}>{children}</div>
    </section>
  );
}

type Tone = "blue" | "green" | "amber" | "red" | "slate" | "navy" | "orange" | "violet";
const TONES: Record<Tone, string> = {
  blue: "bg-blue-50 text-blue-700 ring-blue-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  slate: "bg-slate-100 text-slate-600 ring-slate-200",
  navy: "bg-navy text-white ring-navy",
  orange: "bg-orange-50 text-orange-700 ring-orange-200",
  violet: "bg-violet-50 text-violet-700 ring-violet-200",
};

export function Pill({ tone = "slate", children, className, title }: { tone?: Tone; children: React.ReactNode; className?: string; title?: string }) {
  return <span title={title} className={cx("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset whitespace-nowrap", TONES[tone], className)}>{children}</span>;
}

export function OutcomeBadge({ row }: { row: { applicability: { status: string }; outcome: string | null } }) {
  if (row.applicability.status === "not_applicable") return <Pill tone="slate">Not applicable</Pill>;
  if (row.outcome === "affected") return <Pill tone="blue">Affected</Pill>;
  if (row.outcome === "unaffected") return <Pill tone="green">Unaffected with proof</Pill>;
  return <Pill tone="amber">Cannot determine</Pill>;
}

export function CheckBadge({ status }: { status: string }) {
  if (status === "PASS") return <Pill tone="green">PASS</Pill>;
  if (status === "FAIL") return <Pill tone="red">FAIL</Pill>;
  if (status === "NA") return <Pill tone="slate">NOT APPLICABLE</Pill>;
  return <Pill tone="amber">{status}</Pill>;
}

export function ReadinessBadge({ label, big }: { label: string; big?: boolean }) {
  const tone: Tone = label === "BLOCKED" ? "red" : label === "RELEASED" ? "navy" : label === "RELEASE-READY" ? "green" : "amber";
  return <Pill tone={tone} className={big ? "text-[12.5px] px-2.5 py-1" : ""}>{label}</Pill>;
}

export function SimTag({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wide bg-orange-500 text-white uppercase">{children}</span>;
}

export function Button({ children, onClick, kind = "primary", disabled, title, small, icon, testId }: { children: React.ReactNode; onClick?: () => void; kind?: "primary" | "secondary" | "danger" | "ghost" | "accent"; disabled?: boolean; title?: string; small?: boolean; icon?: React.ReactNode; testId?: string }) {
  const k = {
    primary: "bg-brand-600 hover:bg-brand-700 text-white border-brand-600",
    accent: "bg-navy hover:bg-navy-700 text-white border-navy",
    secondary: "bg-white hover:bg-slate-50 text-slate-800 border-slate-300",
    danger: "bg-white hover:bg-red-50 text-red-700 border-red-300",
    ghost: "bg-transparent hover:bg-slate-100 text-slate-700 border-transparent",
  }[kind];
  return (
    <button type="button" title={title} disabled={disabled} onClick={onClick} data-testid={testId}
      className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed", small ? "text-[12px] px-2.5 py-1" : "text-[13px] px-3.5 py-2", k)}>
      {icon}{children}
    </button>
  );
}

export function KV({ k, v, mono }: { k: React.ReactNode; v: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex gap-3 py-1.5 border-b border-slate-100 last:border-0 text-[13px]">
      <div className="w-40 shrink-0 text-slate-500">{k}</div>
      <div className={cx("min-w-0 break-words text-slate-900", mono && "mono")}>{v}</div>
    </div>
  );
}

export function Stat({ label, value, tone = "slate", sub, onClick }: { label: string; value: React.ReactNode; tone?: Tone; sub?: React.ReactNode; onClick?: () => void }) {
  const bar: Record<Tone, string> = { blue: "bg-blue-500", green: "bg-emerald-500", amber: "bg-amber-500", red: "bg-red-500", slate: "bg-slate-300", navy: "bg-navy", orange: "bg-orange-500", violet: "bg-violet-500" };
  return (
    <button type="button" onClick={onClick} className="text-left bg-white border border-slate-200 rounded-xl px-4 py-3 relative overflow-hidden hover:border-brand-600 transition-colors">
      <span className={cx("absolute left-0 top-0 bottom-0 w-1", bar[tone])} />
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="text-[26px] font-bold text-slate-900 leading-tight mt-0.5">{value}</div>
      {sub && <div className="text-[12px] text-slate-500">{sub}</div>}
    </button>
  );
}

export function Drawer({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/30" onClick={onClose} />
      <div className="relative w-full max-w-[720px] h-full bg-white shadow-2xl overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-5 py-3 flex items-center justify-between z-10">
          <div className="font-semibold text-slate-900">{title}</div>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-slate-100" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="p-5 space-y-4">{children}</div>
      </div>
    </div>
  );
}

export function Note({ tone = "slate", children, icon }: { tone?: Tone; children: React.ReactNode; icon?: React.ReactNode }) {
  const t: Record<Tone, string> = {
    slate: "bg-slate-50 border-slate-200 text-slate-700", blue: "bg-blue-50 border-blue-200 text-blue-900", green: "bg-emerald-50 border-emerald-200 text-emerald-900",
    amber: "bg-amber-50 border-amber-200 text-amber-900", red: "bg-red-50 border-red-200 text-red-900", navy: "bg-navy text-white border-navy", orange: "bg-orange-50 border-orange-200 text-orange-900", violet: "bg-violet-50 border-violet-200 text-violet-900",
  };
  return <div className={cx("border rounded-lg px-3.5 py-2.5 text-[13px] flex gap-2.5 items-start", t[tone])}>{icon && <span className="mt-0.5 shrink-0">{icon}</span>}<div className="min-w-0">{children}</div></div>;
}

export function PageHead({ crumb, title, sub, right }: { crumb: string; title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-5">
      <div>
        <div className="text-[12px] text-slate-500 mb-1">LabelLoop <span className="mx-1 text-slate-300">/</span> CO-1042 <span className="mx-1 text-slate-300">/</span> <span className="text-slate-700 font-medium">{crumb}</span></div>
        <h1 className="text-[22px] font-bold text-slate-900 tracking-tight">{title}</h1>
        {sub && <p className="text-[13.5px] text-slate-600 mt-1 max-w-3xl">{sub}</p>}
      </div>
      {right && <div className="flex items-center gap-2 shrink-0 no-print">{right}</div>}
    </div>
  );
}

export const people = (role: string) => ({ labeling_lead: "Labeling lead", labeling_specialist: "Labeling specialist", ra_approver: "Regulatory Affairs", qa_approver: "Quality Assurance", data_steward: "Data steward", data_owner_dependencies: "Data owner (dependencies)" } as Record<string, string>)[role] || role;
