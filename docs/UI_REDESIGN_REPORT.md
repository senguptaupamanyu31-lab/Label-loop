# LabelLoop UI/UX redesign: report

Date: 1 Dec 2026. Scope: visual design and usability of the existing app. **No business rule, engine function, dataset, scenario, test or deployment step was changed.** `git diff` of `app/src/engine`, `data`, `tests`, `scripts` and `.github` is empty.

## 1. What the redesign drew on

Only public pages, help documentation and published design guidelines were read; none of the reference applications was used directly.

| Reference | Pattern taken | Where it appears |
|---|---|---|
| ServiceNow (published workspace guidelines) | Record header + related sections + main area + contextual side panel that pushes content aside rather than covering it | Page header "meta" strip; `SidePanel` on Impact and Verification |
| Veeva QualityDocs (help docs) | Process overview with tasks and who still has to act | Dashboard "Needs attention"; Review task queue grouped by role |
| Loftware (product pages) | Label preview next to a properties pane with version and workflow status | Label workspace |
| Siemens Teamcenter (product pages) | Where-used / dependency path; redlines | Impact path chips; before/after highlights |
| MasterControl (feature lists, reviews) | Task and blocker lists; avoid the complexity users report | Release blockers with owner, action and link |

## 2. Design system

- **Tokens** (`app/tailwind.config.cjs`): navy `#14243A` / `#101C2E`, blue `#315D8A`, background `#F5F7FA`, text `#172435`, border `#E2E8F0`; status success `#16835D`, warning `#B7791F`, danger `#C43D42`, info `#3676B8`, neutral `#718096`.
- **Changes from the proposed palette, for contrast:** warning text uses `#8A5A12` (5.9:1 on white) because `#B7791F` is 3.6:1. Secondary text is `#5F6E82`. Faint text is `#687689`.
- **Type:** Inter (latin subset, weights 400–700) self-hosted via `@fontsource/inter`, so there is no external font request. Numbers use tabular figures.
- **Status:** every status badge has an icon plus text; colour is never the only signal. Badge text always comes from the engine result.
- **Components:**
  - `ui.tsx`: Card, StatusBadge, Outcome/Check/ReadinessBadge, Button, Select, KV, Stat, Note, Empty, PageHead + Meta, JumpNav, Split + SidePanel, PanelSection.
  - `DataTable.tsx`: search, column sort, sticky header, own horizontal scroll, empty state.
  - `Blocker.tsx`, `Timeline.tsx`, and `lib/blockers.ts`. The blockers file is a display-only map from gate-condition type to owner, action and page.

### Tabs vs section bar
Pages that were going to get tabs (Intake, Evidence) instead get a sticky **section bar** that scrolls to each section. All content stays rendered, printable and readable by the existing tests. Hiding content in tabs would have broken checks that read visible page text, and the brief said to keep the tests.

## 3. Decisions taken (from the approval)
1. **Release blockers:**
   - The engine is unchanged.
   - Owner, action and page come from the condition `type`.
   - A labelling item is shown only where the engine's own condition text names it.
2. **No fake user profile.** The sidebar shows a "Demo identity" block naming the fictional role owners.
3. **Demo guide:** "Show me", "Do this step" / "Run next step", and the global Reset. There is no per-scenario reset, because none exists in the app.
4. **Fonts and colours:** the Inter dependency (about 100 KB of fonts) and the navy change to `#14243A` were both approved.

## 4. Feature classification

Key: **P** = existing and preserved (same engine call, same behaviour) · **V** = visually improved · **T** = covered by the automated browser test · **M** = checked manually by screenshot only · **L** = known limitation.

| Feature | Status |
|---|---|
| 9 routes (hash routing, GitHub Pages) | P V T |
| Grouped sidebar; icon rail at 1024–1279 px; slide-out menu below 1024 px; collapse toggle ≥1280 px | V M (new layout) |
| Header: CO chip, per-market readiness, demo clock (≥1536 px), Next step, Reset | P V T |
| Skip link, visible keyboard focus, Escape closes panels and the mobile menu | V M |
| Toasts (auto-dismiss; 4 visible on desktop, 2 on mobile) | P V T |
| Dashboard: record strip, readiness, 8 metric tiles, 10-stage progress, needs-attention list, blockers, impact bar and table, source health, activity timeline | P V T (text checks) |
| Intake: typed request → proposal → labeling-lead confirmation; structured confirm; change order; metadata; source checks with search, sort and "Only stale"; S4 re-import | P V T |
| Impact: outcome tiles act as filters; market and outcome filters; search and sort; dependency path as chips; side panel with 4 sections | P V T (panel text checked) |
| Label workspace: item × market select; current vs proposed proofs; properties pane; traceability; inputs used | P V T |
| Label comparison: data-level text comparison plus, since 2 Dec, a rendered-artwork pixel comparison (see TEST_REPORT); supplier artwork files are not compared | L (stated on the page) |
| Verification: run/re-run; S3 fix; "Action required" panel with expected/found; results table with search, sort, filters; requirement side panel; input-drift warning | P V T |
| Review: task queue by role; T2 accept/reject/owner-approve with three labelled stages; S5 steward; S7 RA (EU, US); differences acknowledged **one at a time** (no bulk control); S6 seeded label; simulated RA/QA signatures | P V T |
| Release: per-market readiness with stage bar; blockers with owner, action, link; release buttons; re-check; S4; S8 | P V T |
| Evidence: record strip; section bar; record; gates; impact, sources, hashes, rules and decision log (searchable); JSON and PDF exports | P V T |
| Hashes are SHA-256 of the inputs and the manifest; not signed or chained | L (stated on the page) |
| Demo guide: scenario table (cards on mobile) with status read from the walkthrough steps; walkthrough with progress bar; S8 toggle; Reset | P V T |
| Local persistence and reset | P T |
| Simulated signatures, illustrative AI, synthetic data labels | P (all wording kept) |

## 5. Verification actually performed

Run in this environment (headless Google Chrome via Playwright) after every page change and again at the end:

- **Engine unit tests:** 31/31 pass (`node tests/test_engine.js`).
- **Browser end-to-end:** 46/46 pass (`node tests/e2e.cjs`), at 1500×950. The test file was not modified.
- **Acceptance run vs the 55-row answer key:** *not run locally* in this session. It requires the D5 reviewer sign-off variable, which the session did not set. The engine it exercises is unchanged, and the GitHub workflow runs it on every push.
- **Responsive sweep:**
  - 9 pages × 7 widths (1440, 1366, 1280, 1024, 768, 390, 375 px) part-way through the walkthrough: no horizontal page overflow at any of the 63 combinations.
  - The same check at the end of the walkthrough at 1440 and 375 px: 18/18 with no overflow.
  - Screenshots were inspected for a sample of widths, not all 63.
- **Accessibility:**
  - axe-core 4 (WCAG 2 A and AA rules), run at 1440 and 375 px on all 9 pages part-way through the walkthrough: 0 violations after fixes.
  - Automated rules catch only part of WCAG. No screen-reader testing was done.
- **Not tested:** Safari, Firefox, real mobile devices, high-zoom and print layouts.

## 6. Known limitations
- The label proofs are LabelLoop's own rendering of approved data on synthetic layouts, not supplier artwork files.
- The section bar replaces tabs, so long pages still scroll.
- Readiness stage labels truncate at narrow widths; the full label shows on hover and is in the badge.
- The main JS bundle is about 940 KB (PDF export libraries); unchanged by this work.
