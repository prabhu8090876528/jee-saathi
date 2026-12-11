import { open, tally } from './hub-a-common.mjs';
const ROOT = process.argv[2] || '/scratch/work/w';
const t = tally(); const { p, done } = await open(ROOT);
const txt = await p.evaluate(() => document.querySelector('[data-h584-tool="gap"]').innerText);
t.check(/No attempts recorded yet|Not enough practice data/.test(txt), 'the gap finder refuses to name a weakness without data');
t.check(/at least 5 recorded attempts|at least 5 recorded/.test(txt) || /No attempts recorded/.test(txt), 'it states the five-attempt rule');
t.check(!/%/.test(txt) || /right of/.test(txt), 'it prints no invented percentage when there is no data');
const code = t.end(); await done(); process.exit(code);
