// Browser checks for the artwork comparison and scenario S9.
// Usage: serve app/dist on :4173, then CHROME=/path/to/chrome node tests/e2e_artwork.cjs
const { chromium } = require("playwright");
const BASE = process.env.BASE || "http://localhost:4173/";
const results = [];
const check = (name, ok, info) => { results.push({ name, ok: !!ok, info: info || "" }); console.log(`${ok ? "PASS" : "FAIL"} ${name}${!ok && info ? " :: " + info : ""}`); };

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errors = []; p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  p.on("dialog", (d) => d.accept());
  const go = async (r) => { await p.goto(BASE + "#" + r); await p.waitForTimeout(250); };
  const panel = () => p.locator('[data-testid="art-panel"]');
  const ready = async () => { await p.waitForSelector('[data-testid="art-panel"][data-busy="0"]', { timeout: 20000 }); await p.waitForTimeout(300); };
  const data = () => panel().evaluate((el) => ({ ...el.dataset }));
  const ink = (label) => p.locator(`canvas[aria-label="${label}"]`).evaluate((c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0, red = 0, blue = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] + d[i + 1] + d[i + 2] < 600) n++; if (d[i] > 180 && d[i + 1] < 80 && d[i + 2] < 90) red++; if (d[i + 2] > 170 && d[i] < 60) blue++; } return { n, red, blue, w: c.width, h: c.height }; });

  await go("/"); await p.evaluate(() => localStorage.clear()); await go("/labels"); await ready();
  let dd = await data();
  check("Artwork panel renders both proofs for LBL-POUCH-EU", (await ink("Approved artwork proof A")).n > 2000 && (await ink("Proposed artwork proof B")).n > 2000);
  check("Proof is drawn at the layout size (80 mm × 8 px/mm wide)", (await ink("Proposed artwork proof B")).w === 640);
  check("DataMatrix drawn by bwip-js has the size the engine computed (20×20)", dd.modules === "20", dd.modules);
  check("CO-1042 proposed artwork passes the layout check", dd.issues === "0");
  const reg = await p.locator('[data-testid="art-regions"]').innerText();
  check("Pixel diff finds changed regions on the sterility symbol and statement only", /PEU-STSYM/.test(reg) && /PEU-STTXT/.test(reg) && !/PEU-UDI|PEU-NAME|PEU-TEMP/.test(reg), reg.replace(/\n/g, " | "));
  check("Element-level diff lists the two content changes", /PEU-STSYM\s*text/.test(await p.locator('[data-testid="art-struct"]').innerText()) && /PEU-STTXT\s*text/.test(await p.locator('[data-testid="art-struct"]').innerText()));
  await p.click('[data-testid="art-overlay-btn"]'); await ready();
  const ov = await ink("Pixel difference overlay");
  check("Overlay marks removed (red) and added (blue) ink", ov.red > 200 && ov.blue > 200, JSON.stringify(ov));

  // S9 (after a first check run, so the change arrives after verification)
  await go("/verification"); await p.click('[data-testid="run-checks"]'); await p.waitForTimeout(300);
  await go("/labels"); await ready();
  await p.click('[data-testid="s9-apply"]'); await ready(); dd = await data();
  const iss = await p.locator('[data-testid="art-issues"]').innerText();
  check("S9: layout rev 2 makes the layout check fail on PEU-STTXT", dd.issues === "1" && /PEU-STTXT: text needs 5 lines/.test(iss) && /would not print/.test(iss), iss);
  check("S9: element diff reports the narrowed statement box", /PEU-STTXT\s*resized\s*Box resized 74 × 11.6 → 44 × 11.6 mm/.test(await p.locator('[data-testid="art-struct"]').innerText()));
  await go("/verification"); let t = await p.evaluate(() => document.body.innerText);
  check("S9: Verification warns that the layout changed since RUN-1", /Inputs changed since RUN-1/.test(t) && /LAY-POUCH-EU: checked rev 1, current 2/.test(t));
  await p.click('[data-testid="run-checks"]'); await p.waitForTimeout(400);
  const artRows = () => p.locator('[data-testid="check-table"] tbody tr').evaluateAll((rs) => rs.map((r) => Array.from(r.cells).map((c) => c.innerText.trim())).filter((c) => c[0] === "CHK-ART-LAYOUT").map((c) => `${c[2]}|${c[3]}|${c[6]}`));
  let rows = await artRows();
  check("S9: re-run records CHK-ART-LAYOUT FAIL on LBL-POUCH-EU and PASS elsewhere", rows.length === 9 && rows.filter((r) => /FAIL/.test(r)).join() === "LBL-POUCH-EU|EU|FAIL", rows.join(" ; "));
  await go("/release"); t = await p.evaluate(() => document.body.innerText);
  const eu = await p.locator('[data-testid="conditions-EU"]').innerText();
  const us = await p.locator('[data-testid="conditions-US"]').innerText();
  check("S9: EU gate lists the artwork failure; US gate does not", /CHK-ART-LAYOUT failed on LBL-POUCH-EU/.test(eu) && !/CHK-ART-LAYOUT/.test(us));
  await go("/labels"); await ready();
  await p.click('[data-testid="s9-fix"]'); await ready(); dd = await data();
  check("S9: corrected layout rev 3 fits", dd.issues === "0");
  await go("/verification"); await p.click('[data-testid="run-checks"]'); await p.waitForTimeout(400);
  rows = await artRows();
  check("S9: after the fix and a re-run all 9 CHK-ART-LAYOUT results pass", rows.length === 9 && rows.every((r) => /PASS/.test(r)), rows.join(" ; "));
  await go("/guide");
  check("Guide lists S9 as walked through", /S9[\s\S]{0,300}Walked through/.test(await p.evaluate(() => document.body.innerText)));

  // live similarity ranker (3 Dec 2026)
  await go("/review");
  await p.waitForSelector('[data-testid="live-ranker"][data-neural="1"]', { timeout: 120000 }).catch(() => {});
  const rk = await p.locator('[data-testid="live-ranker"] > .scroll-x tbody tr').evaluateAll((rs) => rs.map((r) => Array.from(r.cells).map((c) => c.innerText.trim())));
  check("Live ranker lists IFU-RESIDUE first by the neural and the lexical score, marked not validated", rk.length >= 2 && rk[0][1] === "IFU-RESIDUE" && parseFloat(rk[0][2]) > parseFloat(rk[1][2]) && parseFloat(rk[0][3]) > parseFloat(rk[1][3]) && /not validated/i.test(rk[0][4]), JSON.stringify(rk.slice(0, 2)));

  const ev = await p.locator('[data-testid="ranker-eval"]').innerText();
  const evn = ev.replace(/\s+/g, " ");
  check("Ranker leave-one-out result is shown with counts for the baseline and the neural model", /41 \/ 55 first/.test(evn) && /34 \/ 59 first/.test(evn) && /Neural model[^|]*49 \/ 55 first/.test(evn), evn.slice(0, 400));
  // replay of 21 synthetic change orders
  await go("/guide"); await p.click('[data-testid="replay-run"]'); await p.waitForSelector('[data-testid="replay-summary"]', { timeout: 30000 });
  const rs = (await p.locator('[data-testid="replay-summary"]').innerText()).replace(/\s+/g, " ");
  const rrows = await p.locator('[data-testid="replay-table"] tbody tr').count();
  check("Replay runs in the browser: 21 change orders, 13 / 15 seeded defects blocked, 0 / 6 false alarms", rrows === 21 && /13 \/ 15/.test(rs) && /0 \/ 6/.test(rs) && /6 \/ 6/.test(rs), rs);

  // phone width
  await p.setViewportSize({ width: 375, height: 800 }); await go("/labels"); await ready();
  const ow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check("Label workspace with artwork panel has no horizontal overflow at 375 px", ow <= 0, `${ow}px`);
  check("No page or console errors", errors.length === 0, errors.join(" | "));
  await b.close();
  const n = results.filter((r) => r.ok).length;
  console.log(`\n${n} passed, ${results.length - n} failed`);
  process.exit(n === results.length ? 0 : 1);
})();
