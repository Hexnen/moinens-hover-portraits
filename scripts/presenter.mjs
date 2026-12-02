// Shows ONE portrait (a hover or a "Show to all"): the decoded picture first (next frame), then the depth layer when ai-gen
// has a map for it, else the CSS tilt. Measures the time to the first frame. Used by hover.mjs and show-all.mjs.
import { cfg } from "./settings.mjs";
import * as overlay from "./overlay.mjs";
import * as images from "./images.mjs";
import * as depth from "./depth.mjs";
import { peekDepth, lookupDepth } from "./aigen.mjs";
import { tokenBox } from "./screen.mjs";
import { pointer, onPointer } from "./pointer.mjs";
import { tiltFromToken, tiltCss } from "./core/motion.mjs";
import { reducedMotion } from "./constants.mjs";

let seq = 0;
let cur = null;              // {seq, key, kind, token, src, depthLive}
let tiltRaf = 0;
export const timings = [];   // the last shows: {src, warm, how, firstFrameMs, depthMs}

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

/** Re-aim after the canvas moved under the pointer (pan / zoom). */
export function refresh() { if (cur) { if (cur.depthLive) depth.kick(); else cssTilt(); } }

/**
 * Show. `view` = {key, kind: "hover"|"all", src, name, badges, token (placeable or null), depth (info or undefined),
 * how, t0}. Returns the show's sequence number.
 */
export async function show(view) {
  const my = ++seq;
  const t0 = view.t0 ?? performance.now();
  const warm = images.ready(view.src);
  const c = cfg();
  depth.stop();
  cur = { seq: my, key: view.key, kind: view.kind, token: view.token ?? null, src: view.src, depthLive: false };
  let m;
  try { m = await images.mediaFor(view.src); } catch { m = null; }
  if (my !== seq) return my;
  if (!m) { cur = null; overlay.dismiss(); return my; }
  images.shown(view.src);
  const rect = overlay.present({
    m, name: c.nameplate ? view.name : "", badges: view.badges ?? [], frame: view.frame ?? c.frame, position: c.position, size: c.size,
    token: view.token ? tokenBox(view.token) : null
  });
  const row = { src: view.src, kind: view.kind, how: view.how ?? "", warm, firstFrameMs: null, depthMs: null };
  timings.unshift(row); timings.length = Math.min(timings.length, 20);
  requestAnimationFrame(() => { row.firstFrameMs = Math.round((performance.now() - t0) * 10) / 10; });
  cssTilt();
  // the depth layer (never for a video, motion 0, reduced motion or "depth off on this device")
  if (m.video || !c.depth || c.motion <= 0 || reducedMotion()) return my;
  const info = view.depth !== undefined ? view.depth : (peekDepth(view.src) ?? (await lookupDepth(view.src)));
  if (my !== seq || !info) return my;
  const asset = await depth.prefetch({ ...info, image: info.image ?? view.src }, textureSide());
  if (my !== seq || !asset) return my;
  depth.start({
    asset, host: overlay.mediaHost(), w: rect.w, h: rect.h, target, strength: c.motion,
    onFirst: () => { if (my === seq && cur) { cur.depthLive = true; overlay.tilt("none"); row.depthMs = Math.round(performance.now() - t0); } },
    onSlow: () => { if (my === seq && cur) { cur.depthLive = false; cssTilt(); } }
  });
  return my;
}

/** Hide whatever is shown (optionally only when `key` is the one shown). */
export function hide(key = undefined) {
  if (!cur || (key !== undefined && cur.key !== key)) return false;
  seq++;
  cur = null;
  depth.stop();
  images.shown("");
  overlay.dismiss();
  return true;
}

export const current = () => (cur ? { key: cur.key, kind: cur.kind, src: cur.src, depthLive: cur.depthLive } : null);

/** Warm the depth asset of a picture ahead (hover delay running, a token near the pointer). */
export function prefetchDepth(src) {
  const c = cfg();
  if (!c.depth || c.motion <= 0 || reducedMotion() || images.isVideoPath(src)) return;
  const info = peekDepth(src);
  if (!info) return;
  depth.prefetch({ ...info, image: info.image ?? src }, textureSide()).catch(() => {});
}
