# LabelLoop: evidence-gated label change for medical devices

**Team Alphas · Tata Elxsi TELIPORT Season 4 · Case Study 4 · Round 2 prototype**

> **AI proposes. Deterministic checks verify. Humans release.**
>
> Synthetic data · fictional company (LL Demo Medical Inc.) · one on-device AI model that only suggests · signatures simulated · not a validated regulatory system.

LabelLoop is a change-assurance layer that sits between a manufacturer's existing systems (PLM, ERP, RIM, eQMS, labeling, UDI) and label release. It traces a product change to every affected label, rebuilds the proposed labels from approved content, verifies them with deterministic checks, routes decisions to the right humans, and gates release per market with an evidence record. It never edits a system of record.

This prototype runs the full change-to-release workflow for one change, **CO-1042: sterilisation moves from ethylene oxide to gamma irradiation**, on a synthetic dataset with eight planted scenarios (S1–S8), plus S9 (an artwork-only layout change, optional) and S10 (the change is not yet cleared by regulators, so release is blocked).

## Run it

Requirements: Node.js 20 or newer.

```bash
cd app
npm install
npm run dev          # http://localhost:5173
# or a production build:
npm run build && npm run preview   # http://localhost:4173
```

Tests (from the repository root):

```bash
node tests/test_engine.js                         # engine unit tests (43)
node tests/test_artwork.js                        # artwork unit tests (11; needs `npm ci` in app/)
node tests/test_ai.mjs                            # on-device model tests (7; real model, no network; also run by `npm run build`)
D5_SIGNED_OFF="<reviewer>" node tests/acceptance.js   # 55-row answer key
# browser end-to-end (needs Playwright; app served by `npm run preview`):
npm install -g playwright && npx playwright install chromium
node tests/e2e.cjs && node tests/e2e_artwork.cjs && node tests/e2e_ai.cjs
```

## Deploy (GitHub Pages)
Push to `main`. The workflow in `.github/workflows/pages.yml` runs the unit tests and the acceptance run, builds the app and publishes `app/dist`. In the repository, set **Settings → Pages → Source: GitHub Actions** once. The app uses hash routing and relative paths, so it works from any Pages sub-path.

## Pages
1. **Dashboard** — active change, outcome counts, readiness per market, ten-stage progress, blockers, source health, activity.
2. **Change intake** — type the change in plain language (rules-based parse into a proposed structured change, matched to a released PLM change order, confirmed by the labeling lead) or confirm the structured change order; metadata, attribute revisions and source-data freshness checks.
3. **Impact analysis** — applicability then Affected / Unaffected with proof / Cannot determine for every item × market, with dependency paths and supporting records.
4. **Label workspace** — current vs proposed label, assembled from approved blocks and translations, with source traceability.
5. **Verification centre** — run the eleven configured deterministic checks (including EN/DE/FR translation consistency); expected vs found; apply the S3 template fix.
6. **Review & approval** — T2 suggestion (reviewer + data owner), S5 steward update, RA UDI decisions, label differences acknowledged one at a time (no "approve all"), seeded label, simulated RA/QA approval.
7. **Release readiness** — per-market gate (BLOCKED / READY FOR HUMAN APPROVAL / APPROVAL PENDING / RELEASE-READY / RELEASED), release-time re-check, S4 and S8.
8. **Evidence pack** — the engine's evidence manifest; download as JSON or PDF.

Plus a **Demo guide** with the step-by-step walkthrough, the ten scenarios and a reset. See `docs/DEMO_SCRIPT.md` for the five-minute script.

## Repository
```
app/                 React + TypeScript + Vite + Tailwind front end
  src/engine/engine.js   the rule engine (all business logic; also loaded by the Node tests)
  src/lib/               store (state, named actions), demo steps, display helpers, PDF export
  src/pages/             the eight pages + demo guide
data/                LabelLoop_synthetic_data_bundle.json + data/source/*.json
scripts/             build_data.py, build_rules.py (generate the data), check_data.py (integrity)
tests/               unit tests, acceptance run + answer key + report, browser e2e + results
docs/                audit, data dictionary, architecture, business rules, test report, demo script, UI redesign report
```

## Status

