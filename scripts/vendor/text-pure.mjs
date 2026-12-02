// COPY of moinens-talking-heads/scripts/text-pure.mjs (text and path cleaning (identity-pure.mjs imports it)), kept byte-identical below the marker line so this module works without
// moinens-talking-heads. Do not edit here: change it in moinens-talking-heads and run node dev/vendor.mjs (dev/test-vendor.mjs fails while the
// source sits next to this module and the two differ).
// ---- copy below ----
// Text and path cleaning of Talking Heads as ONE standalone pure file (no imports, no Foundry). Moved here from state.mjs
// (2026-12-02) so identity-pure.mjs can stay standalone and other modules can carry both byte-identical (Moinen's Hover
// Portraits vendors them with a drift test). state.mjs re-exports both; LIMITS.path (constants.mjs) is PATH_MAX.

/** Longest image path a stored entry keeps. */
export const PATH_MAX = 400;

/** Trimmed string capped at `max`, or "" for anything that is not a string. */
export function cleanText(v, max) {
  if (typeof v !== "string") return "";
  return v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
}

/**
 * A usable image path: Data-relative ("worlds/x/a.webp", "modules/..."), or an http(s) URL. Everything with another
 * scheme (data:, blob:, javascript:, file:) is refused. "" when refused.
 */
export function cleanPath(v, max = PATH_MAX) {
  const s = cleanText(v, max);
  if (!s) return "";
  const m = /^([a-z][a-z0-9+.-]*):/i.exec(s);
  if (m && !/^https?$/i.test(m[1])) return "";
  if (/[<>"'`]/.test(s)) return "";
  return s;
}
