// "Show to all" belongs to the scene it was sent for (HP-2): the card goes when this page leaves that scene (another
// scene, or none) and stays through a redraw of the same scene (a level change). show-all.mjs runs with stubbed neighbours.
import { register } from "node:module";
import assert from "node:assert/strict";
import { test, done } from "./t.mjs";

const STUBS = {
  "./shared/sync/index.mjs": `export const sync = () => globalThis.T.sync;`,
  "./settings.mjs": `export const cfg = () => ({ enabled: true, showAllMs: 6000 });`,
  "./record.mjs": `export const recordOf = () => null;`,
  "./aigen.mjs": `export const peekDepth = () => null;`,
  "./accent.mjs": `export const accentFor = () => "";`,
  "./presenter.mjs": `export const show = (v) => { globalThis.T.shown = v.key; };
    export const hide = (key) => { if (key !== undefined && key !== globalThis.T.shown) return false; globalThis.T.shown = null; return true; };`,
  "./hover.mjs": `export const close = () => {};`
};
register(`data:text/javascript,${encodeURIComponent(`
  const STUBS = ${JSON.stringify(STUBS)};
  export async function resolve(spec, ctx, next) {
    if (ctx.parentURL?.endsWith("/scripts/show-all.mjs") && spec in STUBS) return { url: "data:text/javascript," + encodeURIComponent(STUBS[spec]), shortCircuit: true };
    return next(spec, ctx);
  }`)}`);

const A = "sceneAAAAAAAAAAA", B = "sceneBBBBBBBBBBB";
const hooks = {};
let receive = null;
globalThis.T = { shown: null, sync: { bus: { on: (_t, fn) => { receive = fn; } }, replay: { now: () => 1000 } } };
globalThis.Hooks = { on: (n, fn) => (hooks[n] ??= []).push(fn) };
globalThis.canvas = { scene: { id: A }, tokens: new Map() };
const leave = (nextScene) => { for (const fn of hooks.canvasTearDown ?? []) fn(globalThis.canvas, { nextScene }); };
const send = () => receive({ scene: A, token: "tokenAAAAAAAAAAA", img: "a.webp", ms: 6000, at: 1000, seed: 1, from: "gm" });

const { installShowAll } = await import("../scripts/show-all.mjs");
installShowAll();

await test("the card goes with its scene: another scene, or no scene at all", () => {
  for (const next of [{ id: B }, null]) {
    send();
    assert.ok(globalThis.T.shown, "shown");
    leave(next);
    assert.equal(globalThis.T.shown, null, `still up after leaving for ${next?.id ?? "no scene"}`);
  }
});

await test("a redraw of the same scene keeps it", () => {
  send();
  leave({ id: A });
  assert.ok(globalThis.T.shown);
});

done();
process.exit(process.exitCode ?? 0);
