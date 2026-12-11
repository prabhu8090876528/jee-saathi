/* Batch R: the new note pages and formula cards, the search, the tabs and the
 * 480-vs-483 comparison for the six existing packs.
 * node tests/notes-formulas.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.X_ROOT || path.join(here, '..');
const SEED = process.env.X_SEED || '/scratch/work/seed483';
const results = []; const errs = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NEW = ['seq', 'work', 'bond'];
const OLD = ['motion', 'forces', 'mole', 'atom', 'trig', 'quadratic'];

async function open(root) {
  const { srv, port } = await serve(root);
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'nf-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  page.on('pageerror', e => errs.push(e.message.slice(0, 120)));
  await page.setViewport({ width: 390, height: 1000 });
  await page.goto(`http://127.0.0.1:${port}/candidate.html`, { waitUntil: 'domcontentloaded' }); await sleep(1700);
  return { srv, browser, page };
}

const app = await open(ROOT);
const page = app.page;
const go = h => page.evaluate(x => { location.hash = x }, h).then(() => sleep(550));

/* ---- 1. every new note page renders cleanly ---- */
let pagesChecked = 0, pageProblems = [];
for (const pack of NEW) {
  for (let i = 0; i < 5; i++) {
    await go(`learn/${pack}/notes/${i}`);
    const r = await page.evaluate(() => {
      const c = document.querySelector('#content');
      const t = c.innerText;
      return { text: t, h2: (c.querySelector('h2') || {}).innerText || '',
        worked: /WORKED USE/.test(t), trap: /WATCH THE TRAP/.test(t),
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        raw: /\$\{|\$\$|\\frac|\\sqrt|\\times|\\left|\\right|\\\(|\\\)/.test(t) };
    });
    pagesChecked++;
    if (!r.h2 || !r.worked || !r.trap || r.overflow || r.raw) pageProblems.push(`${pack}/${i} h2=${!!r.h2} worked=${r.worked} trap=${r.trap} overflow=${r.overflow} raw=${r.raw}`);
  }
}
ok('all 15 new note pages render with a title, a worked use and a trap, no overflow and no raw markup',
   pagesChecked === 15 && pageProblems.length === 0, pageProblems.slice(0, 3).join(' | ') || '15 pages clean');

/* ---- 2. every new formula card renders cleanly ---- */
let cardsChecked = 0, cardProblems = [];
for (const pack of NEW) {
  await go(`learn/${pack}/formulas`);
  const r = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.formula-card')];
    return { n: cards.length,
      bad: cards.filter(c => {
        const t = c.innerText;
        return !/When it works/.test(t) || !/Units/.test(t) || !/One quick use/.test(t) || /\$\{|\$\$|\\frac|\\sqrt/.test(t);
      }).length,
      emptyState: /No formulas in this pack/.test(document.querySelector('#content').innerText),
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 };
  });
  cardsChecked += r.n;
  if (r.n < 4 || r.bad || r.emptyState || r.overflow) cardProblems.push(`${pack}: ${r.n} cards, bad=${r.bad}, emptyState=${r.emptyState}, overflow=${r.overflow}`);
}
ok('the three packs show 4–6 formula cards each, each with conditions, units and a worked use',
   cardsChecked >= 15 && cardsChecked <= 18 && cardProblems.length === 0, `${cardsChecked} cards${cardProblems.length ? ' · ' + cardProblems.join(' | ') : ''}`);
ok('the Formulas empty state is no longer reachable for these packs',
   !/No formulas in this pack/.test(await (async () => { await go('learn/seq/formulas'); return page.evaluate(() => document.querySelector('#content').innerText); })()), '');

/* ---- 3. all 27 pack tabs still render ---- */
let tabProblems = [];
for (const pack of NEW.concat(OLD)) {
  for (const tab of ['notes', 'formulas', 'practice']) {
    await go(`learn/${pack}/${tab}`);
    const t = await page.evaluate(() => ({ text: document.querySelector('#content').innerText, nf: /That page is not here/.test(document.querySelector('#content').innerText) }));
    if (t.nf || t.text.trim().length < 40) tabProblems.push(`${pack}/${tab}`);
  }
}
ok('every pack’s Notes, Formulas and Practice tabs still render', tabProblems.length === 0, `${(NEW.length + OLD.length) * 3} tabs${tabProblems.length ? ' · ' + tabProblems.join(', ') : ''}`);

/* ---- 4. search finds the new content ---- */
const searches = [['common difference', 'seq'], ['sum to infinity', 'seq'], ['work–energy theorem', 'work'], ['spring', 'work'], ['formal charge', 'bond'], ['bond order', 'bond']];
let searchFails = [];
for (const [term] of searches) {
  await go('library');
  const hits = await page.evaluate(q => {
    const input = document.querySelector('#global-search');
    if (!input) return -1;
    input.value = q; input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('keyup', { bubbles: true }));
    return new Promise(res => setTimeout(() => res(document.querySelectorAll('#search-results a').length), 500));
  }, term);
  if (hits < 1) searchFails.push(term);
}
ok('search finds the new notes and formulas', searchFails.length === 0, searchFails.join(', ') || `${searches.length} terms found`);

/* ---- 5. the six existing packs are byte-identical to 480 ---- */
await app.browser.close(); app.srv.close();
const seed = await open(SEED);
const seedPage = seed.page;
const now = await open(ROOT);
const nowPage = now.page;
const pairs = [];
for (const pack of OLD) for (const tab of ['notes', 'formulas', 'practice']) {
  await seedPage.evaluate(h => { location.hash = h }, `learn/${pack}/${tab}`); await sleep(450);
  await nowPage.evaluate(h => { location.hash = h }, `learn/${pack}/${tab}`); await sleep(450);
  const a = await seedPage.evaluate(() => document.querySelector('#content').innerHTML);
  const b = await nowPage.evaluate(() => document.querySelector('#content').innerHTML);
  pairs.push([`${pack}/${tab}`, a === b]);
}
const differing = pairs.filter(p => !p[1]).map(p => p[0]);
ok('the six existing packs’ tabs are byte-identical between 480 and 483', differing.length === 0, `${pairs.length} tabs${differing.length ? ' · differ: ' + differing.slice(0, 3).join(', ') : ''}`);

await seed.browser.close(); seed.srv.close();
await now.browser.close(); now.srv.close();
console.log('\npage errors:', errs.length ? errs.slice(0, 3).join(' | ') : '(none)');
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
