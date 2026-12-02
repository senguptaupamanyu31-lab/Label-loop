# Architecture

```
                 ┌──────────────────────── Browser (static site) ─────────────────────────┐
 data/           │  React + TypeScript UI (app/src/pages, components)                      │
 synthetic  ───▶ │      │ calls named actions / reads derived results                      │
 bundle (JSON)   │      ▼                                                                  │
                 │  lib/store.tsx  ── one engine call per action, as the fictional role    │
                 │      │                                                                  │
                 │      ▼                                                                  │
                 │  engine/engine.js  ◀── the same file the Node test suites load          │
                 │   load + fail closed · applicability · completeness · impact ·          │
                 │   freshness · render · checks · T2 decisions · RA · review pack ·       │
                 │   simulated approval · release gate + re-check · evidence manifest      │
                 └─────────────────────────────────────────────────────────────────────────┘
```

## Principles followed
1. **UI separate from business logic.** Components never decide an outcome. They call `E.*` functions and render what comes back. The only UI-side helpers are display summaries (`lib/progress.ts`, `lib/store.derive`), and they read engine results.
2. **One rule engine, tested independently.** `app/src/engine/engine.js` has no UI or browser dependencies. Node loads the identical file for the unit tests and the acceptance run. The engine never loads the AI model: `app/src/lib/ai.ts` loads and verifies it in the browser and hands the engine vectors; `app/src/engine/embedder.mjs` (tokenizer and pooling) is shared with the Node model tests.
3. **Source records and fixtures kept apart.** Fixtures (`fixture_S2` … `fixture_S8`, `t2_illustrative_output`) are only read when a human triggers the matching action.
4. **User decisions separate from source records.** Decisions go to the engine state (log, T2, RA, acknowledgements, seeded result, approval, releases). Actions that create controlled records add a new revision and supersede the old one.
5. **Revisions preserved.** Every rendered proof records the record IDs and revisions it used; the release gate compares them with the current ones.
6. **Deterministic and reproducible.** Fixed demo clock (advancing two minutes per recorded action), seeded data, one-click reset.

## Deviation from the build brief
The brief preferred a Python FastAPI back end with SQLite. The team chose a static deployment so judges get one public link with no server to sleep or fail. The trade-off: logic runs in the browser rather than behind an API, and demo state is kept in the browser's local storage rather than SQLite. The engine boundary is the same one an API would expose, so a thin server wrapper could be added without touching the rules.

## Proposed production architecture (not built)
Read-only adapters to the manufacturer's validated systems, the same engine behind a service, an evidence store, and release recorded through the manufacturer's validated eQMS e-signature. None of this is claimed for the prototype.
