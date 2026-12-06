// Vendored files equal their sources (drift test), the moinen-sync copy equals its manifest, and the module's static
// rules: manifest files exist, en/pl keys match and cover every key the code uses, keybindings unbound by default, no
// hard-coded /modules/ URL, no jQuery, the pure core imports nothing from Foundry glue.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test, done } from "./t.mjs";
import { check, VENDORED, sourcePath, bodyOf } from "./vendor.mjs";

const mod = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(mod, p), "utf8");
const walk = (dir) => fs.readdirSync(path.join(mod, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name).replaceAll("\\", "/")]));
const ours = walk("scripts").filter((f) => f.endsWith(".mjs") && !f.startsWith("scripts/shared/") && !f.startsWith("scripts/vendor/"));

await test("vendored copies are byte-identical to their sources (when the source is next to us)", () => {
  for (const r of check()) assert.ok(r.ok, `${r.v.dest}: ${r.why}`);
  for (const v of VENDORED) if (fs.existsSync(sourcePath(v))) assert.equal(bodyOf(read(v.dest)), fs.readFileSync(sourcePath(v), "utf8"));
});

await test("the vendored identity rule is the one Talking Heads uses (cast-pure re-exports it)", async () => {
  const th = path.resolve(mod, "../moinens-talking-heads/scripts/spectacle/cast-pure.mjs");
  if (!fs.existsSync(th)) return;
  assert.match(fs.readFileSync(th, "utf8"), /from "\.\.\/identity-pure\.mjs";/);
});

await test("moinen-sync copy equals its manifest", () => {
  const tool = path.resolve(mod, "../../dev-shared/moinen-sync/sync.mjs");
  if (!fs.existsSync(tool)) return;
  const r = spawnSync(process.execPath, [tool, "--check", "."], { cwd: mod, encoding: "utf8" });
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
});

await test("moinen-color copy equals its manifest; the frame accent samples through it (no sampler of its own)", () => {
  assert.match(read("scripts/accent.mjs"), /import \{ suggestHex \} from "\.\/shared\/color\/palette\.mjs";/);
  const tool = path.resolve(mod, "../../dev-shared/moinen-color/sync.mjs");
  if (!fs.existsSync(tool)) return;
  const r = spawnSync(process.execPath, [tool, "--check", "."], { cwd: mod, encoding: "utf8" });
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
});

await test("manifest: every file exists, id, socket, manifest URLs", () => {
  const m = JSON.parse(read("module.json"));
  assert.equal(m.id, "moinens-hover-portraits");
  assert.equal(m.socket, true);
  for (const f of [...m.esmodules, ...m.styles, ...m.languages.map((l) => l.path)]) assert.ok(fs.existsSync(path.join(mod, f)), f);
  assert.equal(m.manifest, "https://github.com/Hexnen/moinens-hover-portraits/releases/latest/download/module.json");
  assert.equal(m.download, `https://github.com/Hexnen/moinens-hover-portraits/releases/download/v${m.version}/module.zip`);
  assert.deepEqual(m.relationships.recommends.map((r) => r.id).sort(), ["moinens-ai-gen", "moinens-talking-heads"]);
});

await test("lang: en and pl have the same keys, and cover every key the code names", () => {
  const en = JSON.parse(read("lang/en.json")), pl = JSON.parse(read("lang/pl.json"));
  assert.deepEqual(Object.keys(en).sort(), Object.keys(pl).sort());
  const src = [...ours, ...walk("templates")].map(read).join("\n");
  for (const k of new Set([...src.matchAll(/["'`](MHP\.[A-Za-z]+(?:\.[A-Za-z-]+)+)["'`]/g)].map((x) => x[1]))) assert.ok(k in en, `missing ${k}`);
  // built keys: positions, frames, settings names / hints of the client settings, keybindings, badges
  for (const p of ["auto", "token", "top-left", "top-right", "bottom-left", "bottom-right", "left-middle", "right-middle"]) assert.ok(`MHP.Position.${p}` in en, p);
  for (const k of ["enabled", "position", "size", "maxPx", "delay", "motion", "depth"]) for (const s of ["Name", "Hint"]) assert.ok(`MHP.Settings.${k}.${s}` in en, `${k}.${s}`);
  for (const k of ["showAll", "hold", "pin", "toggleLocal"]) for (const s of ["Name", "Hint"]) assert.ok(`MHP.Keys.${k}.${s}` in en, `${k}.${s}`);
  for (const k of ["hidden", "disguised"]) assert.ok(`MHP.Badge.${k}` in en, k);
  for (const k of ["hide", "hideOwner", "crop"]) for (const s of ["Name", "Hint"]) assert.ok(`MHP.TokenConfig.${k}.${s}` in en);
  for (const k of ["full", "bust", "face"]) assert.ok(`MHP.Crop.${k}` in en, k);
});

await test("keybindings: all unbound by default (no clash with core or other modules)", () => {
  const src = read("scripts/keys.mjs");
  assert.match(src, /editable: \[\], precedence: P/);
  assert.doesNotMatch(src, /editable: \[\{/);
});

await test("no hard-coded /modules/ URLs, no jQuery, settings registered in init", () => {
  for (const f of ours) {
    const s = read(f);
    assert.doesNotMatch(s, /["'`]\/modules\//, `${f}: use getRoute`);
    assert.doesNotMatch(s, /\$\(|jQuery/, `${f}: no jQuery`);
  }
  assert.match(read("scripts/module.mjs"), /Hooks\.once\("init", \(\) => \{\s+registerSettings\(HoverSettingsApp\);\s+registerKeys\(\);/);
});

await test("the pure core imports only core / vendor files and touches no Foundry global", () => {
  for (const f of ours.filter((x) => x.startsWith("scripts/core/"))) {
    const s = read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    for (const m of s.matchAll(/from "([^"]+)"/g)) assert.match(m[1], /^\.\/|^\.\.\/vendor\//, `${f} imports ${m[1]}`);
    assert.doesNotMatch(s, /\b(game|canvas|foundry|Hooks|ui|CONFIG|document|window)\s*[.?[(]/, f);
  }
});

await test("other modules only through their public APIs: no import from a sibling module, TH / ai-gen in one file each", () => {
  for (const f of ours) {
    const s = read(f);
    assert.doesNotMatch(s, /from "(\.\.\/)+(moinens-|moinen-)/, `${f} imports another module's file`);
    if (f !== "scripts/th.mjs") assert.doesNotMatch(s, /game\.modules\.get\((TH_ID|"moinens-talking-heads")\)/, `${f}: Talking Heads only through th.mjs`);
    if (f !== "scripts/aigen.mjs") assert.doesNotMatch(s, /game\.modules\.get\((AIGEN_ID|"moinens-ai-gen")\)/, `${f}: ai-gen only through aigen.mjs`);
  }
  // no local copy of the colour sampler: the shared library's vendored copy (scripts/shared/color) only, never a hand copy
  assert.ok(!walk("scripts").some((f) => /color-sample/.test(f)), "no color-sample copy here");
});

await test("owner 2026-12-02: no depth button at the tokens (token config has none); the scene tool is GM-only and local-engine", () => {
  const tc = read("scripts/token-config.mjs");
  assert.doesNotMatch(tc, /computeSceneDepth|scene-depth|api\.depth|depthApi/);
  const sd = read("scripts/scene-depth.mjs");
  assert.match(sd, /engine: "browser"/);
  assert.match(sd, /if \(!game\.user\.isGM \|\| !scene\) return null;/);
});

done();
