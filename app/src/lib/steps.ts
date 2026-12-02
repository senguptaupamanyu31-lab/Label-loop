import { Any, E } from "./engine";

export type Step = {
  id: string;
  title: string;
  why: string;
  page: string;
  scenario?: string;
  stretch?: boolean;
  done: (S: Any) => boolean;
  action: string; // key in useActions()
  arg?: Any;
};

const logHas = (S: Any, p: (a: string) => boolean) => S.log.some((l: Any) => p(l.action));
const lastIdx = (S: Any, p: (a: string) => boolean) => { let i = -1; S.log.forEach((l: Any, k: number) => { if (p(l.action)) i = k; }); return i; };

// The 16-step judge walkthrough. Each step calls one named action, which calls one engine function.
export const STEPS: Step[] = [
  { id: "intake", title: "Confirm change intake for CO-1042", why: "S1: the labeling lead confirms the released PLM change; analysis starts from approved records only.", page: "/intake", scenario: "S1", done: (S) => !!S.intake, action: "confirmIntake" },
  { id: "checks1", title: "Run Stage 4 deterministic checks (first run)", why: "S3 shows up: the US carton template hard-codes symbol 5.2.3 where 5.2.4 is expected.", page: "/verification", scenario: "S3", done: (S) => S.checkRuns.length > 0, action: "runChecks" },
  { id: "t2accept", title: "Reviewer accepts the T2 suggestion for IFU-RESIDUE", why: "S2: the on-device model ranks this element first; the suggestion still needs a person. Acceptance alone changes nothing.", page: "/review", scenario: "S2", done: (S) => !!(S.t2["IFU-RESIDUE"] && S.t2["IFU-RESIDUE"].reviewer), action: "t2Accept", arg: "IFU-RESIDUE" },
  { id: "t2owner", title: "Data owner approves the versioned link", why: "S2: only now does the link count; impact is recomputed (IFU becomes fully traced).", page: "/review", scenario: "S2", done: (S) => !!(S.t2["IFU-RESIDUE"] && S.t2["IFU-RESIDUE"].owner), action: "ownerApprove" },
  { id: "s5", title: "Data steward verifies SHP-KEEPDRY and updates the shipper inventory", why: "S5: inventory rev 2 plus the validation record VAL/SHP-KEEPDRY/ATT-STMETHOD let the shipper reach Unaffected with proof.", page: "/review", scenario: "S5", done: (S) => logHas(S, (a) => a.startsWith("Content inventory updated")), action: "stewardS5" },
  { id: "s3fix", title: "Apply template fix TPL-CARTON-US rev 5", why: "S3: the symbol is bound to the sterilisation attribute again.", page: "/verification", scenario: "S3", done: (S) => logHas(S, (a) => a === "Template revised"), action: "templateFixS3" },
  { id: "checks2", title: "Re-run Stage 4 checks", why: "S3: expected 5.2.4, found 5.2.4. A new check run replaces the old one.", page: "/verification", scenario: "S3", done: (S) => S.checkRuns.length > 1 && lastIdx(S, (a) => a === "Template revised") < lastIdx(S, (a) => a === "Stage 4 checks run"), action: "runChecks" },
  { id: "s4", title: "Re-import the stale EU RIM record", why: "S4: RIM-EU was 47 days old (policy 30). R3 is newer, approved and in effect, so the EU block clears.", page: "/release", scenario: "S4", done: (S) => !E.freshness(S).stale.some((x: Any) => x.system === "RIM"), action: "reimportS4" },
  { id: "raEU", title: "RA records the EU UDI decision", why: "S7: the app raises the question; Regulatory Affairs decides.", page: "/review", scenario: "S7", done: (S) => !!S.ra.EU, action: "raDecide", arg: "EU" },
  { id: "raUS", title: "RA records the US UDI decision", why: "S7: decision, rationale and a database reminder are recorded.", page: "/review", scenario: "S7", done: (S) => !!S.ra.US, action: "raDecide", arg: "US" },
  { id: "s10", title: "Re-import RIM once RA has recorded regulatory clearance", why: "S10: a sterilisation change needs regulatory clearance. Until RIM shows CO-1042 as cleared in a market, that market cannot release, whatever the label checks say.", page: "/release", scenario: "S10", done: (S) => ["EU", "US"].every((m) => S.src.rim_registrations.some((r: Any) => r.market === m && !r.meta.superseded && (r.change_status || {})["CO-1042"] === "cleared")), action: "clearanceS10" },
  { id: "ack", title: "Acknowledge each label difference, one at a time", why: "Human review of every before/after change. There is no 'approve all': each click acknowledges a single difference.", page: "/review", done: (S) => { const p = E.reviewPack(S); return p.diffs.length > 0 && p.diffs.every((d: Any) => d.acknowledged); }, action: "ackNext" },
  { id: "s6", title: "Record the seeded test-label result", why: "S6: 'Cathter' is planted for the human reviewer. No automated check claims to catch it.", page: "/review", scenario: "S6", done: (S) => !!S.seeded, action: "seeded", arg: "caught" },
  { id: "signRA", title: "Simulated RA approval of the check run", why: "Simulated e-signature, tied to the latest check run. Not a validated signature.", page: "/review", done: (S) => S.log.some((l: Any) => l.role === "ra_approver" && l.action.startsWith("SIMULATED")), action: "sign", arg: "ra_approver" },
  { id: "signQA", title: "Simulated QA approval of the check run", why: "Both RA and QA are needed before release.", page: "/review", done: (S) => S.log.some((l: Any) => l.role === "qa_approver" && l.action.startsWith("SIMULATED")), action: "sign", arg: "qa_approver" },
  { id: "s8", title: "S8: PLM storage attribute changes after checks", why: "S8: ATT-STORAGE rev C → D arrives after verification. The release gate re-checks and blocks.", page: "/release", scenario: "S8", stretch: true, done: (S) => logHas(S, (a) => a.startsWith("PLM attribute revised")), action: "plmBumpS8" },
  { id: "s8checks", title: "S8: re-run checks on the changed inputs", why: "The previous run no longer covers current source revisions.", page: "/verification", scenario: "S8", stretch: true, done: (S) => { const i = lastIdx(S, (a) => a.startsWith("PLM attribute revised")); return i >= 0 && lastIdx(S, (a) => a === "Stage 4 checks run") > i; }, action: "runChecks" },
  { id: "s8ra", title: "S8: RA re-approves the new check run", why: "Approval covered the old run, so it must be given again.", page: "/review", scenario: "S8", stretch: true, done: (S) => { const r = E.lastRun(S); return logHas(S, (a) => a.startsWith("PLM attribute revised")) && !!(S.approval && r && S.approval.runId === r.id && S.approval.signatures.some((g: Any) => g.role === "ra_approver")); }, action: "sign", arg: "ra_approver" },
  { id: "s8qa", title: "S8: QA re-approves the new check run", why: "Both signatures again, on the new run.", page: "/review", scenario: "S8", stretch: true, done: (S) => { const r = E.lastRun(S); return logHas(S, (a) => a.startsWith("PLM attribute revised")) && !!(S.approval && r && S.approval.runId === r.id && S.approval.confirmedAt); }, action: "sign", arg: "qa_approver" },
  { id: "relEU", title: "Release EU (gate re-checks at release)", why: "Only a release-ready market can be released.", page: "/release", done: (S) => !!S.releases.EU, action: "release", arg: "EU" },
  { id: "relUS", title: "Release US (gate re-checks at release)", why: "Each market has its own gate.", page: "/release", done: (S) => !!S.releases.US, action: "release", arg: "US" },
];

