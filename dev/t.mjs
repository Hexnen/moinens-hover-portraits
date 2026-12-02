// Tiny test harness shared by the dev/test-*.mjs files (node only).
export let passed = 0;
export async function test(name, fn) {
  try { await fn(); passed++; console.log(`ok   ${name}`); }
  catch (e) { console.error(`FAIL ${name}\n`, e); process.exitCode = 1; }
}
export const done = () => console.log(`\n${passed} passed`);
