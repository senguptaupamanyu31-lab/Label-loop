# LabelLoop: evidence-gated label change for medical devices

**Team Alphas · Tata Elxsi TELIPORT Season 4 · Case Study 4 · Round 2 prototype**

> **AI proposes. Deterministic checks verify. Humans release.**
>
> Synthetic data · fictional company (LL Demo Medical Inc.) · AI output illustrative · signatures simulated · not a validated regulatory system.

LabelLoop is a change-assurance layer that sits between a manufacturer's existing systems (PLM, ERP, RIM, eQMS, labeling, UDI) and label release. It traces a product change to every affected label, rebuilds the proposed labels from approved content, verifies them with deterministic checks, routes decisions to the right humans, and gates release per market with an evidence record. It never edits a system of record.

This prototype runs the full change-to-release workflow for one change, **CO-1042: sterilisation moves from ethylene oxide to gamma irradiation**, on a synthetic dataset with eight planted scenarios (S1–S8).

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
node tests/test_engine.js                         # engine unit tests (20)
D5_SIGNED_OFF="<reviewer>" node tests/acceptance.js   # 55-row answer key
# browser end-to-end (needs Playwright; app served by `npm run preview`):
npm install -g playwright && npx playwright install chromium
node tests/e2e.cjs
```

## Deploy (GitHub Pages)
Push to `main`. The workflow in `.github/workflows/pages.yml` runs the unit tests and the acceptance run, builds the app and publishes `app/dist`. In the repository, set **Settings → Pages → Source: GitHub Actions** once. The app uses hash routing and relative paths, so it works from any Pages sub-path.

## Pages
1. **Dashboard** — active change, outcome counts, readiness per market, ten-stage progress, blockers, source health, activity.
2. **Change intake** — CO-1042 with its metadata, attribute revisions, and source-data freshness checks.
3. **Impact analysis** — applicability then Affected / Unaffected with proof / Cannot determine for every item × market, with dependency paths and supporting records.
4. **Label workspace** — current vs proposed label, assembled from approved blocks and translations, with source traceability.
5. **Verification centre** — run the ten configured deterministic checks; expected vs found; apply the S3 template fix.
6. **Review & approval** — T2 suggestion (reviewer + data owner), S5 steward update, RA UDI decisions, label differences, seeded label, simulated RA/QA approval.
7. **Release readiness** — per-market gate (BLOCKED / READY FOR HUMAN APPROVAL / APPROVAL PENDING / RELEASE-READY / RELEASED), release-time re-check, S4 and S8.
8. **Evidence pack** — the engine's evidence manifest; download as JSON or PDF.

Plus a **Demo guide** with the step-by-step walkthrough, the eight scenarios and a reset. See `docs/DEMO_SCRIPT.md` for the five-minute script.

## Repository
```
app/                 React + TypeScript + Vite + Tailwind front end
  src/engine/engine.js   the rule engine (all business logic; also loaded by the Node tests)
  src/lib/               store (state, named actions), demo steps, display helpers, PDF export
  src/pages/             the eight pages + demo guide
data/                LabelLoop_synthetic_data_bundle.json + data/source/*.json
scripts/             build_data.py, build_rules.py (generate the data), check_data.py (integrity)
tests/               unit tests, acceptance run + answer key + report, browser e2e + results
docs/                audit, data dictionary, architecture, business rules, test report, demo script
```

## Status

**Implemented**
- All eight pages and all eight scenarios, every button wired to an engine function.
- Applicability, completeness, three-outcome impact with reasons, fail-closed metadata, freshness with market scope and re-import rules.
- Label assembly from approved blocks and EN/DE/FR translations; before/after comparison.
- Ten deterministic checks from the requirement library, including UDI GTIN check digit and DI match.
- T2 flow with reviewer acceptance and data-owner approval; RA question/decision; review pack; seeded label; simulated RA/QA approval tied to a check run.
- Per-market release gate with release-time revision re-check; release.
- Evidence manifest with SHA-256 input and manifest hashes; JSON and PDF download.
- Deterministic demo clock, persistence in the browser, one-click reset.

**Partially implemented**
- Check vocabulary: checks return PASS, FAIL or NOT APPLICABLE. BLOCKED and NEEDS REVIEW are not produced by any configured check; NEEDS REVIEW is used for the seeded human-review label only.
- Content owner per element is not in the source data, so it is shown as not recorded; link approvers are shown.
- Change-order selection lists the one change order in the synthetic PLM data.

**Not implemented (by design or out of scope)**
- A live AI model (the T2 output is precomputed and labelled illustrative); any AI accuracy figure.
- Integrations with real PLM/ERP/RIM/eQMS/labeling/UDI systems (adapters are simulated over the synthetic files).
- Validated e-signatures, signed or chained evidence, user accounts.
- Printing, line clearance or any physical factory control.
- Label-content rules for the shipper (demo rule subset covers pouch, carton and IFU; the shipper gets the UDI check).

**Deviation from the build brief:** the brief preferred a Python FastAPI back end. The team chose a static deployment (one public link, no server) with all logic in the shared engine module. See `docs/ARCHITECTURE.md`.

## Evidence of testing
See `docs/TEST_REPORT.md`: 20/20 unit tests, 55/55 answer-key rows (48 automatic + 7 by hand), 35/35 browser checks, all run on 30 Nov 2026. These show the mechanism on synthetic data; they are not validation and not real-world accuracy.
