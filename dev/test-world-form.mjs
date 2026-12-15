// bughunt6 HP-1 (pattern P5) and HP-3 (P11): the world rules window and the client settings cache.
import assert from "node:assert/strict";
import { test, done } from "./t.mjs";
import { formOf } from "../scripts/core/world-form.mjs";
import { formBaseline } from "../scripts/shared/sync/form-baseline.mjs";

const stored = () => ({ minPermission: 1, hideDispositions: ["hostile"], inCombat: "show", showAllMs: 6000, frame: "family", nameplate: true });

await test("HP-1: formOf is the form's own shape, so an untouched form is not dirty", () => {
  const fb = formBaseline(() => formOf(stored()));
  // the values settings-app #values submits for an untouched form
  const submitted = { minPermission: 1, hideDispositions: ["hostile"], inCombat: "show", showAllMs: 6000, frame: "family", nameplate: true };
  for (const [k, v] of Object.entries(submitted)) fb.set(k, v);
  assert.deepEqual(fb.changed(), {});
  // stored junk / missing values read as the form shows them
  assert.deepEqual(formOf({}), { minPermission: 1, hideDispositions: [], inCombat: "show", showAllMs: 6000, frame: "family", nameplate: true });
  assert.deepEqual(formOf({ hideDispositions: ["friendly", "hostile"] }).hideDispositions, ["hostile", "friendly"], "in the form's order");
});

await test("HP-1: another GM changed 'frame' while this window was open; this GM changes only 'nameplate': frame is kept", async () => {
  let world = stored();
  const fb = formBaseline(() => formOf(world));            // the window renders
  world = { ...world, frame: "simple" };                   // the other GM saves
  const form = { ...formOf(stored()), nameplate: false };  // this window still shows frame=family; the user unticks the nameplate
  // the old Save compared the form with the world NOW: frame differs -> written back (the bug)
  const old = Object.keys(form).filter((k) => JSON.stringify(world[k]) !== JSON.stringify(form[k]));
  assert.deepEqual(old.sort(), ["frame", "nameplate"], "the old rule reverts frame");
  for (const [k, v] of Object.entries(form)) fb.set(k, v);
  const writes = {};
  await fb.save(async (patch) => { Object.assign(writes, patch); });
  assert.deepEqual(writes, { nameplate: false });
  world = { ...world, ...writes };
  assert.equal(world.frame, "simple");
});

// HP-3: settings.mjs with a stubbed Foundry (client values in a Map standing for localStorage)
const vals = new Map([["enabled", true]]);
globalThis.game = { settings: { get: (m, k) => vals.get(k) } };
const { cfg, watchOtherTabs } = await import("../scripts/settings.mjs");

await test("HP-3: a client setting changed in ANOTHER tab drops this tab's cached cfg()", () => {
  const listeners = [];
  const win = { addEventListener: (t, fn) => { if (t === "storage") listeners.push(fn); }, removeEventListener: () => {} };
  assert.equal(cfg().enabled, true);
  vals.set("enabled", false);                              // the other tab wrote localStorage; no onChange here
  assert.equal(cfg().enabled, true, "cached (the bug without the watcher)");
  const off = watchOtherTabs(win);
  for (const fn of listeners) fn({ key: "some-other-module.x" });
  assert.equal(cfg().enabled, true, "other modules' keys do not drop it");
  for (const fn of listeners) fn({ key: "moinens-hover-portraits.enabled" });
  assert.equal(cfg().enabled, false);
  off();
});

done();
