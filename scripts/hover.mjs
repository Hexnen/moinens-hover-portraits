// The hover itself: Foundry's hoverToken (canvas and combat tracker rows) drives the state machine (core/machine.mjs);
// every place that must close it is wired here (proposal §3.5). The handler is O(1): one record, one decision, a timer.
// Phase 3: a character standing on the Talking Heads stage gets no hover; its bust's outline is lit instead (th.mjs).
// Phase 4: pinning hands the shown card to pins.mjs and the hover goes on.
import { MODULE_ID, EXIT_MS } from "./constants.mjs";
import { cfg, onSettings } from "./settings.mjs";
import { createMachine } from "./core/machine.mjs";
import { decisionFor } from "./decision.mjs";
import * as presenter from "./presenter.mjs";
import * as overlay from "./overlay.mjs";
import * as pins from "./pins.mjs";
import { onStage, highlight, clearHighlight, introColor } from "./th.mjs";
import { warmScene, warmTokens, nearPointer } from "./preload.mjs";

const tokenById = (id) => canvas?.tokens?.get(id) ?? null;

const machine = createMachine({
  setTimer: (fn, ms) => setTimeout(fn, ms),
  clearTimer: (t) => clearTimeout(t),
  exitMs: EXIT_MS,
  show: (id, how) => {
    const t0 = performance.now();
    const token = tokenById(id);
    const d = token ? decisionFor(token) : null;
    if (!d) { machine.drop(id, "denied"); return; }
    presenter.show({ key: id, kind: "hover", src: d.img, fallback: d.fallback, crop: d.crop, name: d.name, badges: d.badges, token, how, t0 });
  },
  hide: (id) => { presenter.hide(id); }
});

let lit = null;        // the token whose TH bust outline this page lit
let pointerOn = null;  // the token under the pointer (also one the machine skips: staged, pinned)

export const state = () => ({ state: machine.state, current: machine.current, hovered: machine.hovered, holdMode: machine.holdMode, stageLit: lit, pins: pins.keys() });
export const hoveredToken = () => tokenById(pointerOn ?? machine.hovered);
export const shownToken = () => tokenById(machine.current);

/** Is a "hold" key bound (then hovering alone shows nothing)? */
const holdBound = () => { try { return (game.keybindings.get(MODULE_ID, "hold") ?? []).length > 0; } catch { return false; } };

/** On the TH stage (and not a player's view of a disguise, which must not be tied to the staged character): light the
 *  bust instead of a hover. */
function stageInstead(token, d) {
  if (d.masked && !game.user.isGM) return false;
  if (!onStage(token)) return false;
  // the intro colour only (a sampled colour is often too dark to glow); none = TH's own warm default
  if (highlight(token, true, introColor(token))) lit = token.id;
  return true;
}

function unlight() { if (lit !== null) { lit = null; clearHighlight(); } }

function onHover(token, hovered) {
  if (!hovered) {
    if (pointerOn === token.id) pointerOn = null;
    if (lit === token.id) unlight();
    machine.hoverOut(token.id);
    return;
  }
  pointerOn = token.id;
  const c = cfg();
  if (!c.enabled) return;
  const d = decisionFor(token);
  if (!d) return;
  if (pins.has(token.id)) return;                       // its portrait is pinned already
  if (stageInstead(token, d)) return;
  machine.setHoldMode(holdBound());
  presenter.prefetchDepth(d.img);
  machine.hoverIn(token.id, c.delay);
}

/** Pin what is shown now: a pinned copy takes its place at once and the hover closes. @returns {boolean} */
export function pinShown() {
  const shot = presenter.snapshot();
  if (!shot || !pins.pin(shot, overlay.box())) return false;
  presenter.hide(shot.key, { cut: true });
  machine.close("pin");
  return true;
}

/** Keybinding handlers (keys.mjs). Each returns whether it consumed the key. */
export const keys = {
  holdDown: () => machine.holdDown(),
  holdUp: () => { machine.holdUp(); return false; },
  /** Pin the shown portrait; on a token whose portrait is pinned: take that pin down. */
  pin: () => {
    const id = pointerOn ?? machine.current;
    if (id && pins.has(id)) return pins.unpin(id);
    return machine.state === "shown" ? pinShown() : false;
  }
};

/** Close the hover (any reason) and the TH outline. Pinned cards stay unless `pinsToo`. */
export function close(reason, { pinsToo = false } = {}) {
  machine.close(reason);
  unlight();
  if (pinsToo) pins.clear();
}

/** The token changed: decide again (it may be hidden from this viewer now): the hover and its pin. */
function recheck(doc) {
  const shown = machine.current === doc.id, pinned = pins.has(doc.id);
  if (!shown && !pinned) return;
  const token = tokenById(doc.id);
  if (token && decisionFor(token)) return;
  if (shown) machine.drop(doc.id, "changed");
  if (pinned) pins.unpin(doc.id);
}

const recheckShown = () => { for (const id of new Set([machine.current, ...pins.keys()])) { const t = id && tokenById(id); if (t) recheck(t.document); } };

export function installHover() {
  Hooks.on("hoverToken", onHover);
  Hooks.on("canvasTearDown", () => { pointerOn = null; close("teardown", { pinsToo: true }); });
  Hooks.on("canvasReady", () => { close("scene", { pinsToo: true }); warmScene(); });
  Hooks.on("canvasPan", () => presenter.refresh());
  // "at the token": the box follows the shown token while it moves
  Hooks.on("refreshToken", (t) => { if (t.id === machine.current) presenter.refresh(); });
  Hooks.on("deleteToken", (doc) => { if (pointerOn === doc.id) pointerOn = null; machine.drop(doc.id, "deleted"); pins.unpin(doc.id); if (lit === doc.id) unlight(); });
  // a token dropped on the drawn scene / a new picture: ready before the first hover (the placeable exists after this tick)
  Hooks.on("createToken", (doc) => setTimeout(() => warmTokens([doc.object]), 0));
  Hooks.on("updateActor", (actor, change) => { if ("img" in change) warmTokens(actor.getActiveTokens?.() ?? []); });
  Hooks.on("updateToken", (doc) => recheck(doc));
  Hooks.on("updateActor", recheckShown);
  Hooks.on("updateCombat", recheckShown);
  Hooks.on("deleteCombat", recheckShown);
  Hooks.on("activateCanvasLayer", (layer) => { if (layer?.constructor?.name !== "TokenLayer" && layer !== canvas?.tokens) close("layer"); });
  window.addEventListener("blur", () => close("blur"));
  // a drag on the board starts with a pressed button: the picture would sit over what is dragged
  document.addEventListener("pointerdown", (ev) => { if (ev.target === canvas?.app?.view) close("drag"); }, { capture: true, passive: true });
  onSettings(() => {
    if (!cfg().enabled) close("disabled", { pinsToo: true });
    else recheckShown();
  });
  nearPointer((token) => { const d = decisionFor(token); if (d) presenter.prefetchDepth(d.img); });
}
