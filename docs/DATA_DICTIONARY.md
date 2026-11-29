# Data dictionary

Source: `data/LabelLoop_synthetic_data_bundle.json` (29 collections), built by `scripts/build_data.py` and `scripts/build_rules.py` into `data/source/*.json`. All values are synthetic; every person, company, registration and decision is fictional.

## The data contract (`meta`)

Every record read from a source system carries:

| Field | Meaning | If missing or wrong |
|---|---|---|
| `source_system` | PLM, ERP, RIM, eQMS, Labeling, Translation, UDI or RA | record rejected (fail closed) |
| `record_id` | ID in the source system | record rejected |
| `revision` | revision of that record | record rejected |
| `approval_state` | must be `approved` | record rejected |
| `retrieved_at` | when it was read (compared with the freshness policy) | record rejected |
| `effective_from` / `effective_to` | validity window vs the demo clock | record out of effect, not used |
| `superseded` | replaced by a newer revision | not used |

## Source collections

| Collection | Source system | Records | What it holds |
|---|---|---|---|
| `plm_change_orders` | PLM | 1 | CO-1042: `ATT-STMETHOD` ethylene_oxide (rev B) → gamma_irradiation (rev C), effective 2026-12-01 |
| `plm_items` | PLM | 1 item, 16 attribute records | LL-100 attributes with revisions (ATT-STMETHOD has a superseded rev B and a current rev C) |
| `plm_packaging` | PLM | 3 | Pouch (sterile barrier) → carton (10) → shipper (5) |
| `erp_skus` | ERP | 2 | LL-100-C10 (carton) and LL-100-S50 (shipper), both sold in EU and US |
| `rim_registrations` | RIM | 2 | EU (rev R2, retrieved 2026-10-15: stale, case S4) and US (rev R5) |
| `eqms_changes` | eQMS | 1 | CR-77, linked to CO-1042, approvers RA and QA |
| `labeling_items` | Labeling | 7 | Pouch EU/US, carton EU/US, shipper (global), IFU, US symbols glossary |
| `templates` | Labeling | 7 | Slots per item; TPL-CARTON-US rev 4 hard-codes symbol 5.2.3 (case S3) |
| `content_inventories` | Labeling | 7 | Approved element list per item; the shipper inventory rev 1 omits SHP-KEEPDRY (case S5) |
| `content_elements` | Labeling | 69 | Each element's binding (attribute, symbol, content block, production field, UDI) |
| `content_blocks` | Labeling | 12 | Approved text blocks |
| `translations` | Translation | 32 | EN/DE/FR versions of each block |
| `dependency_links` | Labeling | 77 | Approved attribute → element links, each with approver |
| `mapping_validations` | Labeling | 274 | Validated linked / unlinked status for element × high-risk attribute |
| `udi_master` | UDI | 3 | GS1 DI per packaging level |
| `requirement_library` | RA | 10 rules + 2 UDI trigger rules | The configured EU/US requirement subset, with scope note |
| `symbol_map` | RA | 1 | ISO 15223-1 clauses: EO → 5.2.3, irradiation → 5.2.4, plus static symbols |
| `freshness_policy` | RA | 1 | Max age per source (PLM 1 d, ERP 7, RIM 30, eQMS 1, Labeling 1, Translation 7, UDI 7, RA 30) and the five conditions for a re-import to clear a stale block |
| `keyword_baseline` | RA | 1 | Rules-only keyword list used as the baseline for the T2 comparison |
| `demo_config` | – | 1 | Demo clock 2026-12-01T10:00Z, markets, fictional people per role, high-risk attributes (ATT-STERILE, ATT-STMETHOD, ATT-SINGLEUSE, ATT-RX) |
| `production_sample` | – | 1 | Sample lot and use-by date for proof rendering only |

## Scenario fixtures (kept separate from source records)

| Fixture | Case | Used by |
|---|---|---|
| `fixture_S2_decisions` | S2 | Reviewer acceptance reason; data-owner approval creating LNK-NEW-001 |
| `fixture_S3_template_fix` | S3 | TPL-CARTON-US rev 5 with no override |
| `fixture_S4_rim_reimport` | S4 | RIM-EU-LL100 rev R3 retrieved 2026-12-01T10:30Z |
| `fixture_S5_inventory_update` | S5 | Shipper inventory rev 2 + steward verification + validation record VAL/SHP-KEEPDRY/ATT-STMETHOD |
| `fixture_S6_seeded_label` | S6 | Seeded copy of the US pouch label reading "LL-100 Cathter Kit" |
| `fixture_S7_ra_decision` | S7 | Predefined fictional RA decisions for EU and US |
| `fixture_S8_plm_revision_bump` | S8 | ATT-STORAGE rev D arriving after checks |
| `t2_illustrative_output` | S2 | Precomputed AI suggestion, labelled illustrative |

## User decisions

Decisions are never written into source records. They live in the engine state (`log`, `t2`, `ra`, `acks`, `seeded`, `approval`, `releases`, `reimports`, `checkRuns`) and in the browser's local storage for the demo. Approved actions that create controlled records (the S2 link, the S5 validation record, the S3 template revision, the S4 re-import) add new versioned records and mark the old one superseded, exactly as a source system would.
