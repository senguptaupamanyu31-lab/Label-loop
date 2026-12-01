# Test report

All results below came from runs on 1 Dec 2026 (after the release-gate fix and the Round 1 scope additions) against the code in this repository. Nothing is reported as passing that was not run.

| Suite | Command | Result |
|---|---|---|
| Engine unit tests (mini data set; the new translation and typed-request tests use copies of the demo bundle) | `node tests/test_engine.js` | **31 passed, 0 failed** |
| Acceptance run vs the 55-row answer key (demo data) | `D5_SIGNED_OFF=<name> node tests/acceptance.js` | **48 MATCH (automatic) + 7 compared by hand**; report in `tests/acceptance_report.csv` |
| Browser end-to-end on the built app (Chrome, Playwright) | `npm run build && npm run preview` then `node tests/e2e.cjs` | **46 passed, 0 failed**, no page or console errors; raw results in `tests/e2e_results.json` |
| Artwork unit tests (demo bundle; bwip-js from `app/node_modules`) | `node tests/test_artwork.js` | **11 passed, 0 failed** (2 Dec 2026) |
| Artwork browser test | `node tests/e2e_artwork.cjs` (app served on :4173) | **17 passed, 0 failed**, no page or console errors (2 Dec 2026) |

Acceptance note (2 Dec 2026): the artwork check (R-GL-04) was added after the last acceptance run. The run was not repeated in the build session because it needs the reviewer sign-off variable; the GitHub workflow runs it on every push. By construction it cannot change a verdict: rows look up named checks and impact outcomes, CHK-ART-LAYOUT passes on all 9 main-path pairs, and the S1–S8 results are unchanged (unit test "main path").

The 7 hand-compared rows are AK-47, 48 (release eligibility), 49 (freshness re-import), 50 (RA decision state), 51 (seeded label), 52 (release re-check) and 53 (evidence manifest). They describe multi-step behaviour that the end-to-end test also exercises.

## Scenario-by-scenario verification (end-to-end test)

| Case | Input (synthetic) | Expected | Actual in the app | Pass | Source IDs |
|---|---|---|---|---|---|
| S1 | CO-1042, ATT-STMETHOD ethylene_oxide → gamma_irradiation | Affected items with dependency paths; non-applicable pairs labelled | 7 Affected pairs with paths (e.g. ATT-STMETHOD > PEU-STSYM + PEU-STTXT > LBL-POUCH-EU > PKG-POUCH > LL-100-C10/LL-100-S50 > EU); 5 Not applicable with rule; drawer shows LNK-005 approved by D. Kapoor | ✓ | CO-1042, LNK-005, LNK-007 |
| S2 | IFU-RESIDUE has no validated mapping to ATT-STMETHOD; T2 output precomputed | Cannot determine; suggestion not a link until reviewer + data owner | Open element shown on IFU; engine refused owner approval before acceptance; after acceptance still open; after owner approval linked and recomputed | ✓ | t2_illustrative_output, LNK-NEW-001 |
| S3 | TPL-CARTON-US rev 4 literal symbol 5.2.3 | CHK-STSYM FAIL expected 5.2.4 found 5.2.3; fix rev 5, re-run passes | RUN-1: FAIL "Expected 5.2.4 found 5.2.3 on CUS-STSYM (hard-coded in template)"; after rev 5 and RUN-2: zero FAIL | ✓ | TPL-CARTON-US, R-GL-01 |
| S4 | RIM-EU-LL100 rev R2 retrieved 2026-10-15, policy 30 d | EU blocked; valid re-import clears | Stale "47 days old; policy 30 days" blocks EU; R3 re-import accepted; 0 stale | ✓ | RIM-EU-LL100 |
| S5 | TPL-SHIPPER renders SHP-KEEPDRY; inventory rev 1 omits it | Cannot determine; after inventory rev 2 + VAL record, Unaffected with proof | Both markets Cannot determine with both reasons; after steward update both Unaffected with proof | ✓ | INV-LBL-SHIPPER, VAL/SHP-KEEPDRY/ATT-STMETHOD |
| S6 | Seeded US pouch label "LL-100 Cathter Kit" | Shown as NEEDS REVIEW for a human; no automated check claims it | Shown with NEEDS REVIEW; reviewer records caught/missed; release blocked until recorded | ✓ | SEED-TEST-01 |
| S7 | High-risk attribute changed | Question to RA per market; app never decides | Both questions open until RA records decision from the fixture | ✓ | R-UDI-EU, R-UDI-US |
| S9 | LAY-POUCH-EU rev 2: statement box narrowed to 44 mm, checked by the agency against the EO wording | Data comparison sees nothing; artwork check fails on the gamma wording; corrected layout clears | Unit: drift "LAY-POUCH-EU: checked rev 1, current 2"; re-run FAIL "PEU-STTXT: text needs 5 lines (16.02 mm), box holds 3 (11.6 mm); would not print: 'Gammabestrahlung. FR: Stérilisé par irradiation gamma.'"; same layout with EO wording has no issue; no other check changes; EU blocked, US not; rev 3 + re-run + re-approval → RELEASE-READY → released. Browser: same, plus pixel diff and overlay | ✓ | LAY-POUCH-EU, R-GL-04 |
| S8 | ATT-STORAGE rev C → D after RUN-2 and approvals | Release-time re-check blocks; re-run + re-approval clears | Both markets BLOCKED listing "LL-100/ATT-STORAGE: checked rev C, current D" for 6 items; after RUN-3 and new signatures RELEASE-READY, then RELEASED | ✓ | LL-100/ATT-STORAGE |

