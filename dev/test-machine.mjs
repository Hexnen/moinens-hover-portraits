// core/machine.mjs: the hover state machine (no stuck picture, proposal §3.5).
import assert from "node:assert/strict";
import { test, done } from "./t.mjs";
import { createMachine } from "../scripts/core/machine.mjs";

/** A machine on a fake clock: advance(ms) fires due timers. */
function rig(exitMs = 100) {
  let now = 0, id = 0;
  const timers = new Map();
  const log = [];
  const m = createMachine({
    setTimer: (fn, ms) => { timers.set(++id, { fn, at: now + ms }); return id; },
    clearTimer: (t) => timers.delete(t),
    show: (k, how) => log.push(["show", k, how]),
    hide: (k, why) => log.push(["hide", k, why]),
    exitMs
  });
  const advance = (ms) => {
    now += ms;
    for (const [k, t] of [...timers].sort((a, b) => a[1].at - b[1].at)) if (t.at <= now && timers.has(k)) { timers.delete(k); t.fn(); }
  };
  return { m, log, advance, timers };
}

await test("delay: armed, then shown; out before the delay = nothing", () => {
  const { m, log, advance } = rig();
  m.hoverIn("a", 80);
  assert.equal(m.state, "armed");
  advance(79); assert.deepEqual(log, []);
  advance(1); assert.deepEqual(log, [["show", "a", "delay"]]);
  assert.equal(m.state, "shown");
  const r = rig(); r.m.hoverIn("a", 80); r.advance(40); r.m.hoverOut("a"); r.advance(100);
  assert.deepEqual(r.log, []); assert.equal(r.m.state, "idle");
});

await test("delay 0 shows at once; leaving fades then idles", () => {
  const { m, log, advance } = rig(100);
  m.hoverIn("a", 0);
  assert.deepEqual(log, [["show", "a", "now"]]);
  m.hoverOut("a");
  assert.equal(m.state, "leaving");
  assert.deepEqual(log.at(-1), ["hide", "a", "out"]);
  advance(100);
  assert.equal(m.state, "idle"); assert.equal(m.current, null);
});

await test("switching tokens while shown: no second delay; a late hoverOut of the old token is ignored", () => {
  const { m, log } = rig();
  m.hoverIn("a", 0);
  m.hoverIn("b", 500);
  assert.deepEqual(log.at(-1), ["show", "b", "switch"]);
  m.hoverOut("a");
  assert.equal(m.state, "shown"); assert.equal(m.current, "b");
});

await test("return while leaving shows again at once", () => {
  const { m, log, advance } = rig(100);
  m.hoverIn("a", 0); m.hoverOut("a"); advance(50);
  m.hoverIn("a", 300);
  assert.deepEqual(log.at(-1), ["show", "a", "return"]);
  advance(200);
  assert.equal(m.state, "shown", "the old leave timer must not idle the new show");
});

await test("pin keeps it after hoverOut; unpin away from the token hides; close always ends", () => {
  const { m, log } = rig();
  m.hoverIn("a", 0);
  assert.equal(m.togglePin(), true);
  m.hoverOut("a");
  assert.equal(m.state, "shown");
  m.hoverIn("b", 0);
  assert.equal(m.current, "a", "a pinned portrait stays");
  m.hoverOut("b");
  m.togglePin();
  assert.deepEqual(log.at(-1), ["hide", "a", "unpin"]);
  const r = rig(); r.m.hoverIn("a", 0); r.m.togglePin(); r.m.close("scene");
  assert.equal(r.m.state, "leaving"); assert.equal(r.m.pinned, false);
});

await test("close from armed cancels the timer; drop of the shown token closes even pinned", () => {
  const { m, log, advance } = rig();
  m.hoverIn("a", 80); m.close("drag"); advance(200);
  assert.deepEqual(log, []);
  m.hoverIn("b", 0); m.togglePin(); m.drop("b", "deleted");
  assert.deepEqual(log.at(-1), ["hide", "b", "deleted"]);
  m.drop("zzz"); // unknown: nothing
  assert.equal(log.length, 2);
});

await test("hold mode: hover alone shows nothing; key down shows at once, up hides", () => {
  const { m, log } = rig();
  m.setHoldMode(true);
  m.hoverIn("a", 300);
  assert.deepEqual(log, []);
  assert.equal(m.holdDown(), true);
  assert.deepEqual(log, [["show", "a", "hold"]]);
  m.holdUp();
  assert.deepEqual(log.at(-1), ["hide", "a", "hold"]);
  const r = rig(); r.m.setHoldMode(true);
  assert.equal(r.m.holdDown(), false, "nothing hovered: the key goes on");
  r.m.hoverIn("a", 300);
  assert.deepEqual(r.log, [["show", "a", "hold"]], "held while arriving: shows at once");
});

done();
