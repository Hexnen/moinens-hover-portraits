// core/packet.mjs ("Show to all" packets), core/gate.mjs (which ai-gen library we use), core/motion.mjs (CSS tilt).
import assert from "node:assert/strict";
import { test, done } from "./t.mjs";
import { cleanPacket, cleanDepth, remainingMs, SHOW_MS } from "../scripts/core/packet.mjs";
import { cropView, cleanCrop, CROPS } from "../scripts/core/crop.mjs";
import { libRoute, LIB_VERSION, LIB_VERSION_MAX } from "../scripts/core/gate.mjs";
import { tiltFromToken, tiltCss, TILT } from "../scripts/core/motion.mjs";

const SCENE = "AbCdEfGhIjKlMnOp", TOKEN = "QrStUvWxYz012345";

await test("packet: clean, clamped, malformed dropped", () => {
  const p = cleanPacket({ scene: SCENE, token: TOKEN, img: "worlds/w/a.webp", name: "  Hero\n", ms: 999999, at: 5, seed: -1, from: "pg", extra: "x" });
  assert.deepEqual(p, { scene: SCENE, token: TOKEN, img: "worlds/w/a.webp", video: false, name: "Hero", ms: SHOW_MS.max, depth: null, fallback: "", crop: "full", accent: "", at: 5, seed: 4294967295, from: "pg" });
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
  assert.equal(libRoute({ active: true, lib: { version: LIB_VERSION_MAX, load() {} } }), "api", "v2: v1 + added names");
  assert.equal(libRoute({ active: true, lib: { version: LIB_VERSION_MAX + 1, load() {} } }), "", "a newer, unknown library");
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

await test("packet: the sender's fallback, crop and accent, cleaned", () => {
  const p = cleanPacket({ scene: SCENE, img: "a.webp", fallback: "t.webp", crop: "face", accent: "#AbCdEf" });
  assert.equal(p.fallback, "t.webp"); assert.equal(p.crop, "face"); assert.equal(p.accent, "#abcdef");
  const bad = cleanPacket({ scene: SCENE, img: "a.webp", fallback: "javascript:x", crop: "<b>", accent: "red" });
  assert.equal(bad.fallback, ""); assert.equal(bad.crop, "full"); assert.equal(bad.accent, "");
  assert.equal(cleanPacket({ scene: SCENE, img: "a.webp", fallback: "a.webp" }).fallback, "", "no fallback to itself");
});

await test("crop view: the box takes the crop's shape and the whole picture lies inside it", () => {
  const full = cropView("full", 0.75);
  assert.equal(full.aspect, 0.75);
  assert.deepEqual(full.layer, { left: -0, top: -0, width: 100, height: 100 });
  const f = cropView("face", 0.75), c = CROPS.face;
  assert.ok(Math.abs(f.aspect - 0.75 * c.w / c.h) < 1e-9);
  assert.ok(Math.abs(f.layer.width - 100 / c.w) < 1e-9 && Math.abs(f.layer.left + (c.x / c.w) * 100) < 1e-9);
  // the crop's top-left corner of the picture sits at the box's 0,0: left% + x * width% = 0
  assert.ok(Math.abs(f.layer.left + c.x * f.layer.width) < 1e-9 && Math.abs(f.layer.top + c.y * f.layer.height) < 1e-9);
  assert.equal(cleanCrop("bust"), "bust"); assert.equal(cleanCrop("toString"), ""); assert.equal(cropView("nope", 2).aspect, 2);
});

done();