Release-gate fix (1 Dec 2026): `release()` and `gate()` now enforce completed human review themselves, not only at signing. Three new unit tests call `E.release()` directly with every other gate condition clear: one unacknowledged label difference → rejected; seeded-label result missing → rejected; role, both signatures and latest-run binding still enforced. The two rejection tests **fail on the previous engine** (it released), and pass now. The end-to-end test does the same against the deployed bundle in the browser: it removes one acknowledgement, then the seeded result, from an otherwise RELEASE-READY state; both times the engine rejects release, the page shows BLOCKED with a human-review condition and the release button is disabled; restoring the state returns RELEASE-READY.

Round 1 scope additions (1 Dec 2026):
- **Individual acknowledgement**: a unit test rejects a list of IDs, an unknown ID, a non-reviewer and a repeat, and shows an acknowledgement stops counting when the content changes. Browser test: there is no "Acknowledge all" control, and 12 differences took exactly 12 individual acknowledgements.
- **Translation consistency (R-GL-03)**: passes on all approved demo translations (EU pouch, IFU in EU and US); English-only items are Not applicable. Unit tests on deliberately broken copies: FR storage text 25 °C vs EN 30 °C → FAIL naming IFU-STORAGE/FR; DE "Nicht wiederverwenden" removed → FAIL naming T-NOREUSE; termbase unapproved → FAIL (fail closed). The first demo run exposed a false positive on a German compound word; it was fixed before release.
- **Typed change request**: unit tests cover three phrasings that match CO-1042, a reversed request and an unrelated one (no match), a partial one (needs clarification), and wrong-role confirmation (rejected). Browser test: a reversed request leaves Confirm disabled; the example request proposes ATT-STMETHOD ethylene_oxide → gamma_irradiation matching CO-1042; proposing records nothing; the labeling lead's confirmation starts intake and both actions appear in the evidence log.

Other behaviour checked by the end-to-end test: engine refuses a signature before checks run; release buttons disabled while blocked; readiness moves BLOCKED → READY FOR HUMAN APPROVAL → APPROVAL PENDING → RELEASE-READY → RELEASED; JSON export has both gates RELEASED, `t2.ran_live = false` and approvals marked simulated; PDF export is a valid PDF; state persists across reload; reset returns to the initial state.

## What these tests do not show
They show the mechanism works on one synthetic product family. They do not measure real-world accuracy, they are not software validation for any intended use, and the AI component was not run.
