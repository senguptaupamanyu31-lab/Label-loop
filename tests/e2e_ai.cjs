// Browser tests for the on-device AI model. Needs the built app served (default http://localhost:4173/).
// Run: NODE_PATH=$(npm root -g) CHROME=/usr/bin/google-chrome node tests/e2e_ai.cjs
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), os = require("os");
const OUT = process.env.OUT || path.join(os.tmpdir(), "labelloop-e2e-ai"); fs.mkdirSync(OUT, { recursive: true });
const base = process.env.BASE || "http://localhost:4173/";
const SHA = "afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1";
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok: !!ok, detail }); console.log((ok ? "PASS " : "FAIL ") + name + (detail ? "  — " + detail : "")); };

async function session(b, setup) {
  const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, acceptDownloads: true });
  const p = await ctx.newPage();
  const errs = [], urls = [];
  p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  p.on("request", (r) => urls.push(r.url())); p.on("dialog", (d) => d.accept());
  if (setup) await setup(p);
  const go = async (r) => { await p.goto(base + "#" + r); await p.waitForTimeout(350); };
  const text = async () => p.evaluate(() => document.body.innerText);
  const phase = async () => p.locator('[data-testid="ai-phase"]').getAttribute("data-phase");
  await go("/"); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  return { ctx, p, errs, urls, go, text, phase };
}
const evidence = async (S, name) => {
  await S.go("/evidence");
  const [dj] = await Promise.all([S.p.waitForEvent("download"), S.p.locator('[data-testid="dl-json"]').click()]);
  const f = path.join(OUT, name); await dj.saveAs(f); return JSON.parse(fs.readFileSync(f, "utf8"));
};

