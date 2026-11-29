import { useState } from "react";
import { PlayCircle, Wrench, AlertTriangle } from "lucide-react";
import { useActions, useStore } from "../lib/store";
import { Button, Card, CheckBadge, Drawer, KV, Note, PageHead, Pill, cx } from "../components/ui";

export default function Verification() {
  const { S, d, F } = useStore();
  const a = useActions();
  const [fStatus, setFStatus] = useState("ALL");
  const [fMarket, setFMarket] = useState("ALL");
  const [sel, setSel] = useState<number | null>(null);
  const run = d.run;
  const order: Record<string, number> = { FAIL: 0, PASS: 1, NA: 2 };
  const results = run ? run.results.slice().sort((x: any, y: any) => order[x.status] - order[y.status]).filter((c: any) => (fStatus === "ALL" || c.status === fStatus) && (fMarket === "ALL" || c.market === fMarket)) : [];
  const tplNow = S.src.templates.find((t: any) => t.template === F.fixture_S3_template_fix.template && !t.meta.superseded);
  const fixApplied = tplNow.meta.revision === F.fixture_S3_template_fix.meta.revision;
  const c = sel !== null ? results[sel] : null;
  const rule = c ? d.v.rules.find((r: any) => r.rule === c.rule) : null;
  return (
    <div>
      <PageHead crumb="Verification centre" title="Verification centre"
        sub="Deterministic Stage 4 checks compare what the proposed label contains with what the approved data and the configured requirement subset say it should contain. A pass never authorises release on its own; a fail can only be cleared by fixing the source and re-running."
        right={<>
          <Button kind="secondary" icon={<Wrench size={15} />} disabled={fixApplied} title={fixApplied ? "Template rev 5 already applied" : "Apply the supplied rev 5 fix"} onClick={() => a.templateFixS3()}>{fixApplied ? "S3 fix applied (rev 5)" : "S3: apply template fix rev 5"}</Button>
          <Button icon={<PlayCircle size={16} />} onClick={() => a.runChecks()} testId="run-checks">{run ? "Re-run checks" : "Run checks"}</Button>
        </>} />

      {!run && <Note tone="amber">No check run yet. Release is blocked until checks run on the current inputs.</Note>}
      {d.drift.length > 0 && <div className="mb-4"><Note tone="red" icon={<AlertTriangle size={16} />}><b>Inputs changed since {run.id}.</b> This run no longer covers current source revisions; re-run the checks. {d.drift.map((x: any) => <div key={x.item} className="mt-1"><span className="mono">{x.item}</span>: {x.changes.join("; ")}</div>)}</Note></div>}

      {run && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
          {[["Check run", run.id, "slate"], ["Run at", run.at.replace("T", " ").replace("Z", ""), "slate"], ["Pass", run.results.filter((x: any) => x.status === "PASS").length, "green"], ["Fail", run.results.filter((x: any) => x.status === "FAIL").length, "red"], ["Not applicable", run.results.filter((x: any) => x.status === "NA").length, "slate"]].map(([k, v, t]) => (
            <div key={k as string} className="bg-white border border-slate-200 rounded-xl px-4 py-3"><div className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold">{k}</div><div className={cx("text-[20px] font-bold", t === "green" && "text-emerald-700", t === "red" && "text-red-700")}>{v as any}</div></div>
          ))}
        </div>
      )}

      {run && <Card pad={false} title={`Results · ${run.id}`} sub={`Run by ${run.by} (fictional). ${S.checkRuns.length} run(s) so far: ${S.checkRuns.map((r: any) => `${r.id} ${r.results.filter((x: any) => x.status === "FAIL").length} fail`).join(" · ")}`}
        right={<>
          <select className="border border-slate-300 rounded-md px-2 py-1 text-[12.5px]" value={fStatus} onChange={(e) => { setFStatus(e.target.value); setSel(null); }} aria-label="Result filter"><option value="ALL">All results</option><option value="PASS">PASS</option><option value="FAIL">FAIL</option><option value="NA">NOT APPLICABLE</option></select>
          <select className="border border-slate-300 rounded-md px-2 py-1 text-[12.5px]" value={fMarket} onChange={(e) => { setFMarket(e.target.value); setSel(null); }} aria-label="Market filter"><option value="ALL">All markets</option><option>EU</option><option>US</option></select>
        </>}>
        <table className="tbl" data-testid="check-table">
          <thead><tr><th>Check</th><th>Requirement</th><th>Item</th><th>Market</th><th>Expected</th><th>Found</th><th>Result</th><th>Explanation</th></tr></thead>
          <tbody>{results.map((x: any, i: number) => (
            <tr key={i} className={cx("clickable", x.status === "FAIL" && "bg-red-50/70")} onClick={() => setSel(i)}>
              <td className="mono font-semibold">{x.check}</td>
              <td className="mono">{x.rule} r{x.rule_revision}{x.high_risk && <Pill tone="red" className="ml-1">high-risk</Pill>}</td>
              <td className="mono">{x.item}</td><td>{x.market}</td>
              <td className="mono">{x.expected ?? "–"}</td><td className="mono">{x.found ?? "–"}</td>
              <td><CheckBadge status={x.status} /></td>
              <td className="text-[12.5px] max-w-[420px]">{x.detail}{x.scope === "presence check only" && x.status !== "NA" && <span className="text-slate-500"> · presence check only</span>}</td>
            </tr>
          ))}</tbody>
        </table>
      </Card>}

      <div className="mt-4 text-[12px] text-slate-500">The configured checks return PASS, FAIL or NOT APPLICABLE (always with the reason). Spelling of free text is not checked by any rule; that is what the seeded test label in Review &amp; approval tests.</div>

      <Drawer open={!!c} onClose={() => setSel(null)} title={c ? <span className="mono">{c.check} · {c.item} × {c.market}</span> : ""}>
        {c && rule && <>
          <div className="flex gap-2 items-center"><CheckBadge status={c.status} /><span className="text-[13px]">{c.detail}</span></div>
          <Card title="Requirement (from the RA-approved requirement library)">
            <KV k="Rule" v={<span className="mono">{rule.rule} rev {rule.meta.revision}</span>} />
            <KV k="Rule text" v={rule.rule_text} />
            <KV k="Source" v={`${rule.source} · clause ${rule.clause}`} />
            <KV k="Edition" v={rule.edition} />
            <KV k="Applies to" v={<span className="mono text-[12px]">{JSON.stringify(rule.applies_to)}</span>} />
            <KV k="Prototype scope" v={rule.prototype_scope} />
            <KV k="Approved by" v={`${rule.approved_by}${rule.independent_review_by ? `; independent review ${rule.independent_review_by}` : ""}`} />
          </Card>
          <Card title="Evidence">
            <KV k="Expected" v={<span className="mono">{c.expected ?? "–"}</span>} />
            <KV k="Found" v={<span className="mono">{c.found ?? "–"}</span>} />
            <KV k="Elements checked" v={<span className="mono">{(c.elements || []).join(", ") || "–"}</span>} />
            <KV k="Check run" v={`${run.id} at ${run.at}`} />
          </Card>
          <Note tone="slate">{d.v.requirement_library ? "" : ""}{S.src.requirement_library._note} {S.src.requirement_library.scope_note}</Note>
        </>}
      </Drawer>
    </div>
  );
}
