# Business rules (as implemented)

Every rule below is implemented in `app/src/engine/engine.js`. The function name is given so each rule can be traced to code and to the tests that cover it.

## 1. Load and fail closed — `loadView`, `metaProblems`, `inEffect`
- A record missing any of the five core metadata fields, or not `approved`, is rejected and listed; the release gate shows every rejected record as a blocker.
- Only records in effect on the demo clock and not superseded are used.
- More than one current revision of the same PLM attribute is a conflict and blocks.
- If the high-risk attribute list itself is unusable, every attribute is treated as high-risk.

## 1b. Typed change request — `parseChangeRequest`, `confirmTypedIntake`
- A rules-based parser over the approved `change_vocabulary` finds the product, the attribute and the from/to values (cue words decide direction) and proposes a structured change. Parsing records nothing.
- The proposal must match a released PLM change order exactly (product, attribute, new value, and old value if stated). Anything unresolved → needs clarification; no match → cannot start. LabelLoop never starts from a typed request alone.
- Only the labeling lead can confirm; the engine re-parses the text at confirmation and then confirms intake on the PLM record. The structured confirmation remains as the fallback.

## 2. Applicability first — `applicability`
- An item × market pair is applicable only if the item's template lists the market **and** an ERP SKU containing the item's packaging level is sold there.
- Template lists the market but no matching SKU is sold → `conflict` (data owner must resolve; blocks).
- Applicability that cannot be established from approved data → treated as applicable and Cannot determine.
- Not-applicable pairs get no impact outcome and show the rule that excluded them.

## 3. Completeness — `completeness`
- Rendered template slots must equal the approved content inventory, and every element must have an approved element record. Any mismatch is listed and makes the pair Cannot determine.

## 4. Impact classification — `impact`, `elementStatus`
For each applicable pair and each changed attribute:
- **Affected**: at least one approved dependency link connects the attribute to an element on the item (and applicability is not in conflict). The dependency path is attribute → elements → item → packaging level → SKU → market.
- **Unaffected with proof**: no link, inventory reconciled, and for a high-risk attribute every element has a `validated_unlinked` mapping.
- **Cannot determine**: anything else — unvalidated high-risk mapping, validation that says linked with no approved link, unreconciled inventory, applicability conflict, PLM attribute conflict. Every reason is listed.
- An item can be Affected and still carry an open undetermined element (the IFU in S2); that element blocks release on its own.

## 5. Freshness — `freshness`, `reimport`
- Age = demo clock − `retrieved_at`, against `freshness_policy.max_age_days` for the record's source system. No policy for a source → stale (fail closed).
- A stale record with a market blocks only that market; records without a market block both.
- A re-import clears the block only if all five policy conditions hold: newer retrieved-at, newer revision, approved, in effect, within the age limit.