export const SCENARIOS = [
  { id: "S1", title: "Main change: EO → gamma", what: "CO-1042 changes ATT-STMETHOD from ethylene oxide to gamma irradiation. Affected items show their dependency path.", page: "/impact" },
  { id: "S2", title: "Unlinked IFU residue warning", what: "IFU-RESIDUE has no validated mapping to the sterilisation method: Cannot determine. The T2 suggestion, ranked live by the on-device model, needs reviewer acceptance AND data-owner approval.", page: "/review" },
  { id: "S3", title: "Hard-coded old symbol", what: "TPL-CARTON-US rev 4 hard-codes 5.2.3. CHK-STSYM fails: expected 5.2.4, found 5.2.3. Apply rev 5 and re-run.", page: "/verification" },
  { id: "S4", title: "Stale EU registration", what: "RIM-EU-LL100 was retrieved 47 days before the demo clock; policy is 30 days. EU is blocked until a valid re-import.", page: "/release" },
  { id: "S5", title: "Shipper symbol not in inventory", what: "TPL-SHIPPER renders SHP-KEEPDRY, which inventory rev 1 does not list: Cannot determine, never assumed unaffected.", page: "/impact" },
  { id: "S6", title: "Misspelt test label", what: "A seeded copy of the US pouch label reads 'LL-100 Cathter Kit'. This tests the human reviewer; no check compares spelling.", page: "/review" },
  { id: "S7", title: "New UDI-DI question", what: "A high-risk attribute changed, so the app asks RA whether a new UDI-DI or database update is needed. It never decides.", page: "/review" },
  { id: "S8", title: "PLM change after checks", what: "ATT-STORAGE moves from rev C to D after verification. The release-time re-check lists the stale inputs and blocks.", page: "/release" },
  { id: "S9", title: "Artwork-only layout change", what: "The artwork agency narrows the EU pouch sterilisation box. No text record changes, so the data comparison sees nothing; the artwork check finds that the German and English gamma wording would be cut off.", page: "/labels" },
  { id: "S10", title: "Change not yet cleared", what: "RIM shows CO-1042 as pending RA assessment in both markets. The gate blocks each market until its RIM record says cleared, even if every label check and approval is done.", page: "/release" },
];
