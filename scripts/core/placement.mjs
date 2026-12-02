// Where the portrait goes (proposal P5, G7; owner: default "auto"). Pure, no DOM: scripts/overlay.mjs measures the
// obstacles (getBoundingClientRect of core's sidebar / hotbar / players / navigation / scene controls and the family's
// IPU party cards, IPU combat bar, IPU challenges HUD, the TH stage) and the hovered token's screen box, this file picks.
//
// Rects are {x, y, w, h} in CSS px of the viewport.
import { clamp } from "./num.mjs";

export const POSITIONS = Object.freeze(["auto", "top-left", "top-right", "bottom-left", "bottom-right", "left-middle", "right-middle"]);
/** "auto" tries these in order; the first with the least covered area wins (ties keep the order). */
export const AUTO_ORDER = Object.freeze(["top-right", "top-left", "right-middle", "left-middle", "bottom-right", "bottom-left"]);
export const SIZE = Object.freeze({ pct: [10, 60, 1], maxPx: [160, 1200, 10] });
export const SIZE_DEFAULTS = Object.freeze({ pct: 28, maxPx: 520 });
export const MARGIN = 12;

const fin = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

/** Clean size settings. */
export function cleanSize(pct, maxPx) {
  return {
    pct: clamp(Math.round(fin(pct, SIZE_DEFAULTS.pct)), SIZE.pct[0], SIZE.pct[1]),
    maxPx: clamp(Math.round(fin(maxPx, SIZE_DEFAULTS.maxPx)), SIZE.maxPx[0], SIZE.maxPx[1])
  };
}

/**
 * Box size: height = pct % of the window height, the LONGER side capped at maxPx, and never wider than 45 % of the
 * window (a panorama portrait). `aspect` = width / height of the picture (1 when unknown).
 */
export function sizeFor({ vw, vh, pct = SIZE_DEFAULTS.pct, maxPx = SIZE_DEFAULTS.maxPx, aspect = 1 }) {
  const a = fin(aspect, 1) > 0 ? fin(aspect, 1) : 1;
  const s = cleanSize(pct, maxPx);
  let h = (fin(vh, 800) * s.pct) / 100, w = h * a;
  const long = Math.max(w, h);
  if (long > s.maxPx) { const k = s.maxPx / long; w *= k; h *= k; }
  const maxW = fin(vw, 1200) * 0.45;
  if (w > maxW) { const k = maxW / w; w *= k; h *= k; }
  return { w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)) };
}

export const area = (r) => (r && r.w > 0 && r.h > 0 ? r.w * r.h : 0);

export function overlap(a, b) {
  if (!a || !b) return 0;
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * The free field: the viewport minus the tall edge columns (core's sidebar on the right, the scene controls on the
 * left): an obstacle at least half the viewport tall that touches the left / right edge (within 4 px) moves that edge.
 */
export function freeField(viewport, obstacles = []) {
  let left = viewport.x ?? 0, right = (viewport.x ?? 0) + viewport.w;
  const top = viewport.y ?? 0, bottom = (viewport.y ?? 0) + viewport.h;
  for (const o of obstacles) {
    if (!(area(o) > 0) || o.h < viewport.h * 0.5) continue;
    if (o.x <= left + 4 && o.x + o.w < (left + right) / 2) left = Math.max(left, o.x + o.w);
    else if (o.x + o.w >= right - 4 && o.x > (left + right) / 2) right = Math.min(right, o.x);
  }
  return { x: left, y: top, w: Math.max(0, right - left), h: Math.max(0, bottom - top) };
}

/** The box at a named position inside the field, `margin` from its edges. */
export function rectAt(pos, size, field, margin = MARGIN) {
  const L = field.x + margin, R = field.x + field.w - margin - size.w;
  const T = field.y + margin, B = field.y + field.h - margin - size.h;
  const midY = field.y + (field.h - size.h) / 2;
  const xy = {
    "top-left": [L, T], "top-right": [R, T], "bottom-left": [L, B], "bottom-right": [R, B],
    "left-middle": [L, midY], "right-middle": [R, midY]
  }[pos] ?? [R, T];
  return { x: Math.round(Math.max(field.x, xy[0])), y: Math.round(Math.max(field.y, xy[1])), w: size.w, h: size.h };
}

/**
 * Pick the place. `position` = one of POSITIONS; "auto" scores every AUTO_ORDER candidate by the area it would cover:
 * obstacles count once, the hovered token's box four times (never hide what the pointer is on); the lowest wins.
 * A fixed position is used as asked (inside the free field), whatever it covers.
 * @returns {{x, y, w, h, pos, score}}
 */
export function place({ position = "auto", size, viewport, obstacles = [], token = null, margin = MARGIN }) {
  const field = freeField(viewport, obstacles);
  const inner = obstacles.filter((o) => area(o) > 0 && overlap(o, field) > 0);
  const score = (r) => inner.reduce((s, o) => s + overlap(r, o), 0) + 4 * overlap(r, token);
  if (position !== "auto" && POSITIONS.includes(position)) {
    const r = rectAt(position, size, field, margin);
    return { ...r, pos: position, score: score(r) };
  }
  let best = null;
  for (const pos of AUTO_ORDER) {
    const r = rectAt(pos, size, field, margin);
    const s = score(r);
    if (!best || s < best.score - 0.5) best = { ...r, pos, score: s };
  }
  return best;
}