## 6. Rendering — `render`
- Labels are assembled only from approved records: attributes via the symbol map, content blocks with their approved translations, production sample fields, UDI master DIs.
- A template literal override takes precedence (that is how S3's hard-coded symbol survives the change).
- Every input record and revision used is recorded, including attributes reached through approved links, for the release-time re-check.

## 7. Deterministic checks — `evaluateChecks`, `runChecks`, `CHECKS`
Eleven configured rules (`requirement_library`), each with its own check:

| Check | Rule | What it verifies |
|---|---|---|
| CHK-STSYM | R-GL-01 | Every sterility symbol, symbol key and glossary entry carries the clause the symbol map gives for the current method (5.2.4 for gamma) |
| CHK-EU-METHOD | R-EU-01 | Sterile-barrier EU labels state the current method in every required language |
| CHK-AR-EU | R-EU-02 | EU REP (or EC REP within its transition date) with an address |
| CHK-MD-EU | R-EU-03 | MD symbol present (presence check) |
| CHK-DATE-EU / CHK-DATE-US | R-EU-04 / R-US-01 | Use-by date shows year and month (EU); YYYY-MM-DD (US) |
| CHK-LANG-EU | R-EU-05 | EN, DE, FR present from approved translation versions (presence check) |
| CHK-RX-US | R-US-02 | "Rx only" present where ATT-RX = yes |
| CHK-GLOSS-US | R-US-03 | Symbols-glossary reference present (presence check) |
| CHK-UDI | R-GL-02 | GS1 parse, GTIN check digit, DI matches the UDI master for the packaging level |
| Gate: regulatory clearance (S10) | RIM record per market | The market's single current RIM record must carry `change_status[<change order>] = "cleared"`. Pending, missing status or no record → blocked (fail closed). LabelLoop only reads RIM; clearance is recorded there by Regulatory Affairs |
| Segregation of duties | Engine | Data-owner approver ≠ reviewer who accepted the suggestion; RA/QA signer has no labeling-role action on the change; RA signer ≠ QA signer |
| CHK-ART-LAYOUT | R-GL-04 (internal quality rule) | On the current approved layout (`template_layouts`), every rendered element has a box; text, wrapped with Inter Regular metrics, fits its box (lines that would not print are quoted); boxes do not overlap or leave the label; text is at least the layout minimum (6 pt); the DataMatrix module size is at least the printer-spec minimum (0.25 mm, synthetic). No layout, or two current layouts → FAIL (fail closed). The layout revision is a checked input, so a layout change after checks triggers the release-time re-check (S9) |
| CHK-TRANS-CONSIST | R-GL-03 (internal quality rule) | Every multilingual text block carries the same numbers and units in every language, and the approved termbase equivalent of each safety/warning term found in the English text (German compounds accepted). English-only items, and items with no multilingual block, are Not applicable. No termbase → FAIL (fail closed) |

- Result is PASS, FAIL or NOT APPLICABLE with the reason (wrong item type, outside the demo packaging-level scope, not sterile barrier, attribute condition, no such element).
- A check that throws is a FAIL (fail closed). Nothing can override a FAIL except fixing the source and re-running.

## 8. T2 AI suggestion — `t2View`, `t2ReviewerDecision`, `t2DataOwnerApprove`
- Rules narrow the scope to inventoried elements not yet validated for the high-risk changed attribute; a rules-only keyword baseline is computed alongside.
- The suggestion is a recorded fixture (`live: false` in the engine). In the browser an on-device model ranks the candidates and reproduces it; the engine never loads a model and no rule reads a model score.
- `t2ReviewerDecision` accepts an optional model-run record (model id, SHA-256, position, scores). It is stored with the decision as evidence only when well formed and for the same element; decisions, links and outcomes never depend on it.
- Reviewer (labeling lead) accepts, or rejects with a mandatory reason. Acceptance changes nothing.
- Only the data owner, after an acceptance, can approve; that creates a versioned link and validation record, and impact is recomputed.
- AI cannot approve a link, declare unaffected, decide applicability, clear a check, make a UDI decision or release.

## 9. RA decisions — `raQuestions`, `recordRaDecision`
- If a changed attribute is a listed new-UDI-DI trigger, the question says a new UDI-DI is likely; otherwise, if a high-risk attribute changed, RA is asked whether a new DI or a database update is needed. The engine never concludes.
- Only the RA approver can record a decision; it needs a decision and a rationale and can create a reminder.

## 10. Human review — `reviewPack`, `acknowledge`, `recordSeededResult`
- Every affected element's before/after must be acknowledged by a labeling reviewer, **one difference at a time**: `acknowledge()` takes a single existing, unacknowledged difference ID. There is no bulk acknowledgement in the engine or the UI.
- Each acknowledgement stores the content the reviewer saw; if that content changes, the acknowledgement no longer counts.
- The seeded known-error label (S6) result, caught or missed, must be recorded. It is never releasable.

## 11. Simulated approval — `simulatedSign`
- Requires a check run and a complete review pack. RA and QA each sign; the approval is tied to the check run ID. A new run needs new signatures. Signatures are marked simulated everywhere.

## 12. Release gate — `gate`, `readiness`, `release`, `revisionDrift`
The gate for a market lists every open condition: intake not confirmed, rejected records, attribute conflicts, applicability conflicts, Cannot determine items and open undetermined elements, no check run, failed checks, **release-time re-check** (any input revision the last run used has changed), stale sources, open RA questions, **incomplete human review** (any unacknowledged label difference, or the seeded-label result not recorded), missing or outdated approvals. `release()` also checks human review independently before evaluating the gate, so it cannot release on an incomplete review even if called directly.

Display states (`readiness`):
- **BLOCKED** — any condition other than approval, or human review incomplete
- **READY FOR HUMAN APPROVAL** — only the two simulated signatures are missing
- **APPROVAL PENDING** — one of two given
- **RELEASE-READY** — no conditions
- **RELEASED** — QA released it; the gate was re-evaluated at that moment

## 13. Evidence — `manifest`
SHA-256 of every input collection (stable JSON), source records and revisions, rules and versions, impact, every check run, T2 status (`ran_live: false`, or `true` with the recorded model run when the reviewer decided with the on-device ranking available), RA decisions, seeded-label result, approval (marked simulated), gate results, releases and the full decision log, plus a SHA-256 of the manifest itself. Nothing is signed or chained.
