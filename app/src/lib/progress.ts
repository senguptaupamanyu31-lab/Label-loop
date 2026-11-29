import { Any } from "./engine";
import type { Derived } from "./store";

// Workflow-stage status for display only. Each status is read from an engine result; no rule is decided here.
export type Stage = { n: number; name: string; to: string; state: "done" | "attention" | "todo"; note: string };

export function stages(S: Any, d: Derived): Stage[] {
  const stale = d.fresh.stale.length;
  const cannot = d.counts.cannot;
  const run = d.run;
  const fails = run ? run.results.filter((c: Any) => c.status === "FAIL").length : 0;
  const openRa = d.ra.filter((q: Any) => q.status === "open").length;
  const ready = Object.values(d.readiness).map((r: Any) => r.label);
  const st = (ok: boolean, started: boolean): Stage["state"] => (ok ? "done" : started ? "attention" : "todo");
  return [
    { n: 1, name: "Change intake", to: "/intake", state: st(!!S.intake, false), note: S.intake ? `Confirmed by ${S.intake.by}` : "Awaiting labeling lead" },
    { n: 2, name: "Source-data checks", to: "/intake", state: st(stale === 0 && d.v.rejected.length === 0, true), note: stale ? `${stale} stale record(s)` : "All sources within policy" },
    { n: 3, name: "Applicability", to: "/impact", state: st(!d.impact.some((r: Any) => r.applicability.status === "conflict" || !r.applicability.established), true), note: `${d.counts.applicable} applicable of ${d.counts.pairs} item × market pairs` },
    { n: 4, name: "Impact analysis", to: "/impact", state: st(cannot === 0, true), note: cannot ? `${cannot} cannot determine` : "Every pair classified" },
    { n: 5, name: "Label assembly", to: "/labels", state: st(!!S.intake, false), note: "Rebuilt from approved blocks" },
    { n: 6, name: "Deterministic verification", to: "/verification", state: st(!!run && fails === 0 && d.drift.length === 0, !!run), note: !run ? "Not run" : d.drift.length ? "Inputs changed since last run" : fails ? `${fails} failing check(s)` : `${run.id}: all applicable checks pass` },
    { n: 7, name: "Human review", to: "/review", state: st(d.pack.complete && d.pack.diffs.length > 0, d.pack.diffs.some((x: Any) => x.acknowledged) || !!S.seeded), note: d.pack.complete ? "Review pack complete" : "Differences / seeded label pending" },
    { n: 8, name: "RA decisions", to: "/review", state: st(openRa === 0 && d.ra.length > 0, d.ra.some((q: Any) => q.status === "decided")), note: openRa ? `${openRa} open UDI question(s)` : "All decided by RA" },
    { n: 9, name: "Release readiness", to: "/release", state: st(ready.every((l) => l === "RELEASE-READY" || l === "RELEASED"), ready.some((l) => l !== "BLOCKED")), note: ready.join(" · ") },
    { n: 10, name: "Evidence record", to: "/evidence", state: st(ready.every((l) => l === "RELEASED"), true), note: "Available at any point" },
  ];
}
