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
    rim_registrations: [{ market: "EU", meta: M("RIM", "RIM-EU-T", "R1") }, { market: "US", meta: M("RIM", "RIM-US-T", "R1") }],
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

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
