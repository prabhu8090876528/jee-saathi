/* Batch 565 — 0a: the practice builder must respond to every subject tab and chapter tick. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.argv[2] || '/scratch/work/treeH0';
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b565-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 900 });
await page.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-p562-start]', { timeout: 8000 });
await new Promise(r => setTimeout(r, 300));

const count = () => page.evaluate(() => document.querySelectorAll('[data-p562-pack]').length);
// the expected Physics chapter count is derived from the build, not typed
const _html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const _subj = {}; const _start = _html.indexOf('const PACKS = [') + 'const PACKS = '.length;
const _packsSrc = _html.slice(_start);
const _packs = JSON.parse(_packsSrc.slice(0, (() => { let d = 0, en = 0, inS = false, es = false; for (let k = 0; k < _packsSrc.length; k++) { const c = _packsSrc[k]; if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; } if (c === '"') { inS = true; continue; } if (c === '[') d++; else if (c === ']') { d--; if (d === 0) { en = k + 1; break; } } } return en; })()));
_packs.forEach(p => { _subj[p.id] = p.subject; });
// the expected Physics chapter count is read from the app's own COVERAGE table
const _cov = _html.match(/COVERAGE\s*=\s*(\{[\s\S]*?\n\s*\};)/);
let expectedPhysics = 22;
try {
  const _obj = eval('(' + _cov[1].replace(/;\s*$/, '') + ')');
  expectedPhysics = (_obj.chapters || []).filter(c => c.subject === 'Physics').length;
} catch (e) { console.log('could not read COVERAGE, falling back to 22'); }
const physCount = await count();
check(physCount === expectedPhysics, `Physics shows ${expectedPhysics} chapters (${physCount})`);

for (const [sub, min] of [['Chemistry', 11], ['Maths', 7]]) {
  await page.evaluate(s => document.querySelector(`[data-p562-subject="${s}"]`).click(), sub);
  await new Promise(r => setTimeout(r, 450));
  const n = await count();
  check(n >= min && n !== physCount, `${sub} tab re-renders its own chapter list (${n})`);
}
await page.evaluate(() => document.querySelector('[data-p562-subject="Physics"]').click());
await new Promise(r => setTimeout(r, 450));

// tick a chapter: the checked state and the question count must change
const before = await page.evaluate(() => document.querySelector('#content').innerText.match(/(\d+) questions selected/)[1]);
await page.evaluate(() => document.querySelector('[data-p562-pack="forcelaw"]').click());
await new Promise(r => setTimeout(r, 450));
const after = await page.evaluate(() => document.querySelector('#content').innerText.match(/(\d+) questions selected/)[1]);
const onState = await page.evaluate(() => document.querySelector('[data-p562-pack="forcelaw"]').className.indexOf('on') >= 0);
check(onState, 'the ticked chapter shows a checked state');
check(Number(after) > Number(before), `the question count changes on a tick (${before} -> ${after})`);

// a round from each subject
for (const [sub, pack] of [['Physics', 'forcelaw'], ['Chemistry', 'equil'], ['Maths', 'complexno']]) {
  await page.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-p562-start]', { timeout: 8000 });
  await new Promise(r => setTimeout(r, 300));
  await page.evaluate(s => document.querySelector(`[data-p562-subject="${s}"]`).click(), sub);
  await new Promise(r => setTimeout(r, 450));
  await page.evaluate(p => document.querySelector(`[data-p562-pack="${p}"]`).click(), pack);
  await new Promise(r => setTimeout(r, 450));
  await page.evaluate(() => document.querySelector('[data-p562-start]').click());
  await new Promise(r => setTimeout(r, 900));
  const opts = await page.evaluate(() => document.querySelectorAll('[data-act="option"]').length);
  check(opts > 0, `a round starts from ${sub} (${opts} option controls)`);
}
await browser.close(); srv.close();
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
