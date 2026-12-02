import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { Any, BUNDLE, E, MARKETS } from "./engine";
import { modelEvidence } from "./ai";

const KEY = "labelloop-demo-state-v2";

function fresh(): Any {
  return E.createState(BUNDLE);
}

function load(): Any {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) { const st = JSON.parse(raw); if (st && st.src && st.src.template_layouts) return st; } // saved before the artwork layouts existed: start fresh
  } catch { /* storage unavailable or corrupt: start fresh */ }
  return fresh();
}

function save(s: Any) {
  try { window.localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

export type Toast = { id: number; kind: "ok" | "error" | "info"; text: string };

// Everything the pages display is computed here from engine calls, once per state version.
export function derive(S: Any) {
  const v = E.loadView(S);
  const impact = E.impact(S, v);
  const fresh = E.freshness(S, v);
  const run = E.lastRun(S);
  const drift = E.revisionDrift(S, v);
  const pack = E.reviewPack(S, v);
  const t2 = E.t2View(S, v);
  const ra = E.raQuestions(S, v);
  const readiness: Record<string, Any> = Object.fromEntries(MARKETS.map((m) => [m, E.readiness(S, m, v)]));
  const co = E.changeOrder(S);
  const applicable = impact.filter((r: Any) => r.applicability.status !== "not_applicable");
  const counts = {
    items: v.labeling_items.length,
    pairs: impact.length,
    applicable: applicable.length,
    affected: impact.filter((r: Any) => r.outcome === "affected").length,
    unaffected: impact.filter((r: Any) => r.outcome === "unaffected").length,
    cannot: impact.filter((r: Any) => r.outcome === "cannot_determine").length,
    na: impact.filter((r: Any) => r.applicability.status === "not_applicable").length,
    fails: run ? run.results.filter((c: Any) => c.status === "FAIL").length : null,
    passes: run ? run.results.filter((c: Any) => c.status === "PASS").length : null,
  };
  const sigs = S.approval && run && S.approval.runId === run.id ? S.approval.signatures : [];
  const pending: { text: string; to: string }[] = [];
  if (!S.intake) pending.push({ text: "Confirm change intake (labeling lead)", to: "/intake" });
  for (const t of t2) for (const s of t.ai.suggestions) {
    if (s.status === "proposed") pending.push({ text: `Review T2 suggestion for ${s.element} (labeling lead)`, to: "/review" });
    else if (s.status.startsWith("accepted")) pending.push({ text: `Data-owner approval for proposed link → ${s.element}`, to: "/review" });
  }
  const shipperInv = S.src.content_inventories.find((c: Any) => c.item === "LBL-SHIPPER" && !c.meta.superseded);
  if (shipperInv && !shipperInv.expected_elements.includes(S.src.fixture_S5_inventory_update.add_element)) pending.push({ text: "Data steward: verify SHP-KEEPDRY and update the shipper inventory", to: "/review" });
  for (const m of ["EU", "US"]) if (readiness[m] && readiness[m].conditions.some((c: Any) => c.type === "clearance")) pending.push({ text: `Regulatory clearance of the change not recorded in RIM (${m}): RA records it in RIM, data steward re-imports`, to: "/release" });
  for (const q of ra) if (q.status === "open") pending.push({ text: `RA decision (${q.market}): ${q.question}`, to: "/review" });
  const unacked = pack.diffs.filter((d: Any) => !d.acknowledged).length;
  if (unacked) pending.push({ text: `Acknowledge ${unacked} label difference(s)`, to: "/review" });
  if (pack.seeded && !pack.seeded.result) pending.push({ text: "Record the seeded test-label result (human review)", to: "/review" });
  for (const role of ["ra_approver", "qa_approver"]) if (!sigs.some((g: Any) => g.role === role)) pending.push({ text: `Simulated ${role === "ra_approver" ? "RA" : "QA"} approval for the latest check run`, to: "/review" });
  return { v, impact, fresh, run, drift, pack, t2, ra, readiness, co, counts, pending, sigs };
}
export type Derived = ReturnType<typeof derive>;

type Store = {
  S: Any;
  d: Derived;
  version: number;
  P: Record<string, string>;
  F: Any;
  act: (label: string, fn: () => void) => boolean;
  reset: () => void;
  toasts: Toast[];
  dismiss: (id: number) => void;
  stretch: boolean;
  setStretch: (b: boolean) => void;
};

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const ref = useRef<Any>(load());
  const [version, setVersion] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [stretch, setStretch] = useState(true);
  const nextId = useRef(1);

  const push = useCallback((kind: Toast["kind"], text: string) => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-3), { id, kind, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 9000 : 4500);
  }, []);

  const act = useCallback((label: string, fn: () => void) => {
    // Work on a copy so a rejected action leaves the state untouched.
    const backup = JSON.stringify(ref.current);
    try {
      fn();
      save(ref.current);
      setVersion((x) => x + 1);
      push("ok", label);
      return true;
    } catch (e: Any) {
      ref.current = JSON.parse(backup);
      push("error", e && e.message ? e.message : String(e));
      setVersion((x) => x + 1);
      return false;
    }
  }, [push]);

  const reset = useCallback(() => {
    ref.current = fresh();
    save(ref.current);
    setVersion((x) => x + 1);
    push("info", "Demo reset to the initial synthetic data");
  }, [push]);

  const d = useMemo(() => derive(ref.current), [version]);
  const value: Store = {
    S: ref.current, d, version, P: ref.current.src.demo_config.people, F: BUNDLE, act, reset, toasts,
    dismiss: (id) => setToasts((t) => t.filter((x) => x.id !== id)), stretch, setStretch,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("StoreProvider missing");
  return s;
}

