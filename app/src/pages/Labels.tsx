import { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { useStore } from "../lib/store";
import { E } from "../lib/engine";
import { Card, Note, OutcomeBadge, PageHead, Pill, cx } from "../components/ui";

function textOf(e: any): string[] {
  if (!e) return ["(not on this label)"];
  if (e.error) return [`⚠ ${e.error}`];
  if (e.texts && Object.keys(e.texts).length) return Object.entries(e.texts).map(([L, t]) => `${L}: ${t}`);
  if (e.entries) return e.entries.map((x: any) => `${x.clause} ${x.title}`);
  return [e.text];
}

function LabelProof({ title, tone, r, changed, hard }: { title: string; tone: string; r: any; changed: Set<string>; hard: Set<string> }) {
  return (
    <div className="flex-1 min-w-0">
      <div className={cx("text-[11px] font-bold uppercase tracking-wide mb-1.5", tone)}>{title}</div>
      <div className="border-2 border-slate-800 rounded-md bg-white p-3 font-mono text-[12px] space-y-1 shadow-sm">
        {r.elements.map((e: any) => (
          <div key={e.element} className={cx("rounded px-1.5 py-0.5", changed.has(e.element) && "bg-yellow-100 ring-1 ring-yellow-400", hard.has(e.element) && "bg-red-50 ring-1 ring-red-400")}>
            <span className="text-slate-400 text-[10px] mr-1.5">{e.element}</span>
            {textOf(e).map((t, i) => <div key={i} className="whitespace-pre-wrap break-words">{t}</div>)}
          </div>
        ))}
      </div>
    </div>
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
  return (
    <div>
      <PageHead crumb="Label workspace" title="Label workspace"
        sub="Current approved label next to the proposed label, both assembled by the engine from approved content blocks and translations. Nothing here is written by AI. Highlighted lines change with CO-1042." />
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <label className="text-[12.5px] text-slate-600">Item × market</label>
        <select className="border border-slate-300 rounded-md px-2 py-1.5 text-[13px] font-mono" value={key} onChange={(e) => setKey(e.target.value)} data-testid="label-select" aria-label="Item and market">
          {pairs.map((p: any) => <option key={p.item + p.market} value={`${p.item}|${p.market}`}>{p.item} × {p.market}</option>)}
        </select>
        <OutcomeBadge row={row} />
        <span className="text-[12.5px] text-slate-500">Template <span className="mono">{now.template}</span> rev {now.template_revision} · languages {now.languages.join(", ")}</span>
        <span className="flex gap-2 ml-auto text-[11.5px] text-slate-600"><span className="px-1.5 bg-yellow-100 ring-1 ring-yellow-400 rounded">changed by CO-1042</span><span className="px-1.5 bg-red-50 ring-1 ring-red-400 rounded">hard-coded in template</span></span>
      </div>

      {hard.size > 0 && <div className="mb-3"><Note tone="red" icon={<AlertTriangle size={16} />}><b>S3 · hard-coded content:</b> {Array.from(hard).join(", ")} is a literal symbol in template rev {now.template_revision}, so it does not follow the attribute change. The Verification centre fails it; template rev 5 fixes it.</Note></div>}
      {blockers.length > 0 && <div className="mb-3"><Note tone="red">Blocker: required approved content is missing for {blockers.map((b: any) => b.element).join(", ")}.</Note></div>}
      {item === "IFU-LL100" && <div className="mb-3"><Note tone="amber"><b>S2:</b> IFU-RESIDUE (“trace sterilant residues”) renders unchanged because no approved link ties it to the sterilisation method yet. The engine flags it as Cannot determine rather than assuming it is fine.</Note></div>}

      <Card title="Side-by-side proof" sub="Synthetic records rendered by the engine's stand-in for the labeling tool">
        <div className="flex gap-4 items-start">
          <LabelProof title={`Current approved · ${d.co.co.attribute_changes[0].attribute} = ${d.co.co.attribute_changes[0].from_value}`} tone="text-slate-500" r={was} changed={changed} hard={hard} />
          <ArrowRight className="mt-10 text-slate-300 shrink-0" />
          <LabelProof title={`Proposed · ${d.co.co.attribute_changes[0].attribute} = ${d.v.attributes[d.co.co.attribute_changes[0].attribute].value}`} tone="text-blue-700" r={now} changed={changed} hard={hard} />
        </div>
      </Card>

      <Card className="mt-4" pad={false} title="Content traceability" sub="Every element's approved source record. Element owners are not recorded in the source data; dependency-link approvers are shown in Impact analysis.">
        <table className="tbl" data-testid="trace-table">
          <thead><tr><th>Element</th><th>Kind / binding</th><th>Source record</th><th>Approval</th><th>Content block · translations</th><th>Change</th></tr></thead>
          <tbody>{now.elements.map((e: any) => {
            const el = d.v.elementsById[e.element];
            const trs = e.block ? d.v.translations.filter((t: any) => t.content_block === e.block && now.languages.includes(t.language)) : [];
            return (
              <tr key={e.element} className={cx(changed.has(e.element) && "bg-yellow-50", hard.has(e.element) && "bg-red-50")}>
                <td className="mono font-semibold">{e.element}</td>
                <td className="text-[12px]">{el.kind} · <span className="mono">{el.binding.type}{el.binding.attribute ? `:${el.binding.attribute}` : ""}</span></td>
                <td className="mono">{el.meta.source_system}/{el.meta.record_id} rev {el.meta.revision}</td>
                <td><Pill tone="green">{el.meta.approval_state}</Pill></td>
                <td className="text-[12px]">{e.block ? <><span className="mono">{e.block}</span> {trs.map((t: any) => <span key={t.language} className="mr-1 kbd">{t.language} v{t.version}</span>)}</> : e.symbol_clause ? <span>symbol map clause <span className="mono">{e.symbol_clause}</span>{e.hardcoded && " (template literal)"}</span> : "–"}</td>
                <td>{hard.has(e.element) ? <Pill tone="red">hard-coded</Pill> : changed.has(e.element) ? <Pill tone="amber">changed</Pill> : <span className="text-slate-400 text-[12px]">unchanged</span>}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </Card>

      <Card className="mt-4" title="Inputs used for this proof" sub="Record → revision. The release gate re-checks exactly these revisions at release time.">
        <div className="flex flex-wrap gap-1.5">{Object.entries(now.used).map(([k, rev]) => <span key={k} className="kbd">{k} @ {String(rev)}</span>)}</div>
      </Card>
    </div>
  );
}
