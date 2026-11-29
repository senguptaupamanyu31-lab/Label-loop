// Thin typed bridge to the LabelLoop engine. All business rules live in engine/engine.js
// (shared with the Node test suites). Nothing in the UI decides an outcome.
import "../engine/engine.js";
import bundleJson from "../../../data/LabelLoop_synthetic_data_bundle.json";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Any = any;
export const E: Any = (globalThis as Any).LabelLoop;
export const BUNDLE: Any = bundleJson;
export const MARKETS: string[] = BUNDLE.demo_config.markets;
