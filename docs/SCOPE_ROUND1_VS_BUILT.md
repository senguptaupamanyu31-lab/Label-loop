# Round 1 scope vs what the Round 2 prototype implements

Round 1 (submission deck, "Redesigned final") set out the LabelLoop loop and an MVP. This table maps every Round 1 MVP promise to its status in this repository on 1 Dec 2026. "Built" means it runs in the deployed app and is covered by tests (`docs/TEST_REPORT.md`).

| Round 1 promise (stage) | Status | Notes |
|---|---|---|
| Typed request becomes a structured change; a human confirms it (1) | **Built (rules-based)** | `parseChangeRequest` / `confirmTypedIntake`. Round 1 named GenAI for the parse; the prototype uses a deterministic parser over an approved vocabulary (no paid API, no AI claim). The structured form remains the fallback. An AI parse (T1) stays the production design, with the same confirmation. |
| Approved, effective data only; applicable markets; graph + matrix with affected / unaffected with proof / cannot determine (2) | **Built** | Fail-closed metadata, freshness, applicability first, completeness, three outcomes with reasons. |
| Rebuild from approved content blocks, versioned symbols and locked templates (3) | **Built** | Engine render from approved blocks, translations and the symbol map; S3 shows a template that is not locked. |
| AI-drafted wording only as a proposal (3) | **Not built (later phase, as planned)** | No GenAI drafting in the prototype. |
| Exact-match text against approved wording (4) | **Partly built** | Labels are assembled from approved blocks, and CHK-EU-METHOD checks the method statement in every language. Text is drawn onto the rendered artwork from the same approved blocks; reading text back from a supplier's final artwork file (OCR) is not built. |
| Symbol ID: version, template and market applicability (4) | **Built** | CHK-STSYM against the RA-approved symbol map (S3). |
| GS1 UDI/barcode: decode cross-checked with printed text and UDI master (4) | **Partly built** | GS1 element string parsed, GTIN check digit and DI vs UDI master checked (CHK-UDI). The GS1 DataMatrix is now rendered on the artwork (bwip-js) next to its printed text, and CHK-ART-LAYOUT checks its module size; scanning or grading the printed image is **not built**. |
| Translation consistency: numbers, units and warning terms (4) | **Built** | CHK-TRANS-CONSIST (R-GL-03) with an approved termbase. Termbase management and back-translation stay in a later phase, as in Round 1. |
| Artwork diff categorised as text, barcode or layout (4) | **Built (on LabelLoop's rendered proofs)** | Approved vs proposed artwork drawn on versioned synthetic layouts and compared pixel by pixel; changed regions are attributed to layout boxes, and an element-level list classifies text changed, moved, resized and rewrapped. CHK-ART-LAYOUT (R-GL-04) fails on truncation, overlap, out-of-bounds, small text and small barcode modules; S9 demonstrates it. Comparing supplier/printer artwork files is not built. |
| An LLM can only flag (4) | **Built, as a ranking model** | No generative model runs. A neural sentence-embedding model (all-MiniLM-L6-v2) runs on the device and ranks candidate elements for T2; it can only order candidates for a person (add-only). The T2 suggestion is a recorded fixture that the live model reproduces. See `docs/AI_MODEL.md`. |
| Each delta reviewed; no "approve all" (5) | **Built** | `acknowledge()` takes one difference at a time, bound to the content seen; no bulk control in the UI; release blocks on any unacknowledged or changed difference. |
| Sampled second review (5) | **Not built** | Seeded known-error label (S6) is built; a sampled second reviewer is a pilot procedure. |
| Routing per controlled procedure, designated RA/QA (5) | **Built (simulated)** | Role checks in every engine action; signatures simulated and bound to the check run. |
| Release only when checks pass and an authorised human approves (6) | **Built** | Per-market gate, release-time re-check, independent human-review check in `release()`. |
| Manifest + approved artwork handed to manufacturing; artifact hash (6) | **Partly built** | Evidence manifest with input hashes and manifest hash, JSON/PDF export. No rendered artwork, so no artifact hash of a print file. |
| Validation: replay of ~15–20 synthetic change orders with seeded defects | **Built (synthetic)** | `E.replay()` runs 21 generated change orders with seeded defects and reports counts and denominators (13/15 blocked, 0/6 false alarms). Also: one change order with ten seeded scenarios and a 55-row answer key. More change orders are the next validation step. |
| Phase 3–4: GenAI drafting, regulatory watcher, predictive risk, back-translation, AR, physical print verification, agents | **Not built (later phases, as planned)** | Unchanged from Round 1. |

Other differences from Round 1: the demo product changed from a fictional stent family to a fictional catheter kit (LL-100), with the same EO → gamma change.
