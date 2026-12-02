// Vendored pure files (owner rule 2026-12-02: reuse through the source; vendor only what must run without its module, and
// then byte-identical, with a source header and a drift test). Each copy = our header + MARKER + the source's exact bytes.
//   node dev/vendor.mjs           copy again from the sibling modules (run after the source changed)
//   node dev/vendor.mjs --check   exit 1 when a copy differs from its source (sources that are not next to us are skipped)
// dev/test-vendor.mjs runs the check.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const mod = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const MARKER = "// ---- copy below ----\n";
export const VENDORED = Object.freeze([
  { dest: "scripts/vendor/text-pure.mjs", module: "moinens-talking-heads", src: "scripts/text-pure.mjs", why: "text and path cleaning (identity-pure.mjs imports it)" },
  { dest: "scripts/vendor/identity-pure.mjs", module: "moinens-talking-heads", src: "scripts/identity-pure.mjs", why: "the disguise / secret identity rule: must hold without Talking Heads" },
  { dest: "scripts/vendor/lru.mjs", module: "moinens-talking-heads", src: "scripts/expr/lru.mjs", why: "the byte-counted LRU of decoded pictures and depth assets" }
]);

export const sourcePath = (v) => path.resolve(mod, "..", v.module, v.src);
export const destPath = (v) => path.join(mod, v.dest);
const header = (v) =>
  `// COPY of ${v.module}/${v.src} (${v.why}), kept byte-identical below the marker line so this module works without\n` +
  `// ${v.module}. Do not edit here: change it in ${v.module} and run node dev/vendor.mjs (dev/test-vendor.mjs fails while the\n` +
  `// source sits next to this module and the two differ).\n`;

/** The copied body of a vendored file (after the marker), or null when the marker is missing. */
export function bodyOf(text) {
  const i = text.indexOf(MARKER);
  return i < 0 ? null : text.slice(i + MARKER.length);
}

export function check() {
  const out = [];
  for (const v of VENDORED) {
    const d = destPath(v), s = sourcePath(v);
    if (!fs.existsSync(d)) { out.push({ v, ok: false, why: "copy missing" }); continue; }
    const body = bodyOf(fs.readFileSync(d, "utf8"));
    if (body === null) { out.push({ v, ok: false, why: "marker missing" }); continue; }
    if (!fs.existsSync(s)) { out.push({ v, ok: true, why: "source not here (skipped)" }); continue; }
    const same = body === fs.readFileSync(s, "utf8");
    out.push({ v, ok: same, why: same ? "identical" : "DIFFERS from the source" });
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--check")) {
    const r = check();
    for (const x of r) console.log(`${x.ok ? "ok  " : "FAIL"} ${x.v.dest}: ${x.why}`);
    process.exit(r.every((x) => x.ok) ? 0 : 1);
  }
  for (const v of VENDORED) {
    const s = sourcePath(v);
    if (!fs.existsSync(s)) { console.log(`skip ${v.dest}: ${s} not found`); continue; }
    fs.mkdirSync(path.dirname(destPath(v)), { recursive: true });
    fs.writeFileSync(destPath(v), header(v) + MARKER + fs.readFileSync(s, "utf8"));
    console.log(`copied ${v.module}/${v.src} -> ${v.dest}`);
  }
}
