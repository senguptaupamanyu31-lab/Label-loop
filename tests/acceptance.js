// Acceptance run: engine output on the DEMO data vs the independently reviewed answer key.
// Guard: refuses to run until the answer-key review (D5) is signed off, so the key cannot be
// shaped by engine output. Usage: D5_SIGNED_OFF="<reviewer name>" node acceptance.js
const fs = require("fs"), path = require("path");
const E = require("../app/src/engine/engine.js");

if (!process.env.D5_SIGNED_OFF) {
  console.error("Refusing to run: the answer key has not been signed off (D5). Set D5_SIGNED_OFF=<reviewer name> after sign-off.");
  process.exit(2);
}

const DATA = path.join(__dirname, "..", "data", "source");
function bundle() {
  const b = {};
  for (const f of fs.readdirSync(DATA)) if (f.endsWith(".json")) b[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));
  return b;
}
function csv(file) {
  const rows = []; let row = [], cell = "", q = false; const s = fs.readFileSync(file, "utf8");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(cell); cell = ""; } else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; } else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const h = rows.shift(); return rows.filter((r) => r.length > 1).map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}

const P = bundle().demo_config.people;
// Phase 1: first evaluation (intake confirmed, checks run once).
const s1 = E.createState(bundle());
E.confirmIntake(s1, P.labeling_lead);
E.runChecks(s1, P.labeling_specialist);
// Phase 2: every seeded condition resolved through its controlled path, checks re-run.
const s2 = E.createState(bundle());
const fx = s2.src;
E.confirmIntake(s2, P.labeling_lead);
E.runChecks(s2, P.labeling_specialist);
E.reimport(s2, P.data_steward, fx.fixture_S4_rim_reimport);
E.stewardInventoryUpdate(s2, P.data_steward, fx.fixture_S5_inventory_update);
E.t2ReviewerDecision(s2, P.labeling_lead, fx.fixture_S2_decisions.reviewer_acceptance.element, "accept", fx.fixture_S2_decisions.reviewer_acceptance.reason);
const afterAcceptOnly = E.impact(s2).filter((r) => r.item === "IFU-LL100").map((r) => r.undetermined.some((u) => u.element === "IFU-RESIDUE"));
E.t2DataOwnerApprove(s2, P.data_owner_dependencies, fx.fixture_S2_decisions.data_owner_approval);
E.applyTemplateRevision(s2, P.labeling_specialist, fx.fixture_S3_template_fix);
for (const [m, d] of Object.entries(fx.fixture_S7_ra_decision.decisions)) E.recordRaDecision(s2, P.ra_approver, m, d);
E.runChecks(s2, P.labeling_specialist);

const imp1 = E.impact(s1), imp2 = E.impact(s2);
const chk1 = E.lastRun(s1).results, chk2 = E.lastRun(s2).results;
const OUT = { affected: "Affected", unaffected: "Unaffected with proof", cannot_determine: "Cannot determine" };
const findImp = (imp, item, m) => imp.find((r) => r.item === item && r.market === m);

