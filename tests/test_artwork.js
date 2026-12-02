// Artwork layout check (R-GL-04 / CHK-ART-LAYOUT) and scenario S9. Run: node tests/test_artwork.js
// Needs app dependencies installed (bwip-js is used to cross-check the DataMatrix size).
const assert = require("assert");
const path = require("path");
const E = require("../app/src/engine/engine.js");
const bwip = require(path.join(__dirname, "..", "app", "node_modules", "bwip-js"));

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log("ok   " + name); } catch (e) { fail++; console.log("FAIL " + name + "\n     " + e.message); }
}
const fresh = () => { const b = JSON.parse(JSON.stringify(require("../data/LabelLoop_synthetic_data_bundle.json"))); return { s: E.createState(b), b, P: b.demo_config.people }; };
const art = (r) => r.results.filter((x) => x.check === "CHK-ART-LAYOUT");

test("text measurement is deterministic and additive", () => {
  const w1 = E.util.textWidthMm("Sterilisiert durch Gammabestrahlung.", 7);
  assert.strictEqual(w1, E.util.textWidthMm("Sterilisiert durch Gammabestrahlung.", 7));
  assert.ok(Math.abs(E.util.textWidthMm("ab", 7) - (E.util.textWidthMm("a", 7) + E.util.textWidthMm("b", 7))) < 1e-9);
  assert.ok(Math.abs(E.util.textWidthMm("x", 14) - 2 * E.util.textWidthMm("x", 7)) < 1e-9);
});

test("wrapping breaks at spaces and never exceeds the width", () => {
  const { lines } = E.util.wrapText(["EN: Sterilised using gamma irradiation."], 30, 7);
  assert.ok(lines.length >= 2);
  for (const l of lines) assert.ok(E.util.textWidthMm(l, 7) <= 30 + 1e-9, l);
  assert.strictEqual(lines.join(" "), "EN: Sterilised using gamma irradiation.");
});

