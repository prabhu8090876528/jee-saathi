/* Batch Q2: does each "available" Hub tool actually open the page it promises?
 * Browser harness at 390px. node tests/tool-routes.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const ROOT = process.env.W_ROOT || path.join(here, '..');
const H = require(path.join(ROOT, 'hub-tools-prep.js'));
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'tr-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
const errs = [];
page.on('pageerror', e => errs.push(e.message.slice(0, 120)));
await page.setViewport({ width: 390, height: 1000 });
await page.goto(`http://127.0.0.1:${port}/candidate.html`, { waitUntil: 'domcontentloaded' }); await sleep(1700);

/* what each tool promises, and how the page proves it */
const PROOF = {
  'retained-quiz': { route: '#practice', what: 'the Practice desk with the retained Motion topics',
    test: i => i.topics >= 2 && /Motion/.test(i.text) && /Choose a topic/i.test(i.text) },
  'formula-desk': { route: '#formulas', what: 'the formula desk listing formula cards',
    test: i => i.formulaEntries >= 5 && /FORMULA DESK/i.test(i.text) },
  'recall': { route: '#review', what: 'the review / recall flow',
    test: i => /review/i.test(i.text) && i.cards >= 1 },
  'mistake-lab': { route: '#mistakes', what: 'the mistake page with its review list',
    test: i => /review list/i.test(i.text) || /Mistake/i.test(i.text) },
  'notes': { route: '#notebook', what: 'the notebook',
    test: i => /notebook/i.test(i.text) },
  'books': { route: '#books', what: 'the PDFs / books page',
    test: i => /Books & PDFs/.test(i.text) && i.cards >= 1 },
  'lectures': { route: '#lectures', what: 'the lecture companion',
    test: i => /LECTURE COMPANION/i.test(i.text) }
};

const verdicts = [];
for (const tool of H.list()) {
  if (tool.status !== 'available') continue;
  const proof = PROOF[tool.id];
  if (!proof) { ok(`${tool.id}: has a proof definition`, false, 'no proof defined'); continue; }
  await page.evaluate(h => { location.hash = h.slice(1); }, tool.route); await sleep(800);
  const info = await page.evaluate(() => ({
    text: (document.querySelector('#content').innerText || '').replace(/\n+/g, ' '),
    notFound: /That page is not here/.test(document.querySelector('#content').innerText || ''),
    topics: document.querySelectorAll('[data-fd-mark]').length,
    cards: document.querySelectorAll('#content .card').length,
    formulaEntries: document.querySelectorAll('.formula-entry').length
  }));
  const pass = !info.notFound && proof.test(info);
  verdicts.push({ tool: tool.id, route: tool.route, showed: info.text.slice(0, 90), verdict: pass ? 'available' : 'demote' });
  ok(`${tool.id} at ${tool.route} really shows ${proof.what}`, pass,
     (info.notFound ? 'NOT FOUND · ' : '') + info.text.slice(0, 70));
  ok(`${tool.id}: the registry route matches the verified route`, tool.route === proof.route, tool.route);
}

for (const tool of H.list().filter(t => t.status === 'pending')) {
  ok(`${tool.id} stays pending and cannot be started`, H.start(tool.id).ok === false && H.start(tool.id).code === 'pending', '');
}
ok('the registry claims no tool is available without a verified route',
   H.list().filter(t => t.status === 'available').length === verdicts.filter(v => v.verdict === 'available').length,
   verdicts.filter(v => v.verdict === 'available').length + ' verified');
ok('no route showed "That page is not here"', verdicts.every(v => !/NOT FOUND/.test(v.showed)), '');
ok('no page errors while opening the routes', errs.length === 0, errs.slice(0, 2).join(' | ') || 'none');

fs.writeFileSync(path.join(here, 'route-verdicts.json'), JSON.stringify(verdicts, null, 2));
console.log('\nroute verdicts:');
verdicts.forEach(v => console.log(`  ${v.tool.padEnd(15)} ${v.route.padEnd(12)} ${v.verdict.padEnd(9)} ${v.showed.slice(0, 60)}`));
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
await browser.close(); srv.close();
process.exit(fails.length ? 1 : 0);