const report = [];
for (const ak of csv(path.join(__dirname, "answer_key.csv"))) {
  const item = ak.Item, m = ak.Market, exp = ak["Expected result"], chk = ak["Expected check"];
  let got = "", verdict = "MANUAL";
  if (chk === "Applicability") {
    const r = findImp(imp1, item, m); got = `${r.applicability.status}; outcome ${r.outcome}; rule: ${r.applicability.rule}`;
    verdict = r.applicability.status === "not_applicable" && r.outcome === null ? "MATCH" : "MISMATCH";
  } else if (chk === "Impact assessment") {
    const a = findImp(imp1, item, m), b = findImp(imp2, item, m);
    got = `first: ${OUT[a.outcome]} [${a.affected.map((x) => x.element).join(", ")}] ${a.reasons.join("; ")} | resolved: ${OUT[b.outcome]} ${b.proof || ""}`;
    const ei = ak["Expected impact"];
    if (ei === "Affected") {
      const want = (exp.split(/[;.]/)[0].match(/\b[A-Z]{2,3}-[A-Z]+\b/g) || []).sort().join(",");
      verdict = a.outcome === "affected" && a.affected.map((x) => x.element).sort().join(",") === want ? "MATCH" : "MISMATCH";
    }
    else if (/^Cannot determine at first; Unaffected/.test(ei)) verdict = a.outcome === "cannot_determine" && b.outcome === "unaffected" ? "MATCH" : "MISMATCH";
  } else if (chk === "T2 workflow") {
    const a = imp1.filter((r) => r.item === "IFU-LL100").every((r) => r.undetermined.some((u) => u.element === "IFU-RESIDUE"));
    const t2 = E.t2View(s1)[0];
    const kw = t2.baseline.find((x) => x.element === "IFU-RESIDUE");
    const sug = t2.ai.suggestions.find((x) => x.element === "IFU-RESIDUE");
    const b = imp2.filter((r) => r.item === "IFU-LL100").every((r) => r.affected.some((x) => x.element === "IFU-RESIDUE"));
    got = `first undetermined=${a}; keyword baseline suggests=${kw && kw.suggested}; T2 suggests=${!!sug} (${sug && sug.label}); after acceptance only still undetermined=${afterAcceptOnly.every(Boolean)}; after owner approval affected=${b}`;
    verdict = a && kw && !kw.suggested && sug && afterAcceptOnly.every(Boolean) && b ? "MATCH" : "MISMATCH";
  } else if (/^CHK-[A-Z-]+$/.test(chk)) {
    const it = item.split(" ")[0];
    const a = chk1.find((c) => c.item === it && c.market === m && c.check === chk), b = chk2.find((c) => c.item === it && c.market === m && c.check === chk);
    got = a ? `first: ${a.status} ${a.detail} | resolved: ${b.status} ${b.detail}` : "no result";
    const want = /^First run.*FAIL.*PASS/.test(exp) ? ["FAIL", "PASS"] : /^PASS/.test(exp) ? ["PASS", "PASS"] : /^(Check )?not applicable/i.test(exp) ? ["NA", "NA"] : null;
    verdict = a && want && a.status === want[0] && b.status === want[1] ? "MATCH" : "MISMATCH";
  } else if (/^CHK-.*,/.test(chk)) {
    const list = chk.split(",").map((x) => x.trim());
    const rs = list.map((c) => chk1.find((r) => r.item === item && r.market === m && r.check === c));
    got = rs.map((r, i) => `${list[i]}: ${r ? r.status + " " + r.detail : "no result"}`).join(" | ");
    verdict = rs.every((r) => r && r.status === "NA") ? "MATCH" : "MISMATCH";
  } else if (chk === "Release eligibility") {
    const g = E.gate(s1, m.split(" ")[0]);
    got = `first: ${g.status}: ${g.conditions.map((c) => c.text).join(" | ")}`;
  } else if (chk === "Freshness") {
    got = E.freshness(s1).stale.map((x) => `${x.record_id} ${x.reason}`).join("; ") + ` | re-import: ${JSON.stringify(s2.reimports)}`;
  } else if (chk === "RA decision state") {
    got = `first: ${JSON.stringify(E.raQuestions(s1).map((q) => [q.market, q.status, q.question]))} | reminders after decisions: ${s2.reminders.map((r) => r.market + ": " + r.task).join("; ")}`;
  } else {
    got = "(compare by hand in the prototype)";
  }
  report.push({ row: ak.Row, item, market: m, check: chk, expected: exp, engine: got, verdict });
}

const q = (x) => '"' + String(x).replace(/"/g, '""') + '"';
fs.writeFileSync(path.join(__dirname, "acceptance_report.csv"), ["Row,Item,Market,Check,Expected,Engine output,Verdict"].concat(report.map((r) => [r.row, r.item, r.market, r.check, r.expected, r.engine, r.verdict].map(q).join(","))).join("\n"));
const tally = report.reduce((t, r) => ((t[r.verdict] = (t[r.verdict] || 0) + 1), t), {});
console.log(`Answer key signed off by: ${process.env.D5_SIGNED_OFF}`);
console.log(tally);
for (const r of report.filter((r) => r.verdict !== "MATCH" && r.verdict !== "MANUAL")) console.log(`${r.row} ${r.verdict}: expected "${r.expected}" | engine: ${r.engine}`);
if (report.some((r) => r.verdict !== "MATCH" && r.verdict !== "MANUAL")) process.exit(1); // a mismatch fails the build
