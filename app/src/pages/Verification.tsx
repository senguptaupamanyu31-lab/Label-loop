import { useState } from "react";
import { PlayCircle, Wrench, AlertTriangle, XCircle, CheckCircle2, ShieldCheck } from "lucide-react";
import { useActions, useStore } from "../lib/store";
import { Button, Card, CheckBadge, Empty, KV, Note, PageHead, PanelSection, Pill, Select, SidePanel, Split, Stat } from "../components/ui";
import { DataTable } from "../components/DataTable";

const ORDER: Record<string, number> = { FAIL: 0, PASS: 1, NA: 2 };

export default function Verification() {
  const { S, d, F } = useStore();
  const a = useActions();
  const [fStatus, setFStatus] = useState("ALL");
  const [fMarket, setFMarket] = useState("ALL");
  const [sel, setSel] = useState<string | null>(null);
  const run = d.run;
  const all = run ? run.results.map((x: any, i: number) => ({ ...x, _k: String(i) })) : [];
  const results = all.slice().sort((x: any, y: any) => ORDER[x.status] - ORDER[y.status]).filter((c: any) => (fStatus === "ALL" || c.status === fStatus) && (fMarket === "ALL" || c.market === fMarket));
  const fails = all.filter((x: any) => x.status === "FAIL");
  const tplNow = S.src.templates.find((t: any) => t.template === F.fixture_S3_template_fix.template && !t.meta.superseded);
  const fixApplied = tplNow.meta.revision === F.fixture_S3_template_fix.meta.revision;
  const c = sel !== null ? all.find((x: any) => x._k === sel) : null;
  const rule = c ? d.v.rules.find((r: any) => r.rule === c.rule) : null;
  const s3Btn = <Button kind="secondary" icon={<Wrench size={15} />} disabled={fixApplied} title={fixApplied ? "Template rev 5 already applied" : "Apply the supplied rev 5 fix"} onClick={() => a.templateFixS3()}>{fixApplied ? "S3 fix applied (rev 5)" : "S3: apply template fix rev 5"}</Button>;
  return (
    <div>
      <PageHead crumb="Verification centre" title="Verification centre"
        sub="Deterministic Stage 4 checks compare what the proposed label contains with what the approved data and the configured requirement subset say it should contain. A pass never authorises release on its own; a fail can only be cleared by fixing the source and re-running."
        right={<>{s3Btn}<Button icon={<PlayCircle size={16} />} onClick={() => a.runChecks()} testId="run-checks">{run ? "Re-run checks" : "Run checks"}</Button></>} />

      {!run && <Card title="No check run yet"><Empty icon={<ShieldCheck size={22} />}>Release is blocked until checks run on the current inputs.<div className="mt-3"><Button icon={<PlayCircle size={16} />} onClick={() => a.runChecks()}>Run checks</Button></div></Empty></Card>}
      {d.drift.length > 0 && <div className="mb-4"><Note tone="red" icon={<AlertTriangle size={16} />}><b>Inputs changed since {run.id}.</b> This run no longer covers current source revisions; re-run the checks. {d.drift.map((x: any) => <div key={x.item} className="mt-1"><span className="mono">{x.item}</span>: {x.changes.join("; ")}</div>)}</Note></div>}

      {run && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
          <Stat label="Check run" value={<span className="text-[20px]">{run.id}</span>} sub={`by ${run.by}`} />
          <Stat label="Run at" value={<span className="text-[15px] font-mono">{run.at.replace("T", " ").replace("Z", "")}</span>} sub="demo clock" />
          <Stat label="Pass" value={all.filter((x: any) => x.status === "PASS").length} tone="green" />
          <Stat label="Fail" value={fails.length} tone={fails.length ? "red" : "green"} />
          <Stat label="Not applicable" value={all.filter((x: any) => x.status === "NA").length} tone="slate" sub="always with a reason" />
        </div>
      )}

      {run && fails.length > 0 && (
        <section className="mb-4 bg-panel border border-bad-line rounded-lg shadow-panel" aria-labelledby="action-req">
          <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 border-b border-bad-line bg-bad-bg rounded-t-lg">
            <XCircle size={16} className="text-bad" aria-hidden /><h2 id="action-req" className="text-[14px] font-semibold text-bad-fg">Action required: {fails.length} failing check(s)</h2>
            <span className="text-[12.5px] text-bad-fg">Fix the source, then re-run. A failure cannot be waived here.</span>
          </div>
          <ul>
            {fails.map((x: any) => (
              <li key={x._k} className="px-4 py-3 border-b border-line last:border-0 flex flex-col lg:flex-row lg:items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5"><span className="mono font-semibold">{x.check}</span><span className="text-ink-faint">·</span><span className="mono">{x.item}</span><Pill tone="slate">{x.market}</Pill>{x.high_risk && <Pill tone="red">high-risk</Pill>}</div>
                  <div className="text-[12.5px] text-ink mt-1">{x.detail}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="grid grid-cols-2 gap-x-3 text-[12px] border border-line rounded-md px-3 py-1.5">
                    <span className="text-ink-muted">Expected</span><span className="text-ink-muted">Found</span>
                    <span className="mono text-ok-fg font-semibold">{x.expected ?? "–"}</span><span className="mono text-bad-fg font-semibold">{x.found ?? "–"}</span>
                  </div>
                  <button className="link text-[12px]" onClick={() => setSel(x._k)}>Details</button>
                </div>
              </li>
            ))}
          </ul>
          {!fixApplied && <div className="px-4 py-2.5 border-t border-line flex flex-wrap items-center gap-2 text-[12.5px] text-ink-muted">Remedy in this demo: {s3Btn}<span>then</span><Button small icon={<PlayCircle size={14} />} onClick={() => a.runChecks()}>Re-run checks</Button></div>}
        </section>
      )}
      {run && fails.length === 0 && d.drift.length === 0 && <div className="mb-4"><Note tone="green" icon={<CheckCircle2 size={16} />}>{run.id}: no failing checks on the current inputs. Release still needs human review, RA decisions and approvals.</Note></div>}

      {run && (
        <Split panel={
          <SidePanel open={!!c} onClose={() => setSel(null)} title={c ? <span className="mono text-[13px]">{c.check} · {c.item} × {c.market}</span> : ""}>
            {c && rule && <>
              <div className="flex flex-wrap gap-2 items-center"><CheckBadge status={c.status} /><span className="text-[13px]">{c.detail}</span></div>
              <PanelSection title="Requirement" sub="From the RA-approved requirement library">
                <KV k="Rule" v={<span className="mono">{rule.rule} rev {rule.meta.revision}</span>} />
                <KV k="Rule text" v={rule.rule_text} />
                <KV k="Source" v={`${rule.source} · clause ${rule.clause}`} />
                <KV k="Edition" v={rule.edition} />
                <KV k="Applies to" v={<span className="mono text-[12px] break-all">{JSON.stringify(rule.applies_to)}</span>} />
                <KV k="Prototype scope" v={rule.prototype_scope} />
                <KV k="Approved by" v={`${rule.approved_by}${rule.independent_review_by ? `; independent review ${rule.independent_review_by}` : ""}`} />
              </PanelSection>
              <PanelSection title="Evidence">
                <KV k="Expected" v={<span className="mono">{c.expected ?? "–"}</span>} />
                <KV k="Found" v={<span className="mono">{c.found ?? "–"}</span>} />
                <KV k="Elements checked" v={<span className="mono">{(c.elements || []).join(", ") || "–"}</span>} />
                <KV k="Check run" v={`${run.id} at ${run.at}`} />
              </PanelSection>
              <Note tone="slate">{S.src.requirement_library._note} {S.src.requirement_library.scope_note}</Note>
            </>}
          </SidePanel>
        }>
          <Card pad={false} title={`Results · ${run.id}`} sub={`Run by ${run.by}. ${S.checkRuns.length} run(s) so far: ${S.checkRuns.map((r: any) => `${r.id} ${r.results.filter((x: any) => x.status === "FAIL").length} fail`).join(" · ")}. Select a row for the requirement and evidence.`}>
            <DataTable testId="check-table" maxHeight="680px" rows={results} rowKey={(x: any) => x._k} selected={sel} onRowClick={(x: any) => setSel(x._k)}
              rowClassName={(x: any) => x.status === "FAIL" && "[&>td]:bg-bad-bg/70"}
              search={(x: any) => `${x.check} ${x.rule} ${x.item} ${x.detail}`} searchLabel="Search check, rule, item"
              toolbar={<>
                <Select label="Result" value={fStatus} onChange={(v) => { setFStatus(v); setSel(null); }}><option value="ALL">All results</option><option value="PASS">PASS</option><option value="FAIL">FAIL</option><option value="NA">NOT APPLICABLE</option></Select>
                <Select label="Market" value={fMarket} onChange={(v) => { setFMarket(v); setSel(null); }}><option value="ALL">All markets</option><option>EU</option><option>US</option></Select>
              </>}
              cols={[
                { key: "check", header: "Check", cell: (x: any) => <span className="mono font-semibold whitespace-nowrap">{x.check}</span>, sort: (x: any) => x.check },
                { key: "rule", header: "Requirement", cell: (x: any) => <span className="mono whitespace-nowrap">{x.rule} r{x.rule_revision}{x.high_risk && <Pill tone="red" className="ml-1">high-risk</Pill>}</span>, sort: (x: any) => x.rule },
                { key: "item", header: "Item", cell: (x: any) => <span className="mono whitespace-nowrap">{x.item}</span>, sort: (x: any) => x.item },
                { key: "mkt", header: "Market", cell: (x: any) => x.market, sort: (x: any) => x.market },
                { key: "exp", header: "Expected", cell: (x: any) => <span className="mono">{x.expected ?? "–"}</span> },
                { key: "found", header: "Found", cell: (x: any) => <span className="mono">{x.found ?? "–"}</span> },
                { key: "res", header: "Result", cell: (x: any) => <CheckBadge status={x.status} />, sort: (x: any) => ORDER[x.status] },
                { key: "exp2", header: "Explanation", className: "text-[12.5px] min-w-[240px] max-w-[420px]", cell: (x: any) => <>{x.detail}{x.scope === "presence check only" && x.status !== "NA" && <span className="text-ink-muted"> · presence check only</span>}</> },
              ]} />
          </Card>
        </Split>
      )}

      <div className="mt-4 text-[12px] text-ink-muted">The configured checks return PASS, FAIL or NOT APPLICABLE (always with the reason). Spelling of free text is not checked by any rule; that is what the seeded test label in Review &amp; approval tests.</div>
    </div>
  );
}
