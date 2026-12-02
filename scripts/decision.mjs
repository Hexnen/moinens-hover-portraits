// The one place a token becomes "what this viewer may see" (core/visibility.mjs decide on record.mjs's record).
import { decide } from "./core/visibility.mjs";
import { recordOf } from "./record.mjs";
import { cfg } from "./settings.mjs";

/** The decision for a token for this viewer, or null when nothing may show. */
export function decisionFor(token) {
  const d = decide(recordOf(token), cfg().rules);
  return d.show ? d : null;
}
