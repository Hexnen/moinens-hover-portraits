// game.modules.get("moinens-hover-portraits").api: checks and macros (status, timings, show / close, show to all).
import * as presenter from "./presenter.mjs";
import * as depth from "./depth.mjs";
import * as images from "./images.mjs";
import { state as hoverState, close } from "./hover.mjs";
import { decisionFor } from "./decision.mjs";
import { showAll } from "./show-all.mjs";
import { libInfo } from "./aigen.mjs";
import { cfg } from "./settings.mjs";

const tokenOf = (t) => (typeof t === "string" ? canvas?.tokens?.get(t) : t) ?? null;

export function buildApi() {
  return {
    version: 1,
    /** Everything a check needs: settings, machine state, what is shown, depth layer, caches, the last shows' timings. */
    status: () => ({
      settings: cfg(), hover: hoverState(), shown: presenter.current(), depth: depth.status(), aigen: libInfo(), images: images.stats(),
      timings: presenter.timings.map((r) => ({ ...r }))
    }),
    /** What this viewer would see for a token (null = nothing). */
    decision: (t) => { const tok = tokenOf(t); return tok ? decisionFor(tok) : null; },
    /** Show a token's portrait as a hover would (the viewer's own rules apply). */
    show: (t) => {
      const tok = tokenOf(t), d = tok ? decisionFor(tok) : null;
      if (!d) return false;
      presenter.show({ key: tok.id, kind: "api", src: d.img, name: d.name, badges: d.badges, token: tok, how: "api" });
      return true;
    },
    close: () => { close("api", { force: true }); presenter.hide(); },
    /** GM: show to everyone on the scene (disguise kept). */
    showAll: (t) => showAll(tokenOf(t)),
    /** Depth layer back on after its guard turned it off. */
    resumeDepth: () => depth.resume()
  };
}
