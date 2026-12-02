// Why a shown portrait has no depth layer. Pure. Every flat show gets ONE reason code (presenter.mjs), kept in the show's
// timings row (api.status().timings[].depthWhy) and logged once per picture; a FAULT also gets a one-time GM hint
// (flat-reason.mjs glue). fix-depth 2026-12-02: the card fell back to the CSS tilt with only a console warning.
//
// Codes:  video | setting-off | motion-0 | reduced-motion      the viewer's choice / medium: "choice", no hint
//         no-map                                              ai-gen knows no depth map for the picture: "none", log only
//         no-aigen                                            ai-gen not active: "none", log only
//         aigen-not-ready | no-parallax-lib | version:<v> | missing:<names> | load-failed | no-library
//         renderer:nogl | renderer:slow | asset-failed        a FAULT: the map exists (or may) and we could not draw it

const CHOICE = new Set(["video", "setting-off", "motion-0", "reduced-motion"]);
const NONE = new Set(["no-map", "no-aigen"]);

/** @param {string} reason  @returns {"ok"|"choice"|"none"|"fault"} */
export function classify(reason) {
  if (!reason) return "ok";
  if (CHOICE.has(reason)) return "choice";
  if (NONE.has(reason)) return "none";
  return "fault";
}

/** The hint family of a fault (one GM hint per family per page): "version:2" -> "version". */
export const family = (reason) => String(reason ?? "").split(":")[0];

/** The reason a show stays flat before any depth lookup (null = go on and look up the map). */
export function preReason({ video = false, depthSetting = true, motion = 1, reduced = false } = {}) {
  if (video) return "video";
  if (!depthSetting) return "setting-off";
  if (!(motion > 0)) return "motion-0";
  if (reduced) return "reduced-motion";
  return null;
}
