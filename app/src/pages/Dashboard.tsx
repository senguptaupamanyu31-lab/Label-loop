import { useNavigate } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Circle, Database, ArrowRight, ListTodo } from "lucide-react";
import { useStore } from "../lib/store";
import { stages } from "../lib/progress";
import { Card, Empty, Meta, PageHead, ReadinessBadge, Stat, StatusBadge, cx } from "../components/ui";
import { BlockerItem } from "../components/Blocker";
import { Timeline } from "../components/Timeline";

const SYS = ["PLM", "ERP", "RIM", "eQMS", "Labeling", "Translation", "UDI", "RA"];

export default function Dashboard() {
  const { S, d } = useStore();
  const nav = useNavigate();
  const co = d.co.co;
  const ch = co.attribute_changes[0];
  const st = stages(S, d);
  const c = d.counts;
  const total = c.applicable || 1;
  const blockers = Object.values(d.readiness).flatMap((r: any) => r.blocking.map((b: any) => ({ ...b, market: r.market })));
  const doneN = st.filter((s) => s.state === "done").length;
  return (
    <div>
      <PageHead crumb="Dashboard" title="Change assurance overview"
        sub="Every figure on this page is computed by the rule engine from the synthetic source records. Nothing here is a live operational metric."
        meta={<>
          <Meta k="Product family">LL-100 Catheter Kit <span className="text-ink-muted font-normal">(fictional)</span></Meta>
          <Meta k="Change order"><button onClick={() => nav("/intake")} className="font-mono text-brand-700 hover:underline">{co.id}</button></Meta>
          <Meta k="Changed attribute"><span className="font-mono text-[12.5px]">{ch.attribute}</span> <span className="text-ink-muted font-normal">rev {ch.from_revision} → {ch.to_revision}</span></Meta>
          <Meta k="Change"><span className="line-through decoration-bad text-ink-muted font-normal">Ethylene oxide</span> <ArrowRight size={13} className="inline text-ink-faint" aria-label="to" /> <span className="text-info-fg">Gamma irradiation</span></Meta>
          <Meta k="Markets">EU · US</Meta>
          <Meta k="Effective">{co.meta.effective_from}</Meta>
          <Meta k="Status"><StatusBadge tone="green">{co.status}</StatusBadge></Meta>
        </>} />

      <div className="grid grid-cols-12 gap-4">
        {/* Readiness per market */}
        <section className="col-span-12 xl:col-span-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2 gap-3 content-start" aria-label="Release readiness">
          {Object.values(d.readiness).map((r: any) => (
            <button key={r.market} onClick={() => nav("/release")} className="text-left bg-panel border border-line rounded-lg p-3.5 hover:border-brand-200 shadow-panel">
              <div className="flex items-center justify-between gap-2"><span className="eyebrow">{r.market} market</span><ArrowRight size={14} className="text-ink-faint" aria-hidden /></div>
              <div className="mt-2"><ReadinessBadge big label={r.label} /></div>
              <div className="text-[12px] text-ink-muted mt-2 num">{r.blocking.length} blocking · {r.signatures}/2 approvals</div>
            </button>
          ))}
        </section>

        {/* Metric tiles */}
        <section className="col-span-12 xl:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-3" aria-label="Key figures">
          <Stat label="Labelling items" value={c.items} sub={`${c.pairs} item × market pairs`} onClick={() => nav("/impact")} />
          <Stat label="Affected" value={c.affected} tone="blue" sub="approved dependency link" onClick={() => nav("/impact")} />
          <Stat label="Unaffected w/ proof" value={c.unaffected} tone="green" sub="all elements validated" onClick={() => nav("/impact")} />
          <Stat label="Cannot determine" value={c.cannot} tone={c.cannot ? "amber" : "green"} sub="blocks release" onClick={() => nav("/impact")} />
          <Stat label="Not applicable" value={c.na} tone="slate" sub="rule shown, never blank" onClick={() => nav("/impact")} />
          <Stat label="Failed checks" value={c.fails === null ? "–" : c.fails} tone={c.fails ? "red" : c.fails === null ? "slate" : "green"} sub={d.run ? `${d.run.id}, ${c.passes} pass` : "checks not run"} onClick={() => nav("/verification")} />
          <Stat label="Pending decisions" value={d.pending.length} tone={d.pending.length ? "orange" : "green"} sub="human actions open" onClick={() => nav("/review")} />
          <Stat label="Stale sources" value={d.fresh.stale.length} tone={d.fresh.stale.length ? "red" : "green"} sub="vs freshness policy" onClick={() => nav("/intake")} />
        </section>

        {/* Workflow stepper */}
        <Card className="col-span-12" title="Workflow progress" sub={`${doneN} of ${st.length} stages complete · from change intake to evidence`} pad={false}>
          <ol className="grid grid-cols-2 sm:grid-cols-5 2xl:grid-cols-10">
            {st.map((s) => (
              <li key={s.n} className="border-b border-r border-line 2xl:border-b-0 [&:nth-child(10)]:border-r-0">
                <button onClick={() => nav(s.to)} className="w-full h-full text-left p-3 hover:bg-brand-50/60 transition-colors">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted num">
                    {s.state === "done" ? <CheckCircle2 size={15} className="text-ok" aria-label="done" /> : s.state === "attention" ? <AlertTriangle size={15} className="text-warn" aria-label="needs attention" /> : <Circle size={15} className="text-line-strong" aria-label="not started" />}
                    STAGE {s.n}
                  </div>
                  <div className="text-[12.5px] font-semibold text-ink mt-1 leading-snug">{s.name}</div>
                  <div className={cx("text-[11.5px] mt-0.5 leading-snug", s.state === "attention" ? "text-warn-fg" : "text-ink-muted")}>{s.note}</div>
                </button>
              </li>
            ))}
          </ol>
        </Card>

        {/* Needs attention */}
        <Card className="col-span-12 lg:col-span-5" title="Needs attention" icon={<ListTodo size={15} />} sub="Open human actions, from the engine's current state" pad={false}
          right={<StatusBadge tone={d.pending.length ? "orange" : "green"}>{d.pending.length} open</StatusBadge>}>
          {d.pending.length === 0 ? <Empty icon={<CheckCircle2 size={20} />}>No open human actions.</Empty> : (
            <ul className="max-h-[360px] overflow-y-auto">
              {d.pending.map((p, i) => (
                <li key={i} className="border-b border-line last:border-0">
                  <button onClick={() => nav(p.to)} className="w-full flex items-start gap-2.5 px-4 py-2.5 text-left hover:bg-brand-50/60">
                    <Circle size={14} className="text-ink-faint mt-0.5 shrink-0" aria-hidden />
                    <span className="text-[12.5px] text-ink flex-1 min-w-0 break-words">{p.text}</span>
                    <ArrowRight size={13} className="text-ink-faint mt-0.5 shrink-0" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Blockers */}
        <Card className="col-span-12 lg:col-span-7" title="Outstanding blockers" sub="Straight from each market's release gate" pad={false}
          right={<StatusBadge tone={blockers.length ? "red" : "green"}>{blockers.length} open</StatusBadge>}>
          {blockers.length === 0 ? <Empty icon={<CheckCircle2 size={20} />}>No blocking conditions in either market.</Empty> : (
            <ul className="px-4 max-h-[360px] overflow-y-auto">
              {blockers.map((b: any, i: number) => <BlockerItem key={i} c={b} market={b.market} items={d.v.labeling_items} compact />)}
            </ul>
          )}
        </Card>

        {/* Impact by outcome */}
        <Card className="col-span-12 lg:col-span-5 self-start" title="Impact by outcome" sub={`${c.applicable} applicable item × market pairs`}>
          <div className="flex h-6 rounded overflow-hidden ring-1 ring-line" role="img" aria-label={`${c.affected} affected, ${c.unaffected} unaffected with proof, ${c.cannot} cannot determine`}>
            {[["affected", c.affected, "bg-info"], ["unaffected", c.unaffected, "bg-ok"], ["cannot", c.cannot, "bg-warn"]].map(([k, n, col]) => (n as number) > 0 && (
              <div key={k as string} className={cx(col as string, "flex items-center justify-center text-white text-[11.5px] font-semibold num")} style={{ width: `${((n as number) / total) * 100}%` }}>{n as number}</div>
            ))}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[12px] text-ink-muted">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-info" />Affected</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-ok" />Unaffected with proof</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-warn" />Cannot determine</span>
          </div>
          <div tabIndex={0} className="scroll-x mt-3 -mx-4 border-t border-line">
            <table className="tbl">
              <thead><tr><th>Item</th><th>EU</th><th>US</th></tr></thead>
              <tbody>
                {d.v.labeling_items.map((it: any) => (
                  <tr key={it.item} className="clickable" onClick={() => nav("/impact")}>
                    <td className="mono">{it.item}</td>
                    {["EU", "US"].map((m) => { const r = d.impact.find((x: any) => x.item === it.item && x.market === m); return <td key={m}>{r.applicability.status === "not_applicable" ? <span className="text-ink-muted text-[12px]">n/a</span> : r.outcome === "affected" ? <StatusBadge tone="blue">Affected</StatusBadge> : r.outcome === "unaffected" ? <StatusBadge tone="green">Unaffected</StatusBadge> : <StatusBadge tone="amber">Cannot determine</StatusBadge>}</td>; })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Source health + activity */}
        <div className="col-span-12 lg:col-span-7 grid gap-4 content-start">
          <Card title="Source-system health" sub="Freshness policy vs demo clock" pad={false}>
            <div tabIndex={0} className="scroll-x">
              <table className="tbl">
                <thead><tr><th>System</th><th className="text-right">Records</th><th className="text-right">Oldest</th><th className="text-right">Policy</th><th>Status</th></tr></thead>
                <tbody>
                  {SYS.map((sys) => { const b = d.fresh.badges.find((x: any) => x.system === sys); if (!b) return null; return (
                    <tr key={sys} className="clickable" onClick={() => nav("/intake")}>
                      <td className="font-medium"><span className="flex items-center gap-1.5"><Database size={13} className="text-ink-faint" aria-hidden />{sys}</span></td>
                      <td className="text-right num">{b.records}</td><td className="text-right num">{b.max_age_days} d</td><td className="text-right num">{b.limit_days} d</td>
                      <td>{b.stale ? <StatusBadge tone="red">{b.stale} stale</StatusBadge> : <StatusBadge tone="green">Fresh</StatusBadge>}</td>
                    </tr>); })}
                </tbody>
              </table>
            </div>
          </Card>
          <Card title="Recent activity" sub="Decision log (fictional users; simulated where marked)">
            {S.log.length === 0 ? <Empty>No actions yet. Start with <button className="link" onClick={() => nav("/intake")}>Change intake</button> or use the demo guide.</Empty> : <Timeline log={S.log} limit={6} />}
            {S.log.length > 6 && <button onClick={() => nav("/evidence")} className="link text-[12px] mt-2 inline-flex items-center gap-1">Full decision log in the evidence pack <ArrowRight size={12} /></button>}
          </Card>
        </div>
      </div>
    </div>
  );
}
