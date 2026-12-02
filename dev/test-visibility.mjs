// core/visibility.mjs: who sees which picture (proposal §5 + owner decisions 2026-12-02).
import assert from "node:assert/strict";
import { test, done } from "./t.mjs";
import { decide, showAllPicture, fallbackOf, cropFor, scenePictures, pictureOf, nameVisible, usablePath, isDefaultIcon, cleanSettings, publicNameOf, PERM, DISP, DISPLAY } from "../scripts/core/visibility.mjs";

const base = (o = {}) => ({
  isGM: false, hasActor: true, permission: PERM.LIMITED, isOwner: false, owned: false, hidden: false, visible: true,
  disposition: DISP.NEUTRAL, detectionFiltered: false, flagHide: false, flagHideOwner: false, displayName: DISPLAY.HOVER,
  inCombat: false, isTurn: false, actorImg: "worlds/w/portraits/hero.webp", tokenSrc: "worlds/w/tokens/hero.webp",
  protoSrc: "worlds/w/tokens/hero.webp", tokenName: "Hero", protoName: "Hero", combatantName: "", ...o
});
const S = cleanSettings({});

await test("defaults: Limited is Foundry's rule for the actor picture", () => {
  assert.equal(S.minPermission, PERM.LIMITED);
  assert.deepEqual(S.hideDispositions, []);
  assert.equal(S.inCombat, "show");
  assert.deepEqual(cleanSettings({ minPermission: 0, hideDispositions: ["hostile", "x", "hostile"], inCombat: "nope" }), { minPermission: PERM.LIMITED, hideDispositions: ["hostile"], inCombat: "show" });
});

await test("player with Limited sees the actor portrait and the name (HOVER)", () => {
  const d = decide(base(), S);
  assert.equal(d.show, true);
  assert.equal(d.img, "worlds/w/portraits/hero.webp");
  assert.equal(d.name, "Hero");
  assert.deepEqual(d.badges, []);
});

await test("player without permission sees nothing (no token fallback: the picture is always the portrait)", () => {
  const d = decide(base({ permission: PERM.NONE }), S);
  assert.equal(d.show, false);
  assert.equal(d.why, "permission");
  assert.equal(decide(base({ permission: PERM.LIMITED }), { minPermission: PERM.OBSERVER }).why, "permission");
});

await test("hidden / not visible / secret / imprecise never leak to players", () => {
  assert.equal(decide(base({ hidden: true }), S).why, "hidden");
  assert.equal(decide(base({ visible: false }), S).why, "not-visible");
  assert.equal(decide(base({ disposition: DISP.SECRET }), S).why, "secret");
  assert.equal(decide(base({ disposition: DISP.SECRET, permission: PERM.OBSERVER }), S).show, true, "secret is no secret to an observer (core isSecret)");
  assert.equal(decide(base({ detectionFiltered: true }), S).why, "imprecise");
  assert.equal(decide(base({ hidden: true, isOwner: true, permission: PERM.OWNER }), S).show, false, "a hidden token is hidden from its owner too");
});

await test("hide flag and dispositions: owners exempt unless 'also for the owner'", () => {
  assert.equal(decide(base({ flagHide: true }), S).why, "flag");
  assert.equal(decide(base({ flagHide: true, isOwner: true, permission: PERM.OWNER }), S).show, true);
  assert.equal(decide(base({ flagHide: true, flagHideOwner: true, isOwner: true, permission: PERM.OWNER }), S).why, "flag");
  const h = cleanSettings({ hideDispositions: ["hostile"] });
  assert.equal(decide(base({ disposition: DISP.HOSTILE }), h).why, "disposition");
  assert.equal(decide(base({ disposition: DISP.HOSTILE, isOwner: true, permission: PERM.OWNER }), h).show, true);
  assert.equal(decide(base({ disposition: DISP.NEUTRAL }), h).show, true);
});

await test("GM sees everything, with badges", () => {
  const d = decide(base({ isGM: true, hidden: true, permission: PERM.OWNER, visible: false, flagHide: true }), S);
  assert.equal(d.show, true);
  assert.deepEqual(d.badges, ["hidden"]);
});

await test("disguise: players get the token texture and the token-side name; GM the real portrait + badge", () => {
  const r = base({ tokenSrc: "worlds/w/tokens/civilian.webp", tokenName: "Civilian", protoName: "Hero" });
  const p = decide(r, S);
  assert.equal(p.show, true);
  assert.equal(p.img, "worlds/w/tokens/civilian.webp");
  assert.equal(p.name, "Civilian");
  assert.equal(p.masked, true);
  const g = decide({ ...r, isGM: true }, S);
  assert.equal(g.img, "worlds/w/portraits/hero.webp");
  assert.deepEqual(g.badges, ["disguised"]);
  assert.equal(decide(base({ combatantName: "???" }), S).img, "worlds/w/tokens/hero.webp", "renamed combatant masks");
  assert.equal(decide(base({ combatantName: "???" }), S).name, "???");
  assert.equal(decide(base({ tokenName: "Stranger" }), S).img, "worlds/w/tokens/hero.webp", "renamed token masks");
  assert.equal(decide(base({ tokenName: "Hero (2)" }), S).masked, false, "the (2) suffix is not a disguise");
  assert.equal(decide(base({ protoSrc: "worlds/w/tokens/hero-*.webp", tokenSrc: "worlds/w/tokens/hero-3.webp" }), S).masked, false, "wildcard prototype");
});

