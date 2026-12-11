/* Batch AG: the app must never show the answer marker or an option rationale — only the option value. */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { srv, port } = await serve(ROOT);
const dump = JSON.parse(fs.readFileSync(path.join(ROOT, 'thermo-review-dump.json'), 'utf8'));

const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'th-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 900 });
await page.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' }); await sleep(1800);

const rationaleFragments = dump.questions.flatMap(q => q.options.filter(l => !/— correct$/.test(l)).map(l => l.split('  — ')[1]));
let checked = 0, leaks = [];
for (let n = 0; n < 21; n++) {
  await page.evaluate(() => { location.hash = '#practice'; });
  await sleep(400);
  await page.evaluate(qid => startQuiz([qid], 'Single retained question'), 'thermo-' + n);
  await sleep(800);
  const state = await page.evaluate(() => ({
    text: document.querySelector('#content').innerText,
    options: [...document.querySelectorAll('[data-option], .option, button')].map(b => b.innerText).filter(Boolean).join(' | '),
    blocked: /Blocked:/.test(document.body.innerText) || /blocked/.test(location.hash)
  }));
  if (state.blocked) { leaks.push(`Q${n + 1} blocked`); continue; }
  checked++;
  const shown = state.text;
  if (/— correct/.test(shown)) leaks.push(`Q${n + 1} shows a correct marker`);
  for (const frag of rationaleFragments) {
    if (frag && frag.length > 25 && shown.includes(frag)) leaks.push(`Q${n + 1} shows a rationale: ${frag.slice(0, 40)}`);
  }
  /* every option value must still be visible */
  const values = dump.questions[n].options.map(l => l.replace(/^\*?\s*/, '').split('  — ')[0].trim());
  const missing = values.filter(v => !shown.includes(v));
  if (missing.length) leaks.push(`Q${n + 1} hides option ${missing.join(',')}`);
}
ok('all 21 Thermodynamics questions open in the practice view', checked === 21, `${checked}/21 opened`);
ok('the app never shows the answer marker', !leaks.some(l => /correct marker/.test(l)), leaks.filter(l => /correct marker/.test(l)).join(' | ') || 'none');
ok('the app never shows an option rationale', !leaks.some(l => /rationale/.test(l)), leaks.filter(l => /rationale/.test(l)).slice(0, 2).join(' | ') || `${rationaleFragments.length} rationales absent from the page`);
ok('every option value is shown', !leaks.some(l => /hides option/.test(l)), leaks.filter(l => /hides option/.test(l)).slice(0, 2).join(' | ') || 'all four per question');
await browser.close(); await srv.close?.();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
