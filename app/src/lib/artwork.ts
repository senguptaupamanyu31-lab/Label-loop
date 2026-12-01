import type { Any } from "./engine";

/**
 * Draws the engine's artwork layout (positions in mm) onto a canvas, and compares two rendered proofs
 * pixel by pixel. Positions, line breaks and what fits are decided by the engine; this file only paints.
 * Text is drawn in Inter 400 with kerning off, matching the engine's glyph metrics.
 */
export const PX_PER_MM = 8; // fixed raster resolution for drawing and for the pixel comparison
const PT_MM = 25.4 / 72;

let bwip: Any = null;
async function barcodeLib() { if (!bwip) { const m: Any = await import("bwip-js"); bwip = m.default || m; } return bwip; }

export async function fontsReady() {
  try { await document.fonts.load(`400 20px Inter`, "AÄéß°"); await document.fonts.ready; } catch { /* draws with fallback */ }
}

/** Paint what would print. With `inspect`, box outlines and text that would not print (overflow) are shown in red. */
export async function drawArtwork(canvas: HTMLCanvasElement, art: Any, opts: { inspect?: boolean } = {}) {
  const lay = art.art.layout;
  if (!lay) { canvas.width = 10; canvas.height = 10; return { modules: null }; }
  const k = PX_PER_MM;
  canvas.width = Math.round(lay.label.w_mm * k); canvas.height = Math.round(lay.label.h_mm * k);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  (ctx as Any).fontKerning = "none";
  ctx.textBaseline = "alphabetic";
  const bc: Any = { modules: null as number | null };
  for (const e of art.art.elements) {
    const b = e.box;
    const px = (mm: number) => mm * k;
    if (opts.inspect) { ctx.strokeStyle = e.fits ? "rgba(49,93,138,0.35)" : "#C43D42"; ctx.lineWidth = e.fits ? 1 : 2; ctx.setLineDash(e.fits ? [4, 3] : []); ctx.strokeRect(px(b.x), px(b.y), px(b.w), px(b.h)); ctx.setLineDash([]); }
    const fontPx = e.font_pt * PT_MM * k;
    ctx.font = `400 ${fontPx}px Inter`;
    if (e.kind === "symbol") {
      ctx.strokeStyle = "#111"; ctx.lineWidth = Math.max(1, 0.25 * k); ctx.strokeRect(px(b.x) + 1, px(b.y) + 1, px(b.w) - 2, px(b.h) - 2);
      ctx.fillStyle = "#111"; ctx.textAlign = "center";
      ctx.fillText(e.paras[0] || "", px(b.x + b.w / 2), px(b.y + b.h / 2) + fontPx * 0.35);
      ctx.textAlign = "left";
      continue;
    }
    if (e.kind === "barcode" && e.barcode && art.art.elements) {
      const data = (art.elements.find((x: Any) => x.element === e.element) || {}).hri;
      if (data && e.barcode.modules) {
        try {
          const lib = await barcodeLib();
          const tmp = document.createElement("canvas");
          lib.toCanvas(tmp, { bcid: "gs1datamatrix", text: data, scale: 1, paddingwidth: 0, paddingheight: 0 });
          bc.modules = tmp.width / 2; // bwip-js draws 2 px per module at scale 1
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(tmp, px(e.barcode.x), px(e.barcode.y), px(e.barcode.side), px(e.barcode.side));
        } catch { ctx.fillStyle = "#C43D42"; ctx.fillText("barcode error", px(b.x), px(b.y) + fontPx); }
      }
    }
    for (const l of e.lines) {
      if (!l.visible && !opts.inspect) continue; // would be cut off in print
      ctx.fillStyle = l.visible ? "#111" : "rgba(196,61,66,0.9)";
      ctx.fillText(l.text, px(l.x), px(l.y));
    }
  }
  ctx.strokeStyle = "#111"; ctx.lineWidth = 2; ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);
  return bc;
}

export type DiffRegion = { x: number; y: number; w: number; h: number; pixels: number; elements: string[] };
export type DiffResult = { width: number; height: number; changed: number; total: number; regions: DiffRegion[]; overlay: HTMLCanvasElement };

/**
 * Pixel comparison of two proofs drawn at the same resolution, aligned at the top-left corner.
 * Ink only in A (removed) is red, ink only in B (added) is blue, unchanged ink grey. Changed pixels are
 * grouped into regions on a 1 mm grid and each region is attributed to the layout boxes it touches.
 */
