/* Batch 529 — notes-forces sample tests.
 * node tests/notes-forces.test.mjs
 * Every formula on the page is checked against the app's own forces pack, read from candidate.html. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.NFX_ROOT || path.join(here, '..');

const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- the pack, straight out of candidate.html ---------- */
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
function packs() {
  const i = html.indexOf('const PACKS = [');
  const st = html.indexOf('[', i);
  let d = 0, en = -1;
  for (let k = st; k < html.length; k++) {
    if (html[k] === '[') d++;
    else if (html[k] === ']') { d--; if (d === 0) { en = k + 1; break; } }
  }
  return JSON.parse(html.slice(st, en));
}
const PACK = packs().filter(p => p.id === 'forces')[0];
const cards = PACK.formulas;

/* symbols must be derivable from the pack's own formula text */
function lettersOf(f) { return (String(f).match(/[A-Za-zΣΔₛₖ]/g) || []); }

const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'nfx-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 900 });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://127.0.0.1:${port}/candidate.html#notes-forces`, { waitUntil: 'domcontentloaded' });
await sleep(1500);

const shown = await page.evaluate(() => ({
  page: !!document.querySelector('[data-nfx-page]'),
  h1: document.querySelector('.nsx h1')?.textContent || '',
  formulas: [...document.querySelectorAll('[data-nfx-formula]')].map(e => e.getAttribute('data-nfx-formula')),
  symbols: [...document.querySelectorAll('[data-nfx-symbols]')].map(e => e.getAttribute('data-nfx-symbols')),
  names: [...document.querySelectorAll('[data-nfx-card]')].map(e => e.getAttribute('data-nfx-card')),
  whens: [...document.querySelectorAll('[data-nfx-when]')].map(e => e.textContent),
  uses: [...document.querySelectorAll('[data-nfx-use]')].map(e => e.textContent),
  lines: [...document.querySelectorAll('.nsx p, .nsx li, .nsx .nsx-def span, .nsx .nsx-row span')].map(e => e.textContent.trim()).filter(Boolean),
  text: document.body.innerText,
  storage: Object.keys(localStorage).length
}));

ok('the page renders at #notes-forces', shown.page === true && /Forces/.test(shown.h1), shown.h1);
const kids = await page.evaluate(() => [...document.querySelector('#content').children].map(c => c.getAttribute('data-nfx-page') ? 'sample' : (c.className || c.tagName)));
ok('the route shows only this sample, with no stray app panel above it',
   kids.length === 1 && kids[0] === 'sample', JSON.stringify(kids));
ok('no page errors', errors.length === 0, errors[0] || 'none');

/* ---------- every formula on the page is the pack's own ---------- */
ok('the page shows one card per pack formula card', shown.formulas.length === cards.length, `${shown.formulas.length} vs ${cards.length}`);
const mismatched = cards.filter((c, i) => shown.formulas[i] !== c[1]);
ok('every formula string is the pack card text, character for character', mismatched.length === 0,
   mismatched.map(c => c[1]).join(' | ') || 'all match');
const missingName = cards.filter((c, i) => shown.names[i] !== c[0]);
ok('every card name is the pack card name', missingName.length === 0, missingName.map(c => c[0]).join(' | ') || 'all match');
const missingWhen = cards.filter((c, i) => shown.whens[i] !== c[2]);
ok('every condition line is the pack condition, character for character', missingWhen.length === 0,
   missingWhen.map(c => c[2]).join(' | ') || 'all match');
const missingUse = cards.filter((c, i) => shown.uses[i] !== c[4]);
ok('every use line is the pack worked use', missingUse.length === 0, missingUse.map(c => c[4]).join(' | ') || 'all match');

/* symbols: every letter of the pack formula is covered, and nothing extra is invented */
const symBad = cards.map((c, i) => {
  const syms = (shown.symbols[i] || '').split(',').filter(Boolean);
  const letters = new Set(lettersOf(c[1]));
  const covered = new Set();
  syms.forEach(s => lettersOf(s).forEach(ch => covered.add(ch)));
  const uncovered = [...letters].filter(ch => !covered.has(ch));
  const extra = syms.filter(s => !String(c[1]).includes(s));
  return { formula: c[1], syms, uncovered, extra };
});
ok('the friction symbol lines say relative slipping, not motion',
   /opposing the tendency of the surfaces to slip past each other/.test(shown.text) &&
   /kinetic friction, along the surface, opposing relative sliding of the surfaces/.test(shown.text),
   '');
ok('the accelerating-train short point is on the page',
   /Friction opposes relative slipping, not motion\./.test(shown.text), '');
ok('every symbol of every formula is listed', symBad.every(x => x.uncovered.length === 0),
   JSON.stringify(symBad.filter(x => x.uncovered.length).map(x => [x.formula, x.uncovered])));
ok('no symbol is listed that is not in the pack formula', symBad.every(x => x.extra.length === 0),
   JSON.stringify(symBad.filter(x => x.extra.length).map(x => [x.formula, x.extra])));
ok('every card carries formula, symbols, condition and use',
   shown.formulas.length === cards.length && shown.symbols.every(s => s.length > 3) &&
   shown.whens.every(w => w.length > 5) && shown.uses.every(u => u.length > 3), '');

/* ---------- short lines ---------- */
const longLines = shown.lines.filter(l => l.split(/\s+/).filter(Boolean).length > 24);
ok('no line on the page is over 24 words', longLines.length === 0, longLines.slice(0, 2).map(l => l.slice(0, 60)).join(' | ') || 'none');

/* ---------- the page is honest about what it is ---------- */
ok('the banner says private preview, not adopted', /Private preview sample · not adopted\./.test(shown.text), '');
ok('the Coach line is unchanged', /The Coach is a local guide to the current screen\. AI is not connected\./.test(shown.text), '');
ok('no "AI" appears except in the Coach line', (shown.text.split('AI is not connected').join('').match(/\bAI\b/g) || []).length === 0, '');
ok('the page touches no storage', shown.storage === 0, String(shown.storage));

/* ---------- geometry, targets, tab order ---------- */
const geo = await page.evaluate(() => ({
  hScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  contentScroll: (() => { const c = document.querySelector('#content'); return c ? c.scrollWidth > c.clientWidth + 1 : false; })(),
  targets: [...document.querySelectorAll('.nsx a, .nsx button, .nsx input, .nsx select')]
    .filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 44 || r.width < 44); }).length,
  focusables: [...document.querySelectorAll('.nsx a, .nsx button, .nsx input, .nsx select')].filter(e => e.getBoundingClientRect().width > 0).length
}));
ok('390 px: no horizontal overflow', !geo.hScroll && !geo.contentScroll, JSON.stringify({ h: geo.hScroll, c: geo.contentScroll }));
ok('every control is at least 44 px', geo.targets === 0, `${geo.targets} small`);
ok('the page has no interactive control that could trap focus', geo.focusables === 0, `${geo.focusables} focusable`);

/* ---------- unlinked ---------- */
const files = fs.readdirSync(ROOT).filter(f => /\.(html|js|mjs)$/.test(f) && f !== 'notes-forces.js');
const linked = files.filter(f => fs.readFileSync(path.join(ROOT, f), 'utf8').includes('notes-forces'));
ok('only candidate.html mentions the file, and only as a script tag',
   linked.length === 1 && linked[0] === 'candidate.html' && (html.match(/notes-forces/g) || []).length === 1, linked.join(', ') || 'none');

await browser.close(); srv.close();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
