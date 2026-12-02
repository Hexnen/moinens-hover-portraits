// Ready ahead (proposal G6, §6): after the scene is drawn, every picture this viewer may hover is decoded in idle time and
// its depth entry looked up (ai-gen's index; no I/O for the next peek); a picture that fails warms its token-art fallback,
// and each decoded picture gets its accent sample. While the pointer moves, the tokens nearest to it
// get their depth assets prepared (presenter.prefetchDepth through the callback hover.mjs registers).
import { decisionFor } from "./decision.mjs";
import { cfg } from "./settings.mjs";
import { warmAll } from "./images.mjs";
import { sampleColor } from "./accent.mjs";
import { lookupDepth } from "./aigen.mjs";
import { onPointer, pointer } from "./pointer.mjs";

const NEAR = 2;            // tokens nearest the pointer whose depth is prepared
const NEAR_EVERY_MS = 250;

export function warmScene() {
  if (canvas?.tokens) warmTokens(canvas.tokens.placeables);
}

/** Decode (idle) the pictures these tokens would show this viewer, and look up their depth entries. Also used for a
 *  token dropped on a drawn scene and an actor whose picture changed (hover.mjs). */
export function warmTokens(tokens) {
  if (!cfg().enabled) return;
  const items = [];
  for (const t of tokens) {
    const d = t && !t.destroyed ? decisionFor(t) : null;
    if (d) items.push({ src: d.img, fallback: d.fallback });
  }
  if (!items.length) return;
  warmAll(items, (src, v) => sampleColor(src, v.el));   // the frame accent's sample, ready before the hover
  const srcs = items.map((i) => i.src);
  // depth lookups (the index answers from memory after the first); one at a time, idle
  const list = [...new Set(srcs)];
  const next = () => { const s = list.shift(); if (s) lookupDepth(s).finally(() => setTimeout(next, 30)); };
  setTimeout(next, 500);
}

/** fn(token) for the NEAR tokens closest to the pointer, at most every NEAR_EVERY_MS while it moves over the board. */
export function nearPointer(fn) {
  let last = 0;
  onPointer((ev) => {
    if (ev.timeStamp - last < NEAR_EVERY_MS || !canvas?.ready || ev.target !== canvas.app?.view || !cfg().enabled || !cfg().depth) return;
    last = ev.timeStamp;
    const w = canvas.canvasCoordinatesFromClient?.({ x: pointer.x, y: pointer.y });
    if (!w) return;
    const near = canvas.tokens.placeables
      .filter((t) => t.visible)
      .map((t) => [t, (t.center.x - w.x) ** 2 + (t.center.y - w.y) ** 2])
      .sort((a, b) => a[1] - b[1]).slice(0, NEAR);
    for (const [t] of near) fn(t);
  });
}
