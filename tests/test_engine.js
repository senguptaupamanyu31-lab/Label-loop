// Unit tests on a separate mini data set (NOT the demo data), so the answer key stays independent.
const E = require("../app/src/engine/engine.js");
const assert = require("assert");
let passed = 0, failed = 0;
function test(name, fn) { try { fn(); passed++; console.log("ok   " + name); } catch (e) { failed++; console.log("FAIL " + name + "\n     " + e.message); } }

const T = "2027-03-01T08:00:00Z";
const M = (sys, id, rev = "1", extra = {}) => Object.assign({ source_system: sys, record_id: id, revision: rev, approval_state: "approved", retrieved_at: T, effective_from: "2027-01-01", effective_to: null, superseded: false }, extra);
const P = { labeling_lead: "Lead X", labeling_specialist: "Spec Y", ra_approver: "RA Z", qa_approver: "QA W", data_steward: "Stew V", data_owner_dependencies: "Owner U" };
const attr = (a, v, rev = "A", extra) => ({ attribute: a, name: a, value: v, meta: M("PLM", "TD-1/" + a, rev, extra) });
const el = (id, item, binding, derived = []) => ({ element: id, item, kind: "x", binding, derived_from: derived, meta: M("Labeling", id) });
const HR = ["ATT-STERILE", "ATT-STMETHOD", "ATT-SINGLEUSE", "ATT-RX"];

function mini() {
  const elements = [
    el("A-ST", "T-A", { type: "symbol_attr", attribute: "ATT-STMETHOD" }),
    el("A-TXT", "T-A", { type: "block_by_attr", prefix: "CB-S-", attribute: "ATT-STMETHOD" }),
    el("A-NAME", "T-A", { type: "attr", attribute: "ATT-NAME" }),
    el("A-EXP", "T-A", { type: "production", symbol: "USE_BY", field: "use_by", date_format: "YYYY-MM-DD" }),
    el("A-AR", "T-A", { type: "symbol_static", symbol: "EU_REP", attribute: "ATT-AR" }),
    el("A-MD", "T-A", { type: "symbol_static", symbol: "MD" }),
    el("A-UDI", "T-A", { type: "udi", packaging_level: "PK-1" }),
    el("D-NAME", "T-D", { type: "attr", attribute: "ATT-NAME" }),
    el("D-TEMP", "T-D", { type: "symbol_static", symbol: "TEMP", attribute: "ATT-STORAGE" }),
    el("D-EXTRA", "T-D", { type: "symbol_static", symbol: "TEMP" }),
    el("A-STOR", "T-A", { type: "symbol_static", symbol: "TEMP" }),
    el("C-NAME", "T-C", { type: "attr", attribute: "ATT-NAME" }),
  ];
  const slots = { "T-A": ["A-ST", "A-TXT", "A-NAME", "A-EXP", "A-AR", "A-MD", "A-UDI", "A-STOR"], "T-D": ["D-NAME", "D-TEMP"], "T-C": ["C-NAME"] };
  const items = [
    { item: "T-A", name: "A", type: "label", template: "TP-A", template_markets: ["EU"], packaging_level: "PK-1", languages: ["EN", "DE", "FR"], meta: M("Labeling", "T-A") },
    { item: "T-D", name: "D", type: "label", template: "TP-D", template_markets: ["US"], packaging_level: "PK-2", languages: ["EN"], meta: M("Labeling", "T-D") },
    { item: "T-C", name: "C", type: "label", template: "TP-C", template_markets: ["EU", "US"], packaging_level: "PK-3", languages: ["EN"], meta: M("Labeling", "T-C") },
  ];
  const val = [];
  for (const e of elements) for (const a of HR) {
    const linked = a === "ATT-STMETHOD" && ["A-ST", "A-TXT"].includes(e.element);
    val.push({ element: e.element, attribute: a, status: linked ? "validated_linked" : "validated_unlinked", meta: M("Labeling", `VAL/${e.element}/${a}`) });
  }
  const tr = [];
  for (const L of ["EN", "DE", "FR"]) for (const b of ["CB-S-eo", "CB-S-gamma"]) tr.push({ content_block: b, language: L, text: `${b} ${L}`, meta: M("Translation", `${b}/${L}`) });
  return {
    demo_config: { demo_clock: "2027-03-01T10:00:00Z", company: { name: "Test Co", country: "US" }, markets: ["EU", "US"], people: P, high_risk_attributes: { attributes: HR, meta: M("RA", "HR") } },
    plm_change_orders: [{ id: "CO-T", attribute_changes: [{ attribute: "ATT-STMETHOD", from_value: "eo", to_value: "gamma", from_revision: "B", to_revision: "C" }], meta: M("PLM", "CO-T") }],
    plm_items: [{ item: "TD-1", attributes: [attr("ATT-STMETHOD", "eo", "B", { effective_to: "2027-02-28", superseded: true }), attr("ATT-STMETHOD", "gamma", "C"), attr("ATT-NAME", "Test Device"),
      attr("ATT-STERILE", "yes"), attr("ATT-RX", "yes"), attr("ATT-STORAGE", "Store below 30 C", "C"), attr("ATT-AR", "AR GmbH, Berlin")] }],
    plm_packaging: [{ level: "PK-1", sterile_barrier: true, meta: M("PLM", "PK-1") }, { level: "PK-2", sterile_barrier: false, meta: M("PLM", "PK-2") }, { level: "PK-3", sterile_barrier: false, meta: M("PLM", "PK-3") }],
    erp_skus: [{ sku: "S-1", packaging_levels: ["PK-1", "PK-2"], sold_in: ["EU", "US"], meta: M("ERP", "S-1") }, { sku: "S-3", packaging_levels: ["PK-3"], sold_in: ["EU"], meta: M("ERP", "S-3") }],
    rim_registrations: [{ market: "EU", change_status: { "CO-T": "cleared" }, meta: M("RIM", "RIM-EU-T", "R1") }, { market: "US", change_status: { "CO-T": "cleared" }, meta: M("RIM", "RIM-US-T", "R1") }],
    eqms_changes: [], labeling_items: items,
    templates: items.map((i) => ({ template: i.template, item: i.item, slots: [...slots[i.item]], overrides: {}, meta: M("Labeling", i.template, "1") })),
    content_inventories: items.map((i) => ({ item: i.item, expected_elements: slots[i.item], meta: M("Labeling", "INV-" + i.item) })),
    content_elements: elements,
    content_blocks: ["CB-S-eo", "CB-S-gamma"].map((b) => ({ content_block: b, meta: M("Labeling", b) })),
    translations: tr,
    udi_master: [{ packaging_level: "PK-1", di: "00614141999996", meta: M("UDI", "DI-1") }],
    dependency_links: [{ link: "L1", from: "ATT-STMETHOD", to_element: "A-ST", meta: M("Labeling", "L1") }, { link: "L2", from: "ATT-STMETHOD", to_element: "A-TXT", meta: M("Labeling", "L2") },
      { link: "L3", from: "ATT-STORAGE", to_element: "D-TEMP", meta: M("Labeling", "L3") }, { link: "L4", from: "ATT-STORAGE", to_element: "A-STOR", meta: M("Labeling", "L4") }],
    mapping_validations: val,
    symbol_map: { sterility_by_method: { eo: { clause: "5.2.3", title: "EO", short: "STERILE EO" }, gamma: { clause: "5.2.4", title: "Irr", short: "STERILE R" } },
      static: { EU_REP: { clause: "5.1.2", title: "EU REP" }, MD: { clause: "5.7.7", title: "MD" }, TEMP: { clause: "5.3.7", title: "Temp" }, USE_BY: { clause: "5.1.4", title: "Use by" } }, meta: M("RA", "SM", "1") },
    requirement_library: { rules: [
      { rule: "R-1", jurisdiction: ["EU", "US"], applies_to: { element_binding: "symbol_attr:ATT-STMETHOD" }, check: "CHK-STSYM", high_risk: true, prototype_scope: "full check", meta: M("RA", "R-1") },
      { rule: "R-2", jurisdiction: ["EU"], applies_to: { packaging: "sterile_barrier", item_type: "label" }, check: "CHK-EU-METHOD", high_risk: true, prototype_scope: "full check", meta: M("RA", "R-2") },
      { rule: "R-3", jurisdiction: ["EU", "US"], applies_to: { element_binding: "udi" }, check: "CHK-UDI", high_risk: true, prototype_scope: "full check", meta: M("RA", "R-3") }],
      udi_trigger_rules: [{ rule: "U-EU", jurisdiction: "EU", listed_trigger_attributes: ["ATT-STERILE"] }, { rule: "U-US", jurisdiction: "US", listed_trigger_attributes: [] }] },
    freshness_policy: { max_age_days: { PLM: 1, ERP: 7, RIM: 30, Labeling: 1, Translation: 7, UDI: 7, RA: 30 }, meta: M("RA", "FP") },
    keyword_baseline: { "ATT-STMETHOD": ["sterilant"], meta: M("RA", "KW") },
    production_sample: { lot: "L1", use_by: "2030-01-31" },
    t2_illustrative_output: { _label: "ILLUSTRATIVE", attribute: "ATT-STMETHOD", suggestions: [] },
  };
}
const row = (s, item, m) => E.impact(s).find((r) => r.item === item && r.market === m);

