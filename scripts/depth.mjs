// The parallax portrait (proposal G1, phase 2), drawn by ai-gen's renderer through api.parallaxLib (aigen.mjs): the same
// shader, loaders, motion springs, cost guard and breathing / light / dust settings as the sheet portraits and tokens.
// What is ours: one WebGL2 context on one canvas laid over the hover picture, the asset cache, and WHEN to draw.
//
// - The flat picture shows first (next frame); the depth layer fades in over it once its first frame is drawn. At rest
//   (no tilt) the shader maps the texture 1:1 onto the box, so the fade is invisible.
// - The tilt target is the pointer relative to the hovered TOKEN's screen box (owner decision), via ai-gen's pointerTarget.
// - Assets (picture bitmap + conditioned depth, decoded in ai-gen's worker) are cached by image / map / revision / side in a
//   byte LRU; prefetch() is called while the hover delay runs and for the tokens nearest the pointer.
// - The frame loop runs while something moves; it skips draws whose look did not change and stops after a few still
//   frames (a pointer move kicks it). Paused while ai-gen holds the GPU. The cost guard turns the layer off for this page
//   when its own cost is too high (the CSS tilt takes over). The context is freed 10 s after the last hover.
import { warn, reducedMotion } from "./constants.mjs";
import { parallaxLib, libInfo } from "./aigen.mjs";
import { SizedLru, MB } from "./vendor/lru.mjs";

export const ASSET_BUDGET = 96 * MB;
const LINGER_MS = 10000;
const STILL_FRAMES = 6;

const assets = new SizedLru({ budget: ASSET_BUDGET, onEvict: (k, a) => a?.bitmap?.close?.() });
const pending = new Map();
let lib = null, R = null, canvas = null, raf = 0, lingerT = 0, guard = null, disabled = "";
let building = null, builds = 0, starts = 0;   // the renderer being built (shader linking), its generation, start() calls
let play = null;              // {asset, target(), strength, onFirst, onSlow, drawn, still, sig}
let motion = null, uploaded = "", lastT = 0, clock = 0, lastKind = null, lastCpu = 0;
let lastError = "";           // the last asset load failure (whyNot / flat-reason.mjs)
const stats = { contexts: 0, draws: 0, lastFirstMs: null, lastLoadMs: null };

const keyOf = (info, side) => JSON.stringify([info.image, info.depth, info.rev || 0, info.format ?? null, side]);

/** Can the layer run on this page now (library loaded, WebGL fine, not switched off by the guard / reduced motion)? */
export async function usable() {
  if (disabled || reducedMotion()) return false;
  lib ??= await parallaxLib();
  return !!lib;
}

/** Why the layer cannot run on this page now ("" = it can): core/flat-reason.mjs codes. */
export function whyNot() {
  if (disabled) return `renderer:${disabled}`;
  if (reducedMotion()) return "reduced-motion";
  if (!lib) return libInfo().reason || "no-library";
  return "";
}

/** The last asset load failure, "" when none. */
export const lastLoadError = () => lastError;

/** Load (or reuse) the picture + conditioned map of a depth info ({image, depth, format, sidecar, rev}). null on failure. */
export function prefetch(info, side) {
  if (!info?.image || !info?.depth) return Promise.resolve(null);
  const key = keyOf(info, side);
  const hit = assets.get(key);
  if (hit) return Promise.resolve(hit);
  if (pending.has(key)) return pending.get(key);
  const p = (async () => {
    if (!(await usable())) return null;
    const t0 = performance.now();
    const view = lib.portraitView(null);
    const pic = await lib.loadPortraitAsset(info, { side, condition: lib.portraitCondition(view) });
    const a = { key, bitmap: pic.bitmap, w: pic.w, h: pic.h, cond: pic.cond, view, loadMs: Math.round(performance.now() - t0) };
    assets.set(key, a, pic.w * pic.h * 4 + pic.cond.w * pic.cond.h * 8);
    assets.trim((k) => k === play?.asset?.key);
    stats.lastLoadMs = a.loadMs;
    return a;
  })().catch((e) => { lastError = `${info.depth}: ${e?.message ?? e}`; warn(`depth portrait: ${info.image}`, e); return null; }).finally(() => pending.delete(key));
  pending.set(key, p);
  return p;
}

