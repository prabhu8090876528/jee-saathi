/* Batch 587 — every card shortcut lands with its own tool visible, and the mock card is a sibling */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.argv[2] || '/scratch/work/z';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b587-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', goalMin: 60, at: '2026-01-01T00:00:00Z' })); } catch (e) {} });
const SHORTCUTS = [['StudyPlanner', 'planner'], ['Flashcards', 'flash'], ['Notes/Summaries', 'notes'],
  ['Mindmaps', 'mind'], ['GapFinder', 'gap'], ['Tracker360', 'track']];
for (const [card, tool] of SHORTCUTS) {
  await p.goto(`http://127.0.0.1:${port}/candidate.html#ai-hub`, { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 4000));
  const exists = await p.evaluate(c => !!document.querySelector('[data-hub-open="' + c + '"]'), card);
  check(exists, `the ${card} card exists`);
  await p.evaluate(c => { const e = document.querySelector('[data-hub-open="' + c + '"]'); if (e) e.click(); }, card);
  await new Promise(r => setTimeout(r, 1000));
  const top = await p.evaluate(t => {
    const el = document.querySelector('[data-h583-tool="' + t + '"],[data-h584-tool="' + t + '"]');
    return el ? Math.round(el.getBoundingClientRect().top) : null;
  }, tool);
  check(top !== null && top >= 0 && top <= 300, `the ${tool} tool lands in the first screen (top ${top}px)`);
}
await p.goto(`http://127.0.0.1:${port}/candidate.html#ai-hub`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 4000));
const nest = await p.evaluate(() => {
  const find = re => { const b = [...document.querySelectorAll('.card b')].find(x => re.test(x.textContent)); return b ? b.closest('.card') : null; };
  const mock = find(/Timed mock test/), exam = find(/^Exam countdown/);
  return { mock: !!mock, exam: !!exam, nested: !!(mock && exam && exam !== mock && exam.contains(mock)) };
});
check(nest.mock && nest.exam, 'both the Exam countdown and Timed mock test cards exist');
check(!nest.nested, 'the Timed mock test card is a sibling, not a child, of the Exam countdown card');
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
