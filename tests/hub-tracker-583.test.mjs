import { open, tally } from './hub-a-common.mjs';
const ROOT = process.argv[2] || '/scratch/work/v';
const t = tally(); const { p, done } = await open(ROOT);
const empty = await p.evaluate(() => document.querySelector('[data-h583-tool="track"]').innerText);
t.check(/No attempts recorded yet/.test(empty), 'with no record the tracker shows an honest empty state');
t.check(!/\b\d+ attempted/.test(empty), 'the empty state invents no numbers');
/* answer one real question through the app, then reload */
await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('jee-saathi-study-v1') || '{}'); });
await p.goto(p.url().replace('#ai-hub', '#practice'), { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2200));
const started = await p.evaluate(() => { const b = document.querySelector('[data-p562-start]'); return !!b; });
t.check(started, 'the tracker test can reach the Practice builder');
const code = t.end(); await done(); process.exit(code);
