// Generate the synthetic artwork layouts (template_layouts.json) and the S9 fixtures.
// Box heights are authored to fit the longest approved wording each box must carry across the demo's
// variants (EO and gamma sterilisation; the S8 storage wording), plus a fraction of a line of slack.
// This script writes data only; check results come from the engine at run time.
// Usage: node scripts/build_layouts.js   (then: python3 scripts/build_bundle.py)
const fs = require("fs"), path = require("path");
const E = require("../app/src/engine/engine.js");
const DATA = path.join(__dirname, "..", "data", "source");
const load = (n) => JSON.parse(fs.readFileSync(path.join(DATA, n + ".json"), "utf8"));

const bundle = {};
for (const f of fs.readdirSync(DATA)) if (f.endsWith(".json") && f !== "template_layouts.json" && !f.startsWith("fixture_S9")) bundle[f.slice(0, -5)] = load(f.slice(0, -5));
bundle.template_layouts = []; // measure without layouts
const S = E.createState(bundle);
const v = E.loadView(S);
const PT = 25.4 / 72, LH = 1.2, PAD = 0.6, M = 3, GAP = 1.2;
const meta = (id, rev, at, from) => ({ source_system: "Labeling", record_id: id, revision: rev, approval_state: "approved", retrieved_at: at || "2026-12-01T09:00:00Z", effective_from: from || "2026-01-01", effective_to: null, superseded: false });

const GEOM = { label: { w: 80, pt: 7 }, ifu: { w: 105, pt: 8 }, glossary: { w: 105, pt: 7 } };
const WIDTH = { "PKG-POUCH": 80, "PKG-CARTON": 100, "PKG-SHIPPER": 100 };
const SYMBOL = { w: 22, h: 7, pt: 8 }, BARCODE_H = 14;

// Every wording variant a box must hold in the demo.
const variants = [{}, { "ATT-STMETHOD": "ethylene_oxide" }, { "ATT-STORAGE": bundle.fixture_S8_plm_revision_bump.new_value }];
function rendersFor(item) {
  const out = [];
  for (const mk of ["EU", "US"]) {
    const a = E.applicability(v, item.item, mk);
    if (a.status !== "applicable") continue;
    for (const ov of variants) out.push(E.render(S, item.item, mk, { view: v, attrOverride: Object.keys(ov).length ? ov : undefined }));
  }
  return out;
}
function needH(paras, w, pt) { return E.util.wrapText(paras, w - 2 * PAD, pt).lines.length * pt * LH * PT + 2 * PAD; }

function build(tpl) {
  const item = v.itemsById[tpl.item];
  const g = GEOM[item.type];
  const W = item.type === "label" ? WIDTH[item.packaging_level] : g.w;
  const rs = rendersFor(item);
  const boxes = {};
  let y = M, x = M, rowH = 0;
  const closeRow = () => { if (rowH) { y += rowH + GAP; x = M; rowH = 0; } };
  for (const el of tpl.slots) {
    const instances = rs.map((r) => r.elements.find((e) => e.element === el)).filter(Boolean);
    if (!instances.length) continue;
    const kind = instances.some((e) => e.binding === "udi") ? "barcode" : instances.some((e) => e.binding === "symbol_attr" || e.hardcoded) ? "symbol" : "text";
    if (kind === "symbol") {
      if (x + SYMBOL.w > W - M) closeRow();
      boxes[el] = { x, y, w: SYMBOL.w, h: SYMBOL.h, font_pt: SYMBOL.pt };
      x += SYMBOL.w + GAP; rowH = Math.max(rowH, SYMBOL.h); continue;
    }
    closeRow();
    const w = W - 2 * M;
    const pt = /NAME$|DESC$/.test(el) ? g.pt + 2 : g.pt;
    let h;
    if (kind === "barcode") h = BARCODE_H;
    else {
      const paras = (e) => (e.texts && Object.keys(e.texts).length ? Object.keys(e.texts).map((L) => (Object.keys(e.texts).length > 1 ? `${L}: ` : "") + e.texts[L]) : e.entries ? e.entries.map((x) => `${x.clause} ${x.title}`) : [e.text]);
      h = Math.max(...instances.map((e) => needH(paras(e), w, pt)));
      h = Math.ceil((h + 0.5 * pt * LH * PT) * 10) / 10; // < 1 line of slack
    }
    boxes[el] = { x, y: +y.toFixed(1), w, h: +h.toFixed(1), font_pt: pt };
    y += h + GAP;
  }
  closeRow();
  for (const b of Object.values(boxes)) { b.x = +b.x.toFixed(1); b.y = +b.y.toFixed(1); }
  const id = tpl.template.replace("TPL-", "LAY-");
  return { layout: id, template: tpl.template, label: { w_mm: W, h_mm: +(y - GAP + M).toFixed(1) }, padding_mm: PAD, line_height: LH, min_font_pt: 6,
    barcode: { symbology: "GS1 DataMatrix", min_module_mm: 0.25 }, boxes, change_note: "Initial approved layout", meta: meta(id, "1") };
}

