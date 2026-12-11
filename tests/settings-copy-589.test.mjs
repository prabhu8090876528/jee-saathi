/* Batch 589 — the Settings copy matches what the backup carries, and two spacing defects */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.argv[2] || '/scratch/work/bb';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b589-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
const go = async h => { await p.goto(`http://127.0.0.1:${port}/candidate.html${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2500)); };

await go('#settings');
const set = await p.evaluate(() => {
  const t = document.querySelector('#content').innerText;
  const a = [...document.querySelectorAll('#content a')].filter(x => /PDF backup/i.test(x.textContent))[0];
  const par = a ? a.parentElement : null, prev = par ? par.previousElementSibling : null;
  return { text: t,
    excludesSlope: /does not include[^.]*Slope progress/i.test(t) || /Separate Slope progress is not in the study backup/i.test(t),
    excludesDrafts: /Not covered: AI Hub prompt drafts/i.test(t),
    draftsCardWrong: /Not part of the study backup\. Includes personal text/.test(t) && /prompt drafts and the subject\/exam Coach choice/.test(t),
    inP: a ? !!a.closest('p') : null,
    gapAbove: (par && prev) ? Math.round(par.getBoundingClientRect().top - prev.getBoundingClientRect().bottom) : null };
});
check(!set.excludesSlope, 'no Settings sentence says Slope progress is excluded');
check(!set.excludesDrafts, 'no Settings sentence says Hub prompt drafts are excluded');
check(!set.draftsCardWrong, 'the drafts card no longer claims the drafts are outside the study backup');
check(set.text.includes('Coach mode choice'), 'the Coach mode choice is still listed as not covered');
check(set.inP === false, `the PDF backup button is not inside a paragraph (parent gap ${set.gapAbove}px)`);
check(set.gapAbove !== null && set.gapAbove >= 8, `the button sits at least 8px below the sentence (${set.gapAbove}px)`);

await go('#review');
const rec = await p.evaluate(() => {
  const cards = [...document.querySelectorAll('#content .card')];
  const a = cards.find(c => /Mistake review due/i.test(c.innerText));
  const c = cards.find(c => /Chapter revision/i.test(c.innerText));
  return (a && c) ? Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null;
});
check(rec !== null && rec >= 8, `the two Recall cards have at least 8px between them (${rec}px)`);

await go('#today');
const today = await p.evaluate(() => {
  const btns = [...document.querySelectorAll('#content button, #content a.btn')];
  const a = btns.find(x => /Practise 5 questions/.test(x.textContent));
  const c = btns.find(x => /^Open chapter$/.test(x.textContent.trim()));
  return (a && c) ? Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null;
});
check(today !== null && today >= 8, `the Today buttons have at least 8px between them (${today}px)`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
