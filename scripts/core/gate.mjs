// May we use ai-gen's parallax library? Pure. Owner 2026-12-02: api.parallaxLib first, a by-path import only until it
// exists. It exists now (ai-gen apiVersion 4, added with this module), so there is no by-path route: a by-path copy of
// its export list would be a second version of parallax-lib.mjs. An ai-gen without it (or with a parallaxLib version we
// do not know) = flat portrait + CSS tilt, one console warning, nothing for players.
export const LIB_VERSION = 1;
export const LIB_VERSION_MAX = 1;

/** @param {{active:boolean, lib:{version:number, load:Function}|null|undefined}} o  @returns {"api"|""} */
export function libRoute({ active = false, lib = null } = {}) {
  if (!active || !lib || typeof lib.load !== "function") return "";
  const v = Number(lib.version);
  return v >= LIB_VERSION && v <= LIB_VERSION_MAX ? "api" : "";
}
