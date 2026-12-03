// Shows ONE portrait (a hover or a "Show to all"): the decoded picture first (next frame), then the depth layer when ai-gen
// has a map for it, else the CSS tilt. Measures the time to the first frame. Used by hover.mjs and show-all.mjs.
// A picture that does not load falls back to the token art (owner 2026-12-02), shown whole; the frame accent is the
// character's TH intro colour or the sampled one (accent.mjs) unless the view brings its own ("Show to all").
import { cfg } from "./settings.mjs";
import * as overlay from "./overlay.mjs";
import * as images from "./images.mjs";
import * as depth from "./depth.mjs";
import { peekDepth, lookupDepth, depthMaps, libInfo } from "./aigen.mjs";
import { tokenBox } from "./screen.mjs";
import { pointer, onPointer } from "./pointer.mjs";
import { tiltFromToken, tiltCss } from "./core/motion.mjs";
import { reducedMotion } from "./constants.mjs";
import { accentFor } from "./accent.mjs";
import { preReason } from "./core/flat-reason.mjs";
import { noteFlat } from "./flat-reason.mjs";

const depthMapsReady = () => !!depthMaps();

let seq = 0;
let cur = null;              // {seq, key, kind, token, src, depthLive, shot}
let tiltRaf = 0;
export const timings = [];   // the last shows: {src, warm, how, firstFrameMs, depthMs, depthWhy}

/** The longest side of the depth picture texture: the box's longest side is at most maxPx (core/placement sizeFor), in
 *  device pixels with a little headroom. The same for a prefetch and a show, so the cached asset is found. */
const textureSide = () => Math.min(2048, Math.ceil(cfg().size.maxPx * (globalThis.devicePixelRatio || 1) * 1.25));

/** Pointer + the shown token's screen box, for the tilt. */
function target() {
  const t = cur?.token;
  if (!t || t.destroyed || !Number.isFinite(pointer.x)) return null;
  const box = tokenBox(t);
  return box ? { x: pointer.x, y: pointer.y, box } : null;
}

function cssTilt() {
  tiltRaf = 0;
  if (!cur || cur.depthLive) return overlay.tilt("none");
  const c = cfg();
  const tg = target();
  overlay.tilt(!tg || reducedMotion() || c.motion <= 0 ? "none" : tiltCss(tiltFromToken(tg.x, tg.y, tg.box), c.motion));
}

onPointer(() => {
  if (!cur) return;
  if (cur.depthLive) depth.kick();
  else if (!tiltRaf) tiltRaf = requestAnimationFrame(cssTilt);
});

/** Re-aim (and, "at the token", move with it) after the canvas or the token moved under the pointer. */
export function refresh() {
  if (!cur) return;
  if (cur.token && !cur.token.destroyed) overlay.follow(tokenBox(cur.token));
  if (cur.depthLive) depth.kick(); else cssTilt();
}

/**
 * Show. `view` = {key, kind: "hover"|"all"|"preview"|"api", src, fallback, crop, accent (undefined = work it out), name,
 * badges, token (placeable or null), depth (info or undefined), how, t0, frame}. Returns the show's sequence number.
 */
