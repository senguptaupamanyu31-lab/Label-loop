import { useEffect, useMemo, useRef, useState } from "react";
import { Layers, Columns2, ScanSearch, Wrench, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { E } from "../lib/engine";
import type { Any } from "../lib/engine";
import { useActions, useStore } from "../lib/store";
import { drawArtwork, diffCanvases, fontsReady, structuralDiff, type DiffResult } from "../lib/artwork";
import { Button, Card, Note, Pill, StatusBadge, cx } from "./ui";

const revKey = (r: string) => (isNaN(Number(r)) ? r : Number(r));

export default function ArtworkCompare({ item, market }: { item: string; market: string }) {
  const { S, d, F, version } = useStore();
  const a = useActions();
  const [mode, setMode] = useState<"side" | "overlay">("side");
  const [inspect, setInspect] = useState(true);
  const [diff, setDiff] = useState<DiffResult | null>(null);
  const [modules, setModules] = useState<number | null>(null);
  const [busy, setBusy] = useState(true);
  const refA = useRef<HTMLCanvasElement>(null), refB = useRef<HTMLCanvasElement>(null), refO = useRef<HTMLCanvasElement>(null);

  const before = useMemo(() => Object.fromEntries(d.co.co.attribute_changes.map((c: Any) => [c.attribute, c.from_value])), [d]);
  const tpl = d.v.templates.find((t: Any) => t.item === item);
  const revs = (S.src.template_layouts || []).filter((l: Any) => l.template === tpl.template).map((l: Any) => l.meta.revision).sort((x: string, y: string) => (revKey(x) > revKey(y) ? 1 : -1));
  const baseRev = revs[0];
  const A = useMemo(() => E.artwork(S, item, market, { view: d.v, attrOverride: before, layoutRevision: baseRev }), [version, item, market, baseRev]); // eslint-disable-line react-hooks/exhaustive-deps
  const B = useMemo(() => E.artwork(S, item, market, { view: d.v }), [version, item, market]); // eslint-disable-line react-hooks/exhaustive-deps
  const struct = useMemo(() => (A.art.layout && B.art.layout ? structuralDiff(A, B) : []), [A, B]);
  const issues = B.art.issues;
  const isS9Item = tpl.template === F.fixture_S9_layout_change.template;
  const curLayRev = B.art.layout ? B.art.layout.revision : null;
  const s9Applied = (S.src.template_layouts || []).some((l: Any) => l.layout === F.fixture_S9_layout_change.layout && l.meta.revision === F.fixture_S9_layout_change.meta.revision);
  const s9Fixed = (S.src.template_layouts || []).some((l: Any) => l.layout === F.fixture_S9_layout_fix.layout && l.meta.revision === F.fixture_S9_layout_fix.meta.revision);

  useEffect(() => {
    let live = true;
    (async () => {
      setBusy(true);
      await fontsReady();
      // printed (as-would-print) rasters for the comparison
      const pa = document.createElement("canvas"), pb = document.createElement("canvas");
      await drawArtwork(pa, A); const bc = await drawArtwork(pb, B);
      if (!live) return;
      const r = A.art.layout && B.art.layout ? diffCanvases(pa, pb, A.art.elements, B.art.elements) : null;
      if (refA.current) await drawArtwork(refA.current, A, { inspect });
      if (refB.current) await drawArtwork(refB.current, B, { inspect });
      if (!live) return;
      if (refO.current && r) { refO.current.width = r.overlay.width; refO.current.height = r.overlay.height; refO.current.getContext("2d")!.drawImage(r.overlay, 0, 0); }
      setDiff(r); setModules(bc.modules); setBusy(false);
    })();
    return () => { live = false; };
  }, [A, B, inspect, mode]);

  const pct = diff ? ((diff.changed / diff.total) * 100).toFixed(2) : "–";
  return (
    <Card id="artwork" title="Artwork comparison (rendered proofs)" icon={<ScanSearch size={15} />} pad={false}
      sub="Both proofs are drawn on their approved layout (label size, box positions, fonts, GS1 DataMatrix) and compared pixel by pixel. The engine decides line breaks and what fits; the browser only paints."
      right={<div className="flex items-center gap-1 bg-canvas border border-line rounded-md p-0.5" role="group" aria-label="View">
        <button onClick={() => setMode("side")} aria-pressed={mode === "side"} className={cx("px-2 py-1 rounded text-[12px] inline-flex items-center gap-1", mode === "side" ? "bg-white shadow-panel font-semibold" : "text-ink-muted")}><Columns2 size={13} aria-hidden />Side by side</button>
        <button onClick={() => setMode("overlay")} aria-pressed={mode === "overlay"} className={cx("px-2 py-1 rounded text-[12px] inline-flex items-center gap-1", mode === "overlay" ? "bg-white shadow-panel font-semibold" : "text-ink-muted")} data-testid="art-overlay-btn"><Layers size={13} aria-hidden />Overlay diff</button>
      </div>}>
      <div className="p-4 space-y-4" data-testid="art-panel" data-busy={busy ? "1" : "0"} data-changed={diff ? diff.changed : ""} data-regions={diff ? diff.regions.length : ""} data-modules={modules ?? ""} data-issues={issues.length}>
        {isS9Item && (
          <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-3 border border-ai-line bg-ai-bg/50 rounded-md px-3 py-2.5">
            <div className="flex-1 min-w-0 text-[12.5px]"><Pill tone="violet" className="mr-1.5">S9</Pill><b>Artwork-only change.</b> The agency moves the sterility symbol beside the statement and narrows its box to 44 mm, checked against the current EO wording. No text record changes, so the data comparison above sees nothing.</div>
            <div className="flex gap-2 shrink-0">
              <Button small kind="accent" disabled={s9Applied} onClick={() => a.layoutS9()} testId="s9-apply">{s9Applied ? "Layout rev 2 applied" : "S9: apply layout rev 2"}</Button>
              <Button small kind="secondary" icon={<Wrench size={13} />} disabled={!s9Applied || s9Fixed} onClick={() => a.layoutFixS9()} testId="s9-fix">{s9Fixed ? "Corrected (rev 3)" : "Apply corrected layout rev 3"}</Button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-muted">
          <span><b className="text-ink">A</b> · approved before CO-1042 ({Object.entries(before).map(([k, val]) => `${k} = ${val}`).join(", ")}) on layout {A.art.layout ? `${A.art.layout.layout} rev ${A.art.layout.revision}` : "–"}</span>
          <span><b className="text-ink">B</b> · proposed (current data) on layout {B.art.layout ? `${B.art.layout.layout} rev ${B.art.layout.revision}` : "–"}</span>
          <label className="ml-auto flex items-center gap-1.5"><input type="checkbox" checked={inspect} onChange={(e) => setInspect(e.target.checked)} className="accent-brand-600" />Show boxes and cut-off text</label>
        </div>

        <div className={cx("grid gap-4", mode === "side" ? "md:grid-cols-2" : "grid-cols-1")}>
          <figure className={cx("min-w-0", mode === "overlay" && "hidden")}><figcaption className="text-[12px] font-semibold mb-1.5">A · approved artwork</figcaption><canvas ref={refA} className="w-full h-auto border border-line rounded bg-white" aria-label="Approved artwork proof A" /></figure>
          <figure className={cx("min-w-0", mode === "overlay" && "hidden")}><figcaption className="text-[12px] font-semibold mb-1.5">B · proposed artwork {curLayRev && curLayRev !== baseRev && <Pill tone="amber" className="ml-1">layout rev {curLayRev}</Pill>}</figcaption><canvas ref={refB} className="w-full h-auto border border-line rounded bg-white" aria-label="Proposed artwork proof B" /></figure>
          <figure className={cx("min-w-0 max-w-[640px]", mode === "side" && "hidden")}>
            <figcaption className="text-[12px] mb-1.5 flex flex-wrap gap-3"><b>Overlay A → B</b><span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-[#D62830]" />only in A (removed)</span><span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-[#1E64C8]" />only in B (added)</span><span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm border-2 border-[#E5A000]" />changed region</span></figcaption>
            <canvas ref={refO} className="w-full h-auto border border-line rounded bg-white" aria-label="Pixel difference overlay" />
          </figure>
        </div>

        <div className="grid lg:grid-cols-3 gap-4">
          <section className="border border-line rounded-md" aria-label="Artwork check on B" data-testid="art-issues">
            <div className="px-3 py-2 border-b border-line bg-[#F8FAFC] flex items-center justify-between gap-2"><h3 className="text-[12.5px] font-semibold">Layout check on B (CHK-ART-LAYOUT)</h3>{issues.length ? <StatusBadge tone="red">{issues.length} issue(s)</StatusBadge> : <StatusBadge tone="green">fits</StatusBadge>}</div>
            <div className="p-3 text-[12.5px] space-y-1.5">
              {issues.length ? issues.map((i: Any, n: number) => <div key={n} className="flex gap-1.5 text-bad-fg"><AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden />{i.text}</div>)
                : <div className="flex gap-1.5 text-ok-fg"><CheckCircle2 size={13} className="mt-0.5 shrink-0" aria-hidden />Every element has a box, all text fits, no overlaps{B.art.elements.some((e: Any) => e.barcode) && `, DataMatrix ${B.art.elements.find((e: Any) => e.barcode).barcode.modules}×${B.art.elements.find((e: Any) => e.barcode).barcode.modules} at ${B.art.elements.find((e: Any) => e.barcode).barcode.module_mm.toFixed(2)} mm/module`}.</div>}
              <div className="text-[11.5px] text-ink-muted pt-1">This is what the Stage 4 check reports; a failure blocks release. Run the checks in the Verification centre to record it.</div>
            </div>
          </section>
          <section className="border border-line rounded-md" aria-label="Pixel comparison">
            <div className="px-3 py-2 border-b border-line bg-[#F8FAFC] flex items-center justify-between gap-2"><h3 className="text-[12.5px] font-semibold">Pixel comparison A → B</h3>{diff && <span className="text-[11.5px] text-ink-muted num">{diff.changed.toLocaleString()} px · {pct}%</span>}</div>
            <div className="p-3 text-[12.5px]">
              {busy && !diff ? <div className="text-ink-muted">Rendering…</div> : !diff ? <div className="text-ink-muted">No layout to compare.</div> : diff.regions.length === 0 ? <div className="text-ok-fg">No pixel differences.</div> : (
                <ol className="space-y-1" data-testid="art-regions">{diff.regions.map((r, i) => <li key={i}><b>Region {i + 1}</b> <span className="text-ink-muted num">at {r.x},{r.y} mm, {r.w} × {r.h} mm</span> · {r.elements.length ? r.elements.map((e) => <span key={e} className="kbd mr-1">{e}</span>) : <span className="text-ink-muted">outside layout boxes</span>}</li>)}</ol>
              )}
              <div className="text-[11.5px] text-ink-muted mt-2">Rasterised at 8 px/mm, aligned top-left; regions are changed pixels grouped on a 1 mm grid.</div>
            </div>
          </section>
          <section className="border border-line rounded-md" aria-label="Element-level differences">
            <div className="px-3 py-2 border-b border-line bg-[#F8FAFC]"><h3 className="text-[12.5px] font-semibold">Element-level differences</h3></div>
            <ul className="p-3 text-[12.5px] space-y-1.5" data-testid="art-struct">
              {struct.length === 0 ? <li className="text-ink-muted">None</li> : struct.map((s, i) => <li key={i}><span className="kbd mr-1">{s.element}</span><Pill tone={s.kind === "text" ? "blue" : s.kind === "reflow" ? "amber" : "slate"} className="mr-1">{s.kind}</Pill><span className="break-words">{s.text}</span></li>)}
            </ul>
          </section>
        </div>
        <Note tone="slate" icon={<Info size={15} />}>Compares LabelLoop's own rendered proofs of approved data, not the printer's final artwork files; the layouts and the label stock are synthetic. Physical print verification and barcode grading stay with factory controls. Barcodes are drawn with bwip-js from the UDI master data; the engine checks module size and content, it does not scan the printed image.</Note>
      </div>
    </Card>
  );
}
