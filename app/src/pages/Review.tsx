import { useMemo, useState } from "react";
import { Sparkles, ShieldAlert, Check, X, PenLine, Database, Eye, CheckCircle2, Circle, ListChecks, Diff, ChevronRight } from "lucide-react";
import { useActions, useStore } from "../lib/store";
import { E } from "../lib/engine";
import { Button, Card, KV, Note, PageHead, Pill, SimTag, StatusBadge, cx } from "../components/ui";
import { Timeline } from "../components/Timeline";
import { AiChip, LiveBadge, RankerEval, TryModel } from "../components/AiModel";
import { AI_MODEL, useAi, vec } from "../lib/ai";

type Task = { text: string; done: boolean; to: string };

/** Proposal → reviewer acceptance → data-owner approval, each a distinct, labelled stage. */
function Stages({ items }: { items: { label: string; state: "done" | "now" | "todo" | "stopped" }[] }) {
  return (
    <ol className="flex flex-wrap items-center gap-1.5 text-[11.5px]" aria-label="Decision stages">
      {items.map((s, i) => (
        <li key={i} className="flex items-center gap-1.5">
          <span className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 ring-1 ring-inset font-medium",
            s.state === "done" ? "bg-ok-bg text-ok-fg ring-ok-line" : s.state === "now" ? "bg-warn-bg text-warn-fg ring-warn-line" : s.state === "stopped" ? "bg-neutral-bg text-neutral-fg ring-neutral-line line-through" : "bg-panel text-ink-muted ring-line")}>
            {s.state === "done" ? <Check size={11} aria-hidden /> : <Circle size={9} aria-hidden />}{s.label}
          </span>
          {i < items.length - 1 && <ChevronRight size={12} className="text-ink-faint" aria-hidden />}
        </li>
      ))}
    </ol>
  );
}

const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