// Named actions: each calls exactly one engine function as the fictional role that owns it.
export function useActions() {
  const { S, P, F, act, d } = useStore();
  return {
    confirmIntake: () => act(`Change intake confirmed by ${P.labeling_lead}, labeling lead`, () => E.confirmIntake(S, P.labeling_lead)),
    confirmTyped: (text: string) => act(`Typed change request confirmed by ${P.labeling_lead}, labeling lead; intake started on the PLM change order`, () => E.confirmTypedIntake(S, P.labeling_lead, text)),
    runChecks: () => act(`Stage 4 checks run by ${P.labeling_specialist}`, () => E.runChecks(S, P.labeling_specialist)),
    t2Accept: (el: string) => act(`Reviewer acceptance recorded for ${el}. Not a link yet: data-owner approval still needed`, () => E.t2ReviewerDecision(S, P.labeling_lead, el, "accept", F.fixture_S2_decisions.reviewer_acceptance.reason, modelEvidence(S, d.v, el))),
    t2Reject: (el: string, reason: string) => act(`Suggestion for ${el} rejected by the reviewer`, () => E.t2ReviewerDecision(S, P.labeling_lead, el, "reject", reason, modelEvidence(S, d.v, el))),
    ownerApprove: () => act(`Data owner ${P.data_owner_dependencies} approved the versioned link; impact recomputed`, () => E.t2DataOwnerApprove(S, P.data_owner_dependencies, F.fixture_S2_decisions.data_owner_approval)),
    stewardS5: () => act(`Data steward updated the shipper inventory (rev ${F.fixture_S5_inventory_update.meta.revision}) with its validation record`, () => E.stewardInventoryUpdate(S, P.data_steward, F.fixture_S5_inventory_update)),
    templateFixS3: () => act(`Template ${F.fixture_S3_template_fix.template} revised to rev ${F.fixture_S3_template_fix.revision}. Re-run checks to verify`, () => E.applyTemplateRevision(S, P.labeling_specialist, F.fixture_S3_template_fix)),
    clearanceS10: (market?: string) => act(`RIM re-imported: regulatory clearance of CO-1042 now recorded${market ? ` for ${market}` : ""}`, () => { const recs = F.fixture_S10_rim_clearance.records.filter((x: Any) => (!market || x.market === market) && !S.src.rim_registrations.some((r: Any) => r.market === x.market && !r.meta.superseded && (r.change_status || {})["CO-1042"] === "cleared")); const r = E.reimport(S, P.data_steward, recs); if (!r.every((x: Any) => x.accepted)) throw new Error("Re-import rejected: " + r.flatMap((x: Any) => x.reasons).join("; ")); }),
    reimportS4: () => act("Re-import of the stale EU RIM record evaluated against the freshness policy", () => { const r = E.reimport(S, P.data_steward, F.fixture_S4_rim_reimport); if (!r.every((x: Any) => x.accepted)) throw new Error("Re-import rejected: " + r.flatMap((x: Any) => x.reasons).join("; ")); }),
    raDecide: (m: string) => act(`RA decision recorded for ${m} by ${P.ra_approver}, from the predefined decision fixture`, () => E.recordRaDecision(S, P.ra_approver, m, F.fixture_S7_ra_decision.decisions[m])),
    ack: (id: string) => act("Difference acknowledged", () => E.acknowledge(S, P.labeling_specialist, id)),
    // Demo guide helper: acknowledges the NEXT single difference only (no bulk acknowledgement).
    ackNext: () => { const x = d.pack.diffs.find((y: Any) => !y.acknowledged); return act(x ? `Difference acknowledged: ${x.item} × ${x.market} · ${x.element}` : "Nothing left to acknowledge", () => { if (!x) throw new Error("Every difference is already acknowledged"); E.acknowledge(S, P.labeling_specialist, x.id); }); },
    seeded: (r: "caught" | "missed") => act(`Seeded test label result recorded: ${r}`, () => E.recordSeededResult(S, P.labeling_lead, r)),
    sign: (role: "ra_approver" | "qa_approver") => act(`SIMULATED ${role === "ra_approver" ? "RA" : "QA"} e-signature recorded (not a validated signature)`, () => E.simulatedSign(S, P[role], role)),
    layoutS9: () => act(`${F.fixture_S9_layout_change.layout} revised to rev ${F.fixture_S9_layout_change.meta.revision} (artwork-only change; no text record changed). Re-run checks`, () => E.applyLayoutRevision(S, P.labeling_specialist, F.fixture_S9_layout_change)),
    layoutFixS9: () => act(`${F.fixture_S9_layout_fix.layout} corrected to rev ${F.fixture_S9_layout_fix.meta.revision}. Re-run checks to verify`, () => E.applyLayoutRevision(S, P.labeling_specialist, F.fixture_S9_layout_fix)),
    plmBumpS8: () => act(`PLM revised ${F.fixture_S8_plm_revision_bump.attribute} to rev ${F.fixture_S8_plm_revision_bump.meta.revision} after checks (simulated source change)`, () => E.applyPlmRevision(S, "PLM (simulated)", F.fixture_S8_plm_revision_bump)),
    release: (m: string) => act(`${m} released by ${P.qa_approver} after the gate re-checked every condition`, () => E.release(S, P.qa_approver, m)),
  };
}