const GL_ATTRS = Object.freeze({ alpha: true, premultipliedAlpha: false });

/**
 * The renderer, now (R) or once built (a promise). 2026-12-03 (parallax perf): its shader is linked in the background
 * (ai-gen's ParallaxRenderer.createAsync, parallaxLib 3; the blocking create was one 100-300 ms task of the first hover); an
 * older ai-gen without it: the blocking create, as before. destroyRenderer() (linger, the guard) drops a build still running
 * (createAsync frees its context). A lost context is replaced by a new canvas at the next hover (no restore of the old one).
 */
function ensureRenderer() {
  clearTimeout(lingerT); lingerT = 0;
  if (R && !R.lost) return R;
  return (building ??= buildRenderer());
}

async function buildRenderer() {
  const my = ++builds;
  const live = () => my === builds && !disabled;
  const cv = document.createElement("canvas");
  cv.className = "mhp-depth";
  cv.setAttribute("aria-hidden", "true");
  const PR = lib.ParallaxRenderer;
  let r = null, failed = false;
  try { r = PR.createAsync ? await PR.createAsync(cv, GL_ATTRS, live) : PR.create(cv, GL_ATTRS); }
  catch (e) { failed = true; if (live()) warn("depth portrait: WebGL2 renderer failed", e); }
  if (!live()) { r?.destroy(); return null; }   // dropped meanwhile (createAsync already freed its own)
  building = null;
  if (!r) {
    if (!failed && cv.getContext("webgl2")?.isContextLost?.()) return null;   // lost while linking: the next hover tries again
    disabled = "nogl";
    return null;
  }
  destroyRenderer({ keepBuild: true });   // a lost one, if any (its canvas leaves the page)
  R = r; canvas = cv;
  stats.contexts++;
  uploaded = "";
  guard ??= lib.createCostGuard();
  // no preventDefault: this context is never restored (the next hover builds a new one), so a dropped canvas cannot come
  // back to life as an orphan context
  cv.addEventListener("webglcontextlost", () => { if (R === r) { r.lost = true; uploaded = ""; } });
  return r;
}

function destroyRenderer({ keepBuild = false } = {}) {
  if (!keepBuild) { builds++; building = null; }
  cancelAnimationFrame(raf); raf = 0;
  try { R?.destroy(); } catch { /* lost */ }
  R = null; uploaded = "";
  canvas?.remove(); canvas = null;
}

/**
 * Start drawing an asset into `host` (the picture's box, `w` x `h` CSS px). `target()` -> {x, y, box} (pointer + token
 * box in viewport px) or null; `strength` = the motion setting (0..2); onFirst(ms) after the first drawn frame; onSlow()
 * when the guard turns the layer off. Resolves false when it cannot draw, or when stop() / another start() came first
 * while the renderer was being built.
 */
export async function start({ asset, host, w, h, target, strength = 1, onFirst = null, onSlow = null }) {
  if (!asset || disabled || !lib) return false;
  const my = ++starts;
  const r = R && !R.lost ? ensureRenderer() : await ensureRenderer();
  if (my !== starts || !r || r !== R) return false;
  clearTimeout(lingerT); lingerT = 0;
  if (canvas.parentElement !== host) host.append(canvas);
  canvas.classList.remove("mhp-live");
  const b = lib.backingSize(w, h, globalThis.devicePixelRatio ?? 1, { cap: 2 });
  if (canvas.width !== b.w || canvas.height !== b.h) { canvas.width = b.w; canvas.height = b.h; }
  if (uploaded !== asset.key) {
    R.setImage(asset.bitmap, "i");
    R.setDepth("d", { half: asset.cond.half, rgba: asset.cond.rgba, w: asset.cond.w, h: asset.cond.h });
    uploaded = asset.key;
  }
  motion = lib.createMotion();
  play = { asset, target, strength, onFirst, onSlow, drawn: false, still: 0, sig: "", t0: performance.now() };
  lastKind = null;
  kick();
  return true;
}

