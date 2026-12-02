// core/placement.mjs: size and the "auto" position (owner default) that avoids core UI, the family HUDs and the token.
import assert from "node:assert/strict";
import { test, done } from "./t.mjs";
import { sizeFor, freeField, rectAt, place, overlap, cleanSize, POSITIONS, AUTO_ORDER, MARGIN } from "../scripts/core/placement.mjs";

const VP = { x: 0, y: 0, w: 1920, h: 1080 };
const sidebar = { x: 1620, y: 0, w: 300, h: 1080 };
const controls = { x: 0, y: 60, w: 50, h: 400 };
const hotbar = { x: 600, y: 1010, w: 700, h: 60 };
const party = { x: 0, y: 800, w: 280, h: 260 };          // IPU party cards, bottom left
const combatBar = { x: 660, y: 0, w: 600, h: 70 };         // IPU combat bar, top middle

await test("size: % of the window height, longest side capped, never wider than 45 %", () => {
  assert.deepEqual(sizeFor({ vw: 1920, vh: 1080, pct: 28, maxPx: 520, aspect: 1 }), { w: 302, h: 302 });
  assert.deepEqual(sizeFor({ vw: 1920, vh: 2160, pct: 50, maxPx: 520, aspect: 0.5 }), { w: 260, h: 520 });
  const wide = sizeFor({ vw: 800, vh: 1080, pct: 60, maxPx: 1200, aspect: 3 });
  assert.ok(wide.w <= 360 + 1, `wide ${wide.w}`);
  assert.deepEqual(cleanSize(5, 99999), { pct: 10, maxPx: 1200 });
});

await test("free field: the tall sidebar and a tall left column move the edges", () => {
  const f = freeField(VP, [sidebar, hotbar, { x: 0, y: 0, w: 60, h: 1080 }]);
  assert.deepEqual(f, { x: 60, y: 0, w: 1560, h: 1080 });
  assert.deepEqual(freeField(VP, [controls]), VP, "a short column is an obstacle, not an edge");
});

await test("auto: top right beside the sidebar when free", () => {
  const r = place({ size: { w: 300, h: 300 }, viewport: VP, obstacles: [sidebar, hotbar, party, combatBar, controls] });
  assert.equal(r.pos, "top-right");
  assert.equal(r.x + r.w, sidebar.x - MARGIN);
  assert.equal(r.score, 0);
});

await test("auto: never on the hovered token (weighted 4x); next free corner", () => {
  const token = { x: 1400, y: 40, w: 100, h: 100 };
  const r = place({ size: { w: 300, h: 300 }, viewport: VP, obstacles: [sidebar, hotbar, party, combatBar, controls], token });
  assert.notEqual(r.pos, "top-right");
  assert.equal(overlap(r, token), 0);
  assert.equal(overlap(r, party), 0, "and not over the IPU party cards");
});

await test("auto: least covered wins when every place covers something; ties keep the order", () => {
  const blockers = AUTO_ORDER.map((p) => rectAt(p, { w: 300, h: 300 }, VP));
  const r = place({ size: { w: 300, h: 300 }, viewport: VP, obstacles: blockers.slice(0, 2) });
  assert.equal(r.pos, AUTO_ORDER[2]);
});

await test("fixed positions are used as asked, inside the free field", () => {
  for (const pos of POSITIONS.filter((p) => p !== "auto")) {
    const r = place({ position: pos, size: { w: 200, h: 300 }, viewport: VP, obstacles: [sidebar] });
    assert.equal(r.pos, pos);
    assert.ok(r.x >= 0 && r.x + r.w <= sidebar.x, pos);
    assert.ok(r.y >= 0 && r.y + r.h <= VP.h, pos);
  }
  assert.equal(place({ position: "bottom-left", size: { w: 200, h: 200 }, viewport: VP, obstacles: [party] }).score > 0, true, "a fixed place may cover things");
});

done();
