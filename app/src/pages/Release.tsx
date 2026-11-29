import { useState } from "react";
import { Rocket, RefreshCw, GitCommitVertical, SearchCheck, CheckCircle2 } from "lucide-react";
import { useActions, useStore } from "../lib/store";
import { E } from "../lib/engine";
import { Button, Card, KV, Note, PageHead, Pill, ReadinessBadge, SimTag } from "../components/ui";

const TYPE_LABEL: Record<string, string> = { intake: "Intake", metadata: "Fail-closed metadata", applicability: "Applicability", impact: "Cannot determine", checks: "Check", recheck: "Release-time re-check", freshness: "Stale source", ra: "RA decision", approval: "Approval", review: "Human review" };

export default function Release() {
  const { S, d, F, P } = useStore();
  const a = useActions();
  const [recheck, setRecheck] = useState<{ at: string; drift: any[] } | null>(null);
  const s8done = S.log.some((l: any) => l.action.startsWith("PLM attribute revised"));
  const s4done = S.reimports.some((r: any) => r.accepted);
  return (
    <div>
      <PageHead crumb="Release readiness" title="Release readiness"
        sub="Each market has its own gate. It is computed from the current records every time, including a release-time re-check that the inputs verified by the last check run are still the current revisions." />

      <div className="grid md:grid-cols-2 gap-4">
        {Object.values(d.readiness).map((r: any) => (
          <Card key={r.market} title={<span className="text-[15px] normal-case">{r.market} market</span>} right={<ReadinessBadge big label={r.label} />}>
            <div className="text-[12.5px] text-slate-600 mb-3">{r.blocking.length} blocking condition(s) · approvals {r.signatures}/2 on {d.run ? d.run.id : "no run"}{r.released ? ` · released ${r.released.at} by ${r.released.by}` : ""}</div>
            {r.conditions.length === 0 ? <Note tone="green" icon={<CheckCircle2 size={16} />}>No open conditions. QA can release.</Note> : (
              <ul className="space-y-1.5" data-testid={`conditions-${r.market}`}>
                {r.conditions.map((c: any, i: number) => (
                  <li key={i} className="text-[12.5px] flex gap-2 border-b border-slate-100 pb-1.5">
                    <Pill tone={c.type === "approval" ? "amber" : "red"} className="shrink-0">{TYPE_LABEL[c.type] || c.type}</Pill><span>{c.text}</span>
                  </li>
                ))}
              </ul>
            )}
            {r.released ? (
              <div className="mt-3"><div className="text-[12px] font-semibold text-slate-500 uppercase tracking-wide mb-1">Released outputs (simulated print pack)</div>
                <table className="tbl"><thead><tr><th>Item</th><th>Template</th><th>Outcome</th></tr></thead><tbody>{r.released.outputs.map((o: any) => <tr key={o.item}><td className="mono">{o.item}</td><td className="mono">{o.template} rev {o.template_revision}</td><td>{o.outcome}</td></tr>)}</tbody></table></div>
            ) : (
              <div className="mt-3 flex items-center gap-2">
                <Button kind="accent" icon={<Rocket size={15} />} disabled={r.label !== "RELEASE-READY"} onClick={() => a.release(r.market)} testId={`release-${r.market}`} title={r.label !== "RELEASE-READY" ? "Only a RELEASE-READY market can be released" : ""}>Release {r.market}</Button>
                <span className="text-[12px] text-slate-500">QA ({P.qa_approver}). The gate is re-evaluated at the moment of release.</span>
              </div>
            )}
          </Card>
        ))}
      </div>

      <div className="grid md:grid-cols-3 gap-4 mt-4">
        <Card title={<span className="flex items-center gap-2"><SearchCheck size={15} />Release-time re-check</span>} sub="Compares the source revisions the last check run used with the current ones">
          <Button kind="secondary" icon={<SearchCheck size={15} />} disabled={!d.run} onClick={() => setRecheck({ at: S.clock, drift: E.revisionDrift(S) })} testId="recheck">Re-check source revisions now</Button>
          {recheck && <div className="mt-3 text-[12.5px]">{recheck.drift.length === 0 ? <Note tone="green">At {recheck.at}: every input of {d.run.id} is still current.</Note> : <Note tone="red">At {recheck.at}: {recheck.drift.map((x: any) => <div key={x.item}><span className="mono">{x.item}</span>: {x.changes.join("; ")}</div>)}</Note>}</div>}
        </Card>
        <Card title={<span className="flex items-center gap-2"><RefreshCw size={15} />S4 · Stale EU registration</span>} sub={`RIM-EU-LL100 rev R2 retrieved 2026-10-15; RIM policy ${S.src.freshness_policy.max_age_days.RIM} days`}>
          <KV k="Re-import fixture" v={<span className="mono">{F.fixture_S4_rim_reimport[0].meta.record_id} rev {F.fixture_S4_rim_reimport[0].meta.revision} @ {F.fixture_S4_rim_reimport[0].meta.retrieved_at}</span>} />
          <div className="mt-2">{s4done ? <Pill tone="green">Accepted: EU freshness block cleared</Pill> : <Button small kind="accent" onClick={() => a.reimportS4()} testId="s4">Re-import ({P.data_steward})</Button>}</div>
        </Card>
        <Card title={<span className="flex items-center gap-2"><GitCommitVertical size={15} />S8 · Source change after checks</span>} sub="Simulates PLM revising ATT-STORAGE (rev C → D) after verification" right={<SimTag>simulated source change</SimTag>}>
          <KV k="Fixture" v={<span className="mono">{F.fixture_S8_plm_revision_bump.meta.record_id} rev {F.fixture_S8_plm_revision_bump.meta.revision}: “{F.fixture_S8_plm_revision_bump.new_value}”</span>} />
          <div className="mt-2">{s8done ? <Pill tone="amber">Applied: affected items need a re-run and re-approval</Pill> : <Button small kind="danger" disabled={!d.run} onClick={() => a.plmBumpS8()} testId="s8">Apply PLM revision after checks</Button>}</div>
        </Card>
      </div>
      <div className="mt-4"><Note tone="orange">Release here records a simulated release-readiness decision for the synthetic demo. It does not drive a printer and does not replace release in the manufacturer's validated eQMS; physical line clearance and print checks stay with factory controls.</Note></div>
    </div>
  );
}