/** Stop drawing (the overlay fades out with it); the context lingers for the next hover. */
export function stop() {
  starts++;            // a start() still waiting for the renderer gives up
  play = null;
  cancelAnimationFrame(raf); raf = 0;
  canvas?.classList.remove("mhp-live");
  clearTimeout(lingerT);
  lingerT = setTimeout(destroyRenderer, LINGER_MS);
}

/** Something moved (pointer, pan): run the loop. */
export function kick() {
  if (!play || raf || !R) return;
  lastT = performance.now();
  raf = requestAnimationFrame(frame);
}

export const live = () => !!play?.drawn;

function tooSlow() {
  disabled = "slow";
  warn("depth portrait turned off on this page: its own frame cost was too high", guard?.state?.());
  const cb = play?.onSlow;
  stop();
  destroyRenderer();
  cb?.();
}

function frame(t) {
  raf = 0;
  if (!play || !R || R.lost) return;
  if (lib.gpuHeld()) { raf = requestAnimationFrame(frame); return; }   // ai-gen runs a local GPU model: keep the last frame
  const gap = t - lastT, dt = Math.min(0.1, Math.max(0, gap / 1000));
  lastT = t;
  let verdict = null;
  if (lastKind === "draw") verdict = guard.sample({ tMs: t, gapMs: gap, cpuMs: lastCpu, gpuMs: null });
  else if (lastKind === "probe") verdict = guard.probeSample(gap, t);
  lastKind = null;
  if (verdict === "bad") { tooSlow(); return; }
  if (guard.probing) { lastKind = "probe"; raf = requestAnimationFrame(frame); return; }   // the guard compares without us
  clock += dt * 1000;
  const fx = lib.fx();
  const tg = play.target();
  const pointer = tg?.box ? lib.pointerTarget(tg.x, tg.y, tg.box) : null;
  lib.stepMotion(motion, dt, lib.portraitMotionInput(fx, clock, pointer));
  const q = (x) => Math.round(x * 1e4);
  const sig = `${q(motion.look.x)},${q(motion.look.y)},${q(motion.light)},${q(motion.dust)}`;
  if (sig === play.sig && play.drawn && !(motion.dust > 0.001)) {
    if (++play.still < STILL_FRAMES || fx.animates) raf = requestAnimationFrame(frame);
    return;
  }
  play.still = 0;
  const c0 = performance.now();
  draw();
  lastCpu = performance.now() - c0;
  lastKind = "draw";
  play.sig = sig;
  if (!play.drawn) {
    play.drawn = true;
    canvas.classList.add("mhp-live");
    stats.lastFirstMs = Math.round(performance.now() - play.t0);
    play.onFirst?.(stats.lastFirstMs);
  }
  raf = requestAnimationFrame(frame);
}

function draw() {
  const a = play.asset;
  const strength = Math.min(1, a.view.strength * play.strength);
  R.draw([{ key: "d", image: "i", x: 0, y: 0, w: canvas.width, h: canvas.height }],
    lib.portraitDrawOptions({ view: a.view, motion, strength, tw: a.w, th: a.h, clock }));
  stats.draws++;
}

export function status() {
  return {
    lib: !!lib, disabled, context: !!R && !R.lost, building: !!building, playing: !!play, drawn: !!play?.drawn, assets: assets.size, assetBytes: assets.bytes,
    pending: pending.size, guard: guard?.state?.() ?? null, whyNot: whyNot(), lastError, ...stats
  };
}

/** Back on after the guard switched it off (this page). */
export function resume() { if (disabled === "slow") disabled = ""; guard?.reset?.(); }
