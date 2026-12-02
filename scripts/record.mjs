// The hovered token as a flat record for THIS viewer (core/visibility.mjs decides from it). Reads documents only; O(1).
import { MODULE_ID, FLAGS } from "./constants.mjs";

/** The started combat on the viewed scene, or null. */
export function activeCombat(sceneId = canvas?.scene?.id) {
  const c = game.combat;
  return c?.started && (!c.scene || c.scene.id === sceneId) ? c : null;
}

/** The record (core/visibility.mjs header) of a Token placeable for the current user. */
export function recordOf(token, user = game.user) {
  const doc = token?.document;
  if (!doc) return null;
  const actor = token.actor ?? null;
  const base = doc.actorLink ? actor : (doc.baseActor ?? actor);
  const proto = base?.prototypeToken ?? null;
  const combat = activeCombat(doc.parent?.id);
  const combatant = combat?.getCombatantsByToken?.(doc)?.[0] ?? null;
  return {
    isGM: !!user?.isGM,
    hasActor: !!actor,
    permission: actor ? Number(actor.getUserLevel?.(user) ?? 0) : 0,
    isOwner: !!(actor?.testUserPermission?.(user, "OWNER") || doc.testUserPermission?.(user, "OWNER")),
    owned: !!actor?.hasPlayerOwner,
    hidden: doc.hidden === true,
    visible: token.visible !== false,
    disposition: Number(doc.disposition ?? 0),
    detectionFiltered: !!token.detectionFilter,
    flagHide: doc.getFlag?.(MODULE_ID, FLAGS.hide) === true,
    flagHideOwner: doc.getFlag?.(MODULE_ID, FLAGS.hideOwner) === true,
    displayName: Number(doc.displayName ?? 0),
    inCombat: !!combat,
    isTurn: !!combat && combat.combatant?.tokenId === doc.id,
    actorImg: actor?.img ?? "",
    tokenSrc: doc.texture?.src ?? "",
    protoSrc: proto?.texture?.src ?? "",
    tokenName: doc.name ?? "",
    protoName: proto?.name ?? "",
    combatantName: combatant?.name ?? ""
  };
}
