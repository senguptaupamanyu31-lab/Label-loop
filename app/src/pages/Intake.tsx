import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, AlertTriangle, PlayCircle, RefreshCw } from "lucide-react";
import { useActions, useStore } from "../lib/store";
import { Button, Card, KV, Note, PageHead, Pill, cx } from "../components/ui";

export default function Intake() {
  const { S, d, F } = useStore();
  const a = useActions();
  const nav = useNavigate();
  const [onlyStale, setOnlyStale] = useState(false);
  const co = d.co.co;
  const ch = co.attribute_changes[0];
  const attrRecs = S.src.plm_items[0].attributes.filter((x: any) => x.attribute === ch.attribute);
  const recs = d.fresh.records.filter((r: any) => !onlyStale || r.stale);
  const policy = S.src.freshness_policy;
  return (
    <div>
      <PageHead crumb="Change intake" title="Change intake"
        sub="Select the released PLM change and confirm it. LabelLoop reads approved records only; missing, unapproved, stale or conflicting data is never passed silently."
        right={S.intake ? <Pill tone="green" className="text-[12.5px] px-2.5 py-1"><CheckCircle2 size={14} />Confirmed by {S.intake.by}</Pill> :
          <Button icon={<PlayCircle size={16} />} onClick={() => { if (a.confirmIntake()) nav("/impact"); }}>Confirm intake &amp; run impact analysis</Button>} />

      <div className="grid grid-cols-12 gap-4">
        <Card className="col-span-12 lg:col-span-7" title="Change order" sub="Source: PLM (read-only adapter, simulated)">
          <div className="flex items-center gap-3 mb-3">
            <label className="text-[12px] text-slate-500">Change order</label>
            <select className="border border-slate-300 rounded-md px-2 py-1 text-[13px] font-mono" value={co.id} onChange={() => undefined} aria-label="Change order">
              {d.v.plm_change_orders.map((c: any) => <option key={c.id} value={c.id}>{c.id} · {c.status}</option>)}
            </select>
            <span className="text-[12px] text-slate-500">{d.v.plm_change_orders.length} current change order in the synthetic PLM data</span>
          </div>
          <KV k="Title" v={co.title} />
          <KV k="Product family" v={`${co.affected_item} · LL-100 Catheter Kit (fictional)`} />
          <KV k="Changed attribute" v={<span className="mono">{ch.attribute} (sterilisation method, high-risk)</span>} />
          <KV k="Previous value" v={<span><span className="mono">{ch.from_value}</span> <span className="text-slate-500">(rev {ch.from_revision}) · Ethylene oxide (EO)</span></span>} />
          <KV k="New value" v={<span><span className="mono">{ch.to_value}</span> <span className="text-slate-500">(rev {ch.to_revision}) · Gamma irradiation</span></span>} />
          <KV k="Effective date" v={co.meta.effective_from} />
          <KV k="Status" v={<Pill tone="green">{co.status}</Pill>} />
          <KV k="Free text" v={<span className="italic text-slate-600">“{co.free_text}”</span>} />
        </Card>

        <Card className="col-span-12 lg:col-span-5" title="Record metadata (data contract)" sub="Every value read carries these fields; a missing field fails closed">
          {d.co.metadata.map(([k, v]: [string, string]) => <KV key={k} k={<span className="mono">{k}</span>} v={<span className="mono">{v}</span>} />)}
          <KV k={<span className="mono">effective_from / to</span>} v={<span className="mono">{co.meta.effective_from} / {String(co.meta.effective_to)}</span>} />
          <KV k={<span className="mono">superseded</span>} v={<span className="mono">{String(co.meta.superseded)}</span>} />
          <div className="mt-3 text-[12px] font-semibold text-slate-500 uppercase tracking-wide">PLM attribute records for {ch.attribute}</div>
          <table className="tbl mt-1">
            <thead><tr><th>Rev</th><th>Value</th><th>Effective</th><th>Status</th></tr></thead>
            <tbody>{attrRecs.map((r: any, i: number) => (
              <tr key={i}><td className="mono">{r.meta.revision}</td><td className="mono">{r.value}</td><td className="mono">{r.meta.effective_from} → {r.meta.effective_to || "open"}</td><td>{r.meta.superseded ? <Pill>superseded</Pill> : <Pill tone="green">current</Pill>}</td></tr>
            ))}</tbody>
          </table>
          {d.v.attributeProblems.length > 0 && <Note tone="red">{d.v.attributeProblems.join("; ")}</Note>}
        </Card>

        <Card className="col-span-12" title="Source-data checks" pad={false}
          sub={`Freshness policy ${policy.meta.record_id} rev ${policy.meta.revision}: ${Object.entries(policy.max_age_days).map(([k, v]) => `${k} ${v} d`).join(" · ")} · demo clock ${S.clock}`}
          right={<>
            <label className="text-[12px] text-slate-600 flex items-center gap-1.5"><input type="checkbox" checked={onlyStale} onChange={(e) => setOnlyStale(e.target.checked)} />Only stale</label>
            {d.fresh.stale.length > 0 && <Button small kind="secondary" icon={<RefreshCw size={13} />} onClick={() => a.reimportS4()}>S4: re-import stale EU RIM record</Button>}
          </>}>
          <div className="px-4 pt-3 grid md:grid-cols-3 gap-3">
            <Note tone={d.fresh.stale.length ? "red" : "green"} icon={d.fresh.stale.length ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}>
              <b>{d.fresh.records.length}</b> source records checked · <b>{d.fresh.stale.length}</b> stale. A stale record blocks only its own market ({d.fresh.stale.map((s: any) => `${s.record_id} → ${s.market || "all markets"}`).join(", ") || "none"}).
            </Note>
            <Note tone={d.v.rejected.length ? "red" : "green"}><b>{d.v.rejected.length}</b> records rejected for missing or unapproved metadata.</Note>
            <Note tone="slate">A re-import clears a stale block only if: {policy.reimport_clears_stale_block_only_if.join("; ")}.</Note>
          </div>
          <div className="max-h-[420px] overflow-y-auto mt-3">
            <table className="tbl">
              <thead className="sticky top-0"><tr><th>System</th><th>Record</th><th>Rev</th><th>Retrieved at</th><th>Age</th><th>Policy</th><th>Market scope</th><th>Status</th></tr></thead>
              <tbody>{recs.map((r: any, i: number) => (
                <tr key={i} className={cx(r.stale && "bg-red-50/60")}>
                  <td className="font-semibold">{r.system}</td><td className="mono">{r.record_id}</td><td className="mono">{r.revision}</td><td className="mono">{r.retrieved_at}</td>
                  <td>{r.age_days} d</td><td>{r.limit_days ?? "–"} d</td><td>{r.market || "all"}</td>
                  <td>{r.stale ? <Pill tone="red" title={r.reason}>STALE · {r.reason}</Pill> : <Pill tone="green">fresh</Pill>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {S.reimports.length > 0 && <div className="px-4 py-3 border-t border-slate-100 text-[12.5px]">Re-imports: {S.reimports.map((r: any, i: number) => <span key={i} className="mr-3">{r.record_id} rev {r.revision}: {r.accepted ? <Pill tone="green">accepted</Pill> : <Pill tone="red">rejected · {r.reasons.join("; ")}</Pill>}</span>)}</div>}
        </Card>
        <div className="col-span-12 text-[12px] text-slate-500">Fixture used by S4: {F.fixture_S4_rim_reimport[0].meta.record_id} rev {F.fixture_S4_rim_reimport[0].meta.revision}, retrieved {F.fixture_S4_rim_reimport[0].meta.retrieved_at} (synthetic).</div>
      </div>
    </div>
  );
}
