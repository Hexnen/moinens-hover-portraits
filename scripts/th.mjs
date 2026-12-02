// Moinen's Talking Heads, reached only through its public API (apiVersion >= 3: api.stage.has / highlight / clear,
// api.intro.colorsOf, api.colors). Optional: without it (or an older one) every call answers "no" / "".
// Phase 3 (owner 2026-12-02): a character already standing on the TH stage gets no hover; its bust's outline is softly lit
// instead. Its intro colour is the frame accent.
export const TH_ID = "moinens-talking-heads";
export const TH_API_MIN = 3;

/** The TH api when active and new enough, else null. */
export function thApi() {
  const m = game.modules.get(TH_ID);
  const a = m?.active ? m.api : null;
  return a && Number(a.apiVersion) >= TH_API_MIN ? a : null;
}

const safe = (fn, fallback) => { try { return fn(); } catch (e) { console.warn(`moinens-hover-portraits | Talking Heads api`, e); return fallback; } };

/** Does the token's character stand on the TH stage, visible on this screen? */
export const onStage = (token) => safe(() => !!thApi()?.stage?.has(token), false);

/** Light / unlight the outline of the token's bust on this screen. @returns {boolean} lit */
export const highlight = (token, on, color = "") => safe(() => !!thApi()?.stage?.highlight(token, on, { color }), false);

/** Every outline this module lit, off. */
export const clearHighlight = () => safe(() => thApi()?.stage?.clear(), undefined);

/** The character's intro primary colour "#rrggbb" (a masked character: only its token's own), or "". */
export const introColor = (token) => safe(() => thApi()?.intro?.colorsOf?.(token)?.color || "", "");
