import React, { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, ArrowDown } from "lucide-react";
import { useStore } from "../lib/store";
import { E } from "../lib/engine";
import ArtworkCompare from "../components/ArtworkCompare";
import { Card, Note, OutcomeBadge, PageHead, Select, StatusBadge, cx } from "../components/ui";

function textOf(e: any): string[] {
  if (!e) return ["(not on this label)"];
  if (e.error) return [`⚠ ${e.error}`];
  if (e.texts && Object.keys(e.texts).length) return Object.entries(e.texts).map(([L, t]) => `${L}: ${t}`);
  if (e.entries) return e.entries.map((x: any) => `${x.clause} ${x.title}`);
  return [e.text];
}

/** A label-styled rendering of the engine's proof. This is a data-level view, not the printed artwork. */
function LabelProof({ title, kind, r, changed, hard }: { title: string; kind: "current" | "proposed"; r: any; changed: Set<string>; hard: Set<string> }) {
  return (
    <figure className="flex-1 min-w-0">
      <figcaption className="flex items-center gap-2 mb-2">
        <StatusBadge tone={kind === "current" ? "slate" : "blue"}>{kind === "current" ? "Current approved" : "Proposed"}</StatusBadge>
        <span className="text-[12px] text-ink-muted font-mono truncate">{title}</span>
      </figcaption>
      <div className="bg-white rounded-md border border-ink/70 shadow-[0_1px_0_rgba(0,0,0,0.04),0_6px_16px_-8px_rgba(16,28,46,0.25)]">
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-ink/70 bg-[#FAFBFC] rounded-t-md">
          <span className="font-mono text-[11px] font-semibold text-ink">{r.item}</span>
          <span className="font-mono text-[10.5px] text-ink-muted">{r.template} rev {r.template_revision} · {r.languages.join("/")}</span>
        </div>
        <div className="p-2.5 space-y-1">
          {r.elements.map((e: any) => (
            <div key={e.element} className={cx("rounded px-2 py-1 text-[12.5px] leading-snug", changed.has(e.element) && "bg-[#FFF6D6] ring-1 ring-[#E3C25A]", hard.has(e.element) && "bg-bad-bg ring-1 ring-bad")}>
              <div className="font-mono text-[9.5px] text-ink-muted tracking-wide">{e.element}{hard.has(e.element) ? " · HARD-CODED" : changed.has(e.element) ? " · CHANGED" : ""}</div>
              {textOf(e).map((t, i) => <div key={i} className="whitespace-pre-wrap break-words text-ink">{t}</div>)}
            </div>
          ))}
        </div>
      </div>
    </figure>
  );
}

export default function Labels() {
  const { S, d } = useStore();
  const pairs = d.impact.filter((r: any) => r.applicability.status === "applicable");
  const [key, setKey] = useState(() => { const a = pairs.find((p: any) => p.item === "LBL-POUCH-EU" && p.market === "EU") || pairs[0]; return `${a.item}|${a.market}`; });
  const [item, market] = key.split("|");
  const row = d.impact.find((r: any) => r.item === item && r.market === market);
  const before = useMemo(() => Object.fromEntries(d.co.co.attribute_changes.map((c: any) => [c.attribute, c.from_value])), [d]);
  const now = E.render(S, item, market, { view: d.v });
  const was = E.render(S, item, market, { view: d.v, attrOverride: before });
  const changed = new Set<string>(now.elements.filter((e: any) => { const w = was.elements.find((x: any) => x.element === e.element); return JSON.stringify(textOf(w)) !== JSON.stringify(textOf(e)); }).map((e: any) => e.element));
  const hard = new Set<string>(now.elements.filter((e: any) => e.hardcoded).map((e: any) => e.element));
  const blockers = now.elements.filter((e: any) => e.error || (e.block && (!e.exists || now.languages.some((L: string) => !e.texts[L]))));
  const ch = d.co.co.attribute_changes[0];
  const symbols = now.elements.filter((e: any) => e.symbol_clause);
  const it = d.v.itemsById[item];
  return (
    <div>
      <PageHead crumb="Label workspace" title="Label workspace"
        sub="Current approved label next to the proposed label, both assembled by the engine from approved content blocks and translations. Nothing here is written by AI. Highlighted lines change with CO-1042." />

      <div className="bg-panel border border-line rounded-lg px-4 py-2.5 mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Select label="Item × market" value={key} onChange={setKey} testId="label-select" mono>
          {pairs.map((p: any) => <option key={p.item + p.market} value={`${p.item}|${p.market}`}>{p.item} × {p.market}</option>)}
        </Select>
        <OutcomeBadge row={row} />
        <span className="flex flex-wrap gap-2 ml-auto text-[11.5px] text-ink-muted" aria-label="Legend">
          <span className="px-1.5 py-0.5 bg-[#FFF6D6] ring-1 ring-[#E3C25A] rounded text-ink">changed by CO-1042</span>
          <span className="px-1.5 py-0.5 bg-bad-bg ring-1 ring-bad rounded text-ink">hard-coded in template</span>
        </span>
      </div>

      <div className="space-y-3 mb-4 empty:hidden">
        {hard.size > 0 && <Note tone="red" icon={<AlertTriangle size={16} />}><b>S3 · hard-coded content:</b> {Array.from(hard).join(", ")} is a literal symbol in template rev {now.template_revision}, so it does not follow the attribute change. The Verification centre fails it; template rev 5 fixes it.</Note>}
        {blockers.length > 0 && <Note tone="red">Blocker: required approved content is missing for {blockers.map((b: any) => b.element).join(", ")}.</Note>}
        {item === "IFU-LL100" && <Note tone="amber"><b>S2:</b> IFU-RESIDUE (“trace sterilant residues”) renders unchanged because no approved link ties it to the sterilisation method yet. The engine flags it as Cannot determine rather than assuming it is fine.</Note>}
      </div>

      <div className="grid grid-cols-12 gap-4 items-start">
        <Card className="col-span-12 xl:col-span-9" title="Side-by-side proof" sub="Synthetic records rendered by the engine's stand-in for the labeling tool. Data-level comparison of each element's text; the rendered-artwork comparison is below.">
          <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-start">
            <LabelProof kind="current" title={`${ch.attribute} = ${ch.from_value}`} r={was} changed={changed} hard={hard} />
            <ArrowRight className="hidden lg:block mt-16 text-ink-faint shrink-0" aria-hidden /><ArrowDown className="lg:hidden self-center text-ink-faint" aria-hidden />
            <LabelProof kind="proposed" title={`${ch.attribute} = ${d.v.attributes[ch.attribute].value}`} r={now} changed={changed} hard={hard} />
          </div>
        </Card>

        <Card className="col-span-12 xl:col-span-3" title="Properties">
          <dl className="grid grid-cols-2 xl:grid-cols-1 gap-x-4 gap-y-2.5 text-[13px]">
            {([["Item", <span className="mono">{item}</span>], ["Name", it.name], ["Market", market], ["Packaging level", <span className="mono">{it.packaging_level}</span>], ["Template", <span className="mono">{now.template} rev {now.template_revision}</span>], ["Languages", now.languages.join(", ")], ["Elements", <span className="num">{now.elements.length} · {changed.size} changed{hard.size ? ` · ${hard.size} hard-coded` : ""}</span>], ["Symbols", symbols.length ? symbols.map((e: any) => <div key={e.element} className="mono">{e.element}: clause {e.symbol_clause}{e.hardcoded ? " (template literal)" : ""}</div>) : "none"]] as [string, React.ReactNode][]).map(([k, v]) => (
              <div key={k} className="min-w-0"><dt className="eyebrow !text-[10.5px]">{k}</dt><dd className="text-ink mt-0.5 break-words">{v}</dd></div>
            ))}
          </dl>
        </Card>

        <div className="col-span-12"><ArtworkCompare item={item} market={market} /></div>

        <Card id="trace" className="col-span-12" pad={false} title="Content traceability" sub="Every element's approved source record. Element owners are not recorded in the source data; dependency-link approvers are shown in Impact analysis.">
          <div tabIndex={0} className="scroll-x">
            <table className="tbl" data-testid="trace-table">
              <thead><tr><th>Element</th><th>Kind / binding</th><th>Source record</th><th>Approval</th><th>Content block · translations</th><th>Change</th></tr></thead>
              <tbody>{now.elements.map((e: any) => {
                const el = d.v.elementsById[e.element];
                const trs = e.block ? d.v.translations.filter((t: any) => t.content_block === e.block && now.languages.includes(t.language)) : [];
                return (
                  <tr key={e.element} className={cx(changed.has(e.element) && "[&>td]:bg-[#FFFBEB]", hard.has(e.element) && "[&>td]:bg-bad-bg")}>
                    <td className="mono font-semibold">{e.element}</td>
                    <td className="text-[12px]">{el.kind} · <span className="mono">{el.binding.type}{el.binding.attribute ? `:${el.binding.attribute}` : ""}</span></td>
                    <td className="mono">{el.meta.source_system}/{el.meta.record_id} rev {el.meta.revision}</td>
                    <td><StatusBadge tone="green">{el.meta.approval_state}</StatusBadge></td>
                    <td className="text-[12px]">{e.block ? <><span className="mono">{e.block}</span> {trs.map((t: any) => <span key={t.language} className="mr-1 kbd">{t.language} v{t.version}</span>)}</> : e.symbol_clause ? <span>symbol map clause <span className="mono">{e.symbol_clause}</span>{e.hardcoded && " (template literal)"}</span> : "–"}</td>
                    <td>{hard.has(e.element) ? <StatusBadge tone="red">hard-coded</StatusBadge> : changed.has(e.element) ? <StatusBadge tone="amber">changed</StatusBadge> : <span className="text-ink-muted text-[12px]">unchanged</span>}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        </Card>

        <Card className="col-span-12" title="Inputs used for this proof" sub="Record → revision. The release gate re-checks exactly these revisions at release time.">
          <div className="flex flex-wrap gap-1.5">{Object.entries(now.used).map(([k, rev]) => <span key={k} className="kbd">{k} @ {String(rev)}</span>)}</div>
        </Card>
      </div>
    </div>
  );
}
