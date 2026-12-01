import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, Sparkles } from "lucide-react";
import { useStore } from "../lib/store";
import { KV, Note, OutcomeBadge, PageHead, PanelSection, Pill, Select, SidePanel, Split, StatusBadge, cx } from "../components/ui";
import { DataTable } from "../components/DataTable";

/** The engine's dependency path string ("A > B > C"), drawn as a where-used chain. */
function PathChips({ path }: { path: string }) {
  const parts = path.split(" > ");
  return (
    <span className="flex flex-wrap items-center gap-y-1">
      {parts.map((p, i) => (
        <span key={i} className="flex items-center">
          <span className={cx("font-mono text-[11.5px] rounded px-1.5 py-0.5 ring-1 ring-inset", i === 0 ? "bg-info-bg text-info-fg ring-info-line" : "bg-panel text-ink ring-line")}>{p}</span>
          {i < parts.length - 1 && <ChevronRight size={12} className="text-ink-faint mx-0.5" aria-hidden />}
        </span>
      ))}
    </span>
  );
}

const ORDER: Record<string, number> = { cannot_determine: 0, affected: 1, unaffected: 2 };

export default function Impact() {
  const { S, d } = useStore();
  const nav = useNavigate();
  const [sel, setSel] = useState<string | null>(null);
  const [market, setMarket] = useState("ALL");
  const [outcome, setOutcome] = useState("ALL");
  const attr = d.co.co.attribute_changes[0].attribute;
  const rows = d.impact.filter((r: any) => (market === "ALL" || r.market === market) && (outcome === "ALL" || (outcome === "na" ? r.applicability.status === "not_applicable" : r.outcome === outcome)));
  const row = sel ? d.impact.find((r: any) => `${r.item}|${r.market}` === sel) : null;
  const item = row ? d.v.itemsById[row.item] : null;
  const t2Pending = d.t2.flatMap((t: any) => t.ai.suggestions).filter((s: any) => !s.decisions.owner);
  const c = d.counts;
  const seg = [
    { k: "affected", label: "Affected", n: c.affected, tone: "blue" as const },
    { k: "unaffected", label: "Unaffected with proof", n: c.unaffected, tone: "green" as const },
    { k: "cannot_determine", label: "Cannot determine", n: c.cannot, tone: "amber" as const },
    { k: "na", label: "Not applicable", n: c.na, tone: "slate" as const },
  ];
  return (
    <div>
      <PageHead crumb="Impact analysis" title="Impact analysis"
        sub={<>Applicability is decided first, then each applicable item × market gets exactly one of three outcomes for the changed attribute <span className="kbd">{attr}</span>. Absence of a link is never treated as proof of no impact.</>} />
      {!S.intake && <div className="mb-4"><Note tone="amber">Change intake is not confirmed yet. The matrix below is computed from the same approved records, but release stays blocked until the labeling lead confirms the intake.</Note></div>}

      {/* Outcome summary: also works as a filter */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4" role="group" aria-label="Filter by outcome">
        {seg.map((s) => (
          <button key={s.k} onClick={() => setOutcome(outcome === s.k ? "ALL" : s.k)} aria-pressed={outcome === s.k}
            className={cx("text-left bg-panel border rounded-lg px-3.5 py-3 transition-colors", outcome === s.k ? "border-brand-600 ring-2 ring-brand-100" : "border-line hover:border-brand-200")}>
            <StatusBadge tone={s.tone}>{s.label}</StatusBadge>
            <div className="text-[24px] font-semibold mt-1.5 num leading-tight">{s.n}</div>
            <div className="text-[11.5px] text-ink-muted">item × market pairs</div>
          </button>
        ))}
      </div>

      <details className="mb-4 bg-panel border border-line rounded-lg group" open>
        <summary className="cursor-pointer px-4 py-2.5 text-[13px] font-semibold text-ink select-none">How each outcome is decided</summary>
        <div className="grid md:grid-cols-3 gap-3 px-4 pb-4">
          <Note tone="blue"><b>Affected:</b> an approved dependency link connects {attr} to an element on the item. The full path is shown.</Note>
          <Note tone="green"><b>Unaffected with proof:</b> template slots match the inventory exactly and every inventoried element is validated as unrelated.</Note>
          <Note tone="amber"><b>Cannot determine:</b> evidence is missing, unvalidated, stale or conflicting. The reason is listed and release is blocked.</Note>
        </div>
      </details>

      <Split panel={
        <SidePanel open={!!row} onClose={() => setSel(null)} title={row ? <span><span className="mono text-[13.5px]">{row.item}</span> × {row.market}</span> : ""} sub={item ? `${item.name} · template ${item.template} · ${item.packaging_level} · ${item.languages.join(", ")}` : undefined}>
          {row && item && <>
            <OutcomeBadge row={row} />
            <PanelSection title="1 · Applicability" sub="Template markets AND an ERP SKU containing this packaging level sold in the market">
              <KV k="Result" v={row.applicability.status} />
              <KV k="Rule" v={row.applicability.rule} />
              <KV k="Template markets" v={item.template_markets.join(", ")} />
              <KV k="SKUs containing level" v={d.v.erp_skus.filter((s: any) => s.packaging_levels.includes(item.packaging_level)).map((s: any) => `${s.sku} (sold in ${s.sold_in.join(", ")}; ERP rev ${s.meta.revision})`).join(" · ")} />
            </PanelSection>
            {row.applicability.status !== "not_applicable" && <>
              <PanelSection title="2 · Completeness" sub="Rendered template slots must equal the approved content inventory">
                <KV k="Reconciled" v={row.completeness.reconciled ? <StatusBadge tone="green">yes</StatusBadge> : <StatusBadge tone="amber">no</StatusBadge>} />
                <KV k="Detail" v={row.completeness.reason} />
                <KV k="Template / inventory rev" v={<span className="mono">{row.completeness.template_revision} / {row.completeness.inventory_revision}</span>} />
                <div className="flex flex-wrap gap-1 mt-2">
                  {Array.from(new Set([...(row.completeness.rendered || []), ...(row.completeness.expected || [])])).map((e: any) => {
                    const inInv = row.completeness.expected.includes(e), inTpl = row.completeness.rendered.includes(e);
                    return <Pill key={e} tone={inInv && inTpl ? "slate" : "red"} title={inInv && inTpl ? "in template and inventory" : inTpl ? "rendered but NOT in inventory" : "in inventory but NOT rendered"}>{e}{!inInv && " · not inventoried"}{!inTpl && " · not rendered"}</Pill>;
                  })}
                </div>
              </PanelSection>
              <PanelSection title={`3 · Element evidence for ${attr}`} sub="Approved links and validated mappings, by record">
                <div tabIndex={0} className="scroll-x -mx-3"><table className="tbl">
                  <thead><tr><th>Element</th><th>Status</th><th>Supporting record</th></tr></thead>
                  <tbody>{Array.from(new Set([...(row.completeness.expected || []), ...(row.completeness.rendered || [])])).map((e: any) => {
                    const link = d.v.dependency_links.find((l: any) => l.from === attr && l.to_element === e);
                    const val = d.v.mapping_validations.find((m: any) => m.element === e && m.attribute === attr);
                    const und = row.undetermined.find((u: any) => u.element === e);
                    return <tr key={e}>
                      <td className="mono">{e}</td>
                      <td>{link ? <StatusBadge tone="blue">linked</StatusBadge> : und ? <StatusBadge tone="amber">undetermined</StatusBadge> : val ? <StatusBadge tone="green">validated unlinked</StatusBadge> : <StatusBadge tone="slate">unlinked</StatusBadge>}</td>
                      <td className="text-[12px]">{link ? <span className="mono">{link.link} rev {link.meta.revision} · approved by {link.approved_by}</span> : val ? <span className="mono">{val.meta.record_id} rev {val.meta.revision} · {val.status} · reviewed by {val.reviewed_by.join(", ")}</span> : und ? <span className="text-warn-fg">{und.reason}</span> : "–"}</td>
                    </tr>;
                  })}</tbody>
                </table></div>
              </PanelSection>
              <PanelSection title="4 · Classification">
                {row.outcome === "affected" && <><KV k="Dependency path" v={<PathChips path={row.path} />} /><KV k="Linked elements" v={row.affected.map((a: any) => a.element).join(", ")} /></>}
                {row.outcome === "unaffected" && <KV k="Proof" v={row.proof} />}
                {row.reasons.length > 0 && <KV k="Reasons" v={<ul className="list-disc ml-4">{row.reasons.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>} />}
              </PanelSection>
              {t2Pending.some((s: any) => s.item === row.item) && <Note tone="violet" icon={<Sparkles size={16} />}>An illustrative AI (T2) suggestion proposes a link for this item. It stays a proposal until the reviewer accepts it and the data owner approves a versioned link. <button className="font-semibold underline" onClick={() => nav("/review")}>Open review</button></Note>}
              {row.item === "LBL-SHIPPER" && row.outcome === "cannot_determine" && <Note tone="amber">S5: the data steward must verify the extra symbol and supply its validation record. <button className="font-semibold underline" onClick={() => nav("/review")}>Open review</button></Note>}
            </>}
          </>}
        </SidePanel>
      }>
        <div className="bg-panel border border-line rounded-lg shadow-panel min-w-0">
          <div className="px-4 pt-3 pb-2.5 border-b border-line">
            <h2 className="text-[14px] font-semibold text-ink">Impact matrix (where-used)</h2>
            <p className="text-[12.5px] text-ink-muted mt-0.5">{c.pairs} item × market pairs · {c.affected} affected · {c.unaffected} unaffected with proof · {c.cannot} cannot determine · {c.na} not applicable. Select a row for the full evidence.</p>
          </div>
          <DataTable testId="impact-matrix" rows={rows} rowKey={(r: any) => `${r.item}|${r.market}`} selected={sel} onRowClick={(r: any) => setSel(`${r.item}|${r.market}`)} rowTestId={(r: any) => `impact-${r.item}-${r.market}`}
            search={(r: any) => `${r.item} ${d.v.itemsById[r.item].name} ${r.market} ${r.path || ""} ${r.reasons.join(" ")}`} searchLabel="Search item, element or reason"
            toolbar={<>
              <Select label="Market" value={market} onChange={setMarket}><option value="ALL">All markets</option><option>EU</option><option>US</option></Select>
              <Select label="Outcome" value={outcome} onChange={setOutcome}><option value="ALL">All outcomes</option><option value="affected">Affected</option><option value="unaffected">Unaffected with proof</option><option value="cannot_determine">Cannot determine</option><option value="na">Not applicable</option></Select>
            </>}
            cols={[
              { key: "item", header: "Labelling item", cell: (r: any) => <><div className="mono font-semibold">{r.item}</div><div className="text-[12px] text-ink-muted">{d.v.itemsById[r.item].name}</div></>, sort: (r: any) => r.item },
              { key: "mkt", header: "Market", cell: (r: any) => <span className="font-semibold">{r.market}</span>, sort: (r: any) => r.market },
              { key: "pkg", header: "Packaging", cell: (r: any) => <span className="mono">{d.v.itemsById[r.item].packaging_level}</span> },
              { key: "app", header: "Applicability", className: sel ? "" : "min-w-[180px] max-w-[260px]", cell: (r: any) => <>{r.applicability.status === "applicable" ? <StatusBadge tone="green">Applicable</StatusBadge> : r.applicability.status === "conflict" ? <StatusBadge tone="red">Conflict</StatusBadge> : <StatusBadge tone="slate">Not applicable</StatusBadge>}{!sel && <div className="text-[11.5px] text-ink-muted mt-1">{r.applicability.rule}</div>}</> },
              { key: "out", header: "Outcome", cell: (r: any) => <OutcomeBadge row={r} />, sort: (r: any) => (r.applicability.status === "not_applicable" ? 9 : ORDER[r.outcome] ?? 5) },
              { key: "path", header: "Dependency path / reason", className: "min-w-[220px] max-w-[460px] text-[12.5px]", cell: (r: any) => <>
                {r.outcome === "affected" && <PathChips path={r.path} />}
                {r.outcome === "unaffected" && <div className="text-ok-fg">{r.proof}</div>}
                {r.outcome === "cannot_determine" && <ul className="list-disc ml-4 text-warn-fg">{r.reasons.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>}
                {r.outcome === "affected" && r.undetermined.length > 0 && <div className="mt-1.5 text-warn-fg">Also open on this item: {r.undetermined.map((u: any) => `${u.element} (cannot determine)`).join(", ")}</div>}
                {r.applicability.status === "not_applicable" && <span className="text-ink-muted">No impact outcome for a non-applicable pair</span>}
              </> },
              { key: "go", header: <span className="sr-only">Details</span>, cell: () => <ChevronRight size={15} className="text-ink-faint" aria-hidden /> },
            ].filter((col) => !(sel && col.key === "pkg"))} />
        </div>
      </Split>
    </div>
  );
}
