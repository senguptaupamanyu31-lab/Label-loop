# Phase 0 audit: sources, open rows, assumptions

Date: 30 Nov 2026. Everything here is synthetic demo data for a fictional company (LL Demo Medical Inc.).

## Sources inspected

| Source | What it is | Status |
|---|---|---|
| `data/LabelLoop_synthetic_data_bundle.json` | 29 collections: PLM, ERP, RIM, eQMS, Labeling, Translation, UDI, RA records and fixtures S2–S8 | Current. Rebuilt from `scripts/build_data.py` + `scripts/build_rules.py`; `scripts/check_data.py` reports no problems |
| `tests/answer_key.csv` | 55 expected results, written before the engine first ran on the demo data | Current wording |
| `docs/answer_key_as_sent_for_independent_review.xlsx` | The workbook as it was sent for independent review (verdict column blank in this copy) | Older wording of 7 rows (AK-09, 11, 12, 34, 49, 54, 55). Expected outcomes in those rows are the same; only the explanations were sharpened after review |
| Round 2 deck v5 | Product definition, claims and limits | Used as the source of truth for scope |

## The four rows an earlier review questioned

An independent review run on an **earlier copy of the data bundle** disputed AK-09/AK-10 and was unsure on AK-49/AK-53. Status against the current files:

| Row | What was questioned | What the current files show | How to see it |
|---|---|---|---|
| AK-09, AK-10 (shipper, EU and US) | No canonical mapping-validation record for `SHP-KEEPDRY × ATT-STMETHOD`, so "Unaffected with proof" after S5 was not supported | `fixture_S5_inventory_update.mapping_validation_records` now contains `VAL/SHP-KEEPDRY/ATT-STMETHOD` (validated_unlinked, approved, with metadata). The engine adds it as its own versioned record. Without it the shipper stays Cannot determine (unit test) | App: Review & approval → S5, then Impact analysis. Acceptance run: MATCH |
| AK-49 (EU RIM freshness) | The "newer revision" condition for clearing a stale block was not written in the freshness policy | `freshness_policy.reimport_clears_stale_block_only_if` now lists all five conditions. The engine already enforced them | App: Change intake → source health; Release readiness → S4 re-import. Checked by hand (MANUAL row) |
| AK-53 (evidence manifest) | Hash behaviour cannot be verified from the JSON alone | Correct: it is verified by an engine unit test (changing one input changes only that file's hash) and by inspecting the evidence pack | App: Evidence pack shows per-collection SHA-256 and a manifest hash. Checked by hand (MANUAL row) |

The dataset was not edited to force any expected result. The one change after review (the policy wording for AK-49, and the S5 validation record for AK-09/10) adds records the scenarios needed; the answer key outcomes were not changed.

## Test record (actually run; latest 1 Dec 2026)

- Engine unit tests (separate mini data set, not the demo data): **23 passed, 0 failed** (`node tests/test_engine.js`).
- Acceptance run on the demo data vs the answer key: **48 rows MATCH automatically, 7 rows compared by hand** (`D5_SIGNED_OFF=<name> node tests/acceptance.js`, report in `tests/acceptance_report.csv`).
- Browser end-to-end test of the deployed app: see `docs/TEST_REPORT.md`.

## Assumptions and gaps found

1. **Check result vocabulary.** The configured checks return PASS, FAIL or NOT APPLICABLE (with the reason). BLOCKED and NEEDS REVIEW are not produced by any configured check, so the app does not invent them for checks. NEEDS REVIEW is used only for the S6 seeded label, which no automated check can catch.
2. **Content owner per element** is not in the source data. The app shows the element's source record, revision and approval state, and the data owner who approved each dependency link, and says "not recorded in source data" for an element owner.
3. **Shipper label-content rules** are out of the demo rule subset (pouch, carton and IFU only). This is a demo simplification stated in `requirement_library.scope_note`, not a claim that shipper labels are unregulated. The shipper still gets the UDI check.
4. **AI (T2)** output is precomputed (`t2_illustrative_output`) and labelled illustrative everywhere. No model runs.
5. **Signatures** are simulated; they are never shown as validated e-signatures.
6. **Architecture deviation from the build brief:** the brief preferred a Python FastAPI back end. The team chose a static deployment so judges get one public link with no server. All business logic lives in one engine module (`app/src/engine/engine.js`), separate from the UI, shared with the Node test suites. React components only call engine functions and display what they return.
