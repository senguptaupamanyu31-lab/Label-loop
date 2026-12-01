import { useNavigate } from "react-router-dom";
import { ArrowRight, Lock, Clock } from "lucide-react";
import { blockerInfo, itemsNamed } from "../lib/blockers";
import type { Any } from "../lib/engine";
import { Pill, cx } from "./ui";

/** One release-gate condition: engine text verbatim, plus who acts, what to do and where. */
export function BlockerItem({ c, market, items, compact }: { c: { type: string; text: string }; market?: string; items: Any[]; compact?: boolean }) {
  const nav = useNavigate();
  const info = blockerInfo(c);
  const named = itemsNamed(c.text, items);
  const soft = c.type === "approval";
  return (
    <li className={cx("flex gap-3 py-2.5 border-b border-line last:border-0", compact && "py-2")}>
      <span className={cx("mt-0.5 shrink-0", soft ? "text-warn" : "text-bad")} aria-hidden>{soft ? <Clock size={15} /> : <Lock size={15} />}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5 mb-1">
          {market && <Pill tone="slate">{market}</Pill>}
          <Pill tone={soft ? "amber" : "red"}>{info.label}</Pill>
          {named.map((n) => <span key={n} className="kbd">{n}</span>)}
        </div>
        <div className="text-[12.5px] text-ink break-words">{c.text}</div>
        {!compact && (
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-muted">
            <span><span className="font-medium text-ink">Owner:</span> {info.role}</span>
            <span><span className="font-medium text-ink">Action:</span> {info.action}</span>
          </div>
        )}
      </div>
      <button type="button" onClick={() => nav(info.to)} className="link text-[12px] whitespace-nowrap self-start mt-0.5 inline-flex items-center gap-1" aria-label={`Go to ${info.page}`}>
        {compact ? "Open" : info.page}<ArrowRight size={12} aria-hidden />
      </button>
    </li>
  );
}
