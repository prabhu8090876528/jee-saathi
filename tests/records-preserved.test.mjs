/* Batch U: a populated store must survive loading the new build unchanged.
 * node tests/records-preserved.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.U_ROOT || path.join(here, '..');
const OLD = process.env.U_OLD || '/scratch/work/seed489';
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function withApp(root, fn) {
  const { srv, port } = await serve(root);
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'rp-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 1000 });
  const out = await fn(page, `http://127.0.0.1:${port}/candidate.html`);
  await browser.close(); srv.close();
  return out;
}
const readStore = page => page.evaluate(() => {
  const keys = Object.keys(localStorage).sort();
  const dump = {};
  keys.forEach(k => { dump[k] = localStorage.getItem(k); });
  return dump;
});

/* 1. populate the OLD build through the real UI: studied topics, an answered round, a doubt */
const populated = await withApp(OLD, async (page, url) => {
  await page.goto(url, { waitUntil: 'domcontentloaded' }); await sleep(1600);
  await page.evaluate(() => { location.hash = 'practice'; }); await sleep(600);
  for (const t of ['motion-distance', 'motion-signs']) {
    const el = await page.$(`[data-fd-mark="${t}"]`);
    if (el) { await el.evaluate(e => e.click()); await sleep(250); }
  }
  await page.evaluate(() => { startQuiz(['motion-0'], 'Single retained question'); }); await sleep(800);
  const opt = await page.$('[data-act="option"]');
  if (opt) { await opt.evaluate(e => e.click()); await sleep(200); }
  await page.evaluate(() => { const b = document.querySelector('[data-act="quiz-check"]'); if (b) b.click(); }); await sleep(400);
  await page.evaluate(() => { const d = document.querySelector('[data-doubt-toggle]'); if (d) d.click(); }); await sleep(400);
  return await readStore(page);
});
/* 2. load the NEW build over the same origin with the same store */
const after = await withApp(ROOT, async (page, url) => {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.evaluate(s => { Object.keys(s).forEach(k => localStorage.setItem(k, s[k])); }, populated);
  await page.reload({ waitUntil: 'domcontentloaded' }); await sleep(1700);
  const state = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('aaroh-integrated-coach-reader-private-v1') || '{}');
    return { studied: (s.practiceMeta || {}).studiedTopicIds, doubts: (s.practiceMeta || {}).doubtQuestionIds,
      attempts: Object.keys(s.attempts || {}), bookmarks: Object.keys(s.bookmarks || {}), notes: s.notes, recall: s.recall, edits: s.edits,
      banner: (document.querySelector('#storage-banner') || {}).innerText || '' };
  });
  return { state, store: await readStore(page) };
});
const popState = JSON.parse(populated['aaroh-integrated-coach-reader-private-v1'] || '{}');
ok('the old build wrote a real study record (topics, an attempt, a doubt)',
   (popState.practiceMeta || {}).studiedTopicIds?.length >= 1 && Object.keys(popState.attempts || {}).length >= 1 &&
   (popState.practiceMeta || {}).doubtQuestionIds?.length >= 1,
   JSON.stringify({ topics: (popState.practiceMeta || {}).studiedTopicIds, attempts: Object.keys(popState.attempts || {}) }));

ok('the study record is identical after loading the new build',
   JSON.stringify(after.state.studied) === JSON.stringify((popState.practiceMeta || {}).studiedTopicIds) &&
   JSON.stringify(after.state.doubts) === JSON.stringify((popState.practiceMeta || {}).doubtQuestionIds) &&
   JSON.stringify(after.state.attempts) === JSON.stringify(Object.keys(popState.attempts || {})) &&
   (popState.practiceMeta || {}).studiedTopicIds.length >= 1,
   JSON.stringify(after.state).slice(0, 150));
ok('no storage warning appeared', after.state.banner === '', after.state.banner.slice(0, 80));
const sameKeys = Object.keys(populated).sort().join(',') === Object.keys(after.store).sort().join(',');
ok('every stored key survived, and no record was rewritten', sameKeys && Object.keys(populated).every(k => populated[k] === after.store[k]),
   Object.keys(populated).length + ' keys');

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
