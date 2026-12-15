// "Show to all" (GM, proposal P7 / §5 point 6) over moinen-sync's bus (vendored scripts/shared/sync). The GM's page decides
// everything (core/visibility.mjs showAllPicture: the player rules are skipped on purpose, the disguise NEVER; the 404
// fallback, crop and frame accent come with it) and packs it
// with moinen-sync's replay (server start time); it goes only to users viewing that scene (replay.emit audience). A
// receiver cleans the packet (core/packet.mjs), checks its own scene and its local switch, and shows it for the time left.
import { MODULE_ID, BUS_SHOW } from "./constants.mjs";
import { sync } from "./shared/sync/index.mjs";
import { cfg } from "./settings.mjs";
import { recordOf } from "./record.mjs";
import { showAllPicture } from "./core/visibility.mjs";
import { cleanPacket, remainingMs } from "./core/packet.mjs";
import { peekDepth } from "./aigen.mjs";
import { accentFor } from "./accent.mjs";
import * as presenter from "./presenter.mjs";
import { close as closeHover } from "./hover.mjs";

let S = null;
let timer = 0;
let shown = null;   // {key, scene}: the "Show to all" card of this page, until its time is up

/** In init (moinen-sync wants the handlers before "ready"). */
export function installShowAll() {
  S = sync(MODULE_ID);
  S.bus.on(BUS_SHOW, receive, { from: "gm", schema: (body) => cleanPacket(body), rate: { n: 6, ms: 3000 } });
  // the card belongs to its scene: it goes when this page leaves it (another scene or none; a redraw of it keeps the card)
  Hooks.on("canvasTearDown", (_canvas, opts) => {
    if (!shown || opts?.nextScene?.id === shown.scene) return;
    clearTimeout(timer);
    presenter.hide(shown.key);
    shown = null;
  });
}

function receive(p) {
  if (!cfg().enabled || canvas?.scene?.id !== p.scene) return;
  const ms = remainingMs(p, S.replay.now());
  if (ms <= 0) return;
  closeHover("broadcast");
  clearTimeout(timer);
  const key = `all:${p.from ?? ""}:${p.seed ?? ""}`;
  const token = p.token ? canvas.tokens?.get(p.token) ?? null : null;   // geometry only (the tilt); nothing read from it
  shown = { key, scene: p.scene };
  presenter.show({ key, kind: "all", src: p.img, fallback: p.fallback, crop: p.crop, accent: p.accent, name: p.name, badges: [], token, depth: p.depth ? { ...p.depth, image: p.img } : null, how: "all" });
  timer = setTimeout(() => presenter.hide(key), ms);
}

/** GM: show this token's portrait to everyone on the scene. @returns {boolean} sent */
export function showAll(token) {
  if (!game.user.isGM || !token || !canvas?.scene) return false;
  const pic = showAllPicture(recordOf(token));
  if (!pic) { ui.notifications.warn("MHP.ShowAll.Nothing", { localize: true }); return false; }
  const packet = cleanPacket({ scene: canvas.scene.id, token: token.id, img: pic.img, fallback: pic.fallback, crop: pic.crop, accent: accentFor(token, pic.img),
    name: pic.name, ms: cfg().showAllMs, depth: peekDepth(pic.img) ?? null });
  if (!packet) return false;
  let packed;
  try { packed = S.replay.pack(packet); } catch (e) { ui.notifications.warn("MHP.ShowAll.Clock", { localize: true }); console.warn(`${MODULE_ID} | show to all`, e); return false; }
  S.replay.emit(S.bus, BUS_SHOW, packed, { scene: canvas.scene.id });
  return true;
}
