/* BATCH 831 — the GOING DEEPER block, checked in a real browser on all 17 sections.

   Batch 830 rendered the paragraphs past index 4 but put their screen styles inside @media print, so on
   screen the block had no left border and no eyebrow. This suite opens each of the 17 sections, counts the
   paragraphs against the content, checks three sections that have no extra fields, and checks that a page
   carrying the block does not scroll sideways at 430 px.

   node tests/deeper-831.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => {
  if (ok) { pass++; console.log('PASS  ' + label); }
  else { fail++; console.log('FAIL  ' + label + (detail ? ' :: ' + detail : '')); }
};

const html = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');
const start = html.indexOf('const PACKS = ') + 'const PACKS = '.length;
const packs = JSON.parse((() => {
  let d = 0, inS = false, es = false;
  for (let k = start; k < html.length; k++) {
    const c = html[k];
    if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; }
    if (c === '"') { inS = true; continue; }
    if (c === '[') d++; else if (c === ']') { d--; if (d === 0) return html.slice(start, k + 1); }
  }
  throw new Error('PACKS not parsed');
})());

/* the 17 sections that carry extra paragraphs, straight from the content */
const WITH_EXTRA = [];
for (const p of packs) {
  (p.sections || []).forEach((s, i) => {
    const more = Array.isArray(s) ? s.slice(5).filter(x => String(x || '').trim()) : [];
    if (more.length) WITH_EXTRA.push({ pack: p.id, idx: i, more });
  });
}
console.log('      sections with extra paragraphs: ' + WITH_EXTRA.length);

/* three packs that carry none */
const WITHOUT = ['units', 'forcelaw', 'motion'].map(id => {
  const p = packs.find(x => x.id === id);
  const idx = (p.sections || []).findIndex(s => !(Array.isArray(s) && s.length > 5));
  return { pack: id, idx: idx < 0 ? 0 : idx };
});

/* ---- the styles must be screen rules, not print-only ---- */
const prAt = html.indexOf('@media print{');
const screenAt = html.indexOf('.deeper{border-left:3px solid');
check(screenAt > 0 && screenAt < prAt, 'the .deeper screen rules sit outside @media print', 'screen ' + screenAt + ' print ' + prAt);
check(/@media print\{[\s\S]*?\.deeper\{border-left:\.5pt/.test(html), 'print keeps its own thinner border');
check(/\.deeper\{[^}]*break-inside:avoid|\.deeper\{[^}]*page-break-inside:avoid/.test(html),
  'the print block protects .deeper from a page split');

/* ---- drive the browser ---- */
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
});
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 900 });
const wait = ms => new Promise(r => setTimeout(r, ms));

async function open(pack, idx) {
  await page.goto(`http://127.0.0.1:${port}/${PAGE}#learn/${pack}/notes/${idx}`, { waitUntil: 'domcontentloaded', timeout: 12000 });
  await wait(450);
  return await page.evaluate(() => {
    const d = document.querySelector('.deeper');
    const ps = d ? [...d.querySelectorAll('p')] : [];
    const cs = d ? getComputedStyle(d) : null;
    return {
      blocks: document.querySelectorAll('.deeper').length,
      paras: ps.length,
      texts: ps.map(p => (p.textContent || '').trim()),
      borderLeft: cs ? cs.borderLeftWidth : '',
      eyebrow: d && d.querySelector('.eyebrow') ? getComputedStyle(d.querySelector('.eyebrow')).textTransform : '',
      scrolls: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
    };
  });
}

/* the 17 sections */
let seen = 0, wrongCount = [], wrongText = [], noBorder = [], sideways = [];
for (const s of WITH_EXTRA) {
  const got = await open(s.pack, s.idx);
  seen++;
  if (got.blocks !== 1) { wrongCount.push(s.pack + '#' + s.idx + ': ' + got.blocks + ' blocks'); continue; }
  if (got.paras !== s.more.length) wrongCount.push(s.pack + '#' + s.idx + ': ' + got.paras + ' of ' + s.more.length);
  for (let k = 0; k < s.more.length; k++) {
    if ((got.texts[k] || '').indexOf(String(s.more[k]).slice(0, 40)) !== 0) {
      wrongText.push(s.pack + '#' + s.idx + ' para ' + k);
      break;
    }
  }
  if (got.borderLeft === '0px' || got.borderLeft === '') noBorder.push(s.pack + '#' + s.idx);
  if (got.scrolls) sideways.push(s.pack + '#' + s.idx);
}
check(seen === WITH_EXTRA.length, 'all ' + WITH_EXTRA.length + ' sections were opened', seen + ' opened');
check(wrongCount.length === 0, 'each section shows a GOING DEEPER block with the right paragraph count', wrongCount.slice(0, 4).join(' | '));
check(wrongText.length === 0, 'each paragraph text matches the content', wrongText.slice(0, 4).join(' | '));
check(noBorder.length === 0, 'the block has its left border on screen (batch 830 put this rule inside print)', noBorder.slice(0, 4).join(' | '));
check(sideways.length === 0, 'no page with the block scrolls sideways at 430 px', sideways.slice(0, 4).join(' | '));

/* three sections without extra fields */
const leaked = [];
for (const w of WITHOUT) {
  const got = await open(w.pack, w.idx);
  if (got.blocks !== 0) leaked.push(w.pack + '#' + w.idx + ': ' + got.blocks + ' blocks');
}
check(leaked.length === 0, 'a section with no extra paragraphs shows no block', leaked.join(' | '));

await browser.close();
srv.close();

console.log('      opened ' + seen + ' sections with the block and ' + WITHOUT.length + ' without');
console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
