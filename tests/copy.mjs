import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.env.U_ROOT || new URL('..',import.meta.url).pathname;
const OUT = process.env.U_OUT || new URL('./.tmp',import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const results = []; const errs = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'un-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 140)); });
page.on('pageerror', e => errs.push('pageerror: ' + e.message.slice(0, 140)));
const url = `http://127.0.0.1:${port}/candidate.html`;
const go = h => page.evaluate(x => { location.hash = x }, h).then(() => sleep(650));
const text = () => page.evaluate(() => document.querySelector('#content').innerText.replace(/\n+/g, ' '));

await page.setViewport({ width: 390, height: 1000 });
await page.goto(url, { waitUntil: 'domcontentloaded' }); await sleep(1700);

/* ---------- 1. the counts come from PACKS, not from a typed number ---------- */
const counts = await page.evaluate(() => {
  const t = PACKS.length;
  const c = PACKS.filter(p => (p.sections && p.sections.length) || (p.formulas && p.formulas.length)).length;
  return { total: t, content: c, practice: t - c, notePages: PACKS.reduce((n, p) => n + p.sections.length, 0), formulaCards: PACKS.reduce((n, p) => n + p.formulas.length, 0) };
});
ok('the app derives 11 packs, all 11 with notes and formulas', counts.total === 11 && counts.content === 11 && counts.practice === 0, JSON.stringify(counts));

await go('#library');
let lib = await text();
ok('the library notice states the derived split and keeps "not complete textbook chapters"',
   lib.indexOf('11 selected Class 11 foundation packs') >= 0 && /all 11 with short notes and formula cards/.test(lib) && /not 11 complete textbook chapters/.test(lib),
   (lib.match(/[^.]*selected Class 11 foundation packs[^.]*\./) || [''])[0].slice(0, 150));
ok('no pack-count "six" survives in the library copy', !/six[^.]{0,30}packs?/i.test(lib), (lib.match(/six[^.]{0,30}packs?/i) || [''])[0]);
await go('#settings');
const bodyHTML = await page.evaluate(() => document.body.innerHTML);
ok('the edition card states the same split', /11 selected foundation packs/.test(bodyHTML) && /all 11 with short notes and formula cards/.test(bodyHTML), '');
const bodyText = await page.evaluate(() => document.body.innerText);
ok('no un-substituted template expression is visible anywhere', bodyText.indexOf('${') < 0, (bodyText.match(/\$\{[^}]*\}/) || [''])[0]);
await go('#library');

await go('#formulas');
let form = await text();
ok('the formula desk says the cards come from the packs that have them',
   /Formula cards from the 11 packs that have them/.test(form), (form.match(/Formula cards from[^.]*\./) || [''])[0].slice(0, 120));
ok('the formula desk count is derived from the data, not typed',
   new RegExp('includes the ' + counts.formulaCards + ' formula cards').test(form), (form.match(/includes the \d+ formula cards/) || [''])[0]);

await go('#coverage');
let cov = await text();
ok('the coverage note drops "checked" and states the derived count',
   cov.indexOf('The ' + counts.total + ' foundation packs remain separate and labelled.') >= 0 && !/checked foundation packs remain/.test(cov), '');
ok('no "checked" is used for packs anywhere on that page', !/checked[^.]{0,20}packs?/.test(cov), (cov.match(/checked[^.]{0,20}packs?/) || [''])[0]);

await go('#definitely-not-a-route');
let nf = await text();
ok('the not-found page states the derived pack count', new RegExp('Choose one of the ' + counts.total + ' study packs').test(nf), nf.slice(0, 80));

/* ---------- 2. static scan: no typed pack-count literal left in the source ---------- */
const src = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const typed = (src.match(/(?:^|[^\w$])(?:[Ss]ix|6)\s+(?:selected|selective|study|foundation|checked)?\s*packs?\b/g) || []);
ok('no typed "six packs" / "6 packs" literal remains in the source', typed.length === 0, typed.slice(0, 3).join(' | ') || 'none');

/* ---------- 3. every navigation link resolves ---------- */
const links = await page.evaluate(() => {
  const set = new Set();
  document.querySelectorAll('#sidebar a[href^="#"], #content a[href^="#"], nav a[href^="#"], .tabbar a[href^="#"]').forEach(a => set.add(a.getAttribute('href')));
  return [...set];
});
let broken = [];
for (const href of links) {
  await page.evaluate(h => { location.hash = h.slice(1); }, href); await sleep(420);
  const t = await page.evaluate(() => document.querySelector('#content').innerText);
  if (/That page is not here/.test(t)) broken.push(href);
}
ok('every nav, library, home and tab-bar link resolves to a real page', broken.length === 0, `${links.length} links checked${broken.length ? '; broken: ' + broken.slice(0, 4).join(', ') : ''}`);

/* ---------- 4. guessed routes are refused, not broken links ---------- */
for (const guess of ['#learn', '#tracker', '#catchup']) {
  await page.evaluate(h => { location.hash = h.slice(1); }, guess); await sleep(500);
  const t = await page.evaluate(() => document.querySelector('#content').innerText);
  ok(`${guess} correctly shows "That page is not here" (guessed route, not a link)`, /That page is not here/.test(t), t.split('\n')[0]);
}

console.log('\nerrors:', errs.length ? errs.slice(0, 4).join('\n') : '(none)');
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
fs.writeFileSync(`${OUT}/results-copy.json`, JSON.stringify({ results, errs }, null, 2));
await browser.close(); srv.close();
process.exit(fails.length ? 1 : 0);