export async function show(view) {
  const my = ++seq;
  const t0 = view.t0 ?? performance.now();
  const warm = images.ready(view.src);
  const c = cfg();
  depth.stop();
  cur = { seq: my, key: view.key, kind: view.kind, token: view.token ?? null, src: view.src, depthLive: false, shot: null };
  let src = view.src, crop = view.crop ?? "full", fell = false, m = null;
  try { m = await images.mediaFor(src); } catch { m = null; }
  if (!m && view.fallback && my === seq) {
    try { m = await images.mediaFor(view.fallback); src = view.fallback; crop = "full"; fell = true; } catch { m = null; }
  }
  if (my !== seq) return my;
  if (!m) { cur = null; overlay.dismiss(); return my; }
  images.shown(src);
  cur.src = src;
  const accent = view.accent !== undefined ? view.accent : accentFor(view.token, src, m.el);
  const name = c.nameplate ? view.name : "", badges = view.badges ?? [], frame = view.frame ?? c.frame;
  cur.shot = { key: view.key, src, m, name, badges, frame, accent, crop };
  const rect = overlay.present({ m, name, badges, frame, position: c.position, size: c.size, crop, accent, token: view.token ? tokenBox(view.token) : null });
  const row = { src, kind: view.kind, how: view.how ?? "", warm, fallback: fell, firstFrameMs: null, depthMs: null, depthWhy: null };
  timings.unshift(row); timings.length = Math.min(timings.length, 20);
  requestAnimationFrame(() => { row.firstFrameMs = Math.round((performance.now() - t0) * 10) / 10; });
  cssTilt();
  // the depth layer (never for a video, motion 0, reduced motion or "depth off on this device"); a flat show says why
  // (row.depthWhy, flat-reason.mjs: a log line, a GM hint for a fault)
  const flat = (why, detail = "") => { if (my === seq) { row.depthWhy = why; noteFlat(src, why, detail); } return my; };
  const pre = preReason({ video: m.video, depthSetting: c.depth, motion: c.motion, reduced: reducedMotion() });
  if (pre) return flat(pre);
  const info = view.depth !== undefined && !fell ? view.depth : (peekDepth(src) ?? (await lookupDepth(src)));
  if (my !== seq) return my;
  if (!info) {
    if (!depthMapsReady()) return flat(libInfo().reason || "no-aigen");
    // the token art may have a map while the portrait (a different picture) has none: say so, never draw that map
    // over the portrait (owner 2026-12-02). A card that fell back to the token art looked up the token art itself above.
    const tokArt = !fell && view.fallback && view.fallback !== src ? await lookupDepth(view.fallback) : null;
    return flat("no-map", tokArt ? `the token art ${view.fallback} has a depth map; the card shows the portrait, which has none` : "");
  }
  const asset = await depth.prefetch({ ...info, image: info.image ?? src }, textureSide());
  if (my !== seq) return my;
  if (!asset) {
    const why = depth.whyNot(), li = libInfo();
    return why ? flat(why, `ai-gen ${li.aigen ?? "-"}, parallaxLib ${li.version ?? "-"}`) : flat("asset-failed", depth.lastLoadError());
  }
  row.depthWhy = "";
  // (async since 2026-12-03: the first hover waits for the renderer's shader to link in the background)
  const started = await depth.start({
    asset, host: overlay.mediaHost(), w: rect.layerW, h: rect.layerH, target, strength: c.motion,
    onFirst: () => { if (my === seq && cur) { cur.depthLive = true; overlay.tilt("none"); row.depthMs = Math.round(performance.now() - t0); } },
    onSlow: () => { if (my === seq && cur) { cur.depthLive = false; cssTilt(); flat(depth.whyNot() || "renderer:slow"); } }
  });
  if (my !== seq) return my;
  return started ? my : flat(depth.whyNot() || "renderer:nogl");
}

/** Hide whatever is shown (optionally only when `key` is the one shown); `cut` = at once, no fade (a pin took its place). */
export function hide(key = undefined, { cut = false } = {}) {
  if (!cur || (key !== undefined && cur.key !== key)) return false;
  seq++;
  cur = null;
  depth.stop();
  images.shown("");
  if (cut) overlay.cut(); else overlay.dismiss();
  return true;
}

export const current = () => (cur ? { key: cur.key, kind: cur.kind, src: cur.src, depthLive: cur.depthLive, crop: cur.shot?.crop ?? null, accent: cur.shot?.accent ?? null } : null);

/** What is on screen now, for a pinned copy (pins.mjs): {key, src, m, name, badges, frame, accent, crop}, or null. */
export const snapshot = () => (cur?.shot && overlay.showing() ? cur.shot : null);

/** Warm the depth asset of a picture ahead (hover delay running, a token near the pointer). */
export function prefetchDepth(src) {
  const c = cfg();
  if (!c.depth || c.motion <= 0 || reducedMotion() || images.isVideoPath(src)) return;
  const info = peekDepth(src);
  if (!info) return;
  depth.prefetch({ ...info, image: info.image ?? src }, textureSide()).catch(() => {});
}
