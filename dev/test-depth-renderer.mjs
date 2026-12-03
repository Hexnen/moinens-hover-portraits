// scripts/depth.mjs: the renderer's life (2026-12-03, parallax perf). The shader links in the background (ai-gen's
// ParallaxRenderer.createAsync); a hover that leaves, a newer hover, the linger timer or the guard while it links leave no
// context behind; an older ai-gen without createAsync uses the blocking create; a lost context is replaced at the next hover.
// ai-gen's library, the DOM and the timers are fakes.
import assert from "node:assert/strict";
import { test, done } from "./t.mjs";

// ---- fakes: timers on a hand clock, frames that never run, canvases, ai-gen's library
const timers = new Map();
let tid = 0;
globalThis.setTimeout = (fn, ms) => { timers.set(++tid, { fn, ms }); return tid; };
globalThis.clearTimeout = (t) => { timers.delete(t); };
const fireTimers = () => { for (const [k, t] of [...timers]) { timers.delete(k); t.fn(); } };
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};
globalThis.matchMedia = () => ({ matches: false });
const canvases = [];
globalThis.document = { createElement: () => {
  const c = { classList: new Set(), listeners: {}, parentElement: null, width: 0, height: 0, lost: false, removed: 0,
    setAttribute() {}, addEventListener(t, f) { (this.listeners[t] ??= []).push(f); }, remove() { this.removed++; this.parentElement = null; },
    getContext() { return { isContextLost: () => c.lost }; } };
  c.classList.remove = c.classList.delete;
  canvases.push(c); return c;
} };
const host = { append(c) { c.parentElement = host; } };

const made = [];   // every renderer: {canvas, destroyed, lost}
const pending = [];
const renderer = (canvas) => { const r = { canvas, lost: false, destroyed: 0, uploads: 0, destroy() { this.destroyed++; }, setImage() { this.uploads++; }, setDepth() {} }; made.push(r); return r; };
const PR = {
  create: (c) => renderer(c),
  createAsync: (c, _a, live) => new Promise((res) => pending.push(() => { const r = renderer(c); if (!live()) { r.destroy(); res(null); } else res(r); }))
};
const lib = {
  ParallaxRenderer: PR, backingSize: (w, h) => ({ w, h }), createMotion: () => ({ look: { x: 0, y: 0 } }), createCostGuard: () => ({ state: () => ({}), reset() {} }),
  portraitView: () => ({}), portraitCondition: () => ({})
};
globalThis.game = { modules: { get: () => ({ active: true, version: "test", api: { parallaxLib: { version: 3, compat: 1, load: async () => lib } } }) } };
// (the gate checks the names depth.mjs calls: present, unused ones as stubs)
for (const k of ["loadPortraitAsset", "stepMotion", "pointerTarget", "portraitMotionInput", "portraitDrawOptions", "fx", "gpuHeld"]) lib[k] ??= () => null;

const D = await import("../scripts/depth.mjs");
assert.equal(await D.usable(), true);
const asset = { key: "a", bitmap: {}, cond: { w: 2, h: 2, half: new Uint16Array(16) }, view: {} };
const go = () => D.start({ asset, host, w: 100, h: 100, target: () => null });
const flush = () => new Promise((r) => setImmediate(r));
const link = async (i = pending.length - 1) => { pending[i](); await flush(); };
const reset = () => { fireTimers(); made.length = 0; pending.length = 0; };

await test("first hover: no blocking create; the hover draws once the background link is done", async () => {
  const p = go();
  assert.equal(made.length, 0, "nothing linked in the hover's task");
  assert.equal(D.status().building, true);
  await link();
  assert.equal(await p, true);
  assert.equal(D.status().context, true);
  assert.equal(made[0].uploads, 1);
  // the next hover: the renderer is there, no new build
  D.stop();
  assert.equal(await go(), true);
  assert.equal(pending.length, 1);
  D.stop(); fireTimers();
  assert.equal(D.status().context, false, "linger: freed");
  assert.equal(made[0].destroyed, 1);
  reset();
});

await test("the hover leaves while the shader links: the renderer lingers like any other, then is freed (no live context left)", async () => {
  const p = go();
  D.stop();
  await link();
  assert.equal(await p, false, "nothing drawn for a hover that left");
  assert.equal(D.status().playing, false);
  assert.equal(timers.size, 1, "the linger timer runs");
  fireTimers();
  assert.equal(D.status().context, false);
  assert.ok(made.every((r) => r.destroyed === 1), "every renderer freed once");
  reset();
});

await test("the linger timer (or the guard) fires while the shader links: the build is dropped and freed", async () => {
  const p = go();
  D.stop();
  fireTimers();                         // linger -> destroyRenderer during the link
  await link();
  assert.equal(await p, false);
  assert.equal(made.length, 1);
  assert.equal(made[0].destroyed, 1, "freed by createAsync (live() false)");
  assert.equal(D.status().context, false);
  assert.equal(D.status().building, false);
  reset();
});

await test("a newer hover while the shader links: one build, the newer hover draws", async () => {
  const p1 = go();
  D.stop();
  const p2 = go();
  assert.equal(pending.length, 1, "the build is shared");
  await link();
  assert.equal(await p1, false);
  assert.equal(await p2, true);
  assert.equal(timers.size, 0, "no linger while a hover draws");
  D.stop(); reset();
});

await test("a lost context: the next hover builds a new canvas in the background, the old one leaves the page", async () => {
  await (async () => { const p = go(); await link(); await p; })();
  const old = made[0];
  for (const f of old.canvas.listeners.webglcontextlost ?? []) f({ preventDefault() { throw new Error("no restore wanted"); } });
  assert.equal(D.status().context, false);
  D.stop();
  const p = go();
  assert.equal(made.length, 1, "nothing built in the hover's task");
  await link();
  assert.equal(await p, true);
  assert.equal(old.destroyed, 1);
  assert.equal(old.canvas.removed, 1);
  assert.notEqual(made[1].canvas, old.canvas);
  D.stop(); reset();
});

await test("an ai-gen without createAsync (parallaxLib < 3): the blocking create, as before", async () => {
  const ca = PR.createAsync;
  delete PR.createAsync;
  try {
    assert.equal(await go(), true);
    assert.equal(made.length, 1);
    D.stop(); fireTimers();
    assert.equal(made[0].destroyed, 1);
    reset();
  } finally { PR.createAsync = ca; }
});

await test("no WebGL2: the layer is off with a reason", async () => {
  const ca = PR.createAsync;
  PR.createAsync = async () => null;
  canvases.length = 0;
  try {
    assert.equal(await go(), false);
    assert.equal(D.whyNot(), "renderer:nogl");
  } finally { PR.createAsync = ca; }
});

done();
