import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { Any } from "./engine";

// Builds a PDF rendering of the engine's evidence manifest. Content comes only from the manifest object.
export function evidencePdf(m: Any): jsPDF {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  let y = 48;
  const h = (t: string) => { y = (doc as Any).lastAutoTable ? (doc as Any).lastAutoTable.finalY + 22 : y; if (y > 760) { doc.addPage(); y = 48; } doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(10, 43, 94); doc.text(t, 40, y); y += 8; };
  const table = (head: string[], body: Any[][], widths?: number[]) => {
    autoTable(doc, { startY: y + 4, head: [head], body, margin: { left: 40, right: 40 }, styles: { fontSize: 7.5, cellPadding: 3, overflow: "linebreak" }, headStyles: { fillColor: [10, 43, 94], textColor: 255 }, columnStyles: widths ? Object.fromEntries(widths.map((w, i) => [i, { cellWidth: w }])) : undefined });
  };
  doc.setFillColor(10, 43, 94); doc.rect(0, 0, W, 30, "F");
  doc.setTextColor(255, 194, 14); doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.text("LabelLoop", 40, 19);
  doc.setTextColor(255); doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.text(`SYNTHETIC DEMO · fictional company · ${m.t2 && m.t2.ran_live ? "AI ranking computed on device" : "AI output illustrative"} · signatures simulated · not a validated system`, 110, 19);
  doc.setTextColor(15, 23, 42); doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.text("Evidence record: change " + (m.change_order || "(intake not confirmed)"), 40, y); y += 16;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  const lines = doc.splitTextToSize(`Generated at ${m.generated_at} (demo clock). Manifest SHA-256: ${m.manifest_sha256}. This is prototype evidence for a synthetic dataset, not a production-compliant audit trail. Hashes are SHA-256 of each input collection and of this manifest; they are not signed or chained.`, W - 80);
  doc.text(lines, 40, y); y += lines.length * 11 + 4;

  h("Release gates"); table(["Market", "Status", "Open conditions"], m.gates.map((g: Any) => [g.market, g.status, g.open_conditions]));
  h("Impact classification"); table(["Item", "Market", "Applicability", "Outcome", "Affected elements", "Undetermined", "Proof"], m.impact.map((r: Any) => [r.item, r.market, r.applicability, r.outcome || "-", r.affected.join(", "), r.undetermined.join(", "), r.proof || ""]), [70, 34, 58, 62, 90, 70, 131]);
  for (const run of m.check_runs) { h(`Check run ${run.id} (${run.at}, ${run.by})`); table(["Check", "Rule", "Item", "Mkt", "Status", "Detail"], run.results.map((c: Any) => [c.check, `${c.rule} r${c.rule_revision}`, c.item, c.market, c.status, c.detail]), [62, 50, 70, 28, 34, 271]); }
  h("RA decisions"); table(["Market", "Decision", "Rationale", "By / at"], Object.entries(m.ra_decisions).map(([k, v]: Any) => [k, v.decision, v.rationale, `${v.by} ${v.at}`]));
  h("AI (T2)"); table(["Element", "Status"], m.t2.suggestions.map((s: Any) => [s.element, s.status]).concat([["note", m.t2.note]])
    .concat((m.t2.model_runs || []).flatMap((r: Any) => [["model", `${r.model} · SHA-256 ${r.sha256} · ${r.runtime || ""}`], ["model ranking", `${r.element}: placed ${r.position} of ${r.candidates} candidates (neural ${r.neural}, rank ${r.rank_neural}; lexical ${r.lexical}, rank ${r.rank_lexical}); top open candidate ${r.top_open_candidate || "-"}`]])));
  h("Approval (simulated)"); table(["Role", "By", "At"], m.approval ? m.approval.signatures.map((s: Any) => [s.role, s.by, s.at]).concat([["note", m.approval.note, `covers ${m.approval.runId}`]]) : [["-", "no approval recorded", ""]]);
  h("Seeded test label"); table(["Result", "By", "At"], [[m.seeded_label ? m.seeded_label.result : "not recorded", m.seeded_label ? m.seeded_label.by : "", m.seeded_label ? m.seeded_label.at : ""]]);
  h("Source records used"); table(["System", "Record", "Rev", "Retrieved at", "Stale"], m.source_records.map((r: Any) => [r.system, r.record_id, r.revision, r.retrieved_at, r.stale ? "STALE" : ""]));
  h("Requirement rules"); table(["Rule", "Rev", "Edition", "Scope"], m.rules.map((r: Any) => [r.rule, r.revision, r.edition, r.scope]));
  h("Decision log"); table(["At", "User", "Role", "Action", "Detail"], m.decisions.map((l: Any) => [l.at, l.user, l.role, l.action, l.detail]), [70, 70, 60, 110, 205]);
  h("Input hashes (SHA-256)"); table(["Collection", "SHA-256"], m.input_hashes.map((f: Any) => [f.file, f.sha256]), [150, 365]);
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(7); doc.setTextColor(120); doc.text(`LabelLoop synthetic demo evidence · page ${i} of ${n}`, 40, 820); }
  return doc;
}
