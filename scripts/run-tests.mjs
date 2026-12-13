import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const suites = [
  'auth/test.js',
  ...readdirSync('accounting')
    .filter((f) => /^test-.*\.mjs$/.test(f))
    .sort()
    .map((f) => join('accounting', f)),
];

let failed = 0;
for (const suite of suites) {
  console.log(`\n=== ${suite} ===`);
  try {
    execFileSync(process.execPath, [suite], { stdio: 'inherit' });
  } catch {
    failed++;
    console.error(`FAIL: ${suite}`);
  }
}
console.log(`\n${suites.length} suites run, ${failed} failed.`);
process.exit(failed ? 1 : 0);
