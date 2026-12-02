// A portrait shown without its depth layer says why (core/flat-reason.mjs codes): one console line per picture and
// reason, and for a FAULT (the map exists or may, and we could not draw it) one GM-only notification per kind per page.
import { log } from "./constants.mjs";
import { classify, family } from "./core/flat-reason.mjs";

const logged = new Set();
const hinted = new Set();
export const recent = [];   // the last flat shows: {src, reason, at}

/** Record why `src` shows flat. `detail` = extra text for the log (ai-gen / library versions, the load error). */
export function noteFlat(src, reason, detail = "") {
  const kind = classify(reason);
  if (kind === "ok" || kind === "choice") return kind;
  recent.unshift({ src, reason, at: Date.now() }); recent.length = Math.min(recent.length, 20);
  const k = `${src}|${reason}`;
  if (!logged.has(k)) { logged.add(k); log(`no depth layer for ${src}: ${reason}${detail ? ` (${detail})` : ""}`); }
  if (kind === "fault" && game.user?.isGM && !hinted.has(family(reason))) {
    hinted.add(family(reason));
    const msg = game.i18n.format("MHP.Depth.Flat", { reason: `${reason}${detail ? ` (${detail})` : ""}` });
    ui.notifications?.warn(msg, { console: false });
  }
  return kind;
}

export const flatStatus = () => ({ recent: recent.map((r) => ({ ...r })), hinted: [...hinted] });
