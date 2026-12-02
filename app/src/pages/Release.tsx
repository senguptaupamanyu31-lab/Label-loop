import { useState } from "react";
import { Stamp, Rocket, RefreshCw, GitCommitVertical, SearchCheck, CheckCircle2, PackageCheck } from "lucide-react";
import { useActions, useStore } from "../lib/store";
import { E } from "../lib/engine";
import { Button, Card, KV, Note, PageHead, ReadinessBadge, SimTag, StatusBadge, cx } from "../components/ui";
import { BlockerItem } from "../components/Blocker";

const LADDER = ["BLOCKED", "READY FOR HUMAN APPROVAL", "APPROVAL PENDING", "RELEASE-READY", "RELEASED"];

export default function Release() {
  const { S, d, F, P } = useStore();
  const a = useActions();
  const [recheck, setRecheck] = useState<{ at: string; drift: any[] } | null>(null);
  const s8done = S.log.some((l: any) => l.action.startsWith("PLM attribute revised"));
  const s4done = !d.fresh.stale.some((x: any) => x.system === "RIM");
  const cleared = (m: string) => S.src.rim_registrations.some((r: any) => r.market === m && !r.meta.superseded && (r.change_status || {})["CO-1042"] === "cleared");
  return (
    <div>
      <PageHead crumb="Release readiness" title="Release readiness"
        sub="Each market has its own gate. It is computed from the current records every time, including a release-time re-check that the inputs verified by the last check run are still the current revisions." />

      <div className="grid lg:grid-cols-2 gap-4 items-start">
        {Object.values(d.readiness).map((r: any) => {
          const step = LADDER.indexOf(r.label);
          return (
            <section key={r.market} className="bg-panel border border-line rounded-lg shadow-panel min-w-0" aria-label={`${r.market} market`}>
              <div className="px-4 pt-4 pb-3 border-b border-line">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div><div className="eyebrow">{r.market} market</div><div className="mt-1.5"><ReadinessBadge big label={r.label} /></div></div>
                  <div className="text-right text-[12px] text-ink-muted num">
                    <div><b className="text-ink">{r.blocking.length}</b> blocking condition(s)</div>
                    <div>approvals <b className="text-ink">{r.signatures}/2</b> on {d.run ? d.run.id : "no run"}</div>
                  </div>
                </div>
                <ol className="mt-3 grid grid-cols-5 gap-1" aria-label="Readiness stages">
                  {LADDER.map((l, i) => (
                    <li key={l} className="min-w-0">
                      <div className={cx("h-1.5 rounded-full", i <= step ? (r.label === "BLOCKED" ? "bg-bad" : "bg-ok") : "bg-line")} />
                      <div className={cx("text-[10px] mt-1 leading-tight truncate", i === step ? "text-ink font-semibold" : "text-ink-faint")} title={l}>{l.toLowerCase()}</div>
                    </li>
                  ))}
                </ol>
                {r.released && <div className="text-[12.5px] text-ink-muted mt-2">Released {r.released.at} by {r.released.by}</div>}
              </div>
              <div className="px-4">
                {r.conditions.length === 0 ? <div className="py-3"><Note tone="green" icon={<CheckCircle2 size={16} />}>{r.released ? "Released. No open conditions." : "No open conditions. QA can release."}</Note></div> : (
                  <ul data-testid={`conditions-${r.market}`}>
                    {r.conditions.map((c: any, i: number) => <BlockerItem key={i} c={c} items={d.v.labeling_items} />)}
                  </ul>
                )}
              </div>
              {r.released ? (
                <div className="px-4 pb-4 pt-2"><div className="eyebrow mb-1.5 flex items-center gap-1.5"><PackageCheck size={13} />Released outputs (simulated print pack)</div>
                  <div tabIndex={0} className="scroll-x border border-line rounded-md"><table className="tbl"><thead><tr><th>Item</th><th>Template</th><th>Outcome</th></tr></thead><tbody>{r.released.outputs.map((o: any) => <tr key={o.item}><td className="mono">{o.item}</td><td className="mono">{o.template} rev {o.template_revision}</td><td>{o.outcome}</td></tr>)}</tbody></table></div></div>
              ) : (
                <div className="px-4 py-3 border-t border-line flex flex-col sm:flex-row sm:items-center gap-2 bg-[#F8FAFC] rounded-b-lg">
                  <Button kind="accent" icon={<Rocket size={15} />} disabled={r.label !== "RELEASE-READY"} onClick={() => a.release(r.market)} testId={`release-${r.market}`} title={r.label !== "RELEASE-READY" ? "Only a RELEASE-READY market can be released" : ""}>Release {r.market}</Button>
                  <span className="text-[12px] text-ink-muted">QA ({P.qa_approver}). The gate is re-evaluated at the moment of release.</span>
                </div>
              )}
            </section>
          );
        })}
      </div>

      <h2 className="text-[14px] font-semibold text-ink mt-6 mb-3">Controls</h2>
      <div className="grid md:grid-cols-2 2xl:grid-cols-4 gap-4">
        <Card icon={<Stamp size={15} />} title="S10 · Regulatory clearance of the change" sub="Read from each market's RIM record. LabelLoop never records clearance itself." right={<SimTag>fictional clearance</SimTag>}>
          {["EU", "US"].map((m) => { const rec = S.src.rim_registrations.find((r: any) => r.market === m && !r.meta.superseded); return (
            <KV key={m} k={`${m} · ${rec ? `${rec.meta.record_id} rev ${rec.meta.revision}` : "no record"}`} v={cleared(m) ? <StatusBadge tone="green">cleared</StatusBadge> : <span className="flex flex-wrap items-center gap-2"><StatusBadge tone="red">{rec ? (rec.change_status || {})["CO-1042"] || "none recorded" : "no record"}</StatusBadge><Button small kind="accent" onClick={() => a.clearanceS10(m)} testId={`s10-${m}`}>Re-import ({P.data_steward})</Button></span>} />); })}
        </Card>
        <Card icon={<SearchCheck size={15} />} title="Release-time re-check" sub="Compares the source revisions the last check run used with the current ones">
          <Button kind="secondary" icon={<SearchCheck size={15} />} disabled={!d.run} onClick={() => setRecheck({ at: S.clock, drift: E.revisionDrift(S) })} testId="recheck">Re-check source revisions now</Button>
          {recheck && <div className="mt-3 text-[12.5px]">{recheck.drift.length === 0 ? <Note tone="green">At {recheck.at}: every input of {d.run.id} is still current.</Note> : <Note tone="red">At {recheck.at}: {recheck.drift.map((x: any) => <div key={x.item}><span className="mono">{x.item}</span>: {x.changes.join("; ")}</div>)}</Note>}</div>}
        </Card>
        <Card icon={<RefreshCw size={15} />} title="S4 · Stale EU registration" sub={`RIM-EU-LL100 rev R2 retrieved 2026-10-15; RIM policy ${S.src.freshness_policy.max_age_days.RIM} days`}>
          <KV k="Re-import fixture" v={<span className="mono">{F.fixture_S4_rim_reimport[0].meta.record_id} rev {F.fixture_S4_rim_reimport[0].meta.revision} @ {F.fixture_S4_rim_reimport[0].meta.retrieved_at}</span>} />
          <div className="mt-2">{s4done ? <StatusBadge tone="green">Accepted: EU freshness block cleared</StatusBadge> : <Button small kind="accent" onClick={() => a.reimportS4()} testId="s4">Re-import ({P.data_steward})</Button>}</div>
        </Card>
        <Card icon={<GitCommitVertical size={15} />} title="S8 · Source change after checks" sub="Simulates PLM revising ATT-STORAGE (rev C → D) after verification" right={<SimTag>simulated source change</SimTag>}>
          <KV k="Fixture" v={<span className="mono">{F.fixture_S8_plm_revision_bump.meta.record_id} rev {F.fixture_S8_plm_revision_bump.meta.revision}: “{F.fixture_S8_plm_revision_bump.new_value}”</span>} />
          <div className="mt-2">{s8done ? <StatusBadge tone="amber">Applied: affected items need a re-run and re-approval</StatusBadge> : <Button small kind="danger" disabled={!d.run} onClick={() => a.plmBumpS8()} testId="s8">Apply PLM revision after checks</Button>}</div>
        </Card>
      </div>
      <div className="mt-4"><Note tone="orange">Release here records a simulated release-readiness decision for the synthetic demo. It does not drive a printer and does not replace release in the manufacturer's validated eQMS; physical line clearance and print checks stay with factory controls.</Note></div>
    </div>
  );
}
