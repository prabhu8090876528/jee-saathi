/* Batch 645 — every date-sensitive suite must pass in every timezone at any hour. */
import { spawnSync } from 'child_process';
import path from 'path';
const ROOT = process.argv[2] || '/scratch/work/h45';
const SUITES = ['mock-640.test.mjs', 'mock-636.test.mjs', 'weekly-635.test.mjs', 'catchup-635.test.mjs', 'shell-643.test.mjs', 'backup-588.test.mjs'];
const CASES = [
  { tz: 'Asia/Kolkata', fake: '00:30' },
  { tz: 'Asia/Kolkata', fake: '23:30' },
  { tz: 'America/Los_Angeles', fake: '00:30' },
  { tz: 'America/Los_Angeles', fake: '23:30' }
];
let bad = 0;
for (const c of CASES) {
  for (const s of SUITES) {
    const r = spawnSync('node', [path.join(ROOT, 'tests', s), ROOT], {
      env: { ...process.env, TZ: c.tz, SAATHI_FAKE_CLOCK: c.fake },
      encoding: 'utf8', timeout: 240000
    });
    const line = (r.stdout || '').split('\n').filter(l => /^TOTAL/.test(l)).pop() || 'NO TOTAL';
    const ok = /FAIL 0/.test(line);
    if (!ok) bad++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.tz} ${c.fake}  ${s.padEnd(22)} ${line}`);
  }
}
console.log(`\nMATRIX ${bad === 0 ? 'ALL PASS' : bad + ' FAILURES'}`);
process.exit(bad ? 1 : 0);
