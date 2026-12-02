// The frame accent (phase 3, family frame): the character's Talking Heads intro colour when it has one, else the picture's
// own telling colour from the intro window's colour sampler (color-sample.mjs), reached through a public API: Talking
// Heads' api.colors, else Moinen's AI Gen's api.colors (ai-gen carries TH's sampler byte-identical; no copy here). Neither
// module = "" (the CSS default accent).
import { thApi, introColor } from "./th.mjs";
import { api as aigenApi } from "./aigen.mjs";

const SIDE = 160;           // the sampler bins at most ~40 000 pixels: a 160 px copy is plenty
const MAX = 256;
const sampled = new Map();  // src -> "#rrggbb" | "" (insertion order = age)

/** {suggest(rgba, w, h, {count})} of TH or ai-gen, or null. */
export function colorSampler() {
  const ok = (c) => (c && Number(c.version) >= 1 && typeof c.suggest === "function" ? c : null);
  return ok(thApi()?.colors) ?? ok(aigenApi()?.colors);
}

/** The picture's first suggested colour (cached per path). `el` = its decoded <img>. "" for a video, a cross-origin
 *  picture the canvas may not read, or no sampler. */
export function sampleColor(src, el) {
  if (sampled.has(src)) return sampled.get(src);
  const S = colorSampler();
  if (!S || !el || el.tagName !== "IMG" || !el.naturalWidth) return "";
  let hex = "";
  try {
    const k = Math.min(1, SIDE / Math.max(el.naturalWidth, el.naturalHeight));
    const w = Math.max(1, Math.round(el.naturalWidth * k)), h = Math.max(1, Math.round(el.naturalHeight * k));
    const cv = new OffscreenCanvas(w, h);
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(el, 0, 0, w, h);
    hex = S.suggest(ctx.getImageData(0, 0, w, h).data, w, h, { count: 1 })[0] ?? "";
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
