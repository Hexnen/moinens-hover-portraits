// game.modules.get("moinens-hover-portraits").api: checks and macros (status, timings, show / close, show to all, pins,
// the scene depth tool).
import * as presenter from "./presenter.mjs";
import * as depth from "./depth.mjs";
import * as images from "./images.mjs";
import * as pins from "./pins.mjs";
import { state as hoverState, close, pinShown } from "./hover.mjs";
import { decisionFor } from "./decision.mjs";
import { showAll } from "./show-all.mjs";
import { libInfo } from "./aigen.mjs";
import { flatStatus } from "./flat-reason.mjs";
import { cfg } from "./settings.mjs";
import { computeSceneDepth, missingDepth, sceneDepthStatus } from "./scene-depth.mjs";

const tokenOf = (t) => (typeof t === "string" ? canvas?.tokens?.get(t) : t) ?? null;

/** Show a token's portrait as a hover would (the viewer's own rules apply). Resolves false when nothing may show. */
async function showToken(t) {
  const tok = tokenOf(t), d = tok ? decisionFor(tok) : null;
  if (!d) return false;
  await presenter.show({ key: tok.id, kind: "api", src: d.img, fallback: d.fallback, crop: d.crop, name: d.name, badges: d.badges, token: tok, how: "api" });
  return presenter.current()?.key === tok.id;
}

export function buildApi() {
  return {
    version: 2,
    /** Everything a check needs: settings, machine state, what is shown, depth layer, caches, pins, the last shows' timings. */
    status: () => ({
      settings: cfg(), hover: hoverState(), shown: presenter.current(), depth: depth.status(), aigen: libInfo(), flat: flatStatus(), images: images.stats(),
      pins: pins.list(), sceneDepth: sceneDepthStatus(), timings: presenter.timings.map((r) => ({ ...r }))
    }),
    /** What this viewer would see for a token (null = nothing). */
    decision: (t) => { const tok = tokenOf(t); return tok ? decisionFor(tok) : null; },
    show: (t) => showToken(t),
    close: () => { close("api"); presenter.hide(); },
    /** GM: show to everyone on the scene (disguise kept). */
    showAll: (t) => showAll(tokenOf(t)),
    /** Pin a token's portrait (shows it first); unpin one; all off; the pinned keys. */
    pin: async (t) => ((await showToken(t)) ? pinShown() : false),
    unpin: (t) => pins.unpin(typeof t === "string" ? t : t?.id),
    unpinAll: () => pins.clear(),
    pins: () => pins.keys(),
    /** GM: "Compute depth for scene" (default: the viewed scene); missingDepth lists what it would compute. */
    computeSceneDepth: (scene) => computeSceneDepth(scene),
    missingDepth: (scene = canvas?.scene) => missingDepth(scene),
    /** Depth layer back on after its guard turned it off. */
    resumeDepth: () => depth.resume()
  };
}
