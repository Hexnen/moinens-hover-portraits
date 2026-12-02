// The CSS tilt (owner 2026-12-02: no depth map = a CSS tilt; the cursor relative to the hovered TOKEN drives it). Pure.
// The smoothing is a CSS transition on the transform (styles/module.css), so no spring is needed here; with a depth map
// ai-gen's own motion (api.parallaxLib: pointerTarget / createMotion / stepMotion) drives the shader instead.
import { clamp } from "./num.mjs";

/**
 * Tilt target from the pointer and the token's screen box: each axis -1..1 from the box's centre to its edge, held at
 * the edge beyond it (the pointer may be on a combat tracker row far from the token).
 */
export function tiltFromToken(px, py, box) {
  if (!box || !(box.w > 0 && box.h > 0) || !Number.isFinite(px) || !Number.isFinite(py)) return { x: 0, y: 0 };
  return { x: clamp((px - box.x - box.w / 2) / (box.w / 2), -1, 1), y: clamp((py - box.y - box.h / 2) / (box.h / 2), -1, 1) };
}

export const TILT = Object.freeze({ maxDeg: 9, perspective: 900 });

/** CSS transform for a tilt and the motion strength setting (0 = flat, 1 = default, up to 2). */
export function tiltCss(t, strength = 1) {
  const k = clamp(Number(strength) || 0, 0, 2) * TILT.maxDeg;
  const ry = (t?.x || 0) * k, rx = -(t?.y || 0) * k;
  if (Math.abs(rx) < 0.01 && Math.abs(ry) < 0.01) return "none";
  return `perspective(${TILT.perspective}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
}
