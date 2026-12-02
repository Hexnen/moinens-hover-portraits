// The module's node test run: every dev/test-*.mjs, one node process each, from the module folder. No Foundry, no network.
//   node dev/run-tests.mjs [filter]
// Then, from the modules folder: node --expose-internals moinen-maps/dev/free-identifiers.test.mjs moinens-hover-portraits/scripts
// Exit code 1 when any file fails (or the filter matches nothing).
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const mod = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const filter = process.argv[2] ?? "";
const files = readdirSync(path.join(mod, "dev")).filter((f) => /^test-.*\.mjs$/.test(f) && f.includes(filter)).sort();
if (!files.length) { console.log(`no dev/test-*.mjs matches "${filter}"`); process.exit(1); }
const failed = [];
for (const f of files) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join("dev", f)], { cwd: mod, encoding: "utf8", timeout: 120000 });
  const out = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim().split(/\r?\n/);
  const ok = r.status === 0;
  if (!ok) failed.push(f);
  console.log(`${ok ? "ok  " : "FAIL"} ${f} (${((Date.now() - t0) / 1000).toFixed(1)} s) ${out.at(-1) ?? ""}`);
  if (!ok) console.log(out.slice(-40).map((l) => `     ${l}`).join("\n"));
}
console.log(failed.length ? `\n${failed.length} of ${files.length} files FAILED: ${failed.join(", ")}` : `\nall ${files.length} files passed`);
process.exit(failed.length ? 1 : 0);
