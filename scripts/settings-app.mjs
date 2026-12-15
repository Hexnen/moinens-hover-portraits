// The one window for the world rules (proposal §3.2: ApplicationV2, one Save; the hub pattern of ai-gen). Client switches
// stay in core's Configure Settings. "Preview" shows the portrait of the selected (else hovered) token with the values in
// the form, without saving. The keybinding clashes of what the user bound are listed here. Phase 4: "Compute depth for
// scene" (scene-depth.mjs), also in the scene context menu.
import { MODULE_ID } from "./constants.mjs";
import { readWorld, setSetting, FRAMES } from "./settings.mjs";
import { PERM, IN_COMBAT, DISPOSITION_KEYS, cleanSettings, decide } from "./core/visibility.mjs";
import { SHOW_MS } from "./core/packet.mjs";
import { recordOf } from "./record.mjs";
import { clashes } from "./keys.mjs";
import * as presenter from "./presenter.mjs";
import { hoveredToken } from "./hover.mjs";
import { computeSceneDepth, depthApi } from "./scene-depth.mjs";
import { formOf } from "./core/world-form.mjs";
import { formBaseline } from "./shared/sync/index.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class HoverSettingsApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "mhp-settings",
    tag: "form",
    classes: ["mhp-settings"],
    window: { title: "MHP.Settings.Menu.Name", icon: "fa-solid fa-id-badge", contentClasses: ["standard-form"] },
    position: { width: 520, height: "auto" },
    form: { handler: HoverSettingsApp.#onSubmit, closeOnSubmit: true },
    actions: { preview: HoverSettingsApp.#onPreview, sceneDepth: HoverSettingsApp.#onSceneDepth }
  };

  static PARTS = {
    body: { template: `modules/${MODULE_ID}/templates/settings.hbs` },
    footer: { template: "templates/generic/form-footer.hbs" }
  };

  /** What the window showed (moinen-sync S8): Save writes only the fields changed since, onto the current world (HP-1). */
  #fb = null;

  async _prepareContext() {
    const w = readWorld();
    this.#fb = formBaseline(() => formOf(readWorld()));
    const rules = cleanSettings(w);
    const loc = (k) => game.i18n.localize(k);
    return {
      perm: [PERM.LIMITED, PERM.OBSERVER, PERM.OWNER].map((v) => ({ value: v, label: loc(`MHP.Perm.${Object.keys(PERM).find((k) => PERM[k] === v)}`), selected: v === rules.minPermission })),
      dispositions: Object.keys(DISPOSITION_KEYS).map((k) => ({ key: k, label: loc(`MHP.Disposition.${k}`), checked: rules.hideDispositions.includes(k) })),
      inCombat: IN_COMBAT.map((k) => ({ value: k, label: loc(`MHP.InCombat.${k}`), selected: k === rules.inCombat })),
      frames: FRAMES.map((k) => ({ value: k, label: loc(`MHP.Frame.${k}`), selected: k === w.frame })),
      showAllS: (Number(w.showAllMs) || SHOW_MS.initial) / 1000, showMin: SHOW_MS.min / 1000, showMax: SHOW_MS.max / 1000,
      nameplate: w.nameplate !== false,
      sceneDepth: { can: !!depthApi() && !!canvas?.scene, scene: canvas?.scene?.name ?? "" },
      clashes: clashes().map((c) => ({ action: loc(`MHP.Keys.${c.action}.Name`), key: c.key, others: c.others.join(", ") })),
      buttons: [
        { type: "button", action: "preview", icon: "fa-solid fa-eye", label: "MHP.Settings.Preview" },
        { type: "submit", icon: "fa-solid fa-floppy-disk", label: "SETTINGS.Save" }
      ]
    };
  }

  /** The form as stored values. */
  static #values(form) {
    const fd = new foundry.applications.ux.FormDataExtended(form).object;
    return {
      minPermission: Number(fd.minPermission),
      hideDispositions: Object.keys(DISPOSITION_KEYS).filter((k) => fd[`disp.${k}`] === true),
      inCombat: fd.inCombat,
      showAllMs: Math.round(Number(fd.showAllS) * 1000),
      frame: fd.frame,
      nameplate: fd.nameplate === true
    };
  }

  static async #onSubmit(event, form) {
    const v = HoverSettingsApp.#values(form);
    const fb = this.#fb ?? formBaseline(() => formOf(readWorld()));
    for (const [k, val] of Object.entries(v)) fb.set(k, val);
    await fb.save(async (patch) => { for (const [k, val] of Object.entries(patch)) await setSetting(k, val); });
  }

  static #onSceneDepth() { computeSceneDepth(canvas?.scene); }

  static #onPreview() {
    const token = canvas?.tokens?.controlled?.[0] ?? hoveredToken();
    if (!token) { ui.notifications.info("MHP.Settings.PreviewNone", { localize: true }); return; }
    const v = HoverSettingsApp.#values(this.element);
    const d = decide(recordOf(token), cleanSettings(v));
    if (!d.show) { ui.notifications.info("MHP.Settings.PreviewHidden", { localize: true }); return; }
    presenter.show({ key: "preview", kind: "preview", src: d.img, fallback: d.fallback, crop: d.crop, name: v.nameplate ? d.name : "", badges: d.badges, token, how: "preview", frame: v.frame });
    setTimeout(() => presenter.hide("preview"), 4000);
  }
}
