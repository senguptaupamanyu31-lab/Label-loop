import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { useStore } from "../lib/store";
import { Card, Drawer, KV, Note, OutcomeBadge, PageHead, Pill, cx } from "../components/ui";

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
  return (
    <div>
      <PageHead crumb="Impact analysis" title="Impact analysis"
        sub={<>Applicability is decided first, then each applicable item × market gets exactly one of three outcomes for the changed attribute <span className="kbd">{attr}</span>. Absence of a link is never treated as proof of no impact.</>} />
      {!S.intake && <div className="mb-4"><Note tone="amber">Change intake is not confirmed yet. The matrix below is computed from the same approved records, but release stays blocked until the labeling lead confirms the intake.</Note></div>}

      <div className="grid md:grid-cols-3 gap-3 mb-4">
        <Note tone="blue"><b>Affected:</b> an approved dependency link connects {attr} to an element on the item. The full path is shown.</Note>
        <Note tone="green"><b>Unaffected with proof:</b> template slots match the inventory exactly and every inventoried element is validated as unrelated.</Note>
        <Note tone="amber"><b>Cannot determine:</b> evidence is missing, unvalidated, stale or conflicting. The reason is listed and release is blocked.</Note>
      </div>

      <Card pad={false} title="Impact matrix" sub={`${d.counts.pairs} item × market pairs · ${d.counts.affected} affected · ${d.counts.unaffected} unaffected with proof · ${d.counts.cannot} cannot determine · ${d.counts.na} not applicable`}
        right={<>
          <select className="border border-slate-300 rounded-md px-2 py-1 text-[12.5px]" value={market} onChange={(e) => setMarket(e.target.value)} aria-label="Market filter"><option value="ALL">All markets</option><option>EU</option><option>US</option></select>
          <select className="border border-slate-300 rounded-md px-2 py-1 text-[12.5px]" value={outcome} onChange={(e) => setOutcome(e.target.value)} aria-label="Outcome filter"><option value="ALL">All outcomes</option><option value="affected">Affected</option><option value="unaffected">Unaffected with proof</option><option value="cannot_determine">Cannot determine</option><option value="na">Not applicable</option></select>
        </>}>
        <table className="tbl" data-testid="impact-matrix">
          <thead><tr><th>Labelling item</th><th>Market</th><th>Packaging</th><th>Applicability</th><th>Outcome</th><th>Dependency path / reason</th><th /></tr></thead>
          <tbody>
            {rows.map((r: any) => {
              const it = d.v.itemsById[r.item];
              return (
                <tr key={r.item + r.market} className={cx("clickable", sel === `${r.item}|${r.market}` && "selected")} onClick={() => setSel(`${r.item}|${r.market}`)} data-testid={`impact-${r.item}-${r.market}`}>
                  <td><div className="mono font-semibold">{r.item}</div><div className="text-[12px] text-slate-500">{it.name}</div></td>
                  <td className="font-semibold">{r.market}</td>
                  <td className="mono">{it.packaging_level}</td>
                  <td className="max-w-[260px]">{r.applicability.status === "applicable" ? <Pill tone="green">Applicable</Pill> : r.applicability.status === "conflict" ? <Pill tone="red">Conflict</Pill> : <Pill>Not applicable</Pill>}<div className="text-[11.5px] text-slate-500 mt-1">{r.applicability.rule}</div></td>
                  <td><OutcomeBadge row={r} /></td>
                  <td className="max-w-[440px] text-[12.5px]">
                    {r.outcome === "affected" && <div className="mono text-blue-800">{r.path}</div>}
                    {r.outcome === "unaffected" && <div className="text-emerald-800">{r.proof}</div>}
                    {r.outcome === "cannot_determine" && <ul className="list-disc ml-4 text-amber-900">{r.reasons.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>}
                    {r.outcome === "affected" && r.undetermined.length > 0 && <div className="mt-1 text-amber-900">Also open on this item: {r.undetermined.map((u: any) => `${u.element} (cannot determine)`).join(", ")}</div>}
                    {r.applicability.status === "not_applicable" && <span className="text-slate-400">No impact outcome for a non-applicable pair</span>}
                  </td>
                  <td className="text-brand-700 text-[12px] whitespace-nowrap">Details <ArrowRight size={12} className="inline" /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      <Drawer open={!!row} onClose={() => setSel(null)} title={row ? <span><span className="mono">{row.item}</span> × {row.market}</span> : ""}>
        {row && item && <>
          <div className="flex items-center gap-2"><OutcomeBadge row={row} /><span className="text-[13px] text-slate-600">{item.name} · template <span className="mono">{item.template}</span> · {item.packaging_level} · languages {item.languages.join(", ")}</span></div>
          <Card title="1 · Applicability" sub="Template markets AND an ERP SKU containing this packaging level sold in the market">
            <KV k="Result" v={row.applicability.status} />
            <KV k="Rule" v={row.applicability.rule} />
            <KV k="Template markets" v={item.template_markets.join(", ")} />
            <KV k="SKUs containing level" v={d.v.erp_skus.filter((s: any) => s.packaging_levels.includes(item.packaging_level)).map((s: any) => `${s.sku} (sold in ${s.sold_in.join(", ")}; ERP rev ${s.meta.revision})`).join(" · ")} />
          </Card>
          {row.applicability.status !== "not_applicable" && <>
            <Card title="2 · Completeness" sub="Rendered template slots must equal the approved content inventory">
              <KV k="Reconciled" v={row.completeness.reconciled ? <Pill tone="green">yes</Pill> : <Pill tone="amber">no</Pill>} />
              <KV k="Detail" v={row.completeness.reason} />
              <KV k="Template / inventory rev" v={<span className="mono">{row.completeness.template_revision} / {row.completeness.inventory_revision}</span>} />
              <div className="flex flex-wrap gap-1 mt-2">
                {Array.from(new Set([...(row.completeness.rendered || []), ...(row.completeness.expected || [])])).map((e: any) => {
                  const inInv = row.completeness.expected.includes(e), inTpl = row.completeness.rendered.includes(e);
                  return <Pill key={e} tone={inInv && inTpl ? "slate" : "red"} title={inInv && inTpl ? "in template and inventory" : inTpl ? "rendered but NOT in inventory" : "in inventory but NOT rendered"}>{e}{!inInv && " · not inventoried"}{!inTpl && " · not rendered"}</Pill>;
                })}
              </div>
            </Card>
            <Card title={`3 · Element evidence for ${attr}`} sub="Approved links and validated mappings, by record">
              <table className="tbl">
                <thead><tr><th>Element</th><th>Status</th><th>Supporting record</th></tr></thead>
                <tbody>{Array.from(new Set([...(row.completeness.expected || []), ...(row.completeness.rendered || [])])).map((e: any) => {
                  const link = d.v.dependency_links.find((l: any) => l.from === attr && l.to_element === e);
                  const val = d.v.mapping_validations.find((m: any) => m.element === e && m.attribute === attr);
                  const und = row.undetermined.find((u: any) => u.element === e);
                  return <tr key={e}>
                    <td className="mono">{e}</td>
                    <td>{link ? <Pill tone="blue">linked</Pill> : und ? <Pill tone="amber">undetermined</Pill> : val ? <Pill tone="green">validated unlinked</Pill> : <Pill>unlinked</Pill>}</td>
                    <td className="text-[12px]">{link ? <span className="mono">{link.link} rev {link.meta.revision} · approved by {link.approved_by}</span> : val ? <span className="mono">{val.meta.record_id} rev {val.meta.revision} · {val.status} · reviewed by {val.reviewed_by.join(", ")}</span> : und ? <span className="text-amber-800">{und.reason}</span> : "–"}</td>
                  </tr>;
                })}</tbody>
              </table>
            </Card>
            <Card title="4 · Classification">
              {row.outcome === "affected" && <><KV k="Dependency path" v={<span className="mono text-blue-800">{row.path}</span>} /><KV k="Linked elements" v={row.affected.map((a: any) => a.element).join(", ")} /></>}
              {row.outcome === "unaffected" && <KV k="Proof" v={row.proof} />}
              {row.reasons.length > 0 && <KV k="Reasons" v={<ul className="list-disc ml-4">{row.reasons.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>} />}
            </Card>
            {t2Pending.some((s: any) => s.item === row.item) && <Note tone="violet" icon={<Sparkles size={16} />}>An illustrative AI (T2) suggestion proposes a link for this item. It stays a proposal until the reviewer accepts it and the data owner approves a versioned link. <button className="font-semibold underline" onClick={() => nav("/review")}>Open review</button></Note>}
            {row.item === "LBL-SHIPPER" && row.outcome === "cannot_determine" && <Note tone="amber">S5: the data steward must verify the extra symbol and supply its validation record. <button className="font-semibold underline" onClick={() => nav("/review")}>Open review</button></Note>}
          </>}
        </>}
      </Drawer>
    </div>
  );
}
