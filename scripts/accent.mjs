// The frame accent (phase 3, family frame): the character's Talking Heads intro colour when it has one, else the picture's
// own telling colour from the shared colour library moinen-color (scripts/shared/color/, vendored byte-identical from
// Data/dev-shared/moinen-color: the same suggestHex that Talking Heads' and AI Gen's api.colors give, so the colour is the one
// they would pick, now without needing either module).
import { introColor } from "./th.mjs";
import { suggestHex } from "./shared/color/palette.mjs";

const SIDE = 160;           // the sampler bins at most ~40 000 pixels: a 160 px copy is plenty
const MAX = 256;
const sampled = new Map();  // src -> "#rrggbb" | "" (insertion order = age)

/** The picture's first suggested colour (cached per path). `el` = its decoded <img>. "" for a video or a cross-origin
 *  picture the canvas may not read. */
export function sampleColor(src, el) {
  if (sampled.has(src)) return sampled.get(src);
  if (!el || el.tagName !== "IMG" || !el.naturalWidth) return "";
  let hex = "";
  try {
    const k = Math.min(1, SIDE / Math.max(el.naturalWidth, el.naturalHeight));
    const w = Math.max(1, Math.round(el.naturalWidth * k)), h = Math.max(1, Math.round(el.naturalHeight * k));
    const cv = new OffscreenCanvas(w, h);
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(el, 0, 0, w, h);
    hex = suggestHex(ctx.getImageData(0, 0, w, h).data, w, h, { count: 1 })[0] ?? "";
  } catch { hex = ""; }
  sampled.set(src, hex);
  if (sampled.size > MAX) sampled.delete(sampled.keys().next().value);
  return hex;
}

/** Cached sample only (no work): the accent of a show-to-all packet sent before the picture decoded. */
export const peekSample = (src) => sampled.get(src) ?? "";

/** The accent of a token's picture: its intro colour, else the sampled one. `token` may be null (then only the sample). */
export function accentFor(token, src, el = null) {
  return (token ? introColor(token) : "") || (el ? sampleColor(src, el) : peekSample(src));
}