export default function Review() {
  const { S, d, F, P } = useStore();
  const a = useActions();
  const [reason, setReason] = useState("");
  const t2 = d.t2[0];
  // The engine ranks with the lexical baseline alone until the on-device model has embedded every text it needs
  // (the layout keeps those vectors warm); from then on each call also carries the neural score.
  const ai = useAi();
  const rankEval = useMemo(() => E.evaluateRanker(S, d.v, vec), [d, ai.phase, ai.vectors]); // eslint-disable-line react-hooks/exhaustive-deps
  const rank = useMemo(() => E.rankCandidates(S, d.v, vec)[0], [d, ai.phase, ai.vectors]); // eslint-disable-line react-hooks/exhaustive-deps
  const docs = useMemo(() => E.elementTexts(S, d.v), [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = !!(rank && rank.neural);
  const topOpen = live ? rank.ranked.find((x: any) => x.status.startsWith("not")) : null;
  const s5 = F.fixture_S5_inventory_update;
  const shipInv = S.src.content_inventories.find((c: any) => c.item === s5.item && !c.meta.superseded);
  const s5Done = shipInv.expected_elements.includes(s5.add_element);
  const shipRows = d.impact.filter((r: any) => r.item === s5.item);
  const sl = S.src.fixture_S6_seeded_label;
  const seededRender = E.render(S, sl.based_on, "US", { view: d.v });
  const run = d.run;
  const sigs = d.sigs;
  const unacked = d.pack.diffs.filter((x: any) => !x.acknowledged).length;
  const sug = t2 ? t2.ai.suggestions : [];
  const seededDone = !!(d.pack.seeded && d.pack.seeded.result);
  const signed = (r: string) => sigs.some((x: any) => x.role === r);

  const queue: { role: string; who: string; tasks: Task[] }[] = [
    { role: "Labeling reviewer", who: P.labeling_lead, tasks: [
      ...sug.map((s: any) => ({ text: `Accept or reject T2 suggestion (${s.element})`, done: !!s.decisions.reviewer, to: "sec-t2" })),
      { text: d.pack.diffs.length ? `Acknowledge label differences (${d.pack.diffs.length - unacked}/${d.pack.diffs.length})` : "Acknowledge label differences", done: d.pack.diffs.length > 0 && unacked === 0, to: "sec-diffs" },
      { text: "Record seeded test-label result", done: seededDone, to: "sec-seeded" },
    ] },
    { role: "Data owner", who: P.data_owner_dependencies, tasks: sug.map((s: any) => ({ text: `Approve versioned link → ${s.element}`, done: !!s.decisions.owner || (s.decisions.reviewer && s.decisions.reviewer.decision === "reject"), to: "sec-t2" })) },
    { role: "Data steward", who: P.data_steward, tasks: [{ text: `Verify ${s5.add_element}; update shipper inventory`, done: s5Done, to: "sec-s5" }] },
    { role: "Regulatory Affairs", who: P.ra_approver, tasks: [...d.ra.map((q: any) => ({ text: `UDI decision (${q.market})`, done: q.status !== "open", to: "sec-ra" })), { text: "Simulated RA approval", done: signed("ra_approver"), to: "sec-approve" }] },
    { role: "Quality Assurance", who: P.qa_approver, tasks: [{ text: "Simulated QA approval", done: signed("qa_approver"), to: "sec-approve" }] },
  ];
  const openN = queue.flatMap((g) => g.tasks).filter((t) => !t.done).length;

  return (
    <div>
      <PageHead crumb="Review & approval" title="Review & approval"
        sub="Humans decide here. AI may only propose; the reviewer and the data owner turn a proposal into a link, Regulatory Affairs answers UDI questions, and RA and QA give simulated approvals tied to a specific check run."
        right={<StatusBadge big tone={d.pending.length ? "orange" : "green"}>{d.pending.length} open item(s)</StatusBadge>} />

      <div className="grid grid-cols-12 gap-4 items-start">
        {/* Task queue by role */}
        <aside className="col-span-12 xl:col-span-3 xl:sticky xl:top-[72px] space-y-4" aria-label="Task queue">
          <Card title="Task queue" icon={<ListChecks size={15} />} sub={`${openN} open · grouped by the role that must act`} pad={false}>
            <div className="divide-y divide-line">
              {queue.map((g) => (
                <div key={g.role} className="px-3.5 py-2.5">
                  <div className="flex items-baseline justify-between gap-2"><span className="text-[12.5px] font-semibold text-ink">{g.role}</span><span className="text-[11px] text-ink-muted truncate">{g.who}</span></div>
                  <ul className="mt-1">
                    {g.tasks.map((t, i) => (
                      <li key={i}><button onClick={() => go(t.to)} className="w-full flex items-start gap-2 py-1 text-left text-[12.5px] hover:text-brand-700">
                        {t.done ? <CheckCircle2 size={14} className="text-ok mt-0.5 shrink-0" aria-label="done" /> : <Circle size={14} className="text-warn mt-0.5 shrink-0" aria-label="open" />}
                        <span className={cx("min-w-0", t.done ? "text-ink-muted" : "text-ink")}>{t.text}</span>
                      </button></li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Card>
          <Card title="Activity" sub="Latest decisions" className="hidden xl:block">
            {S.log.length ? <Timeline log={S.log} limit={5} /> : <div className="text-[12.5px] text-ink-muted">No decisions yet.</div>}
          </Card>
        </aside>

        <div className="col-span-12 xl:col-span-9 space-y-4 min-w-0">
          {/* S2: T2 suggestion */}
          <Card id="sec-t2" icon={<Sparkles size={15} className="text-ai" />} title="S2 · Proposed dependency (T2)"
            sub="Rules narrow the scope → bounded retrieval → AI ranks → reviewer accepts → data owner approves. Acceptance alone changes nothing. The ranking model runs on this device."
            right={<div className="flex flex-wrap items-center gap-2 justify-end"><AiChip />{!live && <SimTag>Suggestion recorded, not live</SimTag>}</div>}>
            {t2 && <>
              <div className="grid grid-cols-3 gap-2 mb-3 text-[12px]">
                {[["Elements in applicable inventories", t2.coverage.inventoried], ["Validated unlinked (excluded)", t2.coverage.validated], ["Retrieved for review", t2.coverage.retrieved]].map(([k, v]) => (
                  <div key={k as string} className="bg-canvas border border-line rounded-md p-2.5"><div className="text-ink-muted leading-snug">{k}</div><div className="font-semibold text-[18px] num">{v}</div></div>
                ))}
              </div>
              {t2.ai.suggestions.map((s: any) => {
                const rev = s.decisions.reviewer, own = s.decisions.owner, rejected = rev && rev.decision === "reject";
                const pos = live ? rank.ranked.findIndex((x: any) => x.element === s.element) : -1;
                const hit = pos >= 0 ? rank.ranked[pos] : null;
                const lexHit = !live && rank ? rank.ranked.find((x: any) => x.element === s.element) : null;
                const mr = rev && rev.model_run;
                return (
                  <div key={s.element} className="border border-ai-line rounded-md" data-testid="t2-card">
                    <div className="flex flex-wrap items-center gap-2 px-3 py-2 bg-ai-bg/60 border-b border-ai-line rounded-t-md">
                      <Pill tone="violet">{hit ? `AI proposal · placed ${pos + 1} of ${rank.candidates}` : `AI proposal · rank ${s.rank}`}</Pill><span className="mono font-semibold">{s.element}</span><span className="text-ink-muted text-[12px]">on {s.item}</span>
                      <LiveBadge live={!!hit} />
                      <span className="ml-auto"><StatusBadge tone={s.status.startsWith("link approved") ? "green" : s.status.startsWith("rejected") ? "slate" : "amber"}>{s.status}</StatusBadge></span>
                    </div>
                    <div className="p-3">
                      <Stages items={[
                        { label: "AI proposal", state: "done" },
                        { label: "Reviewer acceptance", state: rejected ? "stopped" : rev ? "done" : "now" },
                        { label: "Data-owner approval (versioned link)", state: rejected ? "stopped" : own ? "done" : rev ? "now" : "todo" },
                      ]} />
                      <blockquote className="mt-3 text-[13px] bg-canvas border-l-2 border-ai pl-3 py-2 pr-2 italic">“{hit ? hit.text : s.passage}”</blockquote>
                      <div className="mt-2">
                        <KV k="Proposed link" v={<span className="mono">{s.proposed_link.from} → {s.proposed_link.to_element}</span>} />
                        {hit ? <KV k="Why the model ranks it here" v={<span data-testid="t2-why">Closest in meaning to already-linked text “{hit.nearest.text}” (similarity <span className="num">{hit.nearest.similarity.toFixed(3)}</span>). Neural score <span className="num">{hit.neural.toFixed(3)}</span>, rank {hit.rank_neural}; lexical baseline <span className="num">{hit.score.toFixed(3)}</span>, rank {hit.rank_lexical}{hit.shared_words.length ? <>; word overlap with the change: <span className="mono">{hit.shared_words.join(", ")}</span></> : null}. Computed from the scores, not written by a model.</span>} />
                          : mr ? <KV k="Model ranking at the decision" v={<span data-testid="t2-why">When the reviewer decided, the on-device model <span className="mono">{mr.model}</span> placed this element {mr.position} of {mr.candidates} (neural <span className="num">{Number(mr.neural).toFixed(3)}</span>, rank {mr.rank_neural}; lexical <span className="num">{Number(mr.lexical).toFixed(3)}</span>, rank {mr.rank_lexical}). Stored with the decision.</span>} />
                          : <KV k="Recorded reason" v={<span data-testid="t2-why">{s.reason} <span className="text-ink-muted">(pre-written with the recorded suggestion; shown because the on-device model {own ? "ranking was not recorded with the decision" : "has not loaded"}{lexHit ? `; the lexical baseline places this element ${rank.ranked.indexOf(lexHit) + 1} of ${rank.candidates}` : ""})</span></span>} />}
                        {live && topOpen && !own && <KV k="Live check" v={topOpen.element === s.element
                          ? <span className="text-ok-fg" data-testid="t2-live-check">The on-device model's top open candidate is <span className="mono">{topOpen.element}</span>: the same element as the recorded suggestion.</span>
                          : <span className="text-warn-fg" data-testid="t2-live-check">The on-device model's top open candidate is <span className="mono">{topOpen.element}</span>, which differs from the recorded suggestion shown here.</span>} />}
                        <KV k="In retrieved set" v={s.inRetrievedSet ? "yes (element not yet validated)" : "no"} />
                        <KV k="Rules-only keyword baseline" v={t2.baseline.filter((b: any) => b.suggested).map((b: any) => `${b.element} (${b.keywords.join(", ")})`).join("; ") || "no keyword hits"} />
                        <KV k="Reviewer decision" v={rev ? `${rev.decision} by ${rev.by} at ${rev.at}${rev.reason ? ` · ${rev.reason}` : ""}` : "none yet"} />
                        <KV k="Data-owner approval" v={own ? `${own.link} approved by ${own.by} at ${own.at}` : "none yet"} />
                      </div>
                      {rank && (
                        <div className="mt-3 border border-line rounded-md" data-testid="live-ranker" data-neural={live ? "1" : "0"}>
                          <div className="flex flex-wrap items-center gap-2 px-3 py-2 bg-[#F8FAFC] border-b border-line"><span className="eyebrow">Live candidate ranker</span><Pill tone="green">computed now in your browser</Pill>
                            {live ? <Pill tone="violet">neural language model + lexical baseline</Pill> : <Pill tone="slate">lexical baseline only · {ai.phase === "error" ? "model not loaded" : "model loading"}</Pill>}
                            <span className="ml-auto text-[11.5px] text-ink-muted num">{rank.candidates} unlinked elements scored</span></div>
                          <div className="scroll-x" tabIndex={0}><table className="tbl"><thead><tr><th>#</th><th>Element</th>{live && <th>Neural similarity</th>}<th>Lexical baseline</th><th>Mapping status</th><th>English text</th></tr></thead>
                            <tbody>{rank.ranked.slice(0, 5).map((x: any, i: number) => (
                              <tr key={x.element} className={x.status.startsWith("not") ? "[&>td]:bg-warn-bg/60" : ""}><td className="num">{i + 1}</td><td className="mono whitespace-nowrap">{x.element}</td>
                                {live && <td className="whitespace-nowrap"><span className="inline-block h-2 rounded bg-ai align-middle mr-1.5" style={{ width: `${Math.max(4, Math.round(Math.max(0, x.neural) * 70))}px` }} /><span className="num">{x.neural.toFixed(3)}</span></td>}
                                <td className="whitespace-nowrap"><span className="inline-block h-2 rounded bg-brand-600 align-middle mr-1.5" style={{ width: `${Math.max(4, Math.round((x.score / Math.max(0.001, ...rank.ranked.map((y: any) => y.score))) * 50))}px` }} /><span className="num">{x.score.toFixed(3)}</span></td>
                                <td>{x.status.startsWith("not") ? <StatusBadge tone="amber">{x.status}</StatusBadge> : <StatusBadge tone="slate">{x.status}</StatusBadge>}</td><td className="text-[12px] min-w-[220px]">{x.text}</td></tr>))}</tbody></table></div>
                          <div className="px-3 py-2 text-[11.5px] text-ink-muted border-t border-line">{live ? <>Neural: {rank.neural_method}, from <span className="mono">{AI_MODEL.id}</span> running in this tab. Lexical: {rank.method}. Order: {rank.fusion}. </> : <>{rank.method}. </>}The ranker only orders elements for a person to look at: it creates no link and changes no outcome.</div>
                          <RankerEval ev={rankEval} />
                        </div>
                      )}
                      {!own && !rejected && (
                        <div className="grid md:grid-cols-2 gap-3 mt-3">
                          <div className="border border-line rounded-md p-3">
                            <div className="eyebrow mb-2">Reviewer · {P.labeling_lead}</div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Button small icon={<Check size={14} />} disabled={!!rev} onClick={() => a.t2Accept(s.element)} testId="t2-accept">Reviewer: accept as relevant</Button>
                              <input className="field py-1 text-[12.5px] flex-1 min-w-[140px]" placeholder="Reason (required to reject)" aria-label="Reason for rejection" value={reason} onChange={(e) => setReason(e.target.value)} disabled={!!rev} />
                              <Button small kind="danger" icon={<X size={14} />} disabled={!!rev} onClick={() => a.t2Reject(s.element, reason)}>Reject</Button>
                            </div>
                          </div>
                          <div className="border border-line rounded-md p-3">
                            <div className="eyebrow mb-2">Data owner · {P.data_owner_dependencies}</div>
                            <Button small kind="accent" icon={<Database size={14} />} onClick={() => a.ownerApprove()} testId="t2-owner">Data owner: approve versioned link</Button>
                            <div className="text-[11.5px] text-ink-muted mt-1.5">Needs a prior reviewer acceptance; the engine refuses otherwise.</div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div className="mt-3"><TryModel docs={docs} /></div>
              <div className="mt-3 text-[12px] text-ink-muted" data-testid="t2-label">{live ? "The suggestion is the recorded T2 output for CO-1042; the ranking, scores and explanation on this card are computed live by the on-device model" : t2.ai.label}. AI may propose a link. It cannot approve a link, declare an item unaffected, decide applicability, clear a failed check, make a UDI decision or authorise release.</div>
            </>}
          </Card>

          <div className="grid lg:grid-cols-2 gap-4">
            {/* S5 steward */}
            <Card id="sec-s5" icon={<Database size={15} className="text-info" />} title="S5 · Shipper inventory mismatch" sub="The template renders a symbol that the approved inventory does not list. The shipper is never assumed unaffected.">
              <div className="flex flex-wrap gap-2 mb-2">{shipRows.map((r: any) => <StatusBadge key={r.market} tone={r.outcome === "unaffected" ? "green" : r.outcome === "affected" ? "blue" : "amber"}>{r.market}: {r.outcome === "unaffected" ? "Unaffected with proof" : r.outcome === "affected" ? "Affected" : "Cannot determine"}</StatusBadge>)}</div>
              <KV k="Completeness" v={shipRows[0].completeness.reason} />
              <KV k="Inventory" v={<span className="mono">{shipInv.meta.record_id} rev {shipInv.meta.revision}</span>} />
              <KV k="Steward verification" v={<span>source: {s5.steward_verification.approved_source}; owner {s5.steward_verification.owner}; applicability {s5.steward_verification.applicability}; verified by {s5.steward_verification.verified_by}, reviewed by {s5.steward_verification.reviewed_by}</span>} />
              <KV k="Validation record" v={<span className="mono">{s5.mapping_validation_records.map((v: any) => `${v.meta.record_id} = ${v.status} (rev ${v.meta.revision})`).join("; ")}</span>} />
              <div className="mt-3">{s5Done ? <StatusBadge tone="green">Inventory rev {shipInv.meta.revision} applied with its validation record</StatusBadge> : <Button small kind="accent" onClick={() => a.stewardS5()} testId="s5">Data steward: verify and update inventory ({P.data_steward})</Button>}</div>
            </Card>

            {/* S7: RA */}
            <Card id="sec-ra" icon={<ShieldAlert size={15} className="text-bad" />} title="S7 · UDI questions for Regulatory Affairs" sub="The engine raises the question from the UDI trigger rules; it never concludes. RA owns the decision.">
              <div className="space-y-3">
                {d.ra.map((q: any) => (
                  <div key={q.market} className="border border-line rounded-md p-3" data-testid={`ra-${q.market}`}>
                    <div className="flex flex-wrap items-center gap-2"><b>{q.market}</b><span className="mono text-[11.5px] text-ink-muted">{q.rule} · {q.source}</span><span className="ml-auto">{q.status === "open" ? <StatusBadge tone="amber">open</StatusBadge> : <StatusBadge tone="green">decided</StatusBadge>}</span></div>
                    <div className="text-[13px] mt-1.5">{q.question}</div>
                    {q.decision ? (
                      <div className="mt-2 text-[12.5px] bg-ok-bg border border-ok-line rounded p-2"><b>{q.decision.decision}</b> · {q.decision.rationale}<div className="text-ink-muted mt-1">Recorded by {q.decision.by} at {q.decision.at}. Reminder: {q.decision.reminder}</div></div>
                    ) : (
                      <div className="mt-2 flex flex-col gap-1.5 items-start">
                        <Button small kind="accent" onClick={() => a.raDecide(q.market)}>Record RA decision ({P.ra_approver})</Button>
                        <span className="text-[11.5px] text-ink-muted">Uses the predefined fictional decision: “{F.fixture_S7_ra_decision.decisions[q.market].decision}”</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-3 text-[11.5px] text-ink-muted">{F.fixture_S7_ra_decision._label}</div>
            </Card>
          </div>

          {/* Review pack */}
          <Card id="sec-diffs" pad={false} icon={<Diff size={15} />} title="Review pack · label differences" sub="Every affected element, before and after, for every affected item × market. Each must be acknowledged by a labeling reviewer, one at a time; an acknowledgement is bound to the exact “after” text."
            right={<StatusBadge tone={unacked ? "amber" : "green"}>{unacked ? `${unacked} to acknowledge, one at a time` : "all acknowledged"}</StatusBadge>}>
            {d.pack.diffs.length === 0 ? <div className="p-4 text-[13px] text-ink-muted">No affected elements yet.</div> : (
              <div tabIndex={0} className="scroll-x">
                <table className="tbl">
                  <thead><tr><th>Item</th><th>Mkt</th><th>Element</th><th>Before</th><th>After</th><th>Review</th></tr></thead>
                  <tbody>{d.pack.diffs.map((x: any) => (
                    <tr key={x.id} className={cx(x.before === x.after && "[&>td]:bg-bad-bg/60", x.acknowledged && "[&>td]:bg-ok-bg/40")}>
                      <td className="mono whitespace-nowrap">{x.item}</td><td>{x.market}</td><td className="mono whitespace-nowrap">{x.element}</td>
                      <td className="text-[12px] text-ink-muted min-w-[200px] max-w-[320px]"><span className="line-through decoration-bad/50">{x.before}</span></td>
                      <td className="text-[12px] min-w-[200px] max-w-[320px]">{x.after}{x.before === x.after && <div className="text-bad-fg font-semibold">No change rendered: see S3 / S2</div>}</td>
                      <td className="whitespace-nowrap">{x.acknowledged ? <span className="inline-flex items-center gap-1 text-[12px] text-ok-fg"><CheckCircle2 size={13} aria-hidden />{x.acknowledged.by}</span> : <div>{x.stale_ack && <div className="text-[11px] text-bad-fg mb-1">Content changed since acknowledged</div>}<Button small kind="secondary" onClick={() => a.ack(x.id)}>Acknowledge</Button></div>}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
            <div className="px-4 py-2.5 text-[12px] text-ink-muted border-t border-line">Translation review: the checks confirm that approved EN/DE/FR versions are present and that numbers, units and termbase terms agree across them; whether a translation reads well stays with the translators (residual risk R1).</div>
          </Card>

          {/* S6 seeded label */}
          <Card id="sec-seeded" icon={<Eye size={15} className="text-sim" />} title="S6 · Seeded test label" sub="A known-error copy of the US pouch label is mixed into the review. No automated check compares spelling: this tests the human reviewer."
            right={seededDone ? <StatusBadge tone={d.pack.seeded.result.result === "caught" ? "green" : "red"}>{d.pack.seeded.result.result}</StatusBadge> : <StatusBadge tone="amber">NEEDS REVIEW</StatusBadge>}>
            <div className="grid md:grid-cols-[minmax(0,1fr)_260px] gap-4 items-start">
              <div className="border-2 border-dashed border-sim-line rounded-md p-3 bg-sim-bg/40 text-[12.5px]">
                <div className="mb-1.5"><SimTag>{sl._label}</SimTag></div>
                {seededRender.elements.slice(0, 6).map((e: any) => <div key={e.element} className="py-0.5"><span className="font-mono text-ink-muted text-[10px] mr-1.5">{e.element}</span>{e.element === sl.deliberate_error.element ? sl.deliberate_error.shown_text : e.texts ? Object.values(e.texts)[0] as string : e.text}</div>)}
                <div className="text-ink-muted">…</div>
              </div>
              <div>
                <div className="text-[12.5px] text-ink-muted">Reviewer: inspect the label. Did you spot the error before release? Record what actually happened.</div>
                {!seededDone ? (
                  <div className="flex gap-2 mt-2"><Button small onClick={() => a.seeded("caught")} testId="seeded-caught">Caught it</Button><Button small kind="secondary" onClick={() => a.seeded("missed")}>Missed it</Button></div>
                ) : <div className="text-[12.5px] mt-2">Recorded by {d.pack.seeded.result.by} at {d.pack.seeded.result.at}. The seeded label is never releasable.</div>}
              </div>
            </div>
          </Card>

          {/* Approvals */}
          <Card id="sec-approve" icon={<PenLine size={15} />} title="Approval (RA and QA)" sub={run ? `Approvals are tied to check run ${run.id}. A new check run needs new approvals.` : "Run the checks first."} right={<SimTag>Signatures simulated</SimTag>}>
            <div className="grid md:grid-cols-2 gap-3">
              {(["ra_approver", "qa_approver"] as const).map((role) => {
                const sg = sigs.find((x: any) => x.role === role);
                return (
                  <div key={role} className={cx("border rounded-md p-3 flex flex-col sm:flex-row sm:items-center gap-3", sg ? "border-ok-line bg-ok-bg/40" : "border-line")} data-testid={`sign-${role}`}>
                    <div className="flex-1 min-w-0"><div className="font-semibold text-[13px]">{role === "ra_approver" ? "Regulatory Affairs" : "Quality Assurance"} · {P[role]}</div>
                      <div className="text-[12.5px] text-ink-muted">{sg ? `Simulated e-signature at ${sg.at} for ${run.id}` : d.pack.complete ? "Ready to sign" : "Waiting for human review to complete (all differences acknowledged, seeded-label result recorded)"}</div></div>
                    {sg ? <StatusBadge tone="green">signed (simulated)</StatusBadge> : <Button small kind="accent" onClick={() => a.sign(role)}>Sign (simulated)</Button>}
                  </div>
                );
              })}
            </div>
            <div className="mt-3"><Note tone="orange">These are simulated approvals for the demo. In production the signature is applied in the manufacturer's validated eQMS; LabelLoop never stores real signatures.</Note></div>
          </Card>
        </div>
      </div>
    </div>
  );
}
