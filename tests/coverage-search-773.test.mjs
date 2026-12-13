/* BATCH 773 — the coverage search box must filter, not throw.
   Opens #coverage and drives the real controls: type, press "Find chapters". Asserts the search
   shrinks the list to a matching chapter, that a word matching nothing says so instead of showing
   everything, that no page error is raised, and that the three filters which already worked keep
   their counts (Class 12 = 37, Class 11 + Chemistry = 26, drafts = 23).

   The page opens on Class 11 (94 entries). Every case starts from that default, because the filter
   state survives a same-document hash change.

   node tests/coverage-search-773.test.mjs <ROOT> [PAGE] [TAG] */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' :: ' + detail : ''}`); ok ? pass++ : fail++; };

const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 932 });
const errors = [];
page.on('pageerror', e => errors.push(String(e).split('\n')[0].slice(0, 140)));
const wait = ms => new Promise(r => setTimeout(r, ms));
const base = `http://127.0.0.1:${port}/${PAGE}`;

const pressFind = async () => {
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find(b => /find chapters/i.test(b.textContent || ''));
    if (btn) btn.click();
  });
  await wait(700);
};
const read = () => page.evaluate(() => ({
  rows: document.querySelectorAll('.coverage-entry').length,
  titles: [...document.querySelectorAll('.coverage-entry h3')].map(h => h.textContent.trim()),
  msg: (document.querySelector('[data-coverage-count]') || {}).textContent || '',
  errored: !!document.querySelector('[data-coverage-error]')
}));
const openCoverage = async () => {
  await page.goto(base + '#coverage', { waitUntil: 'load' });
  await wait(900);
};
const resetFilters = async () => {
  await page.evaluate(() => {
    const k = document.querySelector('#coverage-class'); if (k) { k.value = '11'; k.dispatchEvent(new Event('change', { bubbles: true })); }
    const s = document.querySelector('#coverage-subject'); if (s) { s.value = 'All'; s.dispatchEvent(new Event('change', { bubbles: true })); }
    const d = document.querySelector('#coverage-drafts'); if (d) d.checked = false;
    const q = document.querySelector('#coverage-query'); if (q) { q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); }
  });
  await pressFind();
};
const typeQuery = async v => page.evaluate(val => {
  const q = document.querySelector('#coverage-query');
  q.value = val; q.dispatchEvent(new Event('input', { bubbles: true }));
}, v);

await openCoverage();
await resetFilters();
const base0 = await read();
console.log(`      chapters on the default Class 11 map: ${base0.rows}`);
check(base0.rows > 0, 'the coverage map renders chapter rows', String(base0.rows));
const TOTAL = base0.rows;

/* ---------- a word that is in a chapter title ---------- */
await typeQuery('thermodynamics');
await pressFind();
const thermo = await read();
check(thermo.rows > 0 && thermo.rows < TOTAL, 'searching "thermodynamics" shrinks the list', `${thermo.rows} of ${TOTAL}`);
check(thermo.titles.some(t => /thermodynamics/i.test(t)), 'the matching chapter is still listed', thermo.titles.slice(0, 3).join(' | '));
check(errors.length === 0, 'no page error while the search ran', errors.slice(0, 2).join(' | '));

/* the word the owner reported */
await openCoverage();
await resetFilters();
await typeQuery('thermo');
await pressFind();
const thermo2 = await read();
check(thermo2.rows > 0 && thermo2.rows < TOTAL, 'searching "thermo" shrinks the list too', `${thermo2.rows} of ${TOTAL}`);
check(errors.length === 0, 'no page error on "thermo"', errors.slice(0, 2).join(' | '));

/* ---------- a word that matches nothing ---------- */
await openCoverage();
await resetFilters();
await typeQuery('zzzqqq');
await pressFind();
const none = await read();
check(none.rows === 0, 'a word that matches nothing shows no chapter rows', String(none.rows));
check(none.rows !== TOTAL, 'it does not fall back to the whole map', `${none.rows} vs ${TOTAL}`);
check(/nothing matched/i.test(none.msg), 'the page says nothing matched', none.msg.slice(0, 80));
check(errors.length === 0, 'no page error on a word that matches nothing', errors.slice(0, 2).join(' | '));

/* ---------- the three filters that already worked ---------- */
await openCoverage();
await resetFilters();
await page.evaluate(() => { const c = document.querySelector('#coverage-class'); c.value = '12'; c.dispatchEvent(new Event('change', { bubbles: true })); });
await pressFind();
check((await read()).rows === 37, 'Class 12 still shows 37 chapters', String((await read()).rows));

await openCoverage();
await resetFilters();
await page.evaluate(() => {
  const k = document.querySelector('#coverage-class'); k.value = '11'; k.dispatchEvent(new Event('change', { bubbles: true }));
  const s = document.querySelector('#coverage-subject'); s.value = 'Chemistry'; s.dispatchEvent(new Event('change', { bubbles: true }));
});
await pressFind();
check((await read()).rows === 26, 'Class 11 + Chemistry still shows 26 chapters', String((await read()).rows));

await openCoverage();
await resetFilters();
await page.evaluate(() => { document.querySelector('#coverage-drafts').checked = true; });
await pressFind();
check((await read()).rows === 23, 'the drafts filter still shows 23 chapters', String((await read()).rows));

/* ---------- and the search composes with a filter ---------- */
await typeQuery('equilibrium');
await pressFind();
const both = await read();
check(both.rows >= 0 && both.rows < 23, 'drafts + a search narrows further instead of throwing', `${both.rows} of 23`);
check(errors.length === 0, 'no page error across every filter combination', errors.slice(0, 2).join(' | '));

check(TOTAL > 0, 'the suite checked real rows, so it cannot pass by checking nothing', `${TOTAL} rows at the start`);

await browser.close();
srv.close();
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}  [${TAG}]`);
process.exit(fail ? 1 : 0);
