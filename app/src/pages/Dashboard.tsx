import { useNavigate } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Circle, Database, ArrowRight, Clock } from "lucide-react";
import { useStore } from "../lib/store";
import { stages } from "../lib/progress";
import { Card, PageHead, Pill, ReadinessBadge, Stat, cx, people } from "../components/ui";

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
  return (
    <div>
      <PageHead crumb="Dashboard" title="Change assurance overview"
        sub="Every figure on this page is computed by the rule engine from the synthetic source records. Nothing here is a live operational metric." />

      <div className="grid grid-cols-12 gap-4">
        <Card className="col-span-12 xl:col-span-8" title="Active change" sub="Read from PLM (approved, released change order)">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <div><div className="text-[11px] uppercase tracking-wide text-slate-500">Product family</div><div className="font-semibold">LL-100 Catheter Kit <span className="text-slate-400 font-normal">(fictional)</span></div></div>
            <div><div className="text-[11px] uppercase tracking-wide text-slate-500">Change order</div><div className="font-mono font-semibold text-brand-700">{co.id}</div></div>
            <div><div className="text-[11px] uppercase tracking-wide text-slate-500">Changed attribute</div><div className="font-mono text-[13px]">{ch.attribute} <span className="text-slate-400">rev {ch.from_revision} → {ch.to_revision}</span></div></div>
            <div><div className="text-[11px] uppercase tracking-wide text-slate-500">Change</div><div className="font-semibold"><span className="line-through decoration-red-500 text-slate-500">Ethylene oxide</span> <ArrowRight size={14} className="inline text-slate-400" /> <span className="text-blue-700">Gamma irradiation</span></div></div>
            <div><div className="text-[11px] uppercase tracking-wide text-slate-500">Markets</div><div className="font-semibold">EU · US</div></div>
            <div><div className="text-[11px] uppercase tracking-wide text-slate-500">Effective</div><div className="font-semibold">{co.meta.effective_from}</div></div>
          </div>
        </Card>
        <Card className="col-span-12 xl:col-span-4" title="Release readiness" sub="Per-market gate, re-checked on every view">
          <div className="grid grid-cols-2 gap-3">
            {Object.values(d.readiness).map((r: any) => (
              <button key={r.market} onClick={() => nav("/release")} className="text-left border border-slate-200 rounded-lg p-3 hover:border-brand-600">
                <div className="flex items-center justify-between"><span className="font-bold text-[18px]">{r.market}</span><ReadinessBadge label={r.label} /></div>
                <div className="text-[12px] text-slate-500 mt-1">{r.blocking.length} blocking · {r.signatures}/2 approvals</div>
              </button>
            ))}
          </div>
        </Card>

        <div className="col-span-12 grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
          <Stat label="Labelling items" value={c.items} sub={`${c.pairs} item × market pairs`} onClick={() => nav("/impact")} />
          <Stat label="Not applicable" value={c.na} tone="slate" sub="rule shown, never blank" onClick={() => nav("/impact")} />
          <Stat label="Affected" value={c.affected} tone="blue" sub="approved link" onClick={() => nav("/impact")} />
          <Stat label="Unaffected w/ proof" value={c.unaffected} tone="green" sub="all validated" onClick={() => nav("/impact")} />
          <Stat label="Cannot determine" value={c.cannot} tone="amber" sub="blocks release" onClick={() => nav("/impact")} />
          <Stat label="Failed checks" value={c.fails === null ? "–" : c.fails} tone={c.fails ? "red" : "green"} sub={d.run ? `${d.run.id}, ${c.passes} pass` : "checks not run"} onClick={() => nav("/verification")} />
          <Stat label="Pending decisions" value={d.pending.length} tone={d.pending.length ? "orange" : "green"} sub="human actions open" onClick={() => nav("/review")} />
          <Stat label="Stale sources" value={d.fresh.stale.length} tone={d.fresh.stale.length ? "red" : "green"} sub="vs freshness policy" onClick={() => nav("/intake")} />
        </div>

        <Card className="col-span-12" title="Workflow progress" sub="Ten stages from change intake to evidence">
          <ol className="grid grid-cols-2 md:grid-cols-5 xl:grid-cols-10 gap-2">
            {st.map((s) => (
              <li key={s.n}>
                <button onClick={() => nav(s.to)} className={cx("w-full h-full text-left rounded-lg border p-2.5 hover:border-brand-600", s.state === "done" ? "border-emerald-200 bg-emerald-50/60" : s.state === "attention" ? "border-amber-200 bg-amber-50/60" : "border-slate-200 bg-white")}>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                    {s.state === "done" ? <CheckCircle2 size={14} className="text-emerald-600" /> : s.state === "attention" ? <AlertTriangle size={14} className="text-amber-600" /> : <Circle size={14} className="text-slate-300" />}
                    STAGE {s.n}
                  </div>
                  <div className="text-[12.5px] font-semibold text-slate-900 mt-1 leading-snug">{s.name}</div>
                  <div className="text-[11.5px] text-slate-500 mt-0.5 leading-snug">{s.note}</div>
                </button>
              </li>
            ))}
          </ol>
        </Card>

        <Card className="col-span-12 lg:col-span-5" title="Impact by outcome" sub={`${c.applicable} applicable item × market pairs`}>
          <div className="flex h-7 rounded-md overflow-hidden ring-1 ring-slate-200">
            {[["affected", c.affected, "bg-blue-500"], ["unaffected", c.unaffected, "bg-emerald-500"], ["cannot", c.cannot, "bg-amber-400"]].map(([k, n, col]) => (n as number) > 0 && (
              <div key={k as string} className={cx(col as string, "flex items-center justify-center text-white text-[12px] font-bold")} style={{ width: `${((n as number) / total) * 100}%` }}>{n as number}</div>
            ))}
          </div>
          <div className="flex gap-4 mt-2 text-[12px] text-slate-600">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-blue-500" />Affected</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />Unaffected with proof</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />Cannot determine</span>
          </div>
          <table className="tbl mt-3">
            <thead><tr><th>Item</th><th>EU</th><th>US</th></tr></thead>
            <tbody>
              {d.v.labeling_items.map((it: any) => (
                <tr key={it.item} className="clickable" onClick={() => nav("/impact")}>
                  <td className="mono">{it.item}</td>
                  {["EU", "US"].map((m) => { const r = d.impact.find((x: any) => x.item === it.item && x.market === m); return <td key={m}>{r.applicability.status === "not_applicable" ? <span className="text-slate-400 text-[12px]">n/a</span> : r.outcome === "affected" ? <Pill tone="blue">Affected</Pill> : r.outcome === "unaffected" ? <Pill tone="green">Unaffected</Pill> : <Pill tone="amber">Cannot determine</Pill>}</td>; })}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card className="col-span-12 lg:col-span-7" title="Outstanding blockers" sub="Straight from each market's release gate" right={<Pill tone={blockers.length ? "red" : "green"}>{blockers.length} open</Pill>}>
          {blockers.length === 0 ? <div className="text-[13px] text-emerald-700">No blocking conditions in either market.</div> : (
            <ul className="space-y-1.5 max-h-[330px] overflow-y-auto pr-1">
              {blockers.map((b: any, i: number) => (
                <li key={i} className="flex items-start gap-2 text-[12.5px] border-b border-slate-100 pb-1.5">
                  <Pill tone="slate" className="w-8 justify-center">{b.market}</Pill>
                  <Pill tone={b.type === "freshness" || b.type === "checks" || b.type === "recheck" ? "red" : "amber"} className="uppercase">{b.type}</Pill>
                  <span className="text-slate-700">{b.text}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="col-span-12 lg:col-span-5" title="Source-system health" sub="Freshness policy vs demo clock">
          <table className="tbl">
            <thead><tr><th>System</th><th>Records</th><th>Oldest</th><th>Policy</th><th>Status</th></tr></thead>
            <tbody>
              {SYS.map((sys) => { const b = d.fresh.badges.find((x: any) => x.system === sys); if (!b) return null; return (
                <tr key={sys} className="clickable" onClick={() => nav("/intake")}>
                  <td className="font-semibold flex items-center gap-1.5"><Database size={13} className="text-slate-400" />{sys}</td>
                  <td>{b.records}</td><td>{b.max_age_days} d</td><td>{b.limit_days} d</td>
                  <td>{b.stale ? <Pill tone="red">{b.stale} stale</Pill> : <Pill tone="green">Fresh</Pill>}</td>
                </tr>); })}
            </tbody>
          </table>
        </Card>

        <Card className="col-span-12 lg:col-span-7" title="Recent activity" sub="Decision log (fictional users; simulated where marked)">
          {S.log.length === 0 ? <div className="text-[13px] text-slate-500">No actions yet. Start with <button className="text-brand-700 font-semibold" onClick={() => nav("/intake")}>Change intake</button> or use the demo guide.</div> : (
            <ul className="space-y-2">
              {[...S.log].reverse().slice(0, 8).map((l: any, i: number) => (
                <li key={i} className="flex gap-3 text-[12.5px]">
                  <span className="font-mono text-slate-400 w-[118px] shrink-0 flex items-center gap-1"><Clock size={11} />{l.at.slice(5, 16).replace("T", " ")}</span>
                  <span><span className="font-semibold text-slate-900">{l.action}</span> <span className="text-slate-500">· {l.user} ({people(l.role)})</span><div className="text-slate-600">{l.detail}</div></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