test("sha256 known vector", () => assert.strictEqual(E.util.sha256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"));
test("GTIN check digit", () => { assert.ok(E.util.gtinCheckDigitOk("00614141999996")); assert.ok(!E.util.gtinCheckDigitOk("00614141999995")); });

test("applicability: applicable, not applicable, conflict", () => {
  const s = E.createState(mini());
  assert.strictEqual(row(s, "T-A", "EU").applicability.status, "applicable");
  assert.strictEqual(row(s, "T-A", "US").applicability.status, "not_applicable");
  assert.strictEqual(row(s, "T-A", "US").outcome, null);
  assert.strictEqual(row(s, "T-C", "US").applicability.status, "conflict");
  assert.strictEqual(row(s, "T-C", "US").outcome, "cannot_determine");
});

test("applicability not established -> applicable + cannot determine", () => {
  const b = mini(); b.erp_skus = b.erp_skus.filter((x) => x.sku !== "S-3");
  const r = row(E.createState(b), "T-C", "EU");
  assert.strictEqual(r.applicability.established, false); assert.strictEqual(r.outcome, "cannot_determine");
});

test("impact: affected with path; unaffected with proof", () => {
  const s = E.createState(mini());
  const a = row(s, "T-A", "EU");
  assert.strictEqual(a.outcome, "affected"); assert.deepStrictEqual(a.affected.map((x) => x.element), ["A-ST", "A-TXT"]);
  assert.ok(a.path.startsWith("ATT-STMETHOD > A-ST + A-TXT > T-A > PK-1 > S-1 > EU"));
  const d = row(s, "T-D", "US"); assert.strictEqual(d.outcome, "unaffected"); assert.ok(/2 of 2/.test(d.proof));
});

test("unvalidated high-risk mapping -> cannot determine, never unaffected", () => {
  const b = mini(); b.mapping_validations = b.mapping_validations.filter((v) => !(v.element === "D-NAME" && v.attribute === "ATT-STMETHOD"));
  const d = row(E.createState(b), "T-D", "US"); assert.strictEqual(d.outcome, "cannot_determine");
});

test("rendered element not in inventory -> cannot determine (completeness)", () => {
  const b = mini(); b.templates.find((t) => t.item === "T-D").slots.push("D-EXTRA");
  const d = row(E.createState(b), "T-D", "US"); assert.strictEqual(d.outcome, "cannot_determine"); assert.ok(d.reasons.join().includes("D-EXTRA"));
});

test("fail closed: unapproved link record is rejected and blocks the gate", () => {
  const b = mini(); b.dependency_links[0].meta.approval_state = "draft"; delete b.dependency_links[1].meta.retrieved_at;
  const s = E.createState(b);
  assert.strictEqual(E.loadView(s).rejected.length, 2);
  assert.ok(row(s, "T-A", "EU").undetermined.some((u) => u.element === "A-ST"));
  assert.ok(E.gate(s, "EU").conditions.some((c) => c.type === "metadata"));
});

test("freshness: stale record blocks its market only; re-import rules", () => {
  const b = mini(); b.rim_registrations[0].meta.retrieved_at = "2027-01-01T00:00:00Z";
  const s = E.createState(b);
  assert.ok(E.gate(s, "EU").conditions.some((c) => c.type === "freshness"));
  assert.ok(!E.gate(s, "US").conditions.some((c) => c.type === "freshness"));
  const bad = { market: "EU", meta: M("RIM", "RIM-EU-T", "R1", { retrieved_at: "2027-03-01T10:30:00Z" }) };
  assert.strictEqual(E.reimport(s, "Stew V", [bad])[0].accepted, false);
  const unapproved = { market: "EU", meta: M("RIM", "RIM-EU-T", "R2", { retrieved_at: "2027-03-01T10:30:00Z", approval_state: "draft" }) };
  assert.strictEqual(E.reimport(s, "Stew V", [unapproved])[0].accepted, false);
  const good = { market: "EU", meta: M("RIM", "RIM-EU-T", "R2", { retrieved_at: "2027-03-01T10:30:00Z" }) };
  assert.strictEqual(E.reimport(s, "Stew V", [good])[0].accepted, true);
  assert.ok(!E.gate(s, "EU").conditions.some((c) => c.type === "freshness"));
});

test("checks: pass, hard-coded symbol fails with expected vs found, N/A with reason", () => {
  const b = mini(); const s = E.createState(b);
  const res = E.evaluateChecks(s).results;
  assert.strictEqual(res.find((r) => r.item === "T-A" && r.check === "CHK-STSYM").status, "PASS");
  assert.strictEqual(res.find((r) => r.item === "T-A" && r.check === "CHK-EU-METHOD").status, "PASS");
  assert.strictEqual(res.find((r) => r.item === "T-A" && r.check === "CHK-UDI").status, "PASS");
  b.templates[0].overrides = { "A-ST": { type: "literal_symbol", clause: "5.2.3" } };
  const r2 = E.evaluateChecks(E.createState(b)).results.find((r) => r.item === "T-A" && r.check === "CHK-STSYM");
  assert.strictEqual(r2.status, "FAIL"); assert.ok(/Expected 5.2.4 found 5.2.3/.test(r2.detail));
});

test("checks: wrong UDI check digit fails", () => {
  const b = mini(); b.udi_master[0].di = "00614141999995";
  const r = E.evaluateChecks(E.createState(b)).results.find((x) => x.check === "CHK-UDI");
  assert.strictEqual(r.status, "FAIL"); assert.ok(/check digit/.test(r.detail));
});

test("missing translation fails the EU method statement", () => {
  const b = mini(); b.translations = b.translations.filter((t) => !(t.content_block === "CB-S-gamma" && t.language === "FR"));
  const r = E.evaluateChecks(E.createState(b)).results.find((x) => x.check === "CHK-EU-METHOD");
  assert.strictEqual(r.status, "FAIL"); assert.ok(/FR/.test(r.detail));
});

test("T2: reject needs a reason; acceptance alone changes nothing; owner approval recomputes", () => {
  const b = mini(); b.mapping_validations = b.mapping_validations.filter((v) => !(v.element === "D-NAME" && v.attribute === "ATT-STMETHOD"));
  b.t2_illustrative_output.suggestions = [{ element: "D-NAME", item: "T-D", proposed_link: { from: "ATT-STMETHOD", to_element: "D-NAME" } }];
  const s = E.createState(b);
  assert.ok(E.t2View(s)[0].retrieved.some((r) => r.element === "D-NAME"));
  assert.strictEqual(E.t2View(s)[0].ai.live, false);
  assert.throws(() => E.t2ReviewerDecision(s, "Lead X", "D-NAME", "reject", ""));
  assert.throws(() => E.t2ReviewerDecision(s, "Spec Y", "D-NAME", "accept"));
  E.t2ReviewerDecision(s, "Lead X", "D-NAME", "accept");
  assert.strictEqual(row(s, "T-D", "US").outcome, "cannot_determine");
  assert.throws(() => E.t2DataOwnerApprove(s, "Lead X", {}));
  E.t2DataOwnerApprove(s, "Owner U", { new_link: { from: "ATT-STMETHOD", to_element: "D-NAME" }, validation_status: "validated_linked", meta: M("Labeling", "LNK-N", "1", { retrieved_at: "2027-03-01T10:20:00Z" }) });
  assert.strictEqual(row(s, "T-D", "US").outcome, "affected");
});

test("RA: question raised, not concluded; decision closes it and creates reminder", () => {
  const s = E.createState(mini());
  const q = E.raQuestions(s); assert.strictEqual(q.length, 2); assert.ok(q.every((x) => x.status === "open"));
  assert.throws(() => E.recordRaDecision(s, "QA W", "EU", { decision: "x", rationale: "y" }));
  assert.throws(() => E.recordRaDecision(s, "RA Z", "EU", { decision: "x" }));
  E.recordRaDecision(s, "RA Z", "EU", { decision: "No new UDI-DI", rationale: "r", reminder: "verify" });
  assert.strictEqual(E.raQuestions(s).find((x) => x.market === "EU").status, "decided");
  assert.strictEqual(s.reminders.length, 1);
});

function happyPath() {
  const b = mini(); b.templates = b.templates.filter((t) => t.item !== "T-C"); b.labeling_items = b.labeling_items.filter((i) => i.item !== "T-C");
  b.content_inventories = b.content_inventories.filter((i) => i.item !== "T-C");
  b.fixture_S6_seeded_label = { _label: "SEEDED", test_id: "SEED-T", based_on: "T-D", deliberate_error: { element: "D-NAME", shown_text: "Tset" } };
  const s = E.createState(b);
  E.confirmIntake(s, "Lead X");
  for (const m of ["EU", "US"]) E.recordRaDecision(s, "RA Z", m, { decision: "No new DI", rationale: "r" });
  E.runChecks(s, "Spec Y");
  return s;
}

test("approval needs a complete review pack; gate needs both simulated signatures", () => {
  const s = happyPath();
  assert.throws(() => E.simulatedSign(s, "RA Z", "ra_approver"));
  const pack = E.reviewPack(s);
  assert.ok(pack.diffs.length >= 2 && pack.diffs[0].before !== pack.diffs[0].after);
  for (const d of pack.diffs) E.acknowledge(s, "Spec Y", d.id);
  E.recordSeededResult(s, "Lead X", "caught");
  E.simulatedSign(s, "RA Z", "ra_approver");
  assert.strictEqual(E.gate(s, "EU").status, "BLOCKED");
  E.simulatedSign(s, "QA W", "qa_approver");
  assert.strictEqual(E.gate(s, "EU").status, "RELEASABLE");
  E.release(s, "QA W", "EU");
  assert.strictEqual(E.gate(s, "EU").status, "RELEASED");
});

test("release-time re-check: revision bump after checks blocks and lists items; re-run + re-approval clears", () => {
  const s = happyPath();
  for (const d of E.reviewPack(s).diffs) E.acknowledge(s, "Spec Y", d.id);
  E.recordSeededResult(s, "Lead X", "missed");
  E.simulatedSign(s, "RA Z", "ra_approver"); E.simulatedSign(s, "QA W", "qa_approver");
  E.applyPlmRevision(s, "PLM", { attribute: "ATT-STORAGE", new_value: "Store below 25 C", meta: M("PLM", "TD-1/ATT-STORAGE", "D", { retrieved_at: "2027-03-01T11:00:00Z", effective_from: "2027-03-01" }) });
  const g = E.gate(s, "US"); assert.strictEqual(g.status, "BLOCKED");
  const rc = g.conditions.find((c) => c.type === "recheck"); assert.ok(rc && /T-D/.test(rc.text));
  const rcEU = E.gate(s, "EU").conditions.find((c) => c.type === "recheck");
  assert.ok(rcEU && /T-A/.test(rcEU.text), "linked-but-not-rendered input (A-STOR <- ATT-STORAGE) must trigger re-check");
  E.runChecks(s, "Spec Y");
  assert.ok(E.gate(s, "US").conditions.some((c) => c.type === "approval" && /re-approval/.test(c.text)));
});

test("check failure blocks only its market", () => {
  const b = mini(); b.templates[0].overrides = { "A-ST": { type: "literal_symbol", clause: "5.2.3" } };
  const s = E.createState(b); E.runChecks(s, "Spec Y");
  assert.ok(E.gate(s, "EU").conditions.some((c) => c.type === "checks"));
  assert.ok(!E.gate(s, "US").conditions.some((c) => c.type === "checks"));
});

test("manifest: hashes change when an input changes; T2 marked not live", () => {
  const s1 = E.createState(mini()); const b = mini(); b.translations[0].text = "changed"; const s2 = E.createState(b);
  const h = (s) => E.manifest(s).input_hashes.find((x) => x.file === "translations.json").sha256;
  assert.notStrictEqual(h(s1), h(s2));
  assert.strictEqual(E.manifest(s1).input_hashes.find((x) => x.file === "udi_master.json").sha256, E.manifest(s2).input_hashes.find((x) => x.file === "udi_master.json").sha256);
  assert.strictEqual(E.manifest(s1).t2.ran_live, false);
});

test("steward inventory update: needs verification; validation travels as its own record", () => {
  const b = mini(); b.templates.find((t) => t.item === "T-D").slots.push("D-EXTRA");
  b.mapping_validations = b.mapping_validations.filter((v) => !(v.element === "D-EXTRA" && v.attribute === "ATT-STMETHOD"));
  const s = E.createState(b);
  const fx = { item: "T-D", add_element: "D-EXTRA", steward_verification: { approved_source: "x", owner: "Owner U", applicability: "US", dependency_status: { "ATT-STMETHOD": "validated_unlinked" }, verified_by: "Stew V", reviewed_by: "RA Z" },
    mapping_validation_records: [{ element: "D-EXTRA", attribute: "ATT-STMETHOD", status: "validated_unlinked", meta: M("Labeling", "VAL/D-EXTRA/ATT-STMETHOD", "1", { retrieved_at: "2027-03-01T10:10:00Z" }) }],
    meta: M("Labeling", "INV-T-D", "2", { retrieved_at: "2027-03-01T10:10:00Z" }) };
  assert.throws(() => E.stewardInventoryUpdate(s, "Lead X", fx));
  const noRec = Object.assign({}, fx, { mapping_validation_records: [] });
  E.stewardInventoryUpdate(E.createState(b), "Stew V", noRec);
  const s2 = E.createState(b); E.stewardInventoryUpdate(s2, "Stew V", noRec);
  assert.strictEqual(row(s2, "T-D", "US").outcome, "cannot_determine");
  E.stewardInventoryUpdate(s, "Stew V", fx);
  assert.strictEqual(row(s, "T-D", "US").outcome, "unaffected");
});

test("readiness: BLOCKED until review done; READY FOR HUMAN APPROVAL; APPROVAL PENDING; RELEASE-READY; RELEASED", () => {
  const s = happyPath();
  const r0 = E.readiness(s, "EU");
  assert.strictEqual(r0.label, "BLOCKED");
  assert.ok(r0.blocking.some((c) => c.type === "review"));
  for (const d of E.reviewPack(s).diffs) E.acknowledge(s, "Spec Y", d.id);
  E.recordSeededResult(s, "Lead X", "caught");
  assert.strictEqual(E.readiness(s, "EU").label, "READY FOR HUMAN APPROVAL");
  E.simulatedSign(s, "RA Z", "ra_approver");
  assert.strictEqual(E.readiness(s, "EU").label, "APPROVAL PENDING");
  E.simulatedSign(s, "QA W", "qa_approver");
  assert.strictEqual(E.readiness(s, "EU").label, "RELEASE-READY");
  E.release(s, "QA W", "EU");
  assert.strictEqual(E.readiness(s, "EU").label, "RELEASED");
  assert.strictEqual(E.readiness(s, "US").label, "RELEASE-READY");
});

function signedAndReviewed() {
  const s = happyPath();
  for (const d of E.reviewPack(s).diffs) E.acknowledge(s, "Spec Y", d.id);
  E.recordSeededResult(s, "Lead X", "caught");
  E.simulatedSign(s, "RA Z", "ra_approver");
  E.simulatedSign(s, "QA W", "qa_approver");
  assert.strictEqual(E.gate(s, "EU").status, "RELEASABLE");
  return s;
}

test("release() rejects an unacknowledged label difference even with every other gate condition clear", () => {
  const s = signedAndReviewed();
  const id = E.reviewPack(s).diffs[0].id;
  delete s.acks[id]; // a difference that is no longer acknowledged after approval
  const g = E.gate(s, "EU");
  assert.strictEqual(g.status, "BLOCKED");
  assert.deepStrictEqual(g.conditions.map((c) => c.type), ["review"]);
  assert.throws(() => E.release(s, "QA W", "EU"), /not acknowledged/);
  assert.strictEqual(E.readiness(s, "EU").label, "BLOCKED");
  assert.ok(!s.releases.EU);
});

test("release() rejects a missing seeded-label result even with every other gate condition clear", () => {
  const s = signedAndReviewed();
  s.seeded = null;
  assert.deepStrictEqual(E.gate(s, "US").conditions.map((c) => c.type), ["review"]);
  assert.throws(() => E.release(s, "QA W", "US"), /seeded test-label result not recorded/);
  assert.ok(!s.releases.US);
});

test("release() still requires the QA role, both signatures and the latest check run", () => {
  const s = signedAndReviewed();
  assert.throws(() => E.release(s, "RA Z", "EU"));
  E.runChecks(s, "Spec Y"); // new run: old approval no longer covers it
  assert.throws(() => E.release(s, "QA W", "EU"), /re-approval needed/);
  E.simulatedSign(s, "RA Z", "ra_approver");
  assert.throws(() => E.release(s, "QA W", "EU"), /Approval not confirmed/);
  E.simulatedSign(s, "QA W", "qa_approver");
  assert.strictEqual(E.release(s, "QA W", "EU").by, "QA W");
});

test("acknowledge(): one existing, unacknowledged difference at a time, bound to the content seen", () => {
  const s = happyPath();
  const diffs = E.reviewPack(s).diffs;
  assert.throws(() => E.acknowledge(s, "Spec Y", diffs.map((d) => d.id)), /one difference at a time/);
  assert.throws(() => E.acknowledge(s, "Spec Y", "NOPE|EU|X"), /No current label difference/);
  assert.throws(() => E.acknowledge(s, "RA Z", diffs[0].id), /Only labeling reviewers/);
  E.acknowledge(s, "Spec Y", diffs[0].id);
  assert.throws(() => E.acknowledge(s, "Spec Y", diffs[0].id), /already acknowledged/);
  assert.strictEqual(s.acks[diffs[0].id].after, diffs[0].after);
  s.acks[diffs[0].id].after = "content the reviewer saw earlier"; // content changed after acknowledgement
  const d0 = E.reviewPack(s).diffs.find((d) => d.id === diffs[0].id);
  assert.strictEqual(d0.acknowledged, null);
  assert.ok(d0.stale_ack);
  assert.strictEqual(E.reviewPack(s).complete, false);
});

// ---- R-GL-03 translation consistency (uses a deep copy of the demo bundle with deliberately broken translations)
function demoWith(mutate) {
  const b = JSON.parse(JSON.stringify(require("../data/LabelLoop_synthetic_data_bundle.json")));
  mutate(b);
  const s = E.createState(b); const P = b.demo_config.people;
  E.confirmIntake(s, P.labeling_lead); E.runChecks(s, P.labeling_specialist);
  return E.lastRun(s).results.filter((r) => r.check === "CHK-TRANS-CONSIST");
}
const setText = (b, block, lang, text) => { b.translations.find((t) => t.content_block === block && t.language === lang).text = text; };

test("translation check: passes on the approved demo translations; English-only items not applicable", () => {
  const r = demoWith(() => {});
  assert.ok(r.filter((x) => x.status === "PASS").length >= 3);
  assert.ok(!r.some((x) => x.status === "FAIL"));
  assert.match(r.find((x) => x.item === "LBL-POUCH-US").detail, /Single-language/);
});

test("translation check: a changed number or unit in one language fails", () => {
  const r = demoWith((b) => setText(b, "CB-IFU-STORAGE", "FR", "Conserver entre 5 °C et 25 °C. Conserver au sec."));
  const ifu = r.find((x) => x.item === "IFU-LL100" && x.market === "EU");
  assert.strictEqual(ifu.status, "FAIL");
  assert.match(ifu.detail, /IFU-STORAGE\/FR: numbers\/units \[25 °C, 5 °C\] differ from EN \[30 °C, 5 °C\]/);
});

test("translation check: a missing warning term fails; German compounds are accepted", () => {
  const r = demoWith((b) => setText(b, "CB-IFU-SU", "DE", "Nur zum Einmalgebrauch."));
  const ifu = r.find((x) => x.item === "IFU-LL100" && x.market === "EU");
  assert.strictEqual(ifu.status, "FAIL");
  assert.match(ifu.detail, /IFU-SU\/DE: 'Do not reuse' \(T-NOREUSE\) should read 'Nicht wiederverwenden'/);
  assert.ok(!/IFU-RESIDUE/.test(ifu.detail)); // "Sterilisationsmittelrückständen" contains the DE term
  assert.ok(E.util.hasTerm("Sterilisationsmittelrückständen", "Rückständen", "DE"));
  assert.ok(!E.util.hasTerm("Sterilisationsmittelrückständen", "Rückständen", "FR"));
});

test("translation check: fails closed when the termbase is unavailable", () => {
  const r = demoWith((b) => { delete b.termbase.meta.approval_state; });
  assert.ok(r.filter((x) => x.status !== "NA").every((x) => x.status === "FAIL" && /termbase not available/.test(x.detail)));
});

// ---- typed change request (rules-based parse; a released CO must match; labeling lead confirms)
function demoState() { const b = JSON.parse(JSON.stringify(require("../data/LabelLoop_synthetic_data_bundle.json"))); return { s: E.createState(b), P: b.demo_config.people }; }

test("typed request: plain English proposes the structured change and matches released CO-1042", () => {
  const { s } = demoState();
  for (const t of ["Switch the LL-100 catheter kit from EO sterilisation to gamma irradiation", "LL-100: replace ethylene oxide with gamma", "Move the LL100 kit to gamma radiation sterilization, currently EtO"]) {
    const p = E.parseChangeRequest(s, t);
    assert.strictEqual(p.status, "match", t);
    assert.deepStrictEqual(p.changes.map((c) => [c.attribute, c.from_value, c.to_value]), [["ATT-STMETHOD", "ethylene_oxide", "gamma_irradiation"]]);
    assert.strictEqual(p.matched_change_order.id, "CO-1042");
  }
  assert.ok(s.log.length === 0, "parsing alone records nothing");
});

test("typed request: wrong direction, unknown product or vague value is not confirmable", () => {
  const { s, P } = demoState();
  assert.strictEqual(E.parseChangeRequest(s, "LL-100 sterilisation: gamma -> ethylene oxide").status, "no_match");
  assert.strictEqual(E.parseChangeRequest(s, "Update the IFU font").status, "no_match");
  const vague = E.parseChangeRequest(s, "Change sterilization of LL-100 to gamma, and the storage temperature");
  assert.strictEqual(vague.status, "needs_clarification");
  assert.throws(() => E.confirmTypedIntake(s, P.labeling_lead, "Update the IFU font"), /Cannot confirm/);
  assert.throws(() => E.confirmTypedIntake(s, P.labeling_lead, vague.text), /Cannot confirm/);
  assert.ok(!s.intake);
});

test("typed request: only the labeling lead confirms; engine re-parses and starts intake on the PLM record", () => {
  const { s, P } = demoState();
  const t = "Switch the LL-100 catheter kit from EO sterilisation to gamma irradiation";
  assert.throws(() => E.confirmTypedIntake(s, P.ra_approver, t));
  E.confirmTypedIntake(s, P.labeling_lead, t);
  assert.strictEqual(s.intake.change_order, "CO-1042");
  assert.strictEqual(s.intake.request.text, t);
  assert.ok(s.log.some((l) => l.action === "Typed change request confirmed"));
  assert.ok(s.log.some((l) => l.action === "Change intake confirmed"));
});

// ---- 3 Dec 2026: regulatory clearance gate (S10), segregation of duties, live ranker
const demo = () => { const b = JSON.parse(JSON.stringify(require("../data/LabelLoop_synthetic_data_bundle.json"))); return { s: E.createState(b), b, P: b.demo_config.people }; };
function demoReady(o) {
  const { s, P } = o, fx = s.src;
  E.confirmIntake(s, P.labeling_lead);
  E.reimport(s, P.data_steward, fx.fixture_S4_rim_reimport);
  E.stewardInventoryUpdate(s, P.data_steward, fx.fixture_S5_inventory_update);
  E.t2ReviewerDecision(s, P.labeling_lead, fx.fixture_S2_decisions.reviewer_acceptance.element, "accept", "relevant");
  E.t2DataOwnerApprove(s, P.data_owner_dependencies, fx.fixture_S2_decisions.data_owner_approval);
  E.applyTemplateRevision(s, P.labeling_specialist, fx.fixture_S3_template_fix);
  for (const [m, d] of Object.entries(fx.fixture_S7_ra_decision.decisions)) E.recordRaDecision(s, P.ra_approver, m, d);
  E.runChecks(s, P.labeling_specialist);
  for (const d of E.reviewPack(s).diffs) E.acknowledge(s, P.labeling_lead, d.id);
  E.recordSeededResult(s, P.labeling_lead, "caught");
}
test("S10: a change not cleared in RIM blocks release in each market even with every approval given", () => {
  const o = demo(); demoReady(o); const { s, P } = o;
  E.simulatedSign(s, P.ra_approver, "ra_approver"); E.simulatedSign(s, P.qa_approver, "qa_approver");
  for (const m of ["EU", "US"]) {
    const c = E.gate(s, m).conditions;
    assert.deepStrictEqual(c.map((x) => x.type), ["clearance"], m + ": " + c.map((x) => x.text).join(" | "));
    assert.match(c[0].text, /pending RA assessment/);
    assert.strictEqual(E.readiness(s, m).label, "BLOCKED");
    assert.throws(() => E.release(s, P.qa_approver, m), /BLOCKED/);
  }
  E.reimport(s, P.data_steward, [s.src.fixture_S10_rim_clearance.records[0]]); // EU only
  assert.strictEqual(E.readiness(s, "EU").label, "RELEASE-READY");
  assert.strictEqual(E.readiness(s, "US").label, "BLOCKED");
  E.reimport(s, P.data_steward, [s.src.fixture_S10_rim_clearance.records[1]]);
  E.release(s, P.qa_approver, "EU"); E.release(s, P.qa_approver, "US");
  assert.ok(s.releases.EU && s.releases.US);
});
test("S10 fails closed: no status for the change, or no RIM record, blocks", () => {
  const o = demo(); const { s } = o;
  s.src.rim_registrations.find((r) => r.market === "US").change_status = {};
  assert.match(E.gate(s, "US").conditions.find((c) => c.type === "clearance").text, /none recorded/);
  s.src.rim_registrations = s.src.rim_registrations.filter((r) => r.market !== "EU");
  assert.match(E.gate(s, "EU").conditions.find((c) => c.type === "clearance").text, /no single current RIM record/);
});
test("segregation of duties: reviewer cannot approve own acceptance as data owner", () => {
  const o = demo(); const { s, b, P } = o;
  s.src.demo_config.people.data_owner_dependencies = P.labeling_lead;
  E.confirmIntake(s, P.labeling_lead);
  E.t2ReviewerDecision(s, P.labeling_lead, s.src.fixture_S2_decisions.reviewer_acceptance.element, "accept", "relevant");
  assert.throws(() => E.t2DataOwnerApprove(s, P.labeling_lead, s.src.fixture_S2_decisions.data_owner_approval), /Segregation of duties/);
});
test("segregation of duties: an author or reviewer cannot sign; RA and QA must differ", () => {
  let o = demo(); o.s.src.demo_config.people.ra_approver = o.P.labeling_specialist; o.P = o.s.src.demo_config.people; demoReady(o);
  assert.throws(() => E.simulatedSign(o.s, o.P.ra_approver, "ra_approver"), /cannot approve it/);
  o = demo(); o.s.src.demo_config.people.qa_approver = o.P.ra_approver; o.P = o.s.src.demo_config.people; demoReady(o);
  E.simulatedSign(o.s, o.P.ra_approver, "ra_approver");
  assert.throws(() => E.simulatedSign(o.s, o.P.qa_approver, "qa_approver"), /different people/);
});
test("live ranker: computed, deterministic, puts the one open element first, changes no outcome", () => {
  const { s } = demo();
  const before = JSON.stringify(E.impact(s));
  const r = E.rankCandidates(s)[0], r2 = E.rankCandidates(s)[0];
  assert.deepStrictEqual(r, r2);
  assert.strictEqual(r.ranked[0].element, "IFU-RESIDUE");
  assert.ok(r.ranked[0].score > 3 * r.ranked[1].score, `${r.ranked[0].score} vs ${r.ranked[1].score}`);
  assert.strictEqual(r.ranked.filter((x) => x.status.startsWith("not validated")).length, 1);
  assert.strictEqual(JSON.stringify(E.impact(s)), before);
  // it responds to the text: remove the word and the score collapses
  const blk = s.src.content_blocks.find((x) => JSON.stringify(x).includes("sterilant"));
  const s2 = JSON.parse(JSON.stringify(s)); s2.src.translations.forEach((t) => { if (typeof t.text === "string") t.text = t.text.replace(/sterilant/g, "process"); });
  s2.src.content_blocks.forEach((x) => { for (const k of Object.keys(x)) if (typeof x[k] === "string") x[k] = x[k].replace(/sterilant/g, "process"); });
  const after = E.rankCandidates(s2)[0].ranked.find((x) => x.element === "IFU-RESIDUE");
  assert.ok(!after || after.score < r.ranked[0].score / 2, JSON.stringify(after));
});

test("replay: 21 synthetic change orders; clean ones raise no false alarm; seeded defects blocked except the two documented residual-risk cases", () => {
  const b = JSON.parse(JSON.stringify(require("../data/LabelLoop_synthetic_data_bundle.json")));
  const r = E.replay(b);
  assert.strictEqual(r.cases.filter((c) => c.error).length, 0, r.cases.filter((c) => c.error).map((c) => c.error).join("; "));
  assert.deepStrictEqual([r.summary.change_orders, r.summary.clean, r.summary.clean_false_alarms, r.summary.clean_affected_correct], [21, 6, 0, 6]);
  assert.deepStrictEqual([r.summary.seeded, r.summary.detected], [15, 13]);
  const missed = r.cases.filter((c) => c.seeded && !c.detected);
  assert.deepStrictEqual(missed.map((c) => c.limit).sort(), ["R2", "R3"]); // free-text dependencies with wrong or missing mapping data
  assert.deepStrictEqual(JSON.parse(JSON.stringify(E.replay(b).summary)), JSON.parse(JSON.stringify(r.summary))); // deterministic
});
test("gaps found by the replay stay fixed: unreconciled inventory on an affected item, and a bound element without a link", () => {
  const { s } = demo();
  const inv = s.src.content_inventories.find((x) => x.item === "LBL-POUCH-US"); inv.expected_elements = inv.expected_elements.filter((e) => e !== "PUS-RX");
  assert.ok(E.gate(s, "US").conditions.some((c) => c.type === "impact" && /LBL-POUCH-US: content inventory not reconciled/.test(c.text)));
  const o = demo(); o.s.src.dependency_links = o.s.src.dependency_links.filter((l) => !(l.from === "ATT-STMETHOD" && l.to_element === "GL-STSYM"));
  o.s.src.mapping_validations = o.s.src.mapping_validations.filter((m) => !(m.element === "GL-STSYM" && m.attribute === "ATT-STMETHOD"));
  o.s.src.mapping_validations.push({ element: "GL-STSYM", attribute: "ATT-STMETHOD", status: "validated_unlinked", reviewed_by: ["x", "y"], meta: JSON.parse(JSON.stringify(o.s.src.mapping_validations[0].meta)) });
  assert.ok(E.gate(o.s, "US").conditions.some((c) => /GL-STSYM.*bound to ATT-STMETHOD/.test(c.text)));
});
test("ranker evaluation: leave-one-link-out counts are computed and stable", () => {
  const { s } = demo();
  const ev = E.evaluateRanker(s);
  assert.deepStrictEqual([ev.warm.trials, ev.warm.top1, ev.warm.top3], [55, 41, 49]);
  assert.deepStrictEqual([ev.cold.trials, ev.cold.top1, ev.cold.top3], [59, 34, 40]);
});


// ---- optional neural scores (3 Dec 2026). The engine never loads a model: these tests pass in toy vectors.
// The real model is exercised in tests/test_ai.mjs.
const toyVec = (t) => { const v = new Array(24).fill(0), x = String(t).toLowerCase(); for (let i = 0; i + 3 <= x.length; i++) { let h = 0; for (const ch of x.slice(i, i + 3)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; v[h % 24] += 1; } const n = Math.sqrt(v.reduce((a, y) => a + y * y, 0)) || 1; return v.map((y) => y / n); };
test("ranker with supplied vectors: adds a neural rank, fuses it with the lexical rank, explains itself, and falls back when a vector is missing", () => {
  const { s } = demo();
  const before = JSON.stringify(E.impact(s));
  const plain = E.rankCandidates(s)[0];
  const r = E.rankCandidates(s, null, toyVec)[0];
  assert.strictEqual(plain.neural, false); assert.strictEqual(r.neural, true);
  assert.strictEqual(r.ranked.length, r.candidates); // every unlinked element is listed, not only lexical hits
  for (const x of r.ranked) for (const k of ["rank", "rank_neural", "rank_lexical"]) assert.ok(Number.isInteger(x[k]) && x[k] >= 1 && x[k] <= r.candidates, `${x.element} ${k} ${x[k]}`);
  assert.deepStrictEqual(r.ranked.map((x) => x.rank), r.ranked.map((x) => x.rank).slice().sort((a, b) => a - b)); // ordered by the fused rank
  const lex = Object.fromEntries(plain.ranked.map((x) => [x.element, x.score]));
  for (const x of r.ranked) assert.strictEqual(x.score, lex[x.element] || 0); // the lexical score is untouched by the vectors
  assert.ok(r.ranked.every((x) => x.nearest && typeof x.nearest.text === "string" && Array.isArray(x.shared_words)));
  // identical vectors for every text: all neural scores tie, ties count against the ranker, so the lexical order decides
  const flat = E.rankCandidates(s, null, () => [1, 0, 0])[0];
  assert.ok(flat.ranked.every((x) => x.rank_neural === flat.candidates));
  assert.strictEqual(flat.ranked[0].element, "IFU-RESIDUE");
  // a vector that singles out one element makes it the neural favourite and moves it up the fused order
  const target = r.ranked[r.ranked.length - 1], parts = new Set();
  const spy = (t) => { parts.add(t); return [0, 1, 0]; }; E.rankCandidates(s, null, spy);
  const docTexts = new Set(r.ranked.map((x) => x.text));
  const favour = (t) => (t === target.text || !docTexts.has(t) ? [1, 0, 0] : [0, 1, 0]);
  const fav = E.rankCandidates(s, null, favour)[0];
  assert.strictEqual(fav.ranked.find((x) => x.element === target.element).rank_neural <= fav.ranked.filter((x) => x.text === target.text).length, true);
  // one missing vector: no neural result at all, never a partial one
  const holes = (t) => (t === r.ranked[3].text ? undefined : toyVec(t));
  assert.strictEqual(E.rankCandidates(s, null, holes)[0].neural, false);
  assert.deepStrictEqual(E.rankCandidates(s, null, holes)[0].ranked, plain.ranked);
  assert.strictEqual(JSON.stringify(E.impact(s)), before); // ranking changes no outcome
  assert.strictEqual(E.elementTexts(s).length, 68);
  const need = E.rankerTexts(s); assert.ok(need.length >= 40 && new Set(need).size === need.length && E.elementTexts(s).every((d) => need.includes(d.text))); // unique, and covers every element text
});
test("ranker evaluation with supplied vectors: neural and combined results beside the unchanged lexical one", () => {
  const { s } = demo();
  const a = E.evaluateRanker(s), b = E.evaluateRanker(s, null, toyVec);
  assert.strictEqual(a.neural, null); assert.strictEqual(a.hybrid, null);
  assert.deepStrictEqual([b.warm.top1, b.warm.top3, b.cold.top1, b.cold.top3], [41, 49, 34, 40]);
  for (const k of ["neural", "hybrid"]) { assert.strictEqual(b[k].warm.trials, 55); assert.strictEqual(b[k].cold.trials, 59); assert.ok(b[k].warm.top1 <= b[k].warm.top3 && b[k].warm.top3 <= 55); }
  assert.ok(b.trials.every((t) => t.rank_neural >= 1 && t.rank_hybrid >= 1 && t.rank_neural <= t.candidates));
});
test("reviewer decision can carry what the on-device model showed; the manifest says so; outcomes never depend on it", () => {
  const run = { model: "Xenova/all-MiniLM-L6-v2", sha256: "a".repeat(64), runtime: "test", element: "IFU-RESIDUE", position: 1, candidates: 60, neural: 0.601, rank_neural: 1, lexical: 0.219, rank_lexical: 1, top_open_candidate: "IFU-RESIDUE" };
  const a = demo(), b = demo(), c = demo();
  E.t2ReviewerDecision(a.s, a.P.labeling_lead, "IFU-RESIDUE", "accept", "relevant");
  E.t2ReviewerDecision(b.s, b.P.labeling_lead, "IFU-RESIDUE", "accept", "relevant", run);
  E.t2ReviewerDecision(c.s, c.P.labeling_lead, "IFU-RESIDUE", "accept", "relevant", Object.assign({}, run, { sha256: "not-a-hash" })); // malformed evidence is dropped
  const ma = E.manifest(a.s), mb = E.manifest(b.s), mc = E.manifest(c.s);
  assert.deepStrictEqual([ma.t2.ran_live, ma.t2.note], [false, "T2: illustrative output, not a live model run"]);
  assert.deepStrictEqual([mc.t2.ran_live, mc.t2.note], [false, "T2: illustrative output, not a live model run"]);
  assert.strictEqual(mb.t2.ran_live, true);
  assert.deepStrictEqual(mb.t2.model_runs.map((r) => [r.model, r.sha256, r.element, r.position, r.candidates]), [["Xenova/all-MiniLM-L6-v2", "a".repeat(64), "IFU-RESIDUE", 1, 60]]);
  assert.ok(/on-device model Xenova\/all-MiniLM-L6-v2 placed it 1 of 60/.test(b.s.log[b.s.log.length - 1].detail));
  assert.ok(!/on-device model/.test(a.s.log[a.s.log.length - 1].detail));
  assert.strictEqual(a.s.t2["IFU-RESIDUE"].reviewer.model_run, undefined);
  assert.strictEqual(JSON.stringify(E.impact(a.s)), JSON.stringify(E.impact(b.s))); // evidence only
  assert.deepStrictEqual(E.gate(a.s, "EU").conditions.map((x) => x.type), E.gate(b.s, "EU").conditions.map((x) => x.type));
  // evidence for a different element is refused
  const d = demo(); E.t2ReviewerDecision(d.s, d.P.labeling_lead, "IFU-RESIDUE", "accept", "relevant", Object.assign({}, run, { element: "GL-MFR" }));
  assert.strictEqual(d.s.t2["IFU-RESIDUE"].reviewer.model_run, undefined);
});
test("replay: the ranker measurement is optional, covers the five hidden-link cases and never changes the replay result", () => {
  const b = () => JSON.parse(JSON.stringify(require("../data/LabelLoop_synthetic_data_bundle.json")));
  const first = E.replay(b());
  assert.strictEqual(first.ai, null); assert.ok(first.ai_texts.length > 20);
  assert.deepStrictEqual(first.cases.filter((c) => c.target).map((c) => c.id), ["CO-R07", "CO-R18", "CO-R19", "CO-R20", "CO-R21"]);
  const r = E.replay(b(), toyVec);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.summary)), JSON.parse(JSON.stringify(first.summary)));
  assert.strictEqual(r.ai.hidden_link_cases, 5);
  assert.deepStrictEqual(r.ai.missed_by_rules.map((m) => m.id), ["CO-R20", "CO-R21"]);
  assert.ok(r.cases.filter((c) => c.ai).every((c) => c.ai.rank >= 1 && c.ai.rank <= c.ai.candidates));
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
