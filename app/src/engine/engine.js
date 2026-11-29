/* LabelLoop prototype engine — SYNTHETIC DEMO.
 * Deterministic logic only: applicability, impact, completeness, freshness, Stage 4 checks,
 * T2 decision flow (AI output is precomputed and labelled illustrative), RA decision state,
 * review pack, simulated approval, release gate with release-time re-check, evidence manifest.
 * Runs unchanged in the browser (global LabelLoop) and in Node (module.exports).
 * Principle: AI proposes. Deterministic checks verify. Humans release.
 */
(function (root) {
  "use strict";

  // ------------------------------------------------------------------ utilities
  const CORE = ["source_system", "record_id", "revision", "approval_state", "retrieved_at"];
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const uniq = (a) => Array.from(new Set(a));
  const dateOnly = (iso) => iso.slice(0, 10);
  const daysBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;
  const addMinutes = (iso, m) => new Date(Date.parse(iso) + m * 60000).toISOString().replace(".000Z", "Z");

  function stableStringify(x) {
    if (x === null || typeof x !== "object") return JSON.stringify(x);
    if (Array.isArray(x)) return "[" + x.map(stableStringify).join(",") + "]";
    return "{" + Object.keys(x).sort().map((k) => JSON.stringify(k) + ":" + stableStringify(x[k])).join(",") + "}";
  }

  // SHA-256 (synchronous, UTF-8) so hashing works identically in browser and Node.
  function sha256(str) {
    const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
    const bytes = [];
    const s = unescape(encodeURIComponent(str));
    for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i));
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (let i = 7; i >= 0; i--) bytes.push(i >= 4 ? 0 : (bitLen >>> (i * 8)) & 0xff);
    let H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const W = new Array(64);
    const r = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < bytes.length; o += 64) {
      for (let i = 0; i < 16; i++) W[i] = (bytes[o + 4 * i] << 24) | (bytes[o + 4 * i + 1] << 16) | (bytes[o + 4 * i + 2] << 8) | bytes[o + 4 * i + 3];
      for (let i = 16; i < 64; i++) {
        const s0 = r(W[i - 15], 7) ^ r(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        const s1 = r(W[i - 2], 17) ^ r(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
        const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H = H.map((v, i) => (v + [a, b, c, d, e, f, g, h][i]) | 0);
    }
    return H.map((v) => (v >>> 0).toString(16).padStart(8, "0")).join("");
  }

  function gtinCheckDigitOk(gtin) {
    if (!/^\d{14}$/.test(gtin)) return false;
    let sum = 0;
    for (let i = 0; i < 13; i++) sum += Number(gtin[i]) * (i % 2 === 0 ? 3 : 1);
    return (10 - (sum % 10)) % 10 === Number(gtin[13]);
  }

  function revNewer(a, b) { // is revision a newer than b? natural compare (R3 > R2, D > C, 5 > 4)
    return String(a).localeCompare(String(b), undefined, { numeric: true }) > 0;
  }

  // Collections that hold records with Day 8 metadata (list files).
  const LIST_COLLECTIONS = ["plm_change_orders", "plm_packaging", "erp_skus", "rim_registrations", "eqms_changes",
    "labeling_items", "templates", "content_inventories", "content_elements", "content_blocks", "translations",
    "udi_master", "dependency_links", "mapping_validations"];

  // ------------------------------------------------------------------ state
  function createState(bundle) {
    const src = clone(bundle);
    const cfg = src.demo_config;
    return {
      src,
      clock: cfg.demo_clock,
      log: [],               // every decision / action, with user, role, time
      intake: null,          // {by, at, change_order}
      t2: {},                // element -> {reviewer:{decision, reason, by, at}, owner:{by, at, link}}
      ra: {},                // market -> {decision, rationale, by, at}
      reminders: [],
      checkRuns: [],
      acks: {},              // diffId -> {by, at}
      seeded: null,          // {result: caught|missed, by, at}
      approval: null,        // {runId, signatures:[{role, by, at}], confirmedAt}
      releases: {},          // market -> {at, by, outputs}
      reimports: [],         // {record_id, accepted, reasons}
    };
  }

  function tick(state, at) {
    state.clock = at && Date.parse(at) > Date.parse(state.clock) ? at : addMinutes(state.clock, 2);
    return state.clock;
  }

  function people(state) { return state.src.demo_config.people; }

  function requireRole(state, user, role) {
    const p = people(state);
    if (p[role] !== user) throw new Error(`Only the ${role.replace(/_/g, " ")} (${p[role]}) can do this; signed in as ${user}`);
  }

  function record(state, user, role, action, detail, at) {
    const t = tick(state, at);
    state.log.push({ at: t, user, role, action, detail });
    return t;
  }

  // ------------------------------------------------------------------ loading and metadata (fail closed)
  function metaProblems(meta) {
    if (!meta) return ["no metadata"];
    const p = [];
    for (const f of CORE) if (meta[f] === undefined || meta[f] === null || meta[f] === "") p.push(`missing ${f}`);
    if (meta.approval_state && meta.approval_state !== "approved") p.push(`approval_state is '${meta.approval_state}'`);
    return p;
  }

  function inEffect(meta, clock) {
    const d = dateOnly(clock);
    if (meta.superseded) return false;
    if (meta.effective_from && meta.effective_from > d) return false;
    if (meta.effective_to && meta.effective_to < d) return false;
    return true;
  }

  // Returns the current (usable) records of a collection plus rejected ones.
  function current(state, coll) {
    const out = [], rejected = [];
    for (const r of state.src[coll] || []) {
      const p = metaProblems(r.meta);
      if (p.length) { rejected.push({ collection: coll, record_id: r.meta && r.meta.record_id, problems: p }); continue; }
      if (inEffect(r.meta, state.clock)) out.push(r);
    }
    return { records: out, rejected };
  }

  function loadView(state) {
    const v = { rejected: [] };
    for (const c of LIST_COLLECTIONS) {
      const { records, rejected } = current(state, c);
      v[c] = records; v.rejected.push(...rejected);
    }
    // PLM attributes: one current record per attribute, else fail closed
    v.attributes = {}; v.attributeProblems = [];
    const dev = (state.src.plm_items || [])[0];
    const byAttr = {};
    for (const a of (dev ? dev.attributes : [])) {
      const p = metaProblems(a.meta);
      if (p.length) { v.rejected.push({ collection: "plm_items", record_id: a.meta && a.meta.record_id, problems: p }); continue; }
      if (inEffect(a.meta, state.clock)) (byAttr[a.attribute] = byAttr[a.attribute] || []).push(a);
    }
    for (const [k, list] of Object.entries(byAttr)) {
      if (list.length > 1) v.attributeProblems.push(`${k}: ${list.length} current revisions`);
      else v.attributes[k] = list[0];
    }
    for (const single of ["symbol_map", "requirement_library", "freshness_policy", "keyword_baseline"]) {
      const obj = state.src[single];
      const m = obj && obj.meta;
      if (single === "requirement_library") {
        v.rules = []; v.udiRules = obj ? obj.udi_trigger_rules : [];
        for (const r of (obj ? obj.rules : [])) {
          const p = metaProblems(r.meta);
          if (p.length) v.rejected.push({ collection: "requirement_library", record_id: r.rule, problems: p });
          else if (inEffect(r.meta, state.clock)) v.rules.push(r);
        }
        continue;
      }
      const p = metaProblems(m);
      if (p.length) { v.rejected.push({ collection: single, record_id: m && m.record_id, problems: p }); v[single] = null; }
      else v[single] = obj;
    }
    const hr = state.src.demo_config.high_risk_attributes;
    v.highRisk = metaProblems(hr.meta).length ? null : hr.attributes; // null => treat every attribute as high-risk
    v.isHighRisk = (a) => (v.highRisk ? v.highRisk.includes(a) : true);
    v.elementsById = Object.fromEntries(v.content_elements.map((e) => [e.element, e]));
    v.itemsById = Object.fromEntries(v.labeling_items.map((i) => [i.item, i]));
    v.pkgById = Object.fromEntries(v.plm_packaging.map((p) => [p.level, p]));
    return v;
  }

  // ------------------------------------------------------------------ change intake (SC1)
  function changeOrder(state) {
    const v = loadView(state);
    const co = v.plm_change_orders[0] || null;
    return { co, metadata: co ? CORE.map((f) => [f, co.meta[f]]) : [], confirmed: state.intake };
  }

  function confirmIntake(state, user) {
    requireRole(state, user, "labeling_lead");
    const { co } = changeOrder(state);
    if (!co) throw new Error("No current change order could be loaded");
    const at = record(state, user, "labeling_lead", "Change intake confirmed", `${co.id}: ${co.attribute_changes.map((c) => `${c.attribute} ${c.from_value} → ${c.to_value}`).join("; ")}`);
    state.intake = { change_order: co.id, by: user, at };
  }

  function changedAttributes(state, v) {
    const co = (v || loadView(state)).plm_change_orders[0];
    return co ? co.attribute_changes : [];
  }

  // ------------------------------------------------------------------ applicability (D10-6)
  function applicability(v, item, market) {
    const tm = item.template_markets;
    const skus = v.erp_skus.filter((s) => s.packaging_levels.includes(item.packaging_level));
    if (!tm || !tm.length || !skus.length)
      return { status: "applicable", established: false, rule: "Applicability not established from approved data; treated as applicable and shown as cannot determine (D10-6)" };
    const inTemplate = tm.includes(market);
    const sold = skus.filter((s) => s.sold_in.includes(market)).map((s) => s.sku);
    if (!inTemplate) return { status: "not_applicable", established: true, rule: `Template ${item.template} is for ${tm.join(", ")} only` };
    if (!sold.length) return { status: "conflict", established: true, rule: `Applicability conflict: template ${item.template} lists ${market}, but no SKU containing ${item.packaging_level} is sold in ${market}. Data owner must resolve` };
    return { status: "applicable", established: true, rule: `Template ${item.template} lists ${market}; ${sold.join(", ")} (contains ${item.packaging_level}) sold in ${market}`, skus: sold };
  }

  // ------------------------------------------------------------------ completeness (D8-6)
  function completeness(v, itemId) {
    const inv = v.content_inventories.find((c) => c.item === itemId);
    const tpl = v.templates.find((t) => t.item === itemId);
    if (!inv || !tpl) return { reconciled: false, reason: !inv ? "No approved content inventory" : "No approved template", expected: inv ? inv.expected_elements : [], rendered: tpl ? tpl.slots : [], extra: [], missing: [] };
    const extra = tpl.slots.filter((s) => !inv.expected_elements.includes(s));
    const missing = inv.expected_elements.filter((e) => !tpl.slots.includes(e));
    const unknown = uniq([...tpl.slots, ...inv.expected_elements]).filter((e) => !v.elementsById[e]);
    const reconciled = !extra.length && !missing.length && !unknown.length;
    let reason = reconciled ? `${inv.expected_elements.length} of ${inv.expected_elements.length} elements reconciled` : [
      extra.length ? `rendered but not in inventory: ${extra.join(", ")}` : "",
      missing.length ? `in inventory but not rendered: ${missing.join(", ")}` : "",
      unknown.length ? `no approved element record: ${unknown.join(", ")}` : ""].filter(Boolean).join("; ");
    return { reconciled, reason, expected: inv.expected_elements, rendered: tpl.slots, extra, missing, unknown, inventory_revision: inv.meta.revision, template_revision: tpl.meta.revision };
  }

  // ------------------------------------------------------------------ impact (SC2, SC3)
  function elementStatus(v, el, attr) {
    const linked = v.dependency_links.some((l) => l.from === attr && l.to_element === el);
    if (linked) return { status: "linked" };
    const val = v.mapping_validations.find((m) => m.element === el && m.attribute === attr);
    if (v.isHighRisk(attr)) {
      if (val && val.status === "validated_unlinked") return { status: "validated_unlinked" };
      if (val && val.status === "validated_linked") return { status: "undetermined", reason: "Validation says linked but no approved link exists" };
      return { status: "undetermined", reason: `No validated mapping between ${el} and high-risk attribute ${attr}` };
    }
    return { status: "unlinked", reason: "No approved link (attribute is not high-risk)" };
  }

  function impact(state, v) {
    v = v || loadView(state);
    const markets = state.src.demo_config.markets;
    const changes = changedAttributes(state, v).map((c) => c.attribute);
    const rows = [];
    for (const item of v.labeling_items) {
      const comp = completeness(v, item.item);
      for (const m of markets) {
        const app = applicability(v, item, m);
        const row = { item: item.item, market: m, applicability: app, completeness: comp, outcome: null, affected: [], undetermined: [], proof: null, reasons: [], path: null };
        if (app.status === "not_applicable") { rows.push(row); continue; }
        if (app.status === "conflict" || !app.established) row.reasons.push(app.rule);
        if (v.attributeProblems.length) row.reasons.push(...v.attributeProblems);
        const els = uniq([...(comp.expected || []), ...(comp.rendered || [])]);
        for (const a of changes) for (const e of els) {
          const st = elementStatus(v, e, a);
          if (st.status === "linked") row.affected.push({ element: e, attribute: a });
          else if (st.status === "undetermined") row.undetermined.push({ element: e, attribute: a, reason: st.reason, inInventory: (comp.expected || []).includes(e) });
        }
        if (!comp.reconciled) row.reasons.push(`Inventory not reconciled: ${comp.reason}`);
        if (row.affected.length && app.status !== "conflict") {
          row.outcome = "affected";
          const sk = (app.skus || []).join("/");
          row.path = `${uniq(row.affected.map((x) => x.attribute)).join(", ")} > ${row.affected.map((x) => x.element).join(" + ")} > ${item.item} > ${item.packaging_level}${sk ? " > " + sk : ""} > ${m}`;
        } else if (row.reasons.length || row.undetermined.length) {
          row.outcome = "cannot_determine";
        } else {
          row.outcome = "unaffected";
          row.proof = `${comp.reason}; none linked to ${changes.join(", ")}` + (changes.some((a) => v.isHighRisk(a)) ? " (all validated unlinked)" : "");
        }
        for (const u of row.undetermined) row.reasons.push(`${u.element}: ${u.reason}`);
        rows.push(row);
      }
    }
    return rows;
  }

  // ------------------------------------------------------------------ freshness (D8-7)
  function freshness(state, v) {
    v = v || loadView(state);
    const policy = v.freshness_policy ? v.freshness_policy.max_age_days : null;
    const recs = [];
    const add = (r, scopeMarket) => r && r.meta && recs.push({ meta: r.meta, market: scopeMarket || null });
    for (const c of LIST_COLLECTIONS) for (const r of v[c]) add(r, r.market);
    for (const a of Object.values(v.attributes)) add(a);
    for (const r of v.rules) add(r);
    for (const s of ["symbol_map", "freshness_policy", "keyword_baseline"]) add(v[s]);
    const out = recs.map(({ meta, market }) => {
      const age = daysBetween(meta.retrieved_at, state.clock);
      const limit = policy ? policy[meta.source_system] : undefined;
      const stale = limit === undefined ? true : age > limit || age < -1e-9;
      return { system: meta.source_system, record_id: meta.record_id, revision: meta.revision, retrieved_at: meta.retrieved_at, age_days: Math.round(age * 10) / 10, limit_days: limit, stale, market,
        reason: limit === undefined ? "No freshness policy for this source (fail closed)" : age < 0 ? "Retrieved-at is in the future" : stale ? `${Math.floor(age)} days old; policy ${limit} days` : "" };
    });
    const badges = {};
    for (const r of out) {
      const b = badges[r.system] = badges[r.system] || { system: r.system, records: 0, stale: 0, max_age_days: 0, limit_days: r.limit_days };
      b.records++; if (r.stale) b.stale++; b.max_age_days = Math.max(b.max_age_days, r.age_days);
    }
    return { records: out, stale: out.filter((r) => r.stale), badges: Object.values(badges) };
  }

  // Re-import of a source record (case S4): accepted only if it is genuinely newer and valid.
  function reimport(state, user, newRecords, collection) {
    collection = collection || "rim_registrations";
    const results = [];
    for (const nr of newRecords) {
      const list = state.src[collection];
      const old = list.find((r) => r.meta.record_id === nr.meta.record_id && !r.meta.superseded);
      const reasons = metaProblems(nr.meta);
      if (old) {
        if (!(Date.parse(nr.meta.retrieved_at) > Date.parse(old.meta.retrieved_at))) reasons.push("retrieved-at is not newer than the stale record");
        if (!revNewer(nr.meta.revision, old.meta.revision)) reasons.push(`revision ${nr.meta.revision} is not newer than ${old.meta.revision}`);
      }
      const probeClock = Date.parse(nr.meta.retrieved_at) > Date.parse(state.clock) ? nr.meta.retrieved_at : state.clock;
      if (!inEffect(nr.meta, probeClock)) reasons.push("not in effect (effective dates or superseded)");
      const policy = state.src.freshness_policy.max_age_days[nr.meta.source_system];
      if (policy === undefined || daysBetween(nr.meta.retrieved_at, probeClock) > policy) reasons.push("still outside the freshness policy");
      const accepted = reasons.length === 0;
      if (accepted) {
        if (old) old.meta.superseded = true;
        list.push(clone(nr));
      }
      const r = { record_id: nr.meta.record_id, revision: nr.meta.revision, accepted, reasons };
      state.reimports.push(r); results.push(r);
      record(state, user, "data_steward", accepted ? "Source re-import accepted" : "Source re-import rejected", `${nr.meta.record_id} rev ${nr.meta.revision}${accepted ? "" : ": " + reasons.join("; ")}`, accepted ? nr.meta.retrieved_at : undefined);
    }
    return results;
  }

  // ------------------------------------------------------------------ rendering (stand-in for the labeling tool)
  function render(state, itemId, market, opts) {
    opts = opts || {};
    const v = opts.view || loadView(state);
    const item = v.itemsById[itemId];
    const tpl = v.templates.find((t) => t.item === itemId);
    const used = {};
    const use = (m) => { if (m) used[m.record_id] = m.revision; };
    use(item && item.meta); use(tpl && tpl.meta);
    const attrVal = (a) => {
      if (opts.attrOverride && a in opts.attrOverride) return opts.attrOverride[a];
      const r = v.attributes[a]; use(r && r.meta); return r ? r.value : undefined;
    };
    const sm = v.symbol_map; use(sm && sm.meta);
    const langs = item ? item.languages : [];
    const blockTexts = (blockId) => {
      const cb = v.content_blocks.find((b) => b.content_block === blockId); use(cb && cb.meta);
      const t = {};
      for (const L of langs) {
        const tr = v.translations.find((x) => x.content_block === blockId && x.language === L);
        if (tr) { t[L] = tr.text; use(tr.meta); }
      }
      return { block: blockId, exists: !!cb, texts: t };
    };
    const out = [];
    for (const elId of (tpl ? tpl.slots : [])) {
      const el = v.elementsById[elId];
      if (!el) { out.push({ element: elId, error: "no approved element record" }); continue; }
      use(el.meta);
      // Inputs the element depends on through approved links count as checked inputs too, even when the
      // renderer does not read them (e.g. a static storage block linked to ATT-STORAGE). Release re-check relies on this.
      for (const l of v.dependency_links) if (l.to_element === elId) { use(l.meta); const ar = v.attributes[l.from]; if (ar) use(ar.meta); }
      const b = el.binding;
      if (b.markets && !b.markets.includes(market)) continue;
      const ov = tpl.overrides && tpl.overrides[elId];
      const r = { element: elId, kind: el.kind, binding: b.type };
      if (ov && ov.type === "literal_symbol") { r.symbol_clause = ov.clause; r.hardcoded = true; r.text = `[symbol ${ov.clause}]`; out.push(r); continue; }
      switch (b.type) {
        case "attr": r.text = String(attrVal(b.attribute)); break;
        case "symbol_static": {
          const s = sm && sm.static[b.symbol];
          r.symbol = b.symbol; r.symbol_clause = s ? s.clause : null;
          r.text = `[${s ? s.title : b.symbol}${s ? " " + s.clause : ""}]` + (b.attribute ? " " + attrVal(b.attribute) : "");
          break;
        }
        case "symbol_attr": {
          const val = attrVal(b.attribute); const s = sm && sm.sterility_by_method[val];
          r.symbol_clause = s ? s.clause : null; r.method = val;
          r.text = s ? `[${s.short} · ${s.clause} ${s.title}]` : `[no symbol for ${val}]`; break;
        }
        case "block": Object.assign(r, blockTexts(b.block)); break;
        case "block_by_attr": { const val = attrVal(b.attribute); Object.assign(r, blockTexts(b.prefix + val)); r.method = val; break; }
        case "production": {
          const ps = state.src.production_sample;
          r.field = b.field; r.symbol = b.symbol;
          r.value = b.field === "use_by" ? (b.date_format === "YYYY-MM" ? ps.use_by.slice(0, 7) : ps.use_by) : ps[b.field];
          r.text = `[${b.symbol}] ${r.value}`; break;
        }
        case "udi": {
          const u = v.udi_master.find((x) => x.packaging_level === b.packaging_level); use(u && u.meta);
          const ps = state.src.production_sample;
          const yymmdd = ps.use_by.slice(2, 4) + ps.use_by.slice(5, 7) + ps.use_by.slice(8, 10);
          r.hri = u ? `(01)${u.di}(17)${yymmdd}(10)${ps.lot}` : null; r.packaging_level = b.packaging_level;
          r.text = r.hri || "[no DI in UDI master]"; break;
        }
        case "symbol_table": {
          const val = attrVal("ATT-STMETHOD"); const s = sm && sm.sterility_by_method[val];
          r.entries = [s ? { symbol: s.short, clause: s.clause, title: s.title, attribute: "ATT-STMETHOD" } : { symbol: null, clause: null }]
            .concat(b.static_symbols.map((k) => ({ symbol: k, clause: sm.static[k].clause, title: sm.static[k].title })));
          r.symbol_clause = s ? s.clause : null; Object.assign(r, { blockTexts: blockTexts(b.block) });
          r.text = r.entries.map((e) => `${e.clause} ${e.title}`).join(" | "); break;
        }
        default: r.error = `unknown binding ${b.type}`;
      }
      out.push(r);
    }
    return { item: itemId, market, languages: langs, template: tpl ? tpl.template : null, template_revision: tpl ? tpl.meta.revision : null, elements: out, used };
  }

  // ------------------------------------------------------------------ Stage 4 checks (SC4)
  const EU_LANGS = ["EN", "DE", "FR"];

  function ruleApplies(v, rule, item, market, rendered) {
    if (!rule.jurisdiction.includes(market)) return { applies: false, skip: true };
    const at = rule.applies_to || {};
    const pkg = v.pkgById[item.packaging_level];
    if (at.item_type) { const t = [].concat(at.item_type); if (!t.includes(item.type)) return { applies: false, reason: `Applies to ${t.join("/")} only; this is ${item.type}` }; }
    if (at.packaging_levels && !at.packaging_levels.includes(item.packaging_level)) return { applies: false, reason: `Outside the demo rule scope: this rule is checked on ${at.packaging_levels.join(", ")} and the IFU only (demo simplification; RA decides per packaging level in a real deployment)` };
    if (at.packaging === "sterile_barrier" && !(pkg && pkg.sterile_barrier)) return { applies: false, reason: `${item.packaging_level} is not sterile-barrier packaging` };
    if (at.attribute_condition) for (const [a, val] of Object.entries(at.attribute_condition)) { const r = v.attributes[a]; if (!r || r.value !== val) return { applies: false, reason: `${a} is not '${val}'` }; }
    if (at.element_binding) {
      const [type, attr] = at.element_binding.split(":");
      const has = rendered.elements.some((e) => { const el = v.elementsById[e.element]; return el && (el.binding.type === type && (!attr || el.binding.attribute === attr) || (attr && el.binding.type === "symbol_table" && el.binding.attributes.includes(attr))); });
      if (!has) return { applies: false, reason: `No ${at.element_binding} element on this item` };
    }
    if (at.element_field && !rendered.elements.some((e) => e.field === at.element_field)) return { applies: false, reason: `No ${at.element_field} element on this item` };
    return { applies: true };
  }

  const CHECKS = {
    "CHK-STSYM"(v, item, r) {
      const method = v.attributes["ATT-STMETHOD"] && v.attributes["ATT-STMETHOD"].value;
      const exp = v.symbol_map.sterility_by_method[method];
      const els = r.elements.filter((e) => e.binding === "symbol_attr" || e.binding === "symbol_table" || (e.hardcoded && v.elementsById[e.element].binding.type === "symbol_attr"));
      const bad = els.filter((e) => e.symbol_clause !== exp.clause);
      return { pass: !bad.length, expected: exp.clause, found: uniq(els.map((e) => e.symbol_clause)).join(", "), elements: els.map((e) => e.element),
        detail: bad.length ? `Expected ${exp.clause} found ${bad.map((e) => `${e.symbol_clause} on ${e.element}${e.hardcoded ? " (hard-coded in template)" : ""}`).join("; ")}` : `Expected ${exp.clause} found ${exp.clause}` };
    },
    "CHK-EU-METHOD"(v, item, r) {
      const method = v.attributes["ATT-STMETHOD"].value;
      const el = r.elements.find((e) => e.binding === "block_by_attr" && v.elementsById[e.element].binding.attribute === "ATT-STMETHOD");
      if (!el) return { pass: false, detail: "No sterilisation-method statement on this sterile-barrier label" };
      const expBlock = v.elementsById[el.element].binding.prefix + method;
      const missingL = item.languages.filter((L) => !el.texts[L]);
      const ok = el.block === expBlock && el.exists && !missingL.length;
      return { pass: ok, expected: expBlock, found: el.block, elements: [el.element],
        detail: ok ? `Method statement present in ${item.languages.join(", ")} and matches ${method}` : [el.block !== expBlock ? `statement block ${el.block} does not match ${method}` : "", missingL.length ? `missing languages: ${missingL.join(", ")}` : ""].filter(Boolean).join("; ") };
    },
    "CHK-AR-EU"(v, item, r) {
      const ec = v.symbol_map.static.EC_REP; const d = dateOnly(r.clock);
      const el = r.elements.find((e) => e.symbol === "EU_REP" || (e.symbol === "EC_REP" && ec.accepted_until && d <= ec.accepted_until.EU));
      const ok = !!el && /\S/.test(el.text.replace(/\[[^\]]*\]/, ""));
      return { pass: ok, elements: el ? [el.element] : [], detail: ok ? `${el.symbol === "EU_REP" ? "EU REP" : "EC REP"} symbol and address present` : "No accepted authorised-representative symbol with address" };
    },
    "CHK-MD-EU"(v, item, r) { const el = r.elements.find((e) => e.symbol === "MD"); return { pass: !!el, elements: el ? [el.element] : [], detail: el ? "MD symbol present (presence check)" : "MD symbol missing" }; },
    "CHK-DATE-EU"(v, item, r) { const el = r.elements.find((e) => e.field === "use_by"); const ok = /^\d{4}-\d{2}(-\d{2})?$/.test(el.value); return { pass: ok, elements: [el.element], found: el.value, detail: ok ? `${el.value} shows at least year and month` : `${el.value} does not show year and month` }; },
    "CHK-DATE-US"(v, item, r) { const el = r.elements.find((e) => e.field === "use_by"); const ok = /^\d{4}-\d{2}-\d{2}$/.test(el.value) && !isNaN(Date.parse(el.value)); return { pass: ok, elements: [el.element], found: el.value, detail: ok ? `${el.value} is YYYY-MM-DD` : `${el.value} is not YYYY-MM-DD` }; },
    "CHK-LANG-EU"(v, item, r) {
      const missingItem = EU_LANGS.filter((L) => !item.languages.includes(L));
      const gaps = [];
      for (const e of r.elements) if (e.texts) for (const L of EU_LANGS) if (!e.texts[L]) gaps.push(`${e.element}/${L}`);
      const ok = !missingItem.length && !gaps.length;
      return { pass: ok, detail: ok ? `${EU_LANGS.join(", ")} present from approved translation versions (presence check)` : [missingItem.length ? `item lacks ${missingItem.join(", ")}` : "", gaps.length ? `no approved translation: ${gaps.join(", ")}` : ""].filter(Boolean).join("; ") };
    },
    "CHK-RX-US"(v, item, r) { const el = r.elements.find((e) => e.block === "CB-RX" && e.texts && /Rx only/i.test(e.texts.EN || "")); return { pass: !!el, elements: el ? [el.element] : [], detail: el ? "'Rx only' present" : "'Rx only' statement missing" }; },
    "CHK-GLOSS-US"(v, item, r) { const el = r.elements.find((e) => e.block === "CB-GLOSS-REF"); return { pass: !!el, elements: el ? [el.element] : [], detail: el ? "Symbols-glossary reference present (presence check)" : "Symbols-glossary reference missing" }; },
    "CHK-UDI"(v, item, r) {
      const els = r.elements.filter((e) => e.binding === "udi");
      const problems = [];
      for (const e of els) {
        const m = e.hri && e.hri.match(/^\(01\)(\d{14})\(17\)(\d{6})\(10\)([!-~]{1,20})$/);
        if (!m) { problems.push(`${e.element}: does not parse as GS1 (01)(17)(10)`); continue; }
        if (!gtinCheckDigitOk(m[1])) problems.push(`${e.element}: GTIN ${m[1]} has a wrong check digit`);
        const u = v.udi_master.find((x) => x.packaging_level === e.packaging_level);
        if (!u || u.di !== m[1]) problems.push(`${e.element}: GTIN ${m[1]} does not match UDI master DI ${u ? u.di : "(none)"} for ${e.packaging_level}`);
        const mm = Number(m[2].slice(2, 4)), dd = Number(m[2].slice(4, 6));
        if (mm < 1 || mm > 12 || dd > 31) problems.push(`${e.element}: AI(17) date ${m[2]} invalid`);
      }
      const gt = els.map((e) => (e.hri || "").slice(4, 18));
      return { pass: !problems.length, elements: els.map((e) => e.element), found: gt.join(", "), detail: problems.length ? problems.join("; ") : `GTIN ${gt.join(", ")}: valid check digit, matches DI` };
    },
  };

  function evaluateChecks(state, v) {
    v = v || loadView(state);
    const imp = impact(state, v);
    const results = [], usedByItem = {};
    for (const row of imp) {
      if (row.applicability.status !== "applicable") continue;
      const item = v.itemsById[row.item];
      const rendered = render(state, row.item, row.market, { view: v });
      rendered.clock = state.clock;
      usedByItem[row.item] = Object.assign(usedByItem[row.item] || {}, rendered.used);
      for (const rule of v.rules) {
        const ap = ruleApplies(v, rule, item, row.market, rendered);
        if (ap.skip) continue;
        const base = { item: row.item, market: row.market, check: rule.check, rule: rule.rule, rule_revision: rule.meta.revision, scope: rule.prototype_scope, high_risk: rule.high_risk };
        if (!ap.applies) { results.push(Object.assign(base, { status: "NA", detail: `Not applicable: ${ap.reason}` })); continue; }
        if (!v.symbol_map) { results.push(Object.assign(base, { status: "FAIL", detail: "Symbol map not available (fail closed)" })); continue; }
        let res;
        try { res = CHECKS[rule.check](v, item, rendered); } catch (e) { res = { pass: false, detail: `Check could not run: ${e.message} (fail closed)` }; }
        results.push(Object.assign(base, { status: res.pass ? "PASS" : "FAIL", detail: res.detail, expected: res.expected, found: res.found, elements: res.elements }));
      }
    }
    return { results, usedByItem };
  }

  function runChecks(state, user) {
    const v = loadView(state);
    const { results, usedByItem } = evaluateChecks(state, v);
    const at = record(state, user, "labeling_specialist", "Stage 4 checks run", `${results.filter((r) => r.status === "PASS").length} pass, ${results.filter((r) => r.status === "FAIL").length} fail, ${results.filter((r) => r.status === "NA").length} not applicable`);
    const run = { id: `RUN-${state.checkRuns.length + 1}`, at, by: user, results, usedByItem };
    state.checkRuns.push(run);
    return run;
  }

  function lastRun(state) { return state.checkRuns[state.checkRuns.length - 1] || null; }

  // Release-time re-check (D8-1): which items' checked inputs no longer match current source revisions?
  function revisionDrift(state, v) {
    const run = lastRun(state); if (!run) return [];
    v = v || loadView(state);
    const drift = [];
    for (const [itemId, used] of Object.entries(run.usedByItem)) {
      const now = render(state, itemId, "EU", { view: v }).used;
      const nowUS = render(state, itemId, "US", { view: v }).used;
      Object.assign(now, nowUS);
      const changes = [];
      for (const [rid, rev] of Object.entries(used)) if (now[rid] !== rev) changes.push(`${rid}: checked rev ${rev}, current ${now[rid] || "(none)"}`);
      for (const rid of Object.keys(now)) if (!(rid in used)) changes.push(`${rid}: not in checked inputs`);
      if (changes.length) drift.push({ item: itemId, changes });
    }
    return drift;
  }

  // ------------------------------------------------------------------ T2 (S2): retrieval, baseline, illustrative AI, decisions
  function t2View(state, v) {
    v = v || loadView(state);
    const imp = impact(state, v);
    const changes = changedAttributes(state, v).map((c) => c.attribute).filter((a) => v.isHighRisk(a));
    const kw = v.keyword_baseline || {};
    const ai = state.src.t2_illustrative_output;
    const out = [];
    for (const a of changes) {
      const retrieved = [], validated = [];
      const applicableItems = uniq(imp.filter((r) => r.applicability.status !== "not_applicable").map((r) => r.item));
      for (const it of applicableItems) {
        const comp = completeness(v, it);
        for (const e of comp.expected) {
          const st = elementStatus(v, e, a);
          if (st.status === "validated_unlinked") validated.push(e);
          else retrieved.push({ element: e, item: it, why: st.status === "linked" ? "directly linked" : "mapping not validated against " + a });
        }
      }
      const inventoried = validated.length + retrieved.length;
      // rules-only keyword baseline over retrieved, not-yet-linked passages
      const textOf = (el, it) => { const r = render(state, it, "US", { view: v }).elements.concat(render(state, it, "EU", { view: v }).elements).find((x) => x.element === el); return r ? Object.values(r.texts || {}).join(" ") + " " + (r.text || "") : ""; };
      const words = kw[a] || [];
      const baseline = retrieved.filter((r) => r.why !== "directly linked").map((r) => { const t = textOf(r.element, r.item); const hits = words.filter((w) => t.toLowerCase().includes(w.toLowerCase())); return { element: r.element, item: r.item, suggested: hits.length > 0, keywords: hits }; });
      const suggestions = (ai && ai.attribute === a ? ai.suggestions : []).map((s) => {
        const inSet = retrieved.some((r) => r.element === s.element);
        const d = state.t2[s.element] || {};
        let status = "proposed";
        if (d.reviewer && d.reviewer.decision === "reject") status = "rejected by reviewer";
        else if (d.owner) status = "link approved by data owner";
        else if (d.reviewer) status = "accepted by reviewer; awaiting data-owner approval";
        return Object.assign(clone(s), { inRetrievedSet: inSet, status, decisions: d, label: ai._label });
      });
      out.push({ attribute: a, coverage: { inventoried, validated: validated.length, retrieved: retrieved.length, complete: inventoried === validated.length + retrieved.length }, retrieved, baseline, ai: { label: ai ? ai._label : null, live: false, suggestions } });
    }
    return out;
  }

  function t2ReviewerDecision(state, user, element, decision, reason) {
    requireRole(state, user, "labeling_lead");
    if (decision === "reject" && !(reason && reason.trim())) throw new Error("Rejecting a T2 suggestion requires a reason");
    const at = record(state, user, "labeling_lead", decision === "accept" ? "T2 suggestion accepted as relevant (reviewer acceptance)" : "T2 suggestion rejected", `${element}${reason ? ": " + reason : ""}`);
    state.t2[element] = Object.assign(state.t2[element] || {}, { reviewer: { decision, reason, by: user, at } });
  }

  function t2DataOwnerApprove(state, user, approval) {
    requireRole(state, user, "data_owner_dependencies");
    const el = approval.new_link.to_element;
    const d = state.t2[el];
    if (!d || !d.reviewer || d.reviewer.decision !== "accept") throw new Error("Data-owner approval needs a prior reviewer acceptance");
    const linkId = approval.meta.record_id;
    state.src.dependency_links.push({ link: linkId, from: approval.new_link.from, to_element: el, meta: clone(approval.meta), approved_by: user });
    state.src.mapping_validations.push({ element: el, attribute: approval.new_link.from, status: approval.validation_status, reviewed_by: [d.reviewer.by, user], meta: Object.assign(clone(approval.meta), { record_id: `VAL/${el}/${approval.new_link.from}` }) });
    const at = record(state, user, "data_owner_dependencies", "New dependency link approved (versioned, controlled record)", `${approval.new_link.from} → ${el} (${linkId} rev ${approval.meta.revision})`, approval.meta.retrieved_at);
    d.owner = { by: user, at, link: linkId };
  }

  // ------------------------------------------------------------------ data steward: inventory update (S5)
  function stewardInventoryUpdate(state, user, fx) {
    requireRole(state, user, "data_steward");
    const sv = fx.steward_verification;
    const missing = ["approved_source", "owner", "applicability", "dependency_status", "verified_by"].filter((k) => !sv[k]);
    if (missing.length) throw new Error(`Inventory update lacks verification of: ${missing.join(", ")}`);
    const inv = state.src.content_inventories.find((c) => c.item === fx.item && !c.meta.superseded);
    if (!revNewer(fx.meta.revision, inv.meta.revision)) throw new Error("Inventory revision is not newer");
    inv.meta.superseded = true;
    state.src.content_inventories.push({ item: fx.item, expected_elements: inv.expected_elements.concat([fx.add_element]), meta: clone(fx.meta), verification: clone(sv) });
    // Validation records travel as their own versioned records (with metadata), not as notes inside the update.
    for (const vr of fx.mapping_validation_records || []) {
      const p = metaProblems(vr.meta);
      if (p.length) throw new Error(`Mapping validation ${vr.meta && vr.meta.record_id} rejected: ${p.join("; ")}`);
      if (vr.element !== fx.add_element) throw new Error(`Validation record ${vr.meta.record_id} is for ${vr.element}, not ${fx.add_element}`);
      state.src.mapping_validations.push(clone(vr));
    }
    record(state, user, "data_steward", "Content inventory updated after verification", `${fx.item} rev ${fx.meta.revision}: added ${fx.add_element} (source, owner, applicability and dependency status verified)`, fx.meta.retrieved_at);
  }

  // ------------------------------------------------------------------ template fix (S3), PLM revision bump (S8)
  function applyTemplateRevision(state, user, fx) {
    const old = state.src.templates.find((t) => t.template === fx.template && !t.meta.superseded);
    if (!revNewer(fx.meta.revision, old.meta.revision)) throw new Error("Template revision is not newer");
    old.meta.superseded = true;
    state.src.templates.push(Object.assign(clone(old), { revision: fx.revision, overrides: clone(fx.overrides), meta: clone(fx.meta) }));
    record(state, user, "labeling_specialist", "Template revised", `${fx.template} rev ${old.meta.revision} → ${fx.meta.revision}: ${fx.change_note}`, fx.meta.retrieved_at);
  }

  function applyPlmRevision(state, user, fx) {
    const attrs = state.src.plm_items[0].attributes;
    const old = attrs.find((a) => a.attribute === fx.attribute && !a.meta.superseded && (!a.meta.effective_to || a.meta.effective_to >= dateOnly(fx.meta.retrieved_at)));
    old.meta.superseded = true;
    attrs.push({ attribute: fx.attribute, name: old.name, value: fx.new_value, meta: clone(fx.meta) });
    record(state, user, "PLM (simulated)", "PLM attribute revised after checks", `${fx.attribute} rev ${old.meta.revision} → ${fx.meta.revision}`, fx.meta.retrieved_at);
  }

  // ------------------------------------------------------------------ RA decision state (S7, E8a)
  function raQuestions(state, v) {
    v = v || loadView(state);
    const changes = changedAttributes(state, v).map((c) => c.attribute);
    return (v.udiRules || []).map((rule) => {
      const m = rule.jurisdiction;
      const trig = changes.filter((a) => (rule.listed_trigger_attributes || []).includes(a));
      const hr = changes.filter((a) => v.isHighRisk(a));
      let question = null;
      if (trig.length) question = `New UDI-DI likely (${trig.join(", ")} is a listed trigger). RA to confirm`;
      else if (hr.length) question = `${hr.join(", ")} changed (high-risk). RA to confirm whether a new ${m === "US" ? "DI" : "UDI-DI"} or a UDI database update is needed`;
      return { market: m, rule: rule.rule, source: rule.source, question, decision: state.ra[m] || null, status: !question ? "no question" : state.ra[m] ? "decided" : "open" };
    }).filter((q) => q.question);
  }

  function recordRaDecision(state, user, market, decision) {
    requireRole(state, user, "ra_approver");
    if (!decision.decision || !decision.rationale) throw new Error("An RA decision needs a decision and a rationale");
    const at = record(state, user, "ra_approver", "RA decision recorded", `${market}: ${decision.decision}. Rationale: ${decision.rationale}`);
    state.ra[market] = Object.assign(clone(decision), { by: user, at });
    if (decision.reminder) state.reminders.push({ market, task: decision.reminder, created: at, owner: user, status: "open" });
  }

  // ------------------------------------------------------------------ review pack (SC5), S6 seeded label
  function reviewPack(state, v) {
    v = v || loadView(state);
    const imp = impact(state, v);
    const changes = changedAttributes(state, v);
    const before = Object.fromEntries(changes.map((c) => [c.attribute, c.from_value]));
    const diffs = [];
    for (const row of imp) {
      if (row.outcome !== "affected") continue;
      const now = render(state, row.item, row.market, { view: v });
      const was = render(state, row.item, row.market, { view: v, attrOverride: before });
      for (const a of row.affected) {
        const n = now.elements.find((e) => e.element === a.element), w = was.elements.find((e) => e.element === a.element);
        if (!n) continue;
        const show = (e) => (e ? (e.texts && Object.keys(e.texts).length ? Object.entries(e.texts).map(([L, t]) => `${L}: ${t}`).join(" / ") : e.text) : "(none)");
        const id = `${row.item}|${row.market}|${a.element}`;
        diffs.push({ id, item: row.item, market: row.market, element: a.element, before: show(w), after: show(n), acknowledged: state.acks[id] || null });
      }
    }
    const t2 = t2View(state, v).flatMap((t) => t.ai.suggestions.filter((s) => !s.decisions.owner && !(s.decisions.reviewer && s.decisions.reviewer.decision === "reject")));
    const sl = state.src.fixture_S6_seeded_label;
    const seeded = sl ? Object.assign({ test_id: sl.test_id, based_on: sl.based_on, label: sl._label, shown_text: sl.deliberate_error.shown_text, element: sl.deliberate_error.element }, { result: state.seeded }) : null;
    const complete = diffs.every((d) => d.acknowledged) && (!seeded || !!state.seeded);
    return { diffs, unresolvedT2: t2, ra: raQuestions(state, v), seeded, complete };
  }

  function acknowledge(state, user, diffId) {
    const p = people(state);
    if (![p.labeling_lead, p.labeling_specialist].includes(user)) throw new Error("Only labeling reviewers can acknowledge differences");
    state.acks[diffId] = { by: user, at: record(state, user, "reviewer", "Difference acknowledged", diffId) };
  }

  function recordSeededResult(state, user, result) {
    if (!["caught", "missed"].includes(result)) throw new Error("Seeded-label result must be caught or missed");
    state.seeded = { result, by: user, at: record(state, user, "reviewer", "Seeded known-error label result recorded", `SEED-TEST-01: ${result}`) };
  }

  // ------------------------------------------------------------------ simulated approval (SC6)
  function simulatedSign(state, user, role) {
    if (!["ra_approver", "qa_approver"].includes(role)) throw new Error("Approvers are RA and QA");
    requireRole(state, user, role);
    const run = lastRun(state);
    if (!run) throw new Error("Run Stage 4 checks before approval");
    if (!reviewPack(state).complete) throw new Error("Review pack is not complete (acknowledge every difference and record the seeded-label result)");
    if (!state.approval || state.approval.runId !== run.id) state.approval = { runId: run.id, signatures: [], confirmedAt: null, simulated: true };
    if (state.approval.signatures.some((s) => s.role === role)) return state.approval;
    const at = record(state, user, role, "SIMULATED e-signature (not a validated signature)", `eQMS change record CR-77 (simulated), covering check run ${run.id}`);
    state.approval.signatures.push({ role, by: user, at });
    if (state.approval.signatures.length === 2) state.approval.confirmedAt = at;
    return state.approval;
  }

  // ------------------------------------------------------------------ release gate (E9)
  function gate(state, market, v) {
    v = v || loadView(state);
    const cond = [];
    const add = (type, text, kase) => cond.push({ type, text, case: kase || null });
    if (!state.intake) add("intake", "Change intake not confirmed");
    for (const r of v.rejected) add("metadata", `Rejected record ${r.collection}/${r.record_id}: ${r.problems.join("; ")} (fail closed)`);
    for (const p of v.attributeProblems) add("metadata", `PLM attribute conflict: ${p}`);
    const imp = impact(state, v).filter((r) => r.market === market && r.applicability.status !== "not_applicable");
    for (const r of imp) {
      if (r.applicability.status === "conflict") add("applicability", `${r.item}: ${r.applicability.rule}`);
      if (r.outcome === "cannot_determine") add("impact", `${r.item}: cannot determine (${r.reasons.join("; ")})`);
      else for (const u of r.undetermined) add("impact", `${u.element} (${r.item}): cannot determine; ${u.reason}`);
    }
    const run = lastRun(state);
    if (!run) add("checks", "Stage 4 checks not run");
    else {
      for (const c of run.results.filter((c) => c.market === market && c.status === "FAIL")) add("checks", `${c.check} failed on ${c.item}: ${c.detail}`);
      const items = new Set(imp.map((r) => r.item));
      const drift = revisionDrift(state, v).filter((d) => items.has(d.item));
      if (drift.length) add("recheck", `Release-time re-check: inputs changed since ${run.id}. Re-run checks for ${drift.map((d) => d.item).join(", ")} (${uniq(drift.flatMap((d) => d.changes)).join("; ")})`);
    }
    for (const s of freshness(state, v).stale.filter((s) => !s.market || s.market === market)) add("freshness", `Stale source ${s.system} ${s.record_id} rev ${s.revision}: ${s.reason}`);
    for (const q of raQuestions(state, v).filter((q) => q.market === market && q.status === "open")) add("ra", `RA decision pending: ${q.question}`);
    const ap = state.approval;
    if (!ap || !ap.confirmedAt) add("approval", "Approval not confirmed (simulated e-signature by RA and QA)");
    else if (!run || ap.runId !== run.id) add("approval", `Approval covers ${ap.runId}, not the latest check run; re-approval needed`);
    const released = state.releases[market] || null;
    return { market, status: cond.length ? "BLOCKED" : released ? "RELEASED" : "RELEASABLE", conditions: cond, released };
  }

  function release(state, user, market) {
    requireRole(state, user, "qa_approver");
    const v = loadView(state);
    const g = gate(state, market, v);
    if (g.status !== "RELEASABLE") throw new Error(`${market} is ${g.status}: ${g.conditions.map((c) => c.text).join(" | ")}`);
    const outputs = impact(state, v).filter((r) => r.market === market && r.applicability.status === "applicable")
      .map((r) => { const t = v.templates.find((x) => x.item === r.item); return { item: r.item, template: t.template, template_revision: t.meta.revision, outcome: r.outcome }; });
    const at = record(state, user, "qa_approver", "Released", `${market}: ${outputs.map((o) => o.item).join(", ")} (gate re-checked at release)`);
    state.releases[market] = { at, by: user, outputs, run: lastRun(state).id };
    return state.releases[market];
  }

  // Release-readiness state for display (Round 2 app). Derived only from gate() and the review pack:
  // BLOCKED (any non-approval condition, or human review incomplete), READY FOR HUMAN APPROVAL (only the
  // simulated RA/QA signatures are missing), APPROVAL PENDING (one of two signatures given), RELEASE-READY, RELEASED.
  function readiness(state, market, v) {
    v = v || loadView(state);
    const g = gate(state, market, v);
    const pack = reviewPack(state, v);
    const conditions = g.conditions.slice();
    if (!pack.complete) conditions.push({ type: "review", text: "Human review incomplete: acknowledge every difference and record the seeded-label result", case: null });
    const blocking = conditions.filter((c) => c.type !== "approval");
    const run = lastRun(state);
    const ap = state.approval && run && state.approval.runId === run.id ? state.approval : null;
    const signatures = ap ? ap.signatures.length : 0;
    let label;
    if (g.status === "RELEASED") label = "RELEASED";
    else if (blocking.length) label = "BLOCKED";
    else if (g.status === "RELEASABLE") label = "RELEASE-READY";
    else label = signatures === 0 ? "READY FOR HUMAN APPROVAL" : "APPROVAL PENDING";
    return { market, label, gate_status: g.status, conditions, blocking, signatures, released: g.released };
  }

  // ------------------------------------------------------------------ evidence manifest (SC7)
  function manifest(state) {
    const v = loadView(state);
    const files = Object.keys(state.src).sort().map((k) => ({ file: k + ".json", sha256: sha256(stableStringify(state.src[k])) }));
    const sources = freshness(state, v).records.map((r) => ({ system: r.system, record_id: r.record_id, revision: r.revision, retrieved_at: r.retrieved_at, stale: r.stale }));
    const t2 = t2View(state, v);
    const m = {
      title: "LabelLoop evidence record — SYNTHETIC DEMO",
      generated_at: state.clock,
      change_order: state.intake ? state.intake.change_order : null,
      input_hashes: files,
      source_records: sources,
      rejected_records: v.rejected,
      rules: v.rules.map((r) => ({ rule: r.rule, revision: r.meta.revision, edition: r.edition, scope: r.prototype_scope })),
      impact: impact(state, v).map((r) => ({ item: r.item, market: r.market, applicability: r.applicability.status, outcome: r.outcome, affected: r.affected.map((a) => a.element), undetermined: r.undetermined.map((u) => u.element), proof: r.proof })),
      check_runs: state.checkRuns.map((run) => ({ id: run.id, at: run.at, by: run.by, results: run.results.map((c) => ({ item: c.item, market: c.market, check: c.check, rule: c.rule, rule_revision: c.rule_revision, status: c.status, detail: c.detail })) })),
      t2: { ran_live: false, note: "T2: illustrative output, not a live model run", suggestions: t2.flatMap((t) => t.ai.suggestions.map((s) => ({ element: s.element, status: s.status }))) },
      ra_decisions: state.ra, reminders: state.reminders,
      seeded_label: state.seeded,
      approval: state.approval ? Object.assign({ note: "Simulated e-signature; not a validated signature" }, state.approval) : null,
      gates: state.src.demo_config.markets.map((mk) => { const g = gate(state, mk, v); return { market: mk, status: g.status, open_conditions: g.conditions.length }; }),
      releases: state.releases,
      decisions: state.log,
    };
    m.manifest_sha256 = sha256(stableStringify(m));
    return m;
  }

  const api = { createState, loadView, changeOrder, confirmIntake, applicability, completeness, impact, freshness, reimport, render, evaluateChecks, runChecks, lastRun, revisionDrift,
    t2View, t2ReviewerDecision, t2DataOwnerApprove, stewardInventoryUpdate, applyTemplateRevision, applyPlmRevision, raQuestions, recordRaDecision, reviewPack, acknowledge,
    recordSeededResult, simulatedSign, gate, readiness, release, manifest, util: { sha256, stableStringify, gtinCheckDigitOk, revNewer } };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.LabelLoop = api;
})(typeof window !== "undefined" ? window : globalThis);
