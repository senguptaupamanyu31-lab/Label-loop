import { useState } from "react";
import { Sparkles, ShieldAlert, Check, X, PenLine, Database, Eye } from "lucide-react";
import { useActions, useStore } from "../lib/store";
import { E } from "../lib/engine";
import { Button, Card, KV, Note, PageHead, Pill, SimTag, cx } from "../components/ui";

export default function Review() {
  const { S, d, F, P } = useStore();
  const a = useActions();
  const [reason, setReason] = useState("");
  const t2 = d.t2[0];
  const s5 = F.fixture_S5_inventory_update;
  const shipInv = S.src.content_inventories.find((c: any) => c.item === s5.item && !c.meta.superseded);
  const s5Done = shipInv.expected_elements.includes(s5.add_element);
  const shipRows = d.impact.filter((r: any) => r.item === s5.item);
  const sl = S.src.fixture_S6_seeded_label;
  const seededRender = E.render(S, sl.based_on, "US", { view: d.v });
  const run = d.run;
  const sigs = d.sigs;
  const unacked = d.pack.diffs.filter((x: any) => !x.acknowledged).length;
  return (
    <div>
      <PageHead crumb="Review & approval" title="Review & approval"
        sub="Humans decide here. AI may only propose; the reviewer and the data owner turn a proposal into a link, Regulatory Affairs answers UDI questions, and RA and QA give simulated approvals tied to a specific check run." />
      <div className="mb-4 flex flex-wrap gap-2 items-center text-[12.5px]">
        <span className="font-semibold text-slate-700">Open items ({d.pending.length}):</span>
        {d.pending.length === 0 ? <Pill tone="green">none</Pill> : d.pending.map((p, i) => <Pill key={i} tone="orange">{p.text}</Pill>)}
      </div>

      <div className="grid grid-cols-12 gap-4">
        {/* S2: T2 suggestion */}
        <Card className="col-span-12 xl:col-span-7" title={<span className="flex items-center gap-2"><Sparkles size={15} className="text-violet-600" />S2 · Proposed dependency (T2)</span>}
          sub="Rules narrow the scope → bounded retrieval → AI ranks → reviewer accepts → data owner approves. Acceptance alone changes nothing."
          right={<SimTag>AI output illustrative</SimTag>}>
          {t2 && <>
            <div className="grid grid-cols-3 gap-2 mb-3 text-[12.5px]">
              <div className="bg-slate-50 rounded-lg p-2.5"><div className="text-slate-500">Elements in applicable inventories</div><div className="font-bold text-[18px]">{t2.coverage.inventoried}</div></div>
              <div className="bg-slate-50 rounded-lg p-2.5"><div className="text-slate-500">Validated unlinked (excluded)</div><div className="font-bold text-[18px]">{t2.coverage.validated}</div></div>
              <div className="bg-slate-50 rounded-lg p-2.5"><div className="text-slate-500">Retrieved for review</div><div className="font-bold text-[18px]">{t2.coverage.retrieved}</div></div>
            </div>
            {t2.ai.suggestions.map((s: any) => (
              <div key={s.element} className="border border-violet-200 rounded-lg p-3 bg-violet-50/40" data-testid="t2-card">
                <div className="flex items-center gap-2 flex-wrap">
                  <Pill tone="violet">rank {s.rank}</Pill><span className="mono font-semibold">{s.element}</span><span className="text-slate-500 text-[12px]">on {s.item}</span>
                  <span className="ml-auto"><Pill tone={s.status.startsWith("link approved") ? "green" : s.status.startsWith("rejected") ? "slate" : "amber"}>{s.status}</Pill></span>
                </div>
                <div className="mt-2 text-[13px] bg-white border border-slate-200 rounded p-2 italic">“{s.passage}”</div>
                <KV k="Proposed link" v={<span className="mono">{s.proposed_link.from} → {s.proposed_link.to_element}</span>} />
                <KV k="Model's stated reason" v={s.reason} />
                <KV k="In retrieved set" v={s.inRetrievedSet ? "yes (element not yet validated)" : "no"} />
                <KV k="Rules-only keyword baseline" v={t2.baseline.filter((b: any) => b.suggested).map((b: any) => `${b.element} (${b.keywords.join(", ")})`).join("; ") || "no keyword hits"} />
                <KV k="Reviewer decision" v={s.decisions.reviewer ? `${s.decisions.reviewer.decision} by ${s.decisions.reviewer.by} at ${s.decisions.reviewer.at}${s.decisions.reviewer.reason ? ` · ${s.decisions.reviewer.reason}` : ""}` : "none yet"} />
                <KV k="Data-owner approval" v={s.decisions.owner ? `${s.decisions.owner.link} approved by ${s.decisions.owner.by} at ${s.decisions.owner.at}` : "none yet"} />
                {!s.decisions.owner && !(s.decisions.reviewer && s.decisions.reviewer.decision === "reject") && (
                  <div className="flex flex-wrap items-center gap-2 mt-3">
                    <Button small icon={<Check size={14} />} disabled={!!s.decisions.reviewer} onClick={() => a.t2Accept(s.element)} testId="t2-accept">Reviewer: accept as relevant ({P.labeling_lead})</Button>
                    <input className="border border-slate-300 rounded-md px-2 py-1 text-[12.5px] w-56" placeholder="Reason (required to reject)" value={reason} onChange={(e) => setReason(e.target.value)} disabled={!!s.decisions.reviewer} />
                    <Button small kind="danger" icon={<X size={14} />} disabled={!!s.decisions.reviewer} onClick={() => a.t2Reject(s.element, reason)}>Reject</Button>
                    <Button small kind="accent" icon={<Database size={14} />} onClick={() => a.ownerApprove()} testId="t2-owner">Data owner: approve versioned link ({P.data_owner_dependencies})</Button>
                  </div>
                )}
              </div>
            ))}
            <div className="mt-3 text-[12px] text-slate-500">{t2.ai.label}. AI may propose a link. It cannot approve a link, declare an item unaffected, decide applicability, clear a failed check, make a UDI decision or authorise release.</div>
          </>}
        </Card>

        {/* S7: RA */}
        <Card className="col-span-12 xl:col-span-5" title={<span className="flex items-center gap-2"><ShieldAlert size={15} className="text-red-600" />S7 · UDI questions for Regulatory Affairs</span>} sub="The engine raises the question from the UDI trigger rules; it never concludes.">
          <div className="space-y-3">
            {d.ra.map((q: any) => (
              <div key={q.market} className="border border-slate-200 rounded-lg p-3" data-testid={`ra-${q.market}`}>
                <div className="flex items-center gap-2"><b>{q.market}</b><span className="mono text-[12px] text-slate-500">{q.rule} · {q.source}</span><span className="ml-auto">{q.status === "open" ? <Pill tone="amber">open</Pill> : <Pill tone="green">decided</Pill>}</span></div>
                <div className="text-[13px] mt-1.5">{q.question}</div>
                {q.decision ? (
                  <div className="mt-2 text-[12.5px] bg-emerald-50 border border-emerald-200 rounded p-2"><b>{q.decision.decision}</b> · {q.decision.rationale}<div className="text-slate-600 mt-1">Recorded by {q.decision.by} at {q.decision.at}. Reminder: {q.decision.reminder}</div></div>
                ) : (
                  <div className="mt-2 flex items-center gap-2">
                    <Button small kind="accent" onClick={() => a.raDecide(q.market)}>Record RA decision ({P.ra_approver})</Button>
                    <span className="text-[11.5px] text-slate-500">uses the predefined fictional decision: “{F.fixture_S7_ra_decision.decisions[q.market].decision}”</span>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="mt-3 text-[11.5px] text-slate-500">{F.fixture_S7_ra_decision._label}</div>
        </Card>

        {/* S5 steward */}
        <Card className="col-span-12 xl:col-span-6" title={<span className="flex items-center gap-2"><Database size={15} className="text-blue-700" />S5 · Shipper inventory mismatch</span>} sub="The template renders a symbol that the approved inventory does not list. The shipper is never assumed unaffected.">
          <div className="flex gap-2 mb-2">{shipRows.map((r: any) => <Pill key={r.market} tone={r.outcome === "unaffected" ? "green" : r.outcome === "affected" ? "blue" : "amber"}>{r.market}: {r.outcome === "unaffected" ? "Unaffected with proof" : r.outcome === "affected" ? "Affected" : "Cannot determine"}</Pill>)}</div>
          <KV k="Completeness" v={shipRows[0].completeness.reason} />
          <KV k="Inventory" v={<span className="mono">{shipInv.meta.record_id} rev {shipInv.meta.revision}</span>} />
          <KV k="Steward verification" v={<span>source: {s5.steward_verification.approved_source}; owner {s5.steward_verification.owner}; applicability {s5.steward_verification.applicability}; verified by {s5.steward_verification.verified_by}, reviewed by {s5.steward_verification.reviewed_by}</span>} />
          <KV k="Validation record" v={<span className="mono">{s5.mapping_validation_records.map((v: any) => `${v.meta.record_id} = ${v.status} (rev ${v.meta.revision})`).join("; ")}</span>} />
          <div className="mt-3">{s5Done ? <Pill tone="green">Inventory rev {shipInv.meta.revision} applied with its validation record</Pill> : <Button small kind="accent" onClick={() => a.stewardS5()} testId="s5">Data steward: verify and update inventory ({P.data_steward})</Button>}</div>
        </Card>

        {/* S6 seeded label */}
        <Card className="col-span-12 xl:col-span-6" title={<span className="flex items-center gap-2"><Eye size={15} className="text-orange-600" />S6 · Seeded test label</span>} sub="A known-error copy of the US pouch label is mixed into the review. No automated check compares spelling: this tests the human reviewer."
          right={d.pack.seeded && d.pack.seeded.result ? <Pill tone={d.pack.seeded.result.result === "caught" ? "green" : "red"}>{d.pack.seeded.result.result}</Pill> : <Pill tone="amber">NEEDS REVIEW</Pill>}>
          <div className="border-2 border-dashed border-orange-400 rounded-md p-3 font-mono text-[12px] bg-orange-50/30">
            <div className="text-[10px] font-bold text-orange-700 mb-1">{sl._label}</div>
            {seededRender.elements.slice(0, 6).map((e: any) => <div key={e.element}><span className="text-slate-400 text-[10px] mr-1.5">{e.element}</span>{e.element === sl.deliberate_error.element ? sl.deliberate_error.shown_text : e.texts ? Object.values(e.texts)[0] as string : e.text}</div>)}
            <div className="text-slate-400">…</div>
          </div>
          <div className="text-[12.5px] text-slate-600 mt-2">Reviewer: inspect the label above. Did you spot the error before release? Record what actually happened.</div>
          {!(d.pack.seeded && d.pack.seeded.result) ? (
            <div className="flex gap-2 mt-2"><Button small onClick={() => a.seeded("caught")} testId="seeded-caught">Caught it</Button><Button small kind="secondary" onClick={() => a.seeded("missed")}>Missed it</Button></div>
          ) : <div className="text-[12.5px] mt-2">Recorded by {d.pack.seeded.result.by} at {d.pack.seeded.result.at}. The seeded label is never releasable.</div>}
        </Card>

        {/* Review pack */}
        <Card className="col-span-12" pad={false} title="Review pack · label differences" sub="Every affected element, before and after, for every affected item × market. Each must be acknowledged by a labeling reviewer."
          right={<Button small kind="secondary" disabled={!unacked} onClick={() => a.ackAll()} testId="ack-all">Acknowledge all ({unacked})</Button>}>
          {d.pack.diffs.length === 0 ? <div className="p-4 text-[13px] text-slate-500">No affected elements yet.</div> : (
            <table className="tbl">
              <thead><tr><th>Item</th><th>Mkt</th><th>Element</th><th>Before</th><th>After</th><th>Review</th></tr></thead>
              <tbody>{d.pack.diffs.map((x: any) => (
                <tr key={x.id} className={cx(x.before === x.after && "bg-red-50/60")}>
                  <td className="mono">{x.item}</td><td>{x.market}</td><td className="mono">{x.element}</td>
                  <td className="text-[12px] text-slate-600 max-w-[320px]">{x.before}</td>
                  <td className="text-[12px] max-w-[320px]">{x.after}{x.before === x.after && <div className="text-red-700 font-semibold">No change rendered: see S3 / S2</div>}</td>
                  <td>{x.acknowledged ? <span className="text-[12px] text-emerald-700">✓ {x.acknowledged.by}</span> : <Button small kind="secondary" onClick={() => a.ack(x.id)}>Acknowledge</Button>}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
          <div className="px-4 py-2.5 text-[12px] text-slate-500 border-t border-slate-100">Translation review: the checks confirm that approved EN/DE/FR versions are present; whether a translation means the same stays with the translators (residual risk R1).</div>
        </Card>

        {/* Approvals */}
        <Card className="col-span-12" title={<span className="flex items-center gap-2"><PenLine size={15} />Approval (RA and QA)</span>} sub={run ? `Approvals are tied to check run ${run.id}. A new check run needs new approvals.` : "Run the checks first."} right={<SimTag>Signatures simulated</SimTag>}>
          <div className="grid md:grid-cols-2 gap-3">
            {(["ra_approver", "qa_approver"] as const).map((role) => {
              const sg = sigs.find((x: any) => x.role === role);
              return (
                <div key={role} className="border border-slate-200 rounded-lg p-3 flex items-center gap-3" data-testid={`sign-${role}`}>
                  <div className="flex-1"><div className="font-semibold">{role === "ra_approver" ? "Regulatory Affairs" : "Quality Assurance"} · {P[role]}</div>
                    <div className="text-[12.5px] text-slate-600">{sg ? `Simulated e-signature at ${sg.at} for ${run.id}` : d.pack.complete ? "Ready to sign" : "Waiting for human review to complete (all differences acknowledged, seeded-label result recorded)"}</div></div>
                  {sg ? <Pill tone="green">signed (simulated)</Pill> : <Button small kind="accent" onClick={() => a.sign(role)}>Sign (simulated)</Button>}
                </div>
              );
            })}
          </div>
          <div className="mt-3"><Note tone="orange">These are simulated approvals for the demo. In production the signature is applied in the manufacturer's validated eQMS; LabelLoop never stores real signatures.</Note></div>
        </Card>
      </div>
    </div>
  );
}
