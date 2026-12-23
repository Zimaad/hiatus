import raw from "./example.json";
import { normaliseAnalysis } from "./normalise";

export const EXAMPLE_ID = "example";

/** An unedited scan, run on 22 December 2026. Shown on the landing page and openable without a server. */
export const exampleAnalysis = normaliseAnalysis(EXAMPLE_ID, { ...raw, createdAt: Date.UTC(2026, 11, 22) });
