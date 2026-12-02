// "Compute depth for scene" (phase 4; owner: manual, GM only; no depth buttons at the tokens, ai-gen has its own on the
// character sheet). Every picture a viewer of the scene's tokens may get as a hover (core/visibility.mjs scenePictures)
// that has no depth map yet is run through ai-gen's own depth engine (api.depth.run, version >= 2) with the free LOCAL
// engine forced (engine "browser": never a paid call, whatever the image type says) and that type's other settings.
// ai-gen asks the GM before any model download and holds the GPU while a model runs (its gpu-hold); this file adds the
// list, one confirmation, a progress bar and the summary. One run at a time.
import { lookupDepth, api as aigenApi } from "./aigen.mjs";
import { recordOf } from "./record.mjs";
import { scenePictures, usablePath } from "./core/visibility.mjs";
import { isVideoPath } from "./images.mjs";
import { warmScene } from "./preload.mjs";
import { warn } from "./constants.mjs";

export const DEPTH_API_MIN = 2;
let running = null;   // {scene, total, done, failed, current}

const L = (k, data) => (data ? game.i18n.format(`MHP.SceneDepth.${k}`, data) : game.i18n.localize(`MHP.SceneDepth.${k}`));

/** ai-gen's api.depth when it can force the local engine (version >= 2), else null. GM only (players have no api.depth). */
export function depthApi() {
  const d = aigenApi()?.depth;
  return d && Number(d.version) >= DEPTH_API_MIN && typeof d.run === "function" ? d : null;
}

export const sceneDepthStatus = () => (running ? { ...running } : null);

/** The scene's hover pictures without a depth map: [{src, doc}] (doc = whose type settings ai-gen uses). */
export async function missingDepth(scene) {
  const pairs = (scene?.tokens?.contents ?? []).map((td) => ({ td, r: recordOf(td) })).filter((p) => p.r);
  const out = [];
  for (const src of scenePictures(pairs.map((p) => p.r))) {
    if (isVideoPath(src) || (await lookupDepth(src))) continue;
    const owner = pairs.find((p) => usablePath(p.r.actorImg) === src);
    const doc = owner ? (owner.td.baseActor ?? owner.td.actor) : (pairs.find((p) => usablePath(p.r.tokenSrc) === src)?.td ?? null);
    out.push({ src, doc });
  }
  return out;
}

/** Run it for a scene (default: the viewed one). @returns {Promise<{total, done, failed, stopped}|null>} */
export async function computeSceneDepth(scene = canvas?.scene) {
  if (!game.user.isGM || !scene) return null;
  if (running) { ui.notifications.info(L("Busy")); return null; }
  const D = depthApi();
  if (!D) { ui.notifications.warn(L("NoAigen")); return null; }
  const todo = await missingDepth(scene);
  if (!todo.length) { ui.notifications.info(L("Nothing", { scene: scene.name })); return { total: 0, done: 0, failed: 0, stopped: false }; }
  const ok = await foundry.applications.api.DialogV2.confirm({
    window: { title: L("Title") }, content: `<p>${foundry.utils.escapeHTML(L("Confirm", { n: todo.length, scene: scene.name }))}</p>`,
    rejectClose: false, modal: true
  });
  if (!ok) return null;
  running = { scene: scene.id, total: todo.length, done: 0, failed: 0, current: "" };
  const bar = ui.notifications.info(L("Progress", { i: 0, n: todo.length }), { progress: true });
  let stopped = false;
  const r = running;
  try {
    for (const [i, it] of todo.entries()) {
      r.current = it.src;
      const step = (code) => bar.update({ pct: i / todo.length, message: `${L("Progress", { i: i + 1, n: todo.length })} ${it.src.split("/").pop()} (${code})` });
      step("read");
      try {
        await D.run({ path: it.src, document: it.doc, engine: "browser", onStatus: (code) => step(code) });
        r.done++;
      } catch (e) {
        if (e?.cancelled || e?.name === "AbortError") { stopped = true; break; }
        r.failed++;
        warn(`scene depth: ${it.src}`, e);
      }
    }
  } finally {
    running = null;
  }
  const out = { total: r.total, done: r.done, failed: r.failed, stopped };
  bar.update({ pct: 1, message: L(stopped ? "Stopped" : "Done", out) });
  warmScene();
  return out;
}

/** The scene context menu (scene navigation and the Scenes sidebar both use getSceneContextOptions; GM only). */
export function installSceneDepthMenu() {
  Hooks.on("getSceneContextOptions", (_app, options) => {
    options.push({
      label: "MHP.SceneDepth.Menu", icon: '<i class="fa-solid fa-layer-group"></i>',
      visible: () => game.user.isGM && !!depthApi(),
      onClick: (_ev, li) => { const s = game.scenes.get(li?.dataset?.sceneId ?? li?.dataset?.entryId); if (s) computeSceneDepth(s); }
    });
  });
}