test("DataMatrix size estimate equals bwip-js for the demo UDIs and other GS1 strings", () => {
  const { s } = fresh();
  const strings = s.src.udi_master.map((u) => `(01)${u.di}(17)291215(10)DEMO123`).concat(["(01)00614141100019", "(01)00614141100019(10)ABCDEFGHIJ(21)12345678901234"]);
  for (const t of strings) {
    const svg = bwip.toSVG({ bcid: "gs1datamatrix", text: t, scale: 1, paddingwidth: 0, paddingheight: 0 });
    const modules = Number(svg.match(/viewBox="0 0 (\d+)/)[1]) / 2;
    assert.strictEqual(E.util.dataMatrixModules(t).modules, modules, t);
  }
});

test("main path: CHK-ART-LAYOUT passes on every applicable item × market, other results unchanged", () => {
  const { s, P } = fresh();
  E.confirmIntake(s, P.labeling_lead);
  const run = E.runChecks(s, P.labeling_specialist);
  const a = art(run);
  assert.strictEqual(a.length, 9);
  assert.ok(a.every((x) => x.status === "PASS"), a.filter((x) => x.status !== "PASS").map((x) => x.detail).join("; "));
  const fails = run.results.filter((x) => x.status === "FAIL").map((x) => `${x.check} ${x.item}`);
  assert.deepStrictEqual(fails, ["CHK-STSYM LBL-CARTON-US"]); // S3 only, as before
});

test("every box holds every wording variant in the demo (EO, gamma, S8 storage)", () => {
  const { s, b } = fresh();
  const variants = [{}, { "ATT-STMETHOD": "ethylene_oxide" }, { "ATT-STORAGE": b.fixture_S8_plm_revision_bump.new_value }];
  for (const it of s.src.labeling_items) for (const mk of ["EU", "US"]) {
    if (E.applicability(E.loadView(s), it.item, mk).status !== "applicable") continue;
    for (const ov of variants) {
      const a = E.artwork(s, it.item, mk, { attrOverride: Object.keys(ov).length ? ov : undefined });
      assert.deepStrictEqual(a.art.issues, [], `${it.item} ${mk} ${JSON.stringify(ov)}`);
    }
  }
});

test("S9: layout rev 2 is detected as changed input, then fails on the gamma wording only", () => {
  const { s, b, P } = fresh();
  E.confirmIntake(s, P.labeling_lead); E.runChecks(s, P.labeling_specialist);
  E.applyLayoutRevision(s, P.labeling_specialist, b.fixture_S9_layout_change);
  const drift = E.revisionDrift(s);
  assert.deepStrictEqual(drift, [{ item: "LBL-POUCH-EU", changes: ["LAY-POUCH-EU: checked rev 1, current 2"] }]);
  assert.ok(E.gate(s, "EU").conditions.some((c) => c.type === "recheck"));
  const run = E.runChecks(s, P.labeling_specialist);
  const f = art(run).filter((x) => x.status === "FAIL");
  assert.strictEqual(f.length, 1); assert.strictEqual(f[0].item, "LBL-POUCH-EU");
  assert.match(f[0].detail, /PEU-STTXT: text needs 5 lines .* box holds 3/);
  assert.match(f[0].detail, /would not print: “Gammabestrahlung\. FR: Stérilisé par irradiation gamma\.”/);
  // the same layout with the pre-change EO wording has no issue: the agency's check could not see it
  assert.deepStrictEqual(E.artwork(s, "LBL-POUCH-EU", "EU", { attrOverride: { "ATT-STMETHOD": "ethylene_oxide" } }).art.issues, []);
  // no data-level check notices anything new
  const others = run.results.filter((x) => x.status === "FAIL" && x.check !== "CHK-ART-LAYOUT").map((x) => `${x.check} ${x.item}`);
  assert.deepStrictEqual(others, ["CHK-STSYM LBL-CARTON-US"]);
  assert.ok(E.gate(s, "EU").conditions.some((c) => c.type === "checks" && /CHK-ART-LAYOUT failed on LBL-POUCH-EU/.test(c.text)));
  assert.ok(!E.gate(s, "US").conditions.some((c) => /CHK-ART-LAYOUT/.test(c.text)), "US gate is not affected by the EU pouch");
});

test("S9: corrected layout rev 3 clears the failure after a re-run", () => {
  const { s, b, P } = fresh();
  E.confirmIntake(s, P.labeling_lead);
  E.applyLayoutRevision(s, P.labeling_specialist, b.fixture_S9_layout_change);
  E.applyLayoutRevision(s, P.labeling_specialist, b.fixture_S9_layout_fix);
  const run = E.runChecks(s, P.labeling_specialist);
  assert.ok(art(run).every((x) => x.status === "PASS"));
  assert.strictEqual(s.src.template_layouts.filter((l) => l.layout === "LAY-POUCH-EU" && !l.meta.superseded).length, 1);
});

test("S9 on a fully released-ready state blocks EU release until fixed, re-checked and re-approved", () => {
  const { s, b, P } = fresh();
  const fx = s.src;
  E.confirmIntake(s, P.labeling_lead);
  E.reimport(s, P.data_steward, fx.fixture_S4_rim_reimport);
  E.stewardInventoryUpdate(s, P.data_steward, fx.fixture_S5_inventory_update);
  E.t2ReviewerDecision(s, P.labeling_lead, fx.fixture_S2_decisions.reviewer_acceptance.element, "accept", fx.fixture_S2_decisions.reviewer_acceptance.reason);
  E.t2DataOwnerApprove(s, P.data_owner_dependencies, fx.fixture_S2_decisions.data_owner_approval);
  E.applyTemplateRevision(s, P.labeling_specialist, fx.fixture_S3_template_fix);
  for (const [m, d] of Object.entries(fx.fixture_S7_ra_decision.decisions)) E.recordRaDecision(s, P.ra_approver, m, d);
  E.reimport(s, P.data_steward, fx.fixture_S10_rim_clearance.records);
  E.runChecks(s, P.labeling_specialist);
  for (const d of E.reviewPack(s).diffs) E.acknowledge(s, P.labeling_lead, d.id);
  E.recordSeededResult(s, P.labeling_lead, "caught");
  E.simulatedSign(s, P.ra_approver, "ra_approver"); E.simulatedSign(s, P.qa_approver, "qa_approver");
  assert.strictEqual(E.readiness(s, "EU").label, "RELEASE-READY");
  E.applyLayoutRevision(s, P.labeling_specialist, b.fixture_S9_layout_change);
  assert.strictEqual(E.readiness(s, "EU").label, "BLOCKED");
  assert.throws(() => E.release(s, P.qa_approver, "EU"), /EU is BLOCKED: Release-time re-check: inputs changed since RUN-1.*LAY-POUCH-EU: checked rev 1, current 2/);
  E.runChecks(s, P.labeling_specialist);
  assert.strictEqual(E.readiness(s, "EU").label, "BLOCKED");
  E.applyLayoutRevision(s, P.labeling_specialist, b.fixture_S9_layout_fix);
  E.runChecks(s, P.labeling_specialist);
  for (const d of E.reviewPack(s).diffs) if (!d.acknowledged) E.acknowledge(s, P.labeling_lead, d.id);
  E.simulatedSign(s, P.ra_approver, "ra_approver"); E.simulatedSign(s, P.qa_approver, "qa_approver");
  assert.strictEqual(E.readiness(s, "EU").label, "RELEASE-READY");
  E.release(s, P.qa_approver, "EU");
  assert.ok(s.releases.EU);
});

test("fail closed: no layout record, element without a box, two current layouts", () => {
  const { s, P } = fresh();
  E.confirmIntake(s, P.labeling_lead);
  const noLay = JSON.parse(JSON.stringify(s)); noLay.src.template_layouts = noLay.src.template_layouts.filter((l) => l.template !== "TPL-SHIPPER");
  const r1 = art(E.runChecks(noLay, P.labeling_specialist)).filter((x) => x.item === "LBL-SHIPPER");
  assert.ok(r1.length && r1.every((x) => x.status === "FAIL" && /No approved layout for TPL-SHIPPER \(fail closed\)/.test(x.detail)));
  const noBox = JSON.parse(JSON.stringify(s)); delete noBox.src.template_layouts.find((l) => l.template === "TPL-POUCH-US").boxes["PUS-RX"];
  const r2 = art(E.runChecks(noBox, P.labeling_specialist)).find((x) => x.item === "LBL-POUCH-US");
  assert.strictEqual(r2.status, "FAIL"); assert.match(r2.detail, /PUS-RX is rendered but has no position/);
  const two = JSON.parse(JSON.stringify(s)); const l = two.src.template_layouts.find((x) => x.template === "TPL-IFU"); two.src.template_layouts.push(Object.assign(JSON.parse(JSON.stringify(l)), { meta: Object.assign({}, l.meta, { revision: "2" }) }));
  const r3 = art(E.runChecks(two, P.labeling_specialist)).filter((x) => x.item === "IFU-LL100");
  assert.ok(r3.every((x) => x.status === "FAIL" && /2 current layout records/.test(x.detail)));
});

test("overlap, out-of-bounds, small font and barcode module size each fail", () => {
  const { s } = fresh();
  const base = s.src.template_layouts.find((l) => l.template === "TPL-SHIPPER");
  const v = E.loadView(s);
  const r = E.render(s, "LBL-SHIPPER", "EU", { view: v });
  const tryLay = (mut) => { const L = JSON.parse(JSON.stringify(base)); mut(L); return E.layoutProof(v, r, { layout: L }).issues.map((i) => i.type); };
  assert.deepStrictEqual(tryLay(() => {}), []);
  assert.ok(tryLay((L) => { L.boxes["SHP-REF"].y = L.boxes["SHP-NAME"].y; }).includes("overlap"));
  assert.ok(tryLay((L) => { L.boxes["SHP-TEMP"].w += 20; }).includes("bounds"));
  assert.ok(tryLay((L) => { L.boxes["SHP-LOT"].font_pt = 5; }).includes("font"));
  assert.ok(tryLay((L) => { L.boxes["SHP-UDI"].h = 5; }).includes("barcode"));
});

test("layout revisions must be newer; the layout is a hashed evidence input", () => {
  const { s, b, P } = fresh();
  assert.throws(() => E.applyLayoutRevision(s, P.labeling_specialist, Object.assign({}, b.fixture_S9_layout_change, { meta: Object.assign({}, b.fixture_S9_layout_change.meta, { revision: "1" }) })), /not newer/);
  const h0 = E.manifest(s).input_hashes.find((x) => x.file === "template_layouts.json").sha256;
  E.applyLayoutRevision(s, P.labeling_specialist, b.fixture_S9_layout_change);
  assert.notStrictEqual(E.manifest(s).input_hashes.find((x) => x.file === "template_layouts.json").sha256, h0);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
