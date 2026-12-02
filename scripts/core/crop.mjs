// Crop presets (proposal G9; phase 4): the GM picks per ACTOR how much of the portrait the hover shows: the whole picture,
// the bust or the face. A preset is fractions of the picture (no face finding); the hover box takes the crop's shape and
// the full picture (flat <img> and depth canvas alike) is laid out inside it, so the depth layer needs no change. Pure.
// A crop applies only to the actor's portrait: a disguise (token texture) and the token-art fallbacks always show whole.
export const CROPS = Object.freeze({
  full: Object.freeze({ x: 0, y: 0, w: 1, h: 1 }),
  bust: Object.freeze({ x: 0.08, y: 0, w: 0.84, h: 0.62 }),
  face: Object.freeze({ x: 0.22, y: 0.03, w: 0.56, h: 0.42 })
});
export const CROP_KEYS = Object.freeze(Object.keys(CROPS));

/** A known preset key, else "" (stored values of any shape). */
export const cleanCrop = (k) => (typeof k === "string" && Object.hasOwn(CROPS, k) ? k : "");

/**
 * The visible box of a picture with aspect `aspect` (w / h) under a preset: its aspect and where the whole picture lies
 * inside it, in % of the box (left / top may be negative: the picture reaches past the box, which clips it).
 * @returns {{aspect:number, layer:{left:number, top:number, width:number, height:number}, scale:{x:number, y:number}}}
 */
export function cropView(key, aspect = 1) {
  const c = CROPS[cleanCrop(key) || "full"];
  const a = Number(aspect) > 0 ? Number(aspect) : 1;
  return {
    aspect: (a * c.w) / c.h,
    layer: { left: (-c.x / c.w) * 100, top: (-c.y / c.h) * 100, width: 100 / c.w, height: 100 / c.h },
    scale: { x: 1 / c.w, y: 1 / c.h }
  };
}
