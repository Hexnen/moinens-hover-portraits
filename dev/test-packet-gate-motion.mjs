// core/packet.mjs ("Show to all" packets), core/gate.mjs (which ai-gen library we use), core/motion.mjs (CSS tilt).
import assert from "node:assert/strict";
import { test, done } from "./t.mjs";
import { cleanPacket, cleanDepth, remainingMs, SHOW_MS } from "../scripts/core/packet.mjs";
import { libRoute, LIB_VERSION } from "../scripts/core/gate.mjs";
import { tiltFromToken, tiltCss, TILT } from "../scripts/core/motion.mjs";

const SCENE = "AbCdEfGhIjKlMnOp", TOKEN = "QrStUvWxYz012345";

await test("packet: clean, clamped, malformed dropped", () => {
  const p = cleanPacket({ scene: SCENE, token: TOKEN, img: "worlds/w/a.webp", name: "  Hero\n", ms: 999999, at: 5, seed: -1, from: "pg", extra: "x" });
  assert.deepEqual(p, { scene: SCENE, token: TOKEN, img: "worlds/w/a.webp", video: false, name: "Hero", ms: SHOW_MS.max, depth: null, at: 5, seed: 4294967295, from: "pg" });
  assert.equal(cleanPacket({ scene: "bad", img: "a.webp" }), null);
  assert.equal(cleanPacket({ scene: SCENE, img: "javascript:x" }), null);
  assert.equal(cleanPacket({ scene: SCENE, img: "a.webp", token: "nope" }).token, null);
  assert.equal(cleanPacket(null), null);
  assert.equal(cleanPacket({ scene: SCENE, img: "a.webp", name: "x".repeat(200) }).name.length, 60);
});

await test("packet depth: only what the loader needs", () => {
  assert.deepEqual(cleanDepth({ image: "a.webp", depth: "a_depth.png", format: "png16", sidecar: true, rev: 3, mask: "z" }), { depth: "a_depth.png", format: "png16", sidecar: true, rev: 3 });
  assert.equal(cleanDepth({ depth: "data:x" }), null);
  assert.equal(cleanDepth({ depth: "a.png", format: "<script>" }).format, null);
});

await test("remaining time from the server clock", () => {
  const p = { ms: 6000, at: 1000 };
  assert.equal(remainingMs(p, 1000), 6000);
  assert.equal(remainingMs(p, 4000), 3000);
  assert.equal(remainingMs(p, 99999), 0);
  assert.equal(remainingMs(p, NaN), 6000, "unknown clock: play it whole");
  assert.equal(remainingMs({ ms: 6000 }, 5), 6000);
});

await test("gate: api.parallaxLib of a known version only", () => {
  const lib = { version: LIB_VERSION, load() {} };
  assert.equal(libRoute({ active: true, lib }), "api");
  assert.equal(libRoute({ active: false, lib }), "");
  assert.equal(libRoute({ active: true, lib: null }), "", "an ai-gen without parallaxLib: flat");
  assert.equal(libRoute({ active: true, lib: { version: LIB_VERSION + 1, load() {} } }), "", "a newer, unknown library");
  assert.equal(libRoute({ active: true, lib: { version: LIB_VERSION } }), "", "no load()");
});

await test("CSS tilt from the pointer relative to the token", () => {
  const box = { x: 100, y: 100, w: 50, h: 50 };
  assert.deepEqual(tiltFromToken(125, 125, box), { x: 0, y: 0 });
  assert.deepEqual(tiltFromToken(150, 100, box), { x: 1, y: -1 });
  assert.deepEqual(tiltFromToken(5000, 125, box), { x: 1, y: 0 }, "far away (tracker row): held at the edge");
  assert.deepEqual(tiltFromToken(NaN, 1, box), { x: 0, y: 0 });
  assert.equal(tiltCss({ x: 0, y: 0 }), "none");
  assert.equal(tiltCss({ x: 1, y: 0 }, 0), "none", "motion 0 = flat");
  assert.equal(tiltCss({ x: 1, y: -1 }, 1), `perspective(${TILT.perspective}px) rotateX(${TILT.maxDeg.toFixed(2)}deg) rotateY(${TILT.maxDeg.toFixed(2)}deg)`);
});

done();