await test("Show to all keeps the disguise (also when the GM sends it) and sends only a public name", () => {
  const r = base({ isGM: true, tokenSrc: "worlds/w/tokens/civilian.webp", tokenName: "Civilian", protoName: "Hero" });
  assert.deepEqual(showAllPicture(r), { img: "worlds/w/tokens/civilian.webp", fallback: "", crop: "full", name: "Civilian" });
  assert.deepEqual(showAllPicture(base({ isGM: true, displayName: DISPLAY.OWNER, cropActor: "face" })), { img: "worlds/w/portraits/hero.webp", fallback: "worlds/w/tokens/hero.webp", crop: "face", name: "" });
  assert.equal(showAllPicture(base({ hasActor: false })), null);
});

await test("placeholder portrait: the token texture (automatic); both placeholders: nothing", () => {
  assert.equal(pictureOf(base({ actorImg: "icons/svg/mystery-man.svg" })), "worlds/w/tokens/hero.webp");
  assert.equal(decide(base({ actorImg: "icons/svg/mystery-man.svg", tokenSrc: "icons/svg/mystery-man.svg", protoSrc: "icons/svg/mystery-man.svg" }), S).why, "no-picture");
  assert.equal(isDefaultIcon("icons/svg/mystery-man.svg"), true);
  assert.equal(isDefaultIcon("worlds/x/icons/svg/a.webp"), false);
});

await test("combat rule applies to every viewer", () => {
  assert.equal(decide(base({ inCombat: true }), cleanSettings({ inCombat: "hide" })).why, "combat");
  assert.equal(decide(base({ inCombat: true, isGM: true }), cleanSettings({ inCombat: "hide" })).why, "combat");
  assert.equal(decide(base({ inCombat: true }), cleanSettings({ inCombat: "turn" })).why, "not-turn");
  assert.equal(decide(base({ inCombat: true, isTurn: true }), cleanSettings({ inCombat: "turn" })).show, true);
  assert.equal(decide(base({ inCombat: true }), S).show, true);
});

await test("name plate follows the display mode", () => {
  assert.equal(nameVisible(base({ displayName: DISPLAY.NONE })), false);
  assert.equal(nameVisible(base({ displayName: DISPLAY.OWNER_HOVER })), false);
  assert.equal(nameVisible(base({ displayName: DISPLAY.OWNER_HOVER, isOwner: true })), true);
  assert.equal(nameVisible(base({ displayName: DISPLAY.ALWAYS })), true);
  assert.equal(nameVisible(base({ displayName: DISPLAY.NONE, isGM: true })), true);
  assert.equal(decide(base({ displayName: DISPLAY.NONE }), S).name, "");
  assert.equal(publicNameOf(base({ tokenName: "" })), "");
});

await test("paths: no wildcard, no data:/javascript:", () => {
  assert.equal(usablePath("worlds/a b/x.webp"), "worlds/a b/x.webp");
  assert.equal(usablePath("https://x.y/a.png"), "https://x.y/a.png");
  assert.equal(usablePath("data:image/png;base64,AAAA"), "");
  assert.equal(usablePath("javascript:alert(1)"), "");
  assert.equal(usablePath("tokens/thug-*.webp"), "");
  assert.equal(usablePath(42), "");
});

await test("404 fallback (owner 2026-12-02): the token art; none for a disguise or when it is the picture itself", () => {
  const d = decide(base(), S);
  assert.equal(d.img, "worlds/w/portraits/hero.webp");
  assert.equal(d.fallback, "worlds/w/tokens/hero.webp");
  assert.equal(decide(base({ tokenSrc: "worlds/w/tokens/civilian.webp", tokenName: "Civilian" }), S).fallback, "", "masked: shows the texture already");
  assert.equal(decide(base({ actorImg: "icons/svg/mystery-man.svg" }), S).fallback, "", "placeholder portrait: the texture IS the picture");
  assert.equal(fallbackOf(base({ tokenSrc: "icons/svg/cowled.svg" }), "x.webp"), "");
  assert.equal(fallbackOf(base({ tokenSrc: "tokens/a-*.webp" }), "x.webp"), "");
});

await test("crop: the actor's preset only on the actor's portrait; a disguise or the token art always whole", () => {
  assert.equal(decide(base({ cropActor: "face" }), S).crop, "face");
  assert.equal(decide(base({ cropActor: "nonsense" }), S).crop, "full");
  assert.equal(decide(base({ cropActor: "bust", tokenSrc: "worlds/w/tokens/civilian.webp", tokenName: "Civilian" }), S).crop, "full");
  assert.equal(decide(base({ cropActor: "bust", isGM: true, tokenSrc: "worlds/w/tokens/civilian.webp", tokenName: "Civilian" }), S).crop, "bust", "the GM sees the portrait");
  assert.equal(decide(base({ cropActor: "face", actorImg: "icons/svg/mystery-man.svg" }), S).crop, "full");
  assert.equal(cropFor(base({ cropActor: "face" }), "worlds/w/tokens/hero.webp"), "full", "the fallback is not cropped");
});

await test("scene pictures for the depth tool: the portrait and a disguise's texture, each once", () => {
  const list = scenePictures([base(), base({ tokenSrc: "worlds/w/tokens/civilian.webp", tokenName: "Civilian" }), base(), base({ hasActor: false }), null]);
  assert.deepEqual(list, ["worlds/w/portraits/hero.webp", "worlds/w/tokens/civilian.webp"]);
  assert.deepEqual(scenePictures([base({ actorImg: "icons/svg/mystery-man.svg" })]), ["worlds/w/tokens/hero.webp"]);
});

done();
