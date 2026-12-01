import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, AlertTriangle, PlayCircle, RefreshCw, Keyboard, Wand2, FileText, Database, ShieldCheck } from "lucide-react";
import { E } from "../lib/engine";
import { useActions, useStore } from "../lib/store";
import { Button, Card, JumpNav, KV, Meta, Note, PageHead, Pill, StatusBadge } from "../components/ui";
import { DataTable } from "../components/DataTable";

export default function Intake() {
  const { S, d, F } = useStore();
  const a = useActions();
  const nav = useNavigate();
  const [onlyStale, setOnlyStale] = useState(false);
  const [req, setReq] = useState("");
  const [prop, setProp] = useState<any>(null);
  const EXAMPLE = "Switch the LL-100 catheter kit from EO sterilisation to gamma irradiation";
  const co = d.co.co;
  const ch = co.attribute_changes[0];
  const attrRecs = S.src.plm_items[0].attributes.filter((x: any) => x.attribute === ch.attribute);
  const recs = d.fresh.records.map((r: any, i: number) => ({ ...r, _i: i })).filter((r: any) => !onlyStale || r.stale);
  const policy = S.src.freshness_policy;
  return (
    <div>
      <PageHead crumb="Change intake" title="Change intake"
        sub="Select the released PLM change and confirm it. LabelLoop reads approved records only; missing, unapproved, stale or conflicting data is never passed silently."
        right={S.intake ? <StatusBadge big tone="green">Confirmed by {S.intake.by}</StatusBadge> :
          <Button icon={<PlayCircle size={16} />} onClick={() => { if (a.confirmIntake()) nav("/impact"); }}>Confirm intake &amp; run impact analysis</Button>}
        meta={<>
          <Meta k="Change order"><span className="font-mono">{co.id}</span></Meta>
          <Meta k="PLM status"><StatusBadge tone="green">{co.status}</StatusBadge></Meta>
          <Meta k="Effective from">{co.meta.effective_from}</Meta>
          <Meta k="Intake">{S.intake ? <StatusBadge tone="green">confirmed</StatusBadge> : <StatusBadge tone="amber">awaiting labeling lead</StatusBadge>}</Meta>
          <Meta k="Source records"><span className="num">{d.fresh.records.length} checked · {d.fresh.stale.length} stale · {d.v.rejected.length} rejected</span></Meta>
        </>} />

      <JumpNav items={[{ id: "request", label: "Typed request" }, { id: "change-order", label: "Change order" }, { id: "metadata", label: "Record metadata" }, { id: "source-checks", label: "Source-data checks", count: d.fresh.stale.length ? `${d.fresh.stale.length} stale` : undefined }]} />

      <div className="grid grid-cols-12 gap-4">
        <Card id="request" className="col-span-12" icon={<Keyboard size={15} />} title="Typed change request"
          sub="Describe the change in plain language. LabelLoop proposes a structured change, which must match a released PLM change order, and the labeling lead confirms it. The structured confirm button above stays as the fallback."
          right={<Pill tone="violet">rules-based parser · prototype</Pill>}>
          {S.intake && S.intake.request ? (
            <Note tone="green" icon={<CheckCircle2 size={16} />}>Confirmed from the typed request “{S.intake.request.text}” → {S.intake.change_order}: {S.intake.request.changes.map((c: any) => `${c.attribute} ${c.from_value || "(current)"} → ${c.to_value}`).join("; ")}</Note>
          ) : (<>
            <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-ink-muted mb-3" aria-label="Steps">
              <li className="flex items-center gap-1.5"><span className="w-5 h-5 rounded-full bg-brand-600 text-white text-[11px] font-semibold flex items-center justify-center">1</span>Describe</li><li aria-hidden>→</li>
              <li className="flex items-center gap-1.5"><span className={`w-5 h-5 rounded-full text-[11px] font-semibold flex items-center justify-center ${prop ? "bg-brand-600 text-white" : "bg-neutral-bg text-neutral-fg"}`}>2</span>Review the proposal (nothing recorded)</li><li aria-hidden>→</li>
              <li className="flex items-center gap-1.5"><span className="w-5 h-5 rounded-full bg-neutral-bg text-neutral-fg text-[11px] font-semibold flex items-center justify-center">3</span>Labeling lead confirms</li>
            </ol>
            <div className="flex flex-col md:flex-row gap-2 items-stretch md:items-start">
              <label className="flex-1 min-w-0"><span className="sr-only">Typed change request</span>
                <textarea className="field w-full min-h-[64px]" placeholder={`e.g. ${EXAMPLE}`} value={req} onChange={(e) => { setReq(e.target.value); setProp(null); }} data-testid="typed-request" aria-label="Typed change request" />
              </label>
              <div className="flex md:flex-col gap-2 items-start">
                <Button icon={<Wand2 size={15} />} disabled={!req.trim()} onClick={() => setProp(E.parseChangeRequest(S, req))} testId="typed-propose">Propose structured change</Button>
                <button className="link text-[12px] py-1" onClick={() => { setReq(EXAMPLE); setProp(null); }}>Use example request</button>
              </div>
            </div>
            {prop && (
              <div className="mt-3 border border-line rounded-md overflow-hidden" data-testid="typed-proposal">
                <div className="flex flex-wrap items-center gap-2 px-3 py-2 bg-[#F8FAFC] border-b border-line"><span className="eyebrow">Proposed structured change</span>
                  {prop.status === "match" ? <StatusBadge tone="green">matches released {prop.matched_change_order.id}</StatusBadge> : prop.status === "needs_clarification" ? <StatusBadge tone="amber">needs clarification</StatusBadge> : <StatusBadge tone="red">no matching released change order</StatusBadge>}
                  <span className="ml-auto"><Pill tone="slate">proposal only · not recorded</Pill></span></div>
                <div tabIndex={0} className="scroll-x"><table className="tbl"><thead><tr><th>Product</th><th>Attribute</th><th>From</th><th>To</th><th>Recognised terms</th></tr></thead>
                  <tbody>{(prop.changes.length ? prop.changes : [{}]).map((c: any, i: number) => (
                    <tr key={i}><td className="mono">{prop.product || "–"}</td><td className="mono">{c.attribute || "–"}{c.inferred_attribute && <span className="text-ink-muted"> (inferred from value)</span>}</td><td className="mono">{c.from_value || "(current)"}</td><td className="mono">{c.to_value || "–"}</td>
                      <td className="text-[12px] min-w-[220px]">{prop.recognised.map((r: any) => `“${r.term}” → ${r.means}`).join(" · ") || "none"}</td></tr>))}</tbody></table></div>
                {prop.problems.length > 0 && <div className="px-3 pt-3"><Note tone={prop.status === "no_match" ? "red" : "amber"} icon={<AlertTriangle size={15} />}>{prop.problems.join("; ")}</Note></div>}
                <div className="p-3 flex flex-col sm:flex-row sm:items-center gap-3">
                  <Button kind="accent" disabled={prop.status !== "match"} onClick={() => { if (a.confirmTyped(req)) nav("/impact"); }} testId="typed-confirm">Confirm as labeling lead and start analysis</Button>
                  <span className="text-[12px] text-ink-muted">{prop.parser}. The engine re-parses the text when you confirm. Production design: an AI parse (T1) with the same confirmation step.</span>
                </div>
              </div>
            )}
          </>)}
        </Card>

        <Card id="change-order" className="col-span-12 lg:col-span-7" icon={<FileText size={15} />} title="Change order" sub="Source: PLM (read-only adapter, simulated)">
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <label className="flex items-center gap-2 text-[12px] text-ink-muted">Change order
              <select className="field py-1 font-mono" value={co.id} onChange={() => undefined} aria-label="Change order">
                {d.v.plm_change_orders.map((c: any) => <option key={c.id} value={c.id}>{c.id} · {c.status}</option>)}
              </select>
            </label>
            <span className="text-[12px] text-ink-muted">{d.v.plm_change_orders.length} current change order in the synthetic PLM data</span>
          </div>
          <KV k="Title" v={co.title} />
          <KV k="Product family" v={`${co.affected_item} · LL-100 Catheter Kit (fictional)`} />
          <KV k="Changed attribute" v={<span className="mono">{ch.attribute} (sterilisation method, high-risk)</span>} />
          <KV k="Previous value" v={<span><span className="mono">{ch.from_value}</span> <span className="text-ink-muted">(rev {ch.from_revision}) · Ethylene oxide (EO)</span></span>} />
          <KV k="New value" v={<span><span className="mono">{ch.to_value}</span> <span className="text-ink-muted">(rev {ch.to_revision}) · Gamma irradiation</span></span>} />
          <KV k="Effective date" v={co.meta.effective_from} />
          <KV k="Status" v={<StatusBadge tone="green">{co.status}</StatusBadge>} />
          <KV k="Free text" v={<span className="italic text-ink-muted">“{co.free_text}”</span>} />
        </Card>

        <Card id="metadata" className="col-span-12 lg:col-span-5" icon={<Database size={15} />} title="Record metadata (data contract)" sub="Every value read carries these fields; a missing field fails closed">
          {d.co.metadata.map(([k, v]: [string, string]) => <KV key={k} k={<span className="mono">{k}</span>} v={<span className="mono">{v}</span>} />)}
          <KV k={<span className="mono">effective_from / to</span>} v={<span className="mono">{co.meta.effective_from} / {String(co.meta.effective_to)}</span>} />
          <KV k={<span className="mono">superseded</span>} v={<span className="mono">{String(co.meta.superseded)}</span>} />
          <div className="mt-3 eyebrow">PLM attribute records for {ch.attribute}</div>
          <div tabIndex={0} className="scroll-x mt-1 border border-line rounded-md"><table className="tbl">
            <thead><tr><th>Rev</th><th>Value</th><th>Effective</th><th>Status</th></tr></thead>
            <tbody>{attrRecs.map((r: any, i: number) => (
              <tr key={i}><td className="mono">{r.meta.revision}</td><td className="mono">{r.value}</td><td className="mono">{r.meta.effective_from} → {r.meta.effective_to || "open"}</td><td>{r.meta.superseded ? <StatusBadge tone="slate">superseded</StatusBadge> : <StatusBadge tone="green">current</StatusBadge>}</td></tr>
            ))}</tbody>
          </table></div>
          {d.v.attributeProblems.length > 0 && <div className="mt-2"><Note tone="red">{d.v.attributeProblems.join("; ")}</Note></div>}
        </Card>

        <Card id="source-checks" className="col-span-12" icon={<ShieldCheck size={15} />} title="Source-data checks" pad={false}
          sub={`Freshness policy ${policy.meta.record_id} rev ${policy.meta.revision}: ${Object.entries(policy.max_age_days).map(([k, v]) => `${k} ${v} d`).join(" · ")} · demo clock ${S.clock}`}
          right={d.fresh.stale.length > 0 && <Button small kind="secondary" icon={<RefreshCw size={13} />} onClick={() => a.reimportS4()}>S4: re-import stale EU RIM record</Button>}>
          <div className="p-4 grid md:grid-cols-3 gap-3">
            <Note tone={d.fresh.stale.length ? "red" : "green"} icon={d.fresh.stale.length ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}>
              <b>{d.fresh.records.length}</b> source records checked · <b>{d.fresh.stale.length}</b> stale. A stale record blocks only its own market ({d.fresh.stale.map((s: any) => `${s.record_id} → ${s.market || "all markets"}`).join(", ") || "none"}).
            </Note>
            <Note tone={d.v.rejected.length ? "red" : "green"} icon={d.v.rejected.length ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}><b>{d.v.rejected.length}</b> records rejected for missing or unapproved metadata.</Note>
            <Note tone="slate">A re-import clears a stale block only if: {policy.reimport_clears_stale_block_only_if.join("; ")}.</Note>
          </div>
          {S.reimports.length > 0 && <div className="px-4 pb-3 text-[12.5px] flex flex-wrap gap-2 items-center"><span className="text-ink-muted">Re-imports:</span>{S.reimports.map((r: any, i: number) => <span key={i} className="flex items-center gap-1.5">{r.record_id} rev {r.revision}: {r.accepted ? <StatusBadge tone="green">accepted</StatusBadge> : <StatusBadge tone="red">rejected · {r.reasons.join("; ")}</StatusBadge>}</span>)}</div>}
          <div className="border-t border-line">
            <DataTable rows={recs} rowKey={(r: any) => String(r._i)} maxHeight="440px"
              search={(r: any) => `${r.system} ${r.record_id} ${r.market || ""}`} searchLabel="Search system or record"
              toolbar={<label className="text-[12px] text-ink-muted flex items-center gap-1.5"><input type="checkbox" checked={onlyStale} onChange={(e) => setOnlyStale(e.target.checked)} className="accent-brand-600" />Only stale</label>}
              rowClassName={(r: any) => r.stale && "bg-bad-bg/60"}
              cols={[
                { key: "sys", header: "System", cell: (r: any) => <span className="font-medium">{r.system}</span>, sort: (r: any) => r.system },
                { key: "rec", header: "Record", cell: (r: any) => <span className="mono">{r.record_id}</span>, sort: (r: any) => r.record_id },
                { key: "rev", header: "Rev", cell: (r: any) => <span className="mono">{r.revision}</span> },
                { key: "at", header: "Retrieved at", cell: (r: any) => <span className="mono whitespace-nowrap">{r.retrieved_at}</span>, sort: (r: any) => r.retrieved_at },
                { key: "age", header: "Age", cell: (r: any) => <span className="num whitespace-nowrap">{r.age_days} d</span>, sort: (r: any) => r.age_days, className: "text-right", thClassName: "text-right" },
                { key: "pol", header: "Policy", cell: (r: any) => <span className="num whitespace-nowrap">{r.limit_days ?? "–"} d</span>, className: "text-right", thClassName: "text-right" },
                { key: "mkt", header: "Market scope", cell: (r: any) => r.market || "all" },
                { key: "st", header: "Status", cell: (r: any) => r.stale ? <StatusBadge tone="red" title={r.reason}>STALE · {r.reason}</StatusBadge> : <StatusBadge tone="green">fresh</StatusBadge>, sort: (r: any) => (r.stale ? 0 : 1) },
              ]} />
          </div>
        </Card>
        <div className="col-span-12 text-[12px] text-ink-muted">Fixture used by S4: {F.fixture_S4_rim_reimport[0].meta.record_id} rev {F.fixture_S4_rim_reimport[0].meta.revision}, retrieved {F.fixture_S4_rim_reimport[0].meta.retrieved_at} (synthetic).</div>
      </div>
    </div>
  );
}
