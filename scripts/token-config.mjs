// The GM's per-token switch (proposal P4, reduced by the owner's decision: no picture choice, no per-token override):
// "no hover portrait" and "also for the owner", in the Appearance tab of Token Config and Prototype Token Config. The
// inputs are named flags.<module>.<flag>, so core's own form submit stores them (TokenConfig and PrototypeTokenConfig both
// expand the form data into the document update).
// Phase 4: the crop preset (core/crop.mjs) is the ACTOR's (every token of it), so its select has no form name: a change is
// written to the base actor's flag at once. No depth button here (owner 2026-12-02: ai-gen has one on the sheet).
import { MODULE_ID, FLAGS } from "./constants.mjs";
import { CROP_KEYS, cleanCrop } from "./core/crop.mjs";

function inject(app, element) {
  if (!game.user.isGM) return;
  const root = element instanceof HTMLElement ? element : app.element;
  const tab = root?.querySelector('.tab[data-tab="appearance"]');
  if (!tab || tab.querySelector(".mhp-token-config")) return;
  const doc = app.document ?? app.token;
  const flag = (k) => (doc?.getFlag?.(MODULE_ID, k) ?? doc?.flags?.[MODULE_ID]?.[k]) === true;
  const L = (k) => game.i18n.localize(`MHP.TokenConfig.${k}`);
  const fs = document.createElement("fieldset");
  fs.className = "mhp-token-config";
  const row = (key) => {
    const g = document.createElement("div");
    g.className = "form-group";
    const id = `${app.id}-mhp-${key}`;
    g.innerHTML = `<label for="${id}"></label><div class="form-fields"><input type="checkbox" id="${id}" name="flags.${MODULE_ID}.${key}"></div><p class="hint"></p>`;
    g.querySelector("label").textContent = L(`${key}.Name`);
    g.querySelector("p.hint").textContent = L(`${key}.Hint`);
    g.querySelector("input").checked = flag(key);
    return g;
  };
  const legend = document.createElement("legend");
  legend.textContent = L("Legend");
  fs.append(legend, row(FLAGS.hide), row(FLAGS.hideOwner));
  const actor = doc?.baseActor ?? doc?.actor ?? app.actor ?? null;
  if (actor) fs.append(cropRow(app, actor, L));
  tab.append(fs);
}

/** The actor's crop preset: written to the base actor at once (not part of the token form). */
function cropRow(app, actor, L) {
  const g = document.createElement("div");
  g.className = "form-group mhp-crop";
  const id = `${app.id}-mhp-crop`;
  g.innerHTML = `<label for="${id}"></label><div class="form-fields"><select id="${id}"></select></div><p class="hint"></p>`;
  g.querySelector("label").textContent = L("crop.Name");
  g.querySelector("p.hint").textContent = L("crop.Hint");
  const sel = g.querySelector("select");
  const now = cleanCrop(actor.getFlag(MODULE_ID, FLAGS.crop)) || "full";
  for (const k of CROP_KEYS) sel.append(new Option(game.i18n.localize(`MHP.Crop.${k}`), k, false, k === now));
  sel.addEventListener("change", async (ev) => {
    ev.stopPropagation();
    const v = cleanCrop(sel.value) || "full";
    try {
      if (v === "full") await actor.unsetFlag(MODULE_ID, FLAGS.crop); else await actor.setFlag(MODULE_ID, FLAGS.crop, v);
    } catch (e) { console.warn(`${MODULE_ID} | crop`, e); ui.notifications.error(e.message); }
  });
  return g;
}

export function installTokenConfig() {
  Hooks.on("renderTokenConfig", inject);
  Hooks.on("renderPrototypeTokenConfig", inject);
}
