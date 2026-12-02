// Decoded pictures (proposal G6): every picture this viewer may hover on the scene is fetched and DECODED ahead (idle
// time after canvasReady, in small chunks), so showing it is a DOM swap of an already-decoded <img>: the next frame.
// Byte-counted LRU (Talking Heads' SizedLru, vendored); the picture on screen is never evicted. Videos are not cached
// (a fresh muted looping <video> per show).
import { SizedLru, MB } from "./vendor/lru.mjs";

export const IMAGE_BUDGET = 64 * MB;
const cache = new SizedLru({ budget: IMAGE_BUDGET, onEvict: (k, v) => { if (v?.el) v.el.src = ""; } });
const pending = new Map();
let onScreen = "";

export const isVideoPath = (src) => !!foundry.helpers.media.VideoHelper.hasVideoExtension(src);

/** Already decoded (no I/O)? */
export const ready = (src) => !!cache.peek(src)?.el;

/** Fetch + decode one picture. Resolves {el, w, h} (the element is reused: one place in the DOM at a time). */
export function warm(src) {
  const hit = cache.get(src);
  if (hit) return Promise.resolve(hit);
  if (pending.has(src)) return pending.get(src);
  const el = new Image();
  el.decoding = "async";
  el.draggable = false;
  el.alt = "";
  el.src = src;
  const p = el.decode().then(() => {
    const v = { el, w: el.naturalWidth || 1, h: el.naturalHeight || 1 };
    cache.set(src, v, v.w * v.h * 4);
    cache.trim((k) => k === onScreen);
    return v;
  }).finally(() => pending.delete(src));
  pending.set(src, p);
  return p;
}

/** Mark the picture on screen (protected from eviction). */
export function shown(src) { onScreen = src || ""; }

/** A media element for a picture: the decoded <img> (waits for its decode on a cold cache) or a new <video>. */
export async function mediaFor(src) {
  if (isVideoPath(src)) {
    const v = document.createElement("video");
    Object.assign(v, { muted: true, loop: true, autoplay: true, playsInline: true, src });
    v.setAttribute("muted", "");
    await new Promise((res) => {
      if (v.readyState >= 1) return res();
      v.addEventListener("loadedmetadata", res, { once: true });
      v.addEventListener("error", res, { once: true });
    });
    return { el: v, w: v.videoWidth || 1, h: v.videoHeight || 1, video: true };
  }
  const r = await warm(src);
  return { ...r, video: false };
}

/** Warm a list in idle time, a few per idle slice. */
export function warmAll(srcs) {
  const list = [...new Set(srcs.filter((s) => s && !isVideoPath(s)))];
  const idle = globalThis.requestIdleCallback ?? ((fn) => setTimeout(() => fn({ timeRemaining: () => 8 }), 50));
  const step = (deadline) => {
    while (list.length && deadline.timeRemaining() > 2) warm(list.shift()).catch(() => {});
    if (list.length) idle(step, { timeout: 1000 });
  };
  if (list.length) idle(step, { timeout: 1000 });
}

export const stats = () => ({ entries: cache.size, bytes: cache.bytes, pending: pending.size });
export function clear() { cache.clear(); }
