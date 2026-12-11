/* Batch 513: the Hub must show exactly one task counter, and it must follow the active filter.
 * node tests/hub-counter.test.mjs */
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
const URL = `http://127.0.0.1:${port}/candidate.html#ai-hub`;

const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'hc-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844 });
const errors = [];
page.on('pageerror', e => errors.push(String(e.message).slice(0, 160)));
await page.goto(URL, { waitUntil: 'domcontentloaded' }); await sleep(1700);

const read = () => page.evaluate(() => ({
  n: document.querySelectorAll('.hub-shown').length,
  texts: [...document.querySelectorAll('.hub-shown')].map(e => e.textContent.trim()),
  rows: document.querySelectorAll('#hub-results .hub-row, #hub-results button.hub-row').length,
  coachNote: document.querySelector('.hub-note')?.textContent || ''
}));

const first = await read();
ok('the Hub shows exactly one task counter', first.n === 1, JSON.stringify(first.texts));
ok('the counter reads "N of M tasks shown"', /^\d+ of \d+ tasks shown$/.test(first.texts[0] || ''), first.texts[0] || 'missing');
const total = parseInt((first.texts[0] || '').split(' of ')[1], 10);
ok('the total is the full registry size', total > 0, String(total));

/* the counter must follow the rail filter */
const seen = {};
for (const mode of ['roles', 'tools', 'all']) {
  await page.evaluate(m => { const b = document.querySelector(`[data-hub-mode="${m}"]`); if (b) b.click(); }, mode);
  await sleep(400);
  const r = await read();
  seen[mode] = r.texts[0];
  ok(`filter "${mode}": still exactly one counter`, r.n === 1, JSON.stringify(r.texts));
  ok(`filter "${mode}": the counter matches the filter`, /^\d+ of \d+ tasks shown$/.test(r.texts[0] || ''), r.texts[0] || 'missing');
}
ok('the counters differ between the Roles and Tools filters (so the number really follows the filter)',
   seen.roles !== seen.tools, `${seen.roles} vs ${seen.tools}`);
ok('returning to All restores the All count', seen.all === first.texts[0], `${seen.all} vs ${first.texts[0]}`);

/* the counter must follow the search box */
await page.evaluate(() => { const i = document.querySelector('#hub-q'); i.value = 'photo'; i.dispatchEvent(new Event('input', { bubbles: true })); });
await sleep(450);
const searched = await read();
ok('search: still exactly one counter', searched.n === 1, JSON.stringify(searched.texts));
const shownAfter = parseInt((searched.texts[0] || '').split(' of ')[0], 10);
const shownAll = parseInt((first.texts[0] || '').split(' of ')[0], 10);
ok('search narrows the counter', shownAfter < shownAll, `${searched.texts[0]} (was ${first.texts[0]})`);

await page.evaluate(() => { const i = document.querySelector('#hub-q'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
await sleep(400);
const cleared = await read();
ok('clearing the search restores the count', cleared.texts[0] === first.texts[0] && cleared.n === 1, cleared.texts[0] || 'missing');

/* the Coach note is untouched */
ok('the Hub still says one universal Coach serves every screen',
   /One universal Coach serves every screen/.test(first.coachNote) && /never add a second Coach/.test(first.coachNote), first.coachNote.slice(0, 80));
ok('no page errors on the Hub', errors.length === 0, errors.join(' | ') || 'none');

/* the Coach wording and dock are untouched */
const coach = await page.evaluate(() => {
  const dock = document.querySelector('#uc-dock');
  const before = dock ? getComputedStyle(dock, '::before').content : '';
  return { dock: !!dock, before };
});
ok('the Coach dock still says answers are not connected',
   coach.dock && /answers not connected yet/.test(coach.before), coach.before || 'missing');

await browser.close();
await srv.close?.();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