**Implemented**
- All pages and all ten scenarios, every button wired to an engine function.
- Applicability, completeness, three-outcome impact with reasons, fail-closed metadata, freshness with market scope and re-import rules.
- Label assembly from approved blocks and EN/DE/FR translations; before/after comparison.
- Twelve deterministic checks from the requirement library, including UDI GTIN check digit and DI match, and translation consistency (numbers, units and approved termbase terms across EN/DE/FR).
- Typed change request: rules-based parse over an approved vocabulary into a proposed structured change; must match a released PLM change order; only the labeling lead confirms; the engine re-parses on confirmation.
- Artwork comparison: each proof is drawn on its approved layout (label size, box positions, Inter font, GS1 DataMatrix drawn with bwip-js) and compared pixel by pixel with the approved artwork, with changed regions attributed to layout boxes and an element-level list (text changed, moved, resized, rewrapped). A deterministic layout check (CHK-ART-LAYOUT, R-GL-04) fails on text that would not print, overlaps, out-of-bounds boxes, text below the minimum size and DataMatrix modules below the minimum; S9 shows it catching truncation the data comparison cannot see.
- Regulatory clearance gate (S10): each market's RIM record must show the change as cleared before that market can release; anything else blocks (fail closed).
- Segregation of duties, enforced in the engine: the reviewer who accepts a suggested link cannot approve it as data owner; nobody who acted in a labeling role on the change can sign as RA or QA; RA and QA must be different people.
- On-device AI model (3 Dec 2026): the T2 candidate ranker runs a real neural language model, `all-MiniLM-L6-v2` (sentence embeddings, about 22.6 million parameters, 23 MB, Apache-2.0), inside the browser tab with ONNX Runtime Web. The model file is served by the site, checked against a pinned SHA-256 before use and refused if it differs; no text leaves the device and there is no API key. It scores unlinked label elements by meaning, next to the earlier TF-IDF lexical baseline; the two ranks are combined by reciprocal rank fusion. It only orders elements for a person and changes no outcome. The explanation on the card (closest linked text, overlapping word) is computed from the scores, not written by a model. If the model cannot load, the app falls back to the baseline and says so. Details, measurements and limits: `docs/AI_MODEL.md`.
- "Try the model" (Review page): type a change in your own words and the model lists the closest label elements by meaning (for example "can it be used twice" finds "For single use only. Do not reuse."). Read-only.
- The reviewer's decision record stores what the model showed (model id, SHA-256, position, scores), and the evidence manifest reports it.
- Replay of 21 synthetic change orders (Demo guide → Run replay; planned in Round 1): six attributes, 6 clean orders and 15 with one seeded defect. Result: 0 false alarms on clean orders, 13 of 15 seeded defects blocked; the 2 misses are free-text dependencies whose mapping data is wrong or missing (residual risks R2 and R3). The first run exposed two engine gaps, now fixed: an unreconciled inventory on an affected item, and an element bound to the changed attribute with no approved link.
- Ranker evaluation (Review page): leave-one-link-out on the synthetic data, computed live in the browser and pinned in `tests/test_ai.mjs`. Hidden element ranked first, with hints from other labels: neural model 49 of 55, lexical baseline 41 of 55, combined 48 of 55. From the attribute name and value alone: 36, 34 and 36 of 59. Synthetic labels share wording, so this is not real-world accuracy.
- Replay, ranker measurement: in the 5 replay cases that hide a dependency link, the ranker puts the hidden element first in 4. Of the 2 cases the rules miss, it puts one first of 60 (CO-R20) and the other 13th of 67 (CO-R21, a dependency the wording does not express). Measured only; the ranker never blocks.
- Individual acknowledgement: one difference at a time, bound to the content the reviewer saw; release blocked if any difference is unacknowledged or changed since acknowledgement.
- T2 flow with reviewer acceptance and data-owner approval; RA question/decision; review pack; seeded label; simulated RA/QA approval tied to a check run.
- Per-market release gate with release-time revision re-check; release.
- Evidence manifest with SHA-256 input and manifest hashes; JSON and PDF download.
- Deterministic demo clock, persistence in the browser, one-click reset.

**Partially implemented**
- Check vocabulary: checks return PASS, FAIL or NOT APPLICABLE. BLOCKED and NEEDS REVIEW are not produced by any configured check; NEEDS REVIEW is used for the seeded human-review label only.
- Content owner per element is not in the source data, so it is shown as not recorded; link approvers are shown.
- Change-order selection lists the one change order in the synthetic PLM data.

**Not implemented (by design or out of scope)**
- Generative AI: no model writes text. The one AI model ranks candidates; it does not draft label wording, summarise or decide. Typed requests use a rules-based parser rather than an AI parse. The T2 suggestion itself is a recorded fixture that the live model reproduces; if the model cannot load it is shown as recorded and illustrative. No real-world accuracy figure is claimed.
- Comparing supplier or printer artwork files (the comparison runs on LabelLoop's own rendered proofs), and scanning or grading printed barcode images: not built, see `docs/SCOPE_ROUND1_VS_BUILT.md`.
- Integrations with real PLM/ERP/RIM/eQMS/labeling/UDI systems (adapters are simulated over the synthetic files).
- Validated e-signatures, signed or chained evidence, user accounts.
- Printing, line clearance or any physical factory control.
- Label-content rules for the shipper (demo rule subset covers pouch, carton and IFU; the shipper gets the UDI check).

**Deviation from the build brief:** the brief preferred a Python FastAPI back end. The team chose a static deployment (one public link, no server) with all logic in the shared engine module. See `docs/ARCHITECTURE.md`.

## Evidence of testing
See `docs/TEST_REPORT.md`: 43/43 engine unit tests + 11/11 artwork unit tests + 7/7 on-device model tests, 49/49 + 20/20 + 35/35 browser checks (run 3 Dec 2026); 55/55 answer-key rows (48 automatic + 7 by hand) last run on 1 Dec 2026, before the artwork check was added; the GitHub workflow re-runs it on every push. Round 1 scope vs what is built: `docs/SCOPE_ROUND1_VS_BUILT.md`. UI redesign (design system, responsive and accessibility checks): `docs/UI_REDESIGN_REPORT.md`. These show the mechanism on synthetic data; they are not validation and not real-world accuracy.
