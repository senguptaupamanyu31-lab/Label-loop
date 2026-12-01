import { people } from "./ui";
import type { Any } from "../lib/engine";

/** Decision log as an activity stream. Entries come from state.log, newest first. */
export function Timeline({ log, limit }: { log: Any[]; limit?: number }) {
  const rows = [...log].reverse().slice(0, limit ?? log.length);
  return (
    <ol className="relative">
      {rows.map((l: Any, i: number) => (
        <li key={i} className="relative pl-5 pb-3 last:pb-0">
          <span className="absolute left-[5px] top-[7px] bottom-0 w-px bg-line" aria-hidden />
          <span className="absolute left-0 top-[4px] w-[11px] h-[11px] rounded-full border-2 border-brand-600 bg-panel" aria-hidden />
          <div className="text-[12.5px] leading-snug">
            <span className="font-semibold text-ink">{l.action}</span>
            <span className="text-ink-muted"> · {l.user} ({people(l.role)})</span>
          </div>
          {l.detail && <div className="text-[12px] text-ink-muted leading-snug break-words">{l.detail}</div>}
          <div className="text-[11px] text-ink-faint font-mono mt-0.5">{String(l.at).replace("T", " ").replace("Z", " UTC")}</div>
        </li>
      ))}
    </ol>
  );
}
