import type { Any } from "./engine";

/**
 * Display-only mapping from a gate condition's `type` (set by the engine) to who acts, what they do,
 * and which page they do it on. It does not decide anything: whether a condition exists, and its text,
 * come from the engine's gate() / readiness() result unchanged.
 */
export type BlockerInfo = { label: string; role: string; action: string; to: string; page: string };

const MAP: Record<string, BlockerInfo> = {
  intake: { label: "Intake", role: "Labeling lead", action: "Confirm the released change order", to: "/intake", page: "Change intake" },
  metadata: { label: "Fail-closed metadata", role: "Data steward", action: "Correct the record in its source system and re-import", to: "/intake", page: "Change intake" },
  applicability: { label: "Applicability", role: "Data steward", action: "Resolve the conflicting market or SKU data", to: "/impact", page: "Impact analysis" },
  impact: { label: "Cannot determine", role: "Data owner / data steward", action: "Approve a dependency link or validate the element as unrelated", to: "/review", page: "Review & approval" },
  checks: { label: "Check", role: "Labeling specialist", action: "Fix the source and re-run the checks", to: "/verification", page: "Verification centre" },
  recheck: { label: "Release-time re-check", role: "Labeling specialist", action: "Re-run checks on the current inputs; then re-approve", to: "/verification", page: "Verification centre" },
  freshness: { label: "Stale source", role: "Data steward", action: "Re-import the record from its source system", to: "/intake", page: "Change intake" },
  clearance: { label: "Regulatory clearance", role: "Regulatory Affairs (in RIM); data steward re-imports", action: "Record clearance of the change in RIM, then re-import the RIM record", to: "/release", page: "Release readiness" },
  ra: { label: "RA decision", role: "Regulatory Affairs", action: "Record the UDI decision", to: "/review", page: "Review & approval" },
  review: { label: "Human review", role: "Labeling reviewer", action: "Acknowledge each difference and record the seeded-label result", to: "/review", page: "Review & approval" },
  approval: { label: "Approval", role: "RA and QA", action: "Give the simulated approvals on the latest check run", to: "/review", page: "Review & approval" },
};

export function blockerInfo(c: { type: string; text: string }): BlockerInfo {
  const m = MAP[c.type] || { label: c.type, role: "–", action: "See condition text", to: "/release", page: "Release readiness" };
  if (c.type === "checks" && /not run/i.test(c.text)) return { ...m, action: "Run the Stage 4 checks" };
  return m;
}

/** Labelling items named in the condition text (the engine's text, read as-is). */
export function itemsNamed(text: string, items: Any[]): string[] {
  return items.map((i: Any) => i.item as string).filter((id) => text.includes(id));
}
