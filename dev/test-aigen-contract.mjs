// fix-depth 2026-12-02: the contract with the INSTALLED Moinen's AI Gen next to this module. ai-gen bumped
// api.parallaxLib to v2 while core/gate.mjs knew only v1: every hover card went flat, the sheet and token parallax (no
// gate) still drew. This test reads ai-gen's public library constants (parallax-lib.mjs has no top-level imports) and
// fails when the gate would refuse that library or a name depth.mjs calls is not in its export list.
// Also: core/flat-reason.mjs, the reason a flat card gives.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { test, done } from "./t.mjs";
import { libVerdict, libRoute, NEEDED, LIB_VERSION, missingNames } from "../scripts/core/gate.mjs";
import { classify, family, preReason } from "../scripts/core/flat-reason.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const libFile = path.resolve(here, "../../moinens-ai-gen/scripts/parallax/parallax-lib.mjs");

await test("contract: the installed ai-gen's parallaxLib version passes the gate", async () => {
  if (!existsSync(libFile)) { console.log("     (ai-gen not installed next to this module: skipped)"); return; }
  const L = await import(pathToFileURL(libFile).href);
  const lib = { version: L.PARALLAX_LIB_VERSION, compat: L.PARALLAX_LIB_COMPAT, load() {} };
  const v = libVerdict({ active: true, ready: true, lib });
  assert.equal(v.route, "api", `ai-gen parallaxLib v${L.PARALLAX_LIB_VERSION} refused (${v.reason}): update core/gate.mjs LIB_VERSION_MAX after checking what changed`);
  const names = new Set(L.PARALLAX_LIB_NAMES);
  assert.deepEqual(NEEDED.filter((k) => !names.has(k)), [], "names depth.mjs calls that ai-gen's library does not export");
});

await test("gate: verdicts with a reason", () => {
  const load = () => {};
  assert.deepEqual(libVerdict({ active: false }), { route: "", reason: "no-aigen" });
  assert.deepEqual(libVerdict({ active: true, ready: false }), { route: "", reason: "aigen-not-ready" });
  assert.deepEqual(libVerdict({ active: true, lib: null }), { route: "", reason: "no-parallax-lib" });
  assert.deepEqual(libVerdict({ active: true, lib: { version: 99, load } }), { route: "", reason: "version:99" });
  assert.equal(libRoute({ active: true, lib: { version: 2, load } }), "api");
  // a library that states compat: any later additive version is fine, an incompatible one is not
  assert.equal(libRoute({ active: true, lib: { version: 7, compat: LIB_VERSION, load } }), "api");
  assert.equal(libRoute({ active: true, lib: { version: 7, compat: LIB_VERSION + 1, load } }), "");
  assert.deepEqual(missingNames(Object.fromEntries(NEEDED.map((k) => [k, 1]))), []);
  assert.deepEqual(missingNames({}), [...NEEDED]);
});

await test("flat reason: the viewer's choice is quiet, a fault is a GM hint", () => {
  assert.equal(preReason({ video: true }), "video");
  assert.equal(preReason({ depthSetting: false }), "setting-off");
  assert.equal(preReason({ motion: 0 }), "motion-0");
  assert.equal(preReason({ reduced: true }), "reduced-motion");
  assert.equal(preReason({}), null);
  for (const r of ["video", "setting-off", "motion-0", "reduced-motion"]) assert.equal(classify(r), "choice", r);
  for (const r of ["no-map", "no-aigen"]) assert.equal(classify(r), "none", r);
  for (const r of ["version:2", "aigen-not-ready", "no-parallax-lib", "missing:fx", "load-failed", "renderer:nogl", "renderer:slow", "asset-failed"]) assert.equal(classify(r), "fault", r);
  assert.equal(classify(""), "ok");
  assert.equal(family("version:2"), "version");
  assert.equal(family("renderer:slow"), "renderer");
});

done();
