# Moinen's Hover Portraits: developer notes

Plan and binding owner decisions: `Data/dev-shared/hover-portrait-proposal.md` (section "Decyzje właściciela (2026-12-02)").

## Layout

- `scripts/core/` pure rules, tested in Node, no Foundry globals: `visibility.mjs` (who sees which picture),
  `placement.mjs` (size + auto position), `machine.mjs` (hover state machine), `motion.mjs` (CSS tilt),
  `packet.mjs` ("Show to all" packet), `gate.mjs` (which ai-gen library version we accept, with the reason when not),
  `flat-reason.mjs` (why a card has no depth layer: choice / none / fault), `crop.mjs` (crop presets),
  `num.mjs`.
- `scripts/*.mjs` Foundry glue, one job per file: `record.mjs` (token -> record), `decision.mjs`, `hover.mjs` (hooks +
  machine), `presenter.mjs` (one show: picture, CSS tilt, depth layer, timings, 404 fallback), `overlay.mjs` (the live
  hover element), `card.mjs` (the card DOM, shared by the hover and the pins), `pins.mjs` (pinned cards), `th.mjs`
  (Talking Heads public API only), `accent.mjs` (frame accent: TH intro colour, else the vendored moinen-color sampler),
  `scene-depth.mjs` ("Compute depth for scene" through ai-gen `api.depth.run` v2), `depth.mjs` (WebGL layer through `api.parallaxLib`), `images.mjs` (decoded `<img>` cache),
  `preload.mjs`, `screen.mjs` (viewport + obstacles), `show-all.mjs` (moinen-sync bus), `keys.mjs`, `settings.mjs`,
  `settings-app.mjs`, `token-config.mjs`, `aigen.mjs`, `flat-reason.mjs` (a flat card's reason: log line, GM hint for a
  fault, `api.status().flat`), `api.mjs`, `module.mjs`.
- `scripts/vendor/` byte-identical copies of Talking Heads files (header + `// ---- copy below ----`); refresh with
  `node dev/vendor.mjs`, checked by `dev/test-vendor-structure.mjs`.
- `scripts/shared/sync/` moinen-sync, vendored by `node ../../dev-shared/moinen-sync/sync.mjs .` (checked with `--check`).

## Checks

- `node dev/run-tests.mjs` (all Node tests). `test-aigen-contract.mjs` reads the installed ai-gen's `parallax-lib.mjs`
  (version + export names) and fails when the gate would refuse it (fix-depth 2026-12-02: ai-gen's v2 turned every card flat).
- Live repro of fix-depth: `Data/dev-shared/harness/suites/mhp-fixdepth.mjs` (the owner's two Industrial Yard actors, their index
  entries verbatim; `--only BEFORE` on a HEAD copy, `--only AFTER` writes `dev/shots/fix-depth/`).
- From `Data/modules`: `node --expose-internals moinen-maps/dev/free-identifiers.test.mjs moinens-hover-portraits/scripts` (must say ok).
- Live: `Data/dev-shared/harness/suites/mhp.mjs` (GM + Test Gracz 1, real mouse hovers, latency, leaks, screenshots + webm
  into `dev/shots/`). A lane needs a junction `FoundryVTT-<lane>\Data\modules\moinens-hover-portraits` -> this folder and
  a server restart before the first run (Foundry reads the module list at start); the suite enables the module in the
  lane world. `lane-prep.ps1 down` restores the world; remove the junction afterwards.
  Suite notes: run with `--gpu` (real WebGL); the measured page is fronted (`Page.bringToFront`), a background page
  runs timers / rAF at 1 Hz and every latency becomes seconds; the lane's Data holds only part of the main world's
  pictures, so the suite picks actors whose portrait (and map) answer 200; it waits for moinen-maps' "Opening the scene".

## Done (phases 0-4)

- Phase 0: `api.parallaxLib` in ai-gen (`scripts/parallax/parallax-lib.mjs`, apiVersion 4), incl. the shared
  `loadPortraitAsset` (`portrait-asset.mjs`), `portraitDrawOptions` and `portraitMotionInput` (`portrait-core.mjs`),
  which the sheet portraits now use too.
- Phase 1: flat core, permissions, disguise, auto position, state machine, settings window, token flags, keybindings
  (all unbound), Show to all.
- Phase 2: depth portrait via `api.parallaxLib`, springs toward the pointer relative to the token, ai-gen FX, cost
  guard, CSS tilt without ai-gen / without a map.
- Phase 3: TH apiVersion 3 (added at the source): `api.stage.has/highlight/clear` (`stage-highlight.mjs`, pure
  `stagedFor` in `state.mjs`), `api.intro.colorsOf`, `api.colors` (TH's own `color-sample.mjs`). A staged character gets
  no hover, its bust glows (local, one at a time, intro colour else TH's warm default). Frame accent = intro colour,
  else the sampled colour (`suggestHex` of the shared moinen-color library, vendored in `scripts/shared/color/` since
  2026-12-06: the same sampler TH's and ai-gen's `api.colors` give, without needing either module).
- Owner 2026-12-02: a portrait that fails (404) falls back to the token art (remembered 30 s).
- Phase 4: "Compute depth for scene" (settings window + scene context menu, GM only, local engine forced, ai-gen asks
  before any model download; ai-gen `api.depth` version 2 takes `document`, `engine`, `onStatus`), crop preset per actor
  (full / bust / face, token config section, actor flag), position "at the token" (follows pans), pinned portraits
  (pin key, max 6, click to unpin, the live hover avoids them, cleared on scene change). No depth buttons at tokens
  (owner).

## Left

- Phase 5 (release): commit, public repo `Hexnen/moinens-hover-portraits`, topic `foundry`, release v0.1.0 (CI in
  `.github/workflows/release.yml`), install check on snieg.
- Visual pass: the look follows the family by hand (ink card, yellow skewed name plate). The proposal asks for an
  impeccable-skill agent pass and a video for the owner before release. Pinned cards are flat (no depth / tilt); a tall
  portrait pins narrow and its name plate wraps.
- Busts / expressions (G3): the owner decided "image = always the actor portrait"; busts are not planned.
- "Compute depth for scene" is verified up to ai-gen's download question (declined in tests: no download); a full run
  with the models present is not yet checked live.