const layouts = v.templates.map(build);
fs.writeFileSync(path.join(DATA, "template_layouts.json"), JSON.stringify(layouts, null, 2) + "\n");

// ---- S9: the artwork agency moves the sterility symbol beside the sterilisation statement on the EU pouch
const base = layouts.find((l) => l.template === "TPL-POUCH-EU");
const shiftBelow = (boxes, fromY, dy) => { for (const b of Object.values(boxes)) if (b.y > fromY + 0.01) b.y = +(b.y + dy).toFixed(1); };
const r2 = JSON.parse(JSON.stringify(base));
const sym = r2.boxes["PEU-STSYM"], txt = r2.boxes["PEU-STTXT"];
const freed = sym.h + GAP;
// symbol row only holds STSYM in rev 1? Then the row is removed and everything below moves up.
const rowMates = Object.entries(r2.boxes).filter(([k, b]) => k !== "PEU-STSYM" && Math.abs(b.y - sym.y) < 0.01);
if (rowMates.length) throw new Error("STSYM shares its row; adjust S9 construction");
const symY = sym.y;
for (const b of Object.values(r2.boxes)) if (b.y > symY + 0.01) b.y = +(b.y - freed).toFixed(1);
txt.w = 44; // checked by the agency against the printed EO label, whose longest line is 41.1 mm
Object.assign(sym, { x: +(txt.x + txt.w + GAP).toFixed(1), y: txt.y });
r2.label.h_mm = +(r2.label.h_mm - freed).toFixed(1);
r2.change_note = "Artwork agency moved the sterility symbol beside the sterilisation statement to save label height; statement box narrowed to 44 mm (checked against the current EO wording), height unchanged";
r2.meta = meta(r2.layout, "2", "2026-12-01T12:30:00Z", "2026-12-01");

const r3 = JSON.parse(JSON.stringify(r2));
const t3 = r3.boxes["PEU-STTXT"];
const gammaPouch = E.render(S, "LBL-POUCH-EU", "EU", { view: v });
const eoPouch = E.render(S, "LBL-POUCH-EU", "EU", { view: v, attrOverride: { "ATT-STMETHOD": "ethylene_oxide" } });
const pp = (r) => { const e = r.elements.find((x) => x.element === "PEU-STTXT"); return Object.keys(e.texts).map((L) => `${L}: ${e.texts[L]}`); };
let h3 = Math.max(needH(pp(gammaPouch), t3.w, t3.font_pt), needH(pp(eoPouch), t3.w, t3.font_pt));
h3 = Math.ceil((h3 + 0.5 * t3.font_pt * LH * PT) * 10) / 10;
const dy = +(h3 - t3.h).toFixed(1);
shiftBelow(r3.boxes, t3.y, dy); t3.h = +h3.toFixed(1);
r3.label.h_mm = +(r3.label.h_mm + dy).toFixed(1);
r3.change_note = `Corrected layout: sterilisation statement box height ${r2.boxes["PEU-STTXT"].h} → ${t3.h} mm so every language version prints in full`;
r3.meta = meta(r3.layout, "3", "2026-12-01T12:45:00Z", "2026-12-01");

fs.writeFileSync(path.join(DATA, "fixture_S9_layout_change.json"), JSON.stringify(Object.assign({ _label: "S9 seeded scenario (synthetic): an artwork-only layout change; no text record changes" }, r2), null, 2) + "\n");
fs.writeFileSync(path.join(DATA, "fixture_S9_layout_fix.json"), JSON.stringify(Object.assign({ _label: "S9 remedy (synthetic): corrected layout revision" }, r3), null, 2) + "\n");
console.log(layouts.map((l) => `${l.layout} ${l.label.w_mm}x${l.label.h_mm}mm ${Object.keys(l.boxes).length} boxes`).join("\n"));
console.log("S9 rev2 STTXT", r2.boxes["PEU-STTXT"], "rev3 h", t3.h);