(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});

  // ---------------------------------------------------------------- 1. model on: loads, verifies, ranks, explains, is recorded
  {
    const S = await session(b); const { p } = S;
    const t0 = Date.now();
    await p.waitForSelector('[data-testid="ai-phase"][data-phase="ready"]', { state: "attached", timeout: 120000 }).catch(() => {});
    check("Model loads in the browser and passes its SHA-256 check", (await S.phase()) === "ready", `${Date.now() - t0} ms, phase ${await S.phase()}`);
    await p.locator('[data-testid="next-step"]').click(); await p.waitForTimeout(400); // confirm intake
    await S.go("/review");
    await p.waitForSelector('[data-testid="live-ranker"][data-neural="1"]', { timeout: 60000 }).catch(() => {});
    const rows = await p.locator('[data-testid="live-ranker"] > .scroll-x tbody tr').evaluateAll((rs) => rs.map((r) => Array.from(r.cells).map((c) => c.innerText.trim())));
    check("Live ranker: IFU-RESIDUE first, neural 0.601 and lexical 0.219, far above the next candidate", rows.length === 5 && rows[0][1] === "IFU-RESIDUE" && rows[0][2] === "0.601" && rows[0][3] === "0.219" && parseFloat(rows[1][2]) < 0.4 && /not validated/.test(rows[0][4]), JSON.stringify(rows.slice(0, 2)));
    const card = (await p.locator('[data-testid="t2-card"]').innerText()).replace(/\s+/g, " ");
    check("Suggestion card is driven by the live model: placed 1 of 60, computed on this device", /AI proposal · placed 1 of 60/.test(card) && /computed on this device/.test(card));
    const why = (await p.locator('[data-testid="t2-why"]').innerText()).replace(/\s+/g, " ");
    check("Explanation is computed from scores: closest linked text and the overlapping word", /Sterilised using ethylene oxide/.test(why) && /similarity 0\.564/.test(why) && /sterilant/.test(why) && /not written by a model/.test(why), why.slice(0, 220));
    check("Live check: the model's top open candidate equals the recorded suggestion", /same element as the recorded suggestion/.test(await p.locator('[data-testid="t2-live-check"]').innerText()));
    const ev = (await p.locator('[data-testid="ranker-eval"]').innerText()).replace(/\s+/g, " ");
    check("Leave-one-link-out in the browser equals the Node test: baseline 41/55 and 34/59, neural 49/55 and 36/59, combined 48/55 and 36/59",
      /Lexical baseline[^N]*41 \/ 55 first · 49 \/ 55 in top 3 34 \/ 59 first · 40 \/ 59 in top 3/.test(ev) && /Neural model[^C]*49 \/ 55 first · 51 \/ 55 in top 3 36 \/ 59 first · 41 \/ 59 in top 3/.test(ev) && /Combined[^S]*48 \/ 55 first · 52 \/ 55 in top 3 36 \/ 59 first · 42 \/ 59 in top 3/.test(ev), ev.slice(0, 520));
    check("No illustrative tag while the model is live", !/Suggestion recorded, not live/.test(await p.locator("#sec-t2").innerText()) && /computed live by the on-device model/.test(await p.locator('[data-testid="t2-label"]').innerText()));
    await p.locator("#sec-t2").screenshot({ path: path.join(OUT, "ai_t2_live.png") });

    // free-text search by meaning
    const tryIt = async (q) => { await p.fill('[data-testid="ai-try-input"]', q); await p.locator('[data-testid="ai-try-go"]').click(); await p.waitForFunction((qq) => { const e = document.querySelector('[data-testid="ai-try"]'); return e && e.innerText.includes(`“${qq}”`); }, q, { timeout: 20000 });
      return p.locator('[data-testid="ai-try-results"] tbody tr').evaluateAll((rs) => rs.map((r) => Array.from(r.cells).map((c) => c.innerText.trim()))); };
    let tr = await tryIt("can it be used twice");
    check("Try the model: 'can it be used twice' finds 'For single use only. Do not reuse.' with no shared word", tr[0][1] === "IFU-SU" && parseFloat(tr[0][3]) > 0.5 && parseFloat(tr[1][3]) < 0.3, JSON.stringify(tr.slice(0, 2)));
    tr = await tryIt("keep it cold");
    check("Try the model: 'keep it cold' finds the storage temperature text", tr[0][1] === "IFU-STORAGE" && /Store between/.test(tr[0][4]), JSON.stringify(tr[0]));
    const before = await p.evaluate(() => localStorage.getItem("labelloop-demo-state-v2"));
    tr = await tryIt("expiry date");
    check("Try the model is read-only: the stored state is unchanged by a search", before === await p.evaluate(() => localStorage.getItem("labelloop-demo-state-v2")) && /Use-by date/.test(tr[0][4]), JSON.stringify(tr[0]));
    await p.locator('[data-testid="ai-try"]').screenshot({ path: path.join(OUT, "ai_try.png") });

    // decision carries the model evidence
    await p.locator('[data-testid="t2-accept"]').click(); await p.waitForTimeout(400);
    let m = await evidence(S, "evidence_live_accept.json");
    const mr = (m.t2.model_runs || [])[0] || {};
    check("Reviewer acceptance records the model run: model id, pinned SHA-256, position 1 of 60, scores", m.t2.ran_live === true && mr.model === "Xenova/all-MiniLM-L6-v2" && mr.sha256 === SHA && mr.element === "IFU-RESIDUE" && mr.position === 1 && mr.candidates === 60 && mr.neural === 0.601 && mr.lexical === 0.219 && mr.top_open_candidate === "IFU-RESIDUE" && /WebAssembly/.test(mr.runtime), JSON.stringify(mr));
    check("Decision log names the model", m.decisions.some((d) => /on-device model Xenova\/all-MiniLM-L6-v2 placed it 1 of 60/.test(d.detail)));
    const ifu = (mm) => mm.impact.filter((r) => r.item === "IFU-LL100" && r.applicability !== "not_applicable");
    check("Acceptance alone still creates no link (IFU-RESIDUE stays undetermined)", ifu(m).length > 0 && ifu(m).every((r) => r.undetermined.includes("IFU-RESIDUE") && !r.affected.includes("IFU-RESIDUE")), JSON.stringify(ifu(m).map((r) => [r.market, r.outcome, r.undetermined])));
    check("Evidence page shows the model run", /placed IFU-RESIDUE 1 of 60/.test((await p.locator('[data-testid="ev-t2"]').innerText()).replace(/\s+/g, " ")));
    await S.go("/review"); await p.locator('[data-testid="t2-owner"]').click(); await p.waitForTimeout(500);
    const after = (await p.locator('[data-testid="t2-card"]').innerText()).replace(/\s+/g, " ");
    check("After data-owner approval the card keeps the stored model ranking with the decision", /link approved by data owner/.test(after) && /placed this element 1 of 60/.test(after) && /Stored with the decision/.test(after), after.slice(0, 200));
    m = await evidence(S, "evidence_live_owner.json");
    check("Only the data-owner approval changes the outcome: IFU-RESIDUE is now an affected element", ifu(m).length > 0 && ifu(m).every((r) => r.affected.includes("IFU-RESIDUE") && !r.undetermined.includes("IFU-RESIDUE")), JSON.stringify(ifu(m).map((r) => [r.market, r.outcome, r.undetermined])));

    // guide: model facts and replay measurement
    await S.go("/guide");
    const facts = (await p.locator('[data-testid="ai-facts"]').innerText()).replace(/\s+/g, " ");
    check("Guide states what the model is, its hash, licence and limits", facts.includes(SHA) && /Apache-2\.0/.test(facts) && /22\.6 million parameters/.test(facts) && /No text is sent to any service/.test(facts) && /Ready: file verified/.test(facts), facts.slice(0, 160));
    await p.click('[data-testid="replay-run"]'); await p.waitForSelector('[data-testid="replay-ai"]', { timeout: 60000 }).catch(() => {});
    const ra = (await p.locator('[data-testid="replay-ai"]').count()) ? (await p.locator('[data-testid="replay-ai"]').innerText()).replace(/\s+/g, " ") : "";
    const rs = (await p.locator('[data-testid="replay-summary"]').innerText()).replace(/\s+/g, " ");
    check("Replay with the model: rules still 13 / 15; ranker first in 4 of 5 hidden-link cases; CO-R20 placed 1 of 60, CO-R21 placed 13 of 67", /13 \/ 15/.test(rs) && /ranked first in 4 of 5/.test(ra) && /CO-R20 placed 1 of 60/.test(ra) && /CO-R21 placed 13 of 67/.test(ra), ra.slice(0, 300));
    await p.locator("#ai-model").screenshot({ path: path.join(OUT, "ai_guide.png") });

    const origin = new URL(base).origin, outside = S.urls.filter((u) => /^https?:/.test(u) && new URL(u).origin !== origin);
    check("Nothing leaves the site: every request in the session went to the app's own origin", outside.length === 0, `${S.urls.length} requests; outside: ${outside.slice(0, 3).join(", ") || "none"}`);
    check("Model, vocabulary and runtime were each fetched from the app itself", ["model_quantized.onnx", "vocab.txt", ".wasm"].every((k) => S.urls.some((u) => u.includes(k))));

    // phone width
    await p.setViewportSize({ width: 375, height: 800 }); await S.go("/review"); await p.waitForTimeout(500);
    const ow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check("Review page with the AI card has no horizontal overflow at 375 px", ow <= 0, `${ow}px`);
    await S.go("/guide"); const ow2 = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check("Guide page with the model card has no horizontal overflow at 375 px", ow2 <= 0, `${ow2}px`);
    check("Model on: no page or console errors", S.errs.length === 0, S.errs.join(" | "));
    await S.ctx.close();
  }

  // ---------------------------------------------------------------- 2. model file unreachable: the app falls back and says so
  {
    const S = await session(b, async (p) => { await p.route("**/models/**", (r) => r.abort()); }); const { p } = S;
    await p.waitForSelector('[data-testid="ai-phase"][data-phase="error"]', { state: "attached", timeout: 60000 }).catch(() => {});
    check("Model unreachable: status is 'not loaded', nothing crashes", (await S.phase()) === "error");
    await p.locator('[data-testid="next-step"]').click(); await p.waitForTimeout(400);
    await S.go("/review");
    const sec = (await p.locator("#sec-t2").innerText()).replace(/\s+/g, " ");
    check("Fallback: lexical baseline only, suggestion labelled recorded and illustrative", (await p.locator('[data-testid="live-ranker"]').getAttribute("data-neural")) === "0" && /lexical baseline only/i.test(sec) && /Suggestion recorded, not live/i.test(sec) && /ILLUSTRATIVE OUTPUT/.test(sec) && /AI proposal · rank 1/.test(sec) && !/computed on this device/.test(sec));
    const rows = await p.locator('[data-testid="live-ranker"] > .scroll-x tbody tr').evaluateAll((rs) => rs.map((r) => Array.from(r.cells).map((c) => c.innerText.trim())));
    check("Fallback ranker still lists IFU-RESIDUE first by the lexical score", rows[0][1] === "IFU-RESIDUE" && rows[0][2] === "0.219", JSON.stringify(rows[0]));
    check("Fallback: 'try the model' is disabled", await p.locator('[data-testid="ai-try-go"]').isDisabled() && await p.locator('[data-testid="ai-try-input"]').isDisabled());
    await p.locator('[data-testid="t2-accept"]').click(); await p.waitForTimeout(400);
    const m = await evidence(S, "evidence_fallback.json");
    check("Fallback evidence says so: T2 not live, illustrative note, no model run", m.t2.ran_live === false && m.t2.note === "T2: illustrative output, not a live model run" && !m.t2.model_runs && !m.decisions.some((d) => /on-device model/.test(d.detail)));
    await S.go("/guide"); await p.click('[data-testid="replay-run"]'); await p.waitForSelector('[data-testid="replay-summary"]', { timeout: 30000 });
    check("Fallback: the replay still runs on rules alone and says the ranker measurement is not shown", /13 \/ 15/.test((await p.locator('[data-testid="replay-summary"]').innerText()).replace(/\s+/g, " ")) && (await p.locator('[data-testid="replay-ai-off"]').count()) === 1 && (await p.locator('[data-testid="replay-ai"]').count()) === 0);
    check("Fallback: the only console errors are the blocked model requests", S.errs.every((e) => /Failed to load resource|net::ERR_FAILED/.test(e)), S.errs.join(" | "));
    await p.locator("#ai-model").screenshot({ path: path.join(OUT, "ai_guide_fallback.png") });
    // the model becomes reachable again: one click on the status chip retries and the live ranking appears
    await p.unroute("**/models/**");
    await p.locator('#ai-model [data-testid="ai-chip"]').click();
    await p.waitForSelector('[data-testid="ai-phase"][data-phase="ready"]', { state: "attached", timeout: 120000 }).catch(() => {});
    check("Retry from the status chip loads the model once it is reachable", (await S.phase()) === "ready");
    await S.go("/review"); await p.waitForSelector('[data-testid="live-ranker"][data-neural="1"]', { timeout: 60000 }).catch(() => {});
    const sec2 = (await p.locator("#sec-t2").innerText()).replace(/\s+/g, " ");
    check("After the retry the ranker is neural; the earlier decision keeps its record without a model run", (await p.locator('[data-testid="live-ranker"]').getAttribute("data-neural")) === "1" && /accepted by reviewer/.test(sec2) && !/Stored with the decision/.test(sec2));
    await S.ctx.close();
  }

  // ---------------------------------------------------------------- 3. tampered model file: refused (fail closed)
  {
    const S = await session(b, async (p) => { await p.route("**/models/**/model_quantized.onnx", async (r) => { const res = await r.fetch(); const buf = Buffer.from(await res.body()); buf[buf.length - 1000] ^= 0x01; await r.fulfill({ response: res, body: buf }); }); }); const { p } = S;
    await p.waitForSelector('[data-testid="ai-phase"][data-phase="error"]', { state: "attached", timeout: 120000 }).catch(() => {});
    check("One changed bit in the model file: the model is refused", (await S.phase()) === "error");
    await S.go("/guide");
    const facts = (await p.locator('[data-testid="ai-facts"]').innerText()).replace(/\s+/g, " ");
    check("The refusal names the reason: file does not match its pinned SHA-256", /does not match its pinned SHA-256/.test(facts), facts.slice(-200));
    await p.locator('[data-testid="next-step"]').click(); await p.waitForTimeout(400); await S.go("/review");
    check("Tampered model: baseline ranking only", (await p.locator('[data-testid="live-ranker"]').getAttribute("data-neural")) === "0");
    await S.ctx.close();
  }

  fs.writeFileSync(path.join(OUT, "e2e_ai_results.json"), JSON.stringify(results, null, 1));
  const n = results.filter((r) => r.ok).length;
  console.log(`\n${n} passed, ${results.length - n} failed`);
  await b.close();
  process.exit(n === results.length ? 0 : 1);
})();
