const { chromium } = require("playwright");
const fs = require("fs");
const results = []; const OUT = process.env.OUT || require("path").join(require("os").tmpdir(), "labelloop-e2e"); require("fs").mkdirSync(OUT, { recursive: true });
const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log((ok ? "PASS " : "FAIL ") + name + (detail ? "  — " + detail : "")); };
(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, acceptDownloads: true });
  const p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  p.on("dialog", (d) => d.accept());
  const base = process.env.BASE || "http://localhost:4173/";
  const go = async (r) => { await p.goto(base + "#" + r); await p.waitForTimeout(350); };
  const text = async () => p.evaluate(() => document.body.innerText);
  const shot = async (n) => p.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });
  await go("/"); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(500);

  // Initial state
  let t = await text();
  check("Dashboard shows CO-1042 and LL-100", t.includes("CO-1042") && t.includes("LL-100 Catheter Kit"));
  check("Both markets BLOCKED initially", (t.match(/BLOCKED/g) || []).length >= 2);
  await go("/impact"); t = await text();
  check("S5: shipper Cannot determine (EU+US) before steward update", (await p.locator('[data-testid="impact-LBL-SHIPPER-EU"]').innerText()).includes("Cannot determine") && (await p.locator('[data-testid="impact-LBL-SHIPPER-US"]').innerText()).includes("Cannot determine"));
  check("S2: IFU-RESIDUE open cannot determine shown on IFU", t.includes("IFU-RESIDUE (cannot determine)"));
  check("Not-applicable pairs labelled, not blank", (t.match(/Not applicable/g) || []).length >= 5);
  await p.locator('[data-testid="impact-LBL-POUCH-EU-EU"]').click(); await p.waitForTimeout(300);
  t = await text(); check("Drawer shows dependency link record and approver", t.includes("LNK-005") && t.includes("approved by D. Kapoor"));
  await p.keyboard.press("Escape"); await go("/intake");
  check("S4: RIM-EU stale shown in source checks", (await text()).includes("RIM-EU-LL100") && (await text()).includes("47 days old; policy 30 days"));
  await shot("01_intake");

  // Negative: owner approval before reviewer acceptance is refused by the engine
  await go("/review"); await p.locator('[data-testid="t2-owner"]').click(); await p.waitForTimeout(300);
  check("Engine refuses data-owner approval before reviewer acceptance", (await text()).includes("Data-owner approval needs a prior reviewer acceptance"));
  // Negative: sign before checks
  await p.locator('[data-testid="sign-ra_approver"] button').click(); await p.waitForTimeout(300);
  check("Engine refuses signature before checks run", (await text()).includes("Run Stage 4 checks before approval"));
  await go("/release");
  check("Release buttons disabled while blocked", await p.locator('[data-testid="release-EU"]').isDisabled() && await p.locator('[data-testid="release-US"]').isDisabled());

  // Walk the guide
  await go("/guide");
  const doStep = async () => { await go("/guide"); const btn = p.locator('[data-testid="guide-do"]'); if (!(await btn.count())) return false; await btn.click(); await p.waitForTimeout(450); return true; };
  // step 1 intake
  await doStep(); 
  // step 2 checks
  await doStep(); await go("/verification"); t = await text();
  check("S3: CHK-STSYM fails on LBL-CARTON-US, expected 5.2.4 found 5.2.3", /CHK-STSYM[\s\S]*LBL-CARTON-US[\s\S]*5\.2\.4\s+5\.2\.3[\s\S]*FAIL/.test(t) && t.includes("hard-coded in template"));
  check("Shipper label-content checks shown NOT APPLICABLE with reason", t.includes("Outside the demo rule scope"));
  await shot("02_verification_fail");
  await go("/labels"); await p.selectOption('[data-testid="label-select"]', "LBL-CARTON-US|US"); await p.waitForTimeout(300);
  check("Label workspace flags hard-coded symbol", (await text()).includes("S3 · hard-coded content"));
  await shot("03_labels_cartonUS");
  await p.selectOption('[data-testid="label-select"]', "LBL-POUCH-EU|EU"); await p.waitForTimeout(300);
  t = await text(); check("Label workspace shows EO→gamma text in EN/DE/FR", t.includes("Sterilised using ethylene oxide.") && t.includes("Sterilised using gamma irradiation.") && t.includes("Sterilisiert durch Gammabestrahlung."));
  await shot("04_labels_pouchEU");
  // step 3 T2 accept: wait until the on-device model has ranked the candidates, so the decision record carries its evidence
  await p.waitForSelector('[data-testid="ai-phase"][data-live="1"]', { state: "attached", timeout: 120000 }).catch(() => {});
  check("On-device model loaded, verified and ranking before the T2 decision", (await p.locator('[data-testid="ai-phase"]').getAttribute("data-live")) === "1", await p.locator('[data-testid="ai-phase"]').getAttribute("data-phase"));
  await doStep(); await go("/impact");
  check("S2: acceptance alone does not create a link (IFU-RESIDUE still open)", (await text()).includes("IFU-RESIDUE (cannot determine)"));
  // step 4 owner
  await doStep(); await go("/impact");
  check("S2: after data-owner approval IFU-RESIDUE is linked (affected)", (await p.locator('[data-testid="impact-IFU-LL100-EU"]').innerText()).includes("IFU-RESIDUE") && !(await text()).includes("IFU-RESIDUE (cannot determine)"));
  // step 5 steward S5
  await doStep(); await go("/impact");
  check("S5: shipper Unaffected with proof after inventory rev 2 + validation record", (await p.locator('[data-testid="impact-LBL-SHIPPER-EU"]').innerText()).includes("Unaffected with proof") && (await p.locator('[data-testid="impact-LBL-SHIPPER-US"]').innerText()).includes("Unaffected with proof"));
  await shot("05_impact_after");
  // step 6 template fix, step 7 rerun
  await doStep(); await doStep(); await go("/verification"); t = await text();
  const tbl = await p.locator('[data-testid="check-table"]').innerText(); check("S3: after rev 5 fix and re-run (RUN-2), zero FAIL results", t.includes("RUN-2") && !/\bFAIL\b/.test(tbl) && /PASS/.test(tbl));
  await shot("06_verification_pass");
  // step 8 S4
  await doStep(); await go("/intake");
  check("S4: re-import accepted, no stale sources", (await text()).includes("accepted") && (await text()).includes("0 stale"));
  // RA EU, US
  await doStep(); await doStep(); await go("/review");
  check("S7: both RA questions decided by RA", (await p.locator('[data-testid="ra-EU"]').innerText()).includes("decided") && (await p.locator('[data-testid="ra-US"]').innerText()).includes("decided"));
  await go("/release"); t = await text();
  check("Readiness still BLOCKED until human review complete", t.includes("Human review incomplete"));
  // ack (one difference per click, no bulk acknowledgement), then seeded
  await go("/review");
  check("No bulk 'Acknowledge all' control exists", (await p.getByText(/Acknowledge all/i).count()) === 0);
  const nDiffs = await p.locator('table:has(th:text("Before")) tbody tr').count();
  // S10 (added 3 Dec 2026): regulatory clearance of the change is read from RIM
  await go("/release"); t = await text();
  check("S10: both markets list missing regulatory clearance while RIM says pending", /Regulatory clearance of CO-1042 not recorded in RIM for EU/i.test(t) && /Regulatory clearance of CO-1042 not recorded in RIM for US/i.test(t));
  await doStep(); await go("/release"); t = await text();
  check("S10: after the RIM re-import no clearance condition remains", !/Regulatory clearance of CO-1042 not recorded/i.test(t));
  let ackClicks = 0;
  while (true) { await go("/guide"); const nxt = await p.locator('[data-testid="step-ack"]').evaluate((el) => el.className.includes("bg-yellow")); if (!nxt) break; await doStep(); ackClicks++; if (ackClicks > 60) break; }
  check("Each difference acknowledged individually (one click per difference)", ackClicks === nDiffs && nDiffs > 0, `${ackClicks} clicks for ${nDiffs} differences`);
  await doStep();
  await go("/release"); t = await text();
  check("READY FOR HUMAN APPROVAL after review complete", (t.match(/READY FOR HUMAN APPROVAL/g) || []).length >= 2);
  await doStep(); await go("/release"); t = await text();
  check("APPROVAL PENDING after RA signature", (t.match(/APPROVAL PENDING/g) || []).length >= 2);
  await doStep(); await go("/release"); t = await text();
  check("RELEASE-READY after both simulated signatures", (t.match(/RELEASE-READY/g) || []).length >= 2);
  await shot("07_release_ready");
  // Negative: engine rejects release when human review is incomplete, even with every other condition clear
  const KEY = "labelloop-demo-state-v2";
  const saved = await p.evaluate((k) => localStorage.getItem(k), KEY);
  for (const [name, mutate] of [["unacknowledged difference", "const id = Object.keys(st.acks)[0]; delete st.acks[id];"], ["missing seeded-label result", "st.seeded = null;"]]) {
    const r = await p.evaluate(({ k, m }) => {
      const st = JSON.parse(localStorage.getItem(k)); (new Function("st", m))(st);
      localStorage.setItem(k, JSON.stringify(st));
      const E = window.LabelLoop; const qa = st.src.demo_config.people.qa_approver;
      const types = E.gate(st, "EU").conditions.map((c) => c.type);
      let err = null; try { E.release(st, qa, "EU"); } catch (e) { err = e.message; }
      return { types, err, released: !!st.releases.EU };
    }, { k: KEY, m: mutate });
    await p.reload(); await go("/release"); t = await text();
    check(`Engine release() rejects ${name} with all other conditions clear`, r.err && /cannot be released/.test(r.err) && !r.released && r.types.join() === "review", `${r.types.join()} | ${r.err}`);
    check(`UI shows BLOCKED with human-review condition and disables release (${name})`, (t.match(/BLOCKED/g) || []).length >= 2 && /Human review incomplete/.test(t) && await p.locator('[data-testid="release-EU"]').isDisabled());
    await p.evaluate(({ k, v }) => localStorage.setItem(k, v), { k: KEY, v: saved }); await p.reload(); await p.waitForTimeout(300);
  }
  await go("/release"); t = await text();
  check("Restored state is RELEASE-READY again", (t.match(/RELEASE-READY/g) || []).length >= 2);
  // S8
  await doStep(); await go("/release"); t = await text();
  check("S8: PLM change after checks blocks both markets via release-time re-check", (t.match(/BLOCKED/g) || []).length >= 2 && t.includes("Release-time re-check: inputs changed since RUN-2"));
  await p.locator('[data-testid="recheck"]').click(); await p.waitForTimeout(250);
  check("Re-check button lists the changed ATT-STORAGE input", (await text()).includes("LL-100/ATT-STORAGE: checked rev C, current D"));
  await shot("08_release_s8_blocked");
  await doStep(); await doStep(); await doStep();
  await go("/release"); t = await text();
  check("After re-run and re-approval both markets RELEASE-READY", (t.match(/RELEASE-READY/g) || []).length >= 2);
  await doStep(); await doStep(); await go("/release"); t = await text();
  check("Both markets RELEASED", (t.match(/RELEASED/g) || []).length >= 2 && /released outputs/i.test(t));
  await shot("09_released");
  await go("/guide"); check("Walkthrough complete (no next step)", (await p.locator('[data-testid="guide-do"]').count()) === 0);
  // Evidence
  await go("/evidence"); t = await text();
  check("Evidence shows manifest hash and decisions", /[0-9a-f]{64}/.test(await p.locator('[data-testid="manifest-hash"]').innerText()) && /decision log/i.test(t));
  const [dj] = await Promise.all([p.waitForEvent("download"), p.locator('[data-testid="dl-json"]').click()]);
  const jp = `${OUT}/evidence.json`; await dj.saveAs(jp); const ev = JSON.parse(fs.readFileSync(jp, "utf8"));
  const mr = (ev.t2.model_runs || [])[0] || {};
  check("JSON export: both gates RELEASED, approvals simulated, T2 model run recorded with the pinned model hash", ev.gates.every((g) => g.status === "RELEASED") && /Simulated/.test(ev.approval.note) && ev.t2.ran_live === true && mr.model === "Xenova/all-MiniLM-L6-v2" && mr.sha256 === "afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1" && mr.element === "IFU-RESIDUE" && mr.position === 1 && mr.candidates === 60, JSON.stringify(mr));
  const [dp] = await Promise.all([p.waitForEvent("download"), p.locator('[data-testid="dl-pdf"]').click()]);
  const pp = `${OUT}/evidence.pdf`; await dp.saveAs(pp); const head = fs.readFileSync(pp).slice(0, 5).toString();
  check("PDF export is a real PDF", head === "%PDF-", `${fs.statSync(pp).size} bytes`);
  await shot("10_evidence");
  await go("/"); await shot("11_dashboard_end");
  // Persistence + reset
  await p.reload(); await p.waitForTimeout(400);
  check("State persists across reload", (await text()).includes("Walkthrough complete"));
  await p.locator('[data-testid="reset"]').click(); await p.waitForTimeout(400);
  check("Reset returns to initial state", (await text()).includes("Next step: Confirm change intake"));
  // Typed change request (after reset): wrong request cannot be confirmed; correct one starts intake on CO-1042
  await go("/intake");
  await p.fill('[data-testid="typed-request"]', "LL-100 sterilisation: gamma -> ethylene oxide");
  await p.locator('[data-testid="typed-propose"]').click(); await p.waitForTimeout(200);
  check("Typed request in the wrong direction finds no released change order; confirm disabled", /no matching released change order/i.test(await p.locator('[data-testid="typed-proposal"]').innerText()) && await p.locator('[data-testid="typed-confirm"]').isDisabled());
  await p.fill('[data-testid="typed-request"]', "Switch the LL-100 catheter kit from EO sterilisation to gamma irradiation");
  await p.locator('[data-testid="typed-propose"]').click(); await p.waitForTimeout(200);
  const prop = await p.locator('[data-testid="typed-proposal"]').innerText();
  check("Typed request proposes ATT-STMETHOD ethylene_oxide → gamma_irradiation matching CO-1042", /matches released CO-1042/i.test(prop) && prop.includes("ethylene_oxide") && prop.includes("gamma_irradiation"));
  check("Proposing alone records nothing (human confirmation required)", (await text()).includes("Next step: Confirm change intake"));
  await p.locator('[data-testid="typed-confirm"]').click(); await p.waitForTimeout(400);
  await go("/evidence"); t = await text();
  check("Labeling lead confirmation starts intake and is logged", t.includes("Typed change request confirmed") && t.includes("Change intake confirmed"));
  check("No page or console errors", errs.length === 0, errs.join(" | "));
  fs.writeFileSync(`${OUT}/e2e_results.json`, JSON.stringify(results, null, 1));
  console.log(`\n${results.filter((r) => r.ok).length} passed, ${results.filter((r) => !r.ok).length} failed`);
  await b.close();
})();