export function diffCanvases(a: HTMLCanvasElement, b: HTMLCanvasElement, boxesA: Any[], boxesB: Any[]): DiffResult {
  const W = Math.max(a.width, b.width), H = Math.max(a.height, b.height);
  const get = (c: HTMLCanvasElement) => { const t = document.createElement("canvas"); t.width = W; t.height = H; const x = t.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.drawImage(c, 0, 0); return x.getImageData(0, 0, W, H).data; };
  const A = get(a), B = get(b);
  const overlay = document.createElement("canvas"); overlay.width = W; overlay.height = H;
  const octx = overlay.getContext("2d")!; const out = octx.createImageData(W, H); const o = out.data;
  const cell = PX_PER_MM; const gw = Math.ceil(W / cell), gh = Math.ceil(H / cell); const grid = new Uint32Array(gw * gh);
  let changed = 0;
  for (let i = 0, p = 0; i < A.length; i += 4, p++) {
    const la = (A[i] + A[i + 1] + A[i + 2]) / 3, lb = (B[i] + B[i + 1] + B[i + 2]) / 3;
    const inkA = 255 - la, inkB = 255 - lb;
    const d = Math.abs(la - lb);
    if (d > 48) {
      changed++;
      const x = p % W, y = (p / W) | 0; grid[((y / cell) | 0) * gw + ((x / cell) | 0)]++;
      if (inkA > inkB) { o[i] = 214; o[i + 1] = 40; o[i + 2] = 48; } else { o[i] = 30; o[i + 1] = 100; o[i + 2] = 200; }
      o[i + 3] = 255;
    } else { const g = 255 - Math.min(inkA, inkB) * 0.35; o[i] = o[i + 1] = o[i + 2] = g; o[i + 3] = 255; }
  }
  octx.putImageData(out, 0, 0);
  // connected components of changed grid cells (8-neighbour)
  const seen = new Uint8Array(gw * gh); const regions: DiffRegion[] = [];
  for (let c = 0; c < grid.length; c++) {
    if (!grid[c] || seen[c]) continue;
    let minx = 1e9, miny = 1e9, maxx = -1, maxy = -1, px = 0; const stack = [c]; seen[c] = 1;
    while (stack.length) {
      const q = stack.pop()!; const qx = q % gw, qy = (q / gw) | 0; px += grid[q];
      minx = Math.min(minx, qx); miny = Math.min(miny, qy); maxx = Math.max(maxx, qx); maxy = Math.max(maxy, qy);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = qx + dx, ny = qy + dy; if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const n = ny * gw + nx; if (grid[n] && !seen[n]) { seen[n] = 1; stack.push(n); }
      }
    }
    if (px < 6) continue; // ignore isolated anti-aliasing specks
    const r = { x: minx, y: miny, w: maxx - minx + 1, h: maxy - miny + 1 };
    const hits = new Set<string>();
    for (const e of [...boxesA, ...boxesB]) { const bx = e.box; if (bx.x < r.x + r.w && bx.x + bx.w > r.x && bx.y < r.y + r.h && bx.y + bx.h > r.y) hits.add(e.element); }
    regions.push({ ...r, pixels: px, elements: Array.from(hits).sort() });
  }
  octx.strokeStyle = "#E5A000"; octx.lineWidth = 3;
  for (const r of regions) octx.strokeRect(r.x * cell - 2, r.y * cell - 2, r.w * cell + 4, r.h * cell + 4);
  return { width: W, height: H, changed, total: W * H, regions: regions.sort((p, q) => p.y - q.y || p.x - q.x), overlay };
}

/** Element-level artwork differences from the two layouts (no pixels involved). */
export function structuralDiff(a: Any, b: Any) {
  const A = new Map(a.art.elements.map((e: Any) => [e.element, e])), B = new Map(b.art.elements.map((e: Any) => [e.element, e]));
  const out: { element: string; kind: string; text: string }[] = [];
  const ids = Array.from(new Set([...A.keys(), ...B.keys()])) as string[];
  for (const id of ids) {
    const x: Any = A.get(id), y: Any = B.get(id);
    if (!x) { out.push({ element: id, kind: "added", text: "Element added to the artwork" }); continue; }
    if (!y) { out.push({ element: id, kind: "removed", text: "Element removed from the artwork" }); continue; }
    if (JSON.stringify(x.paras) !== JSON.stringify(y.paras)) out.push({ element: id, kind: "text", text: `Content changed: “${x.paras.join(" / ")}” → “${y.paras.join(" / ")}”` });
    const bx = x.box, by = y.box;
    if (bx.x !== by.x || bx.y !== by.y) out.push({ element: id, kind: "moved", text: `Box moved (${bx.x}, ${bx.y}) → (${by.x}, ${by.y}) mm` });
    if (bx.w !== by.w || bx.h !== by.h) out.push({ element: id, kind: "resized", text: `Box resized ${bx.w} × ${bx.h} → ${by.w} × ${by.h} mm` });
    if (x.lines.length !== y.lines.length && JSON.stringify(x.paras) === JSON.stringify(y.paras)) out.push({ element: id, kind: "reflow", text: `Same text now wraps to ${y.lines.length} lines (was ${x.lines.length})` });
  }
  return out;
}
