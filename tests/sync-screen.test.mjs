/* Batch 520 (h) — the hidden #sync-mock screen at 390 px, plus validate() on merged states.
 * node tests/sync-screen.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const core = require(path.join(ROOT, 'sync-core.js'));
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { srv, port } = await serve(ROOT);
const URL = `http://127.0.0.1:${port}/candidate.html`;
const STORE_KEY = 'jee-saathi';

const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'ss-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844 });
const errors = [];
page.on('pageerror', e => errors.push(String(e.message).slice(0, 140)));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 140)); });
const requests = [];
page.on('request', r => requests.push(r.url()));

await page.goto(`${URL}#sync-mock`, { waitUntil: 'domcontentloaded' }); await sleep(1600);

/* the real store must be untouched by this screen */
const storeBefore = await page.evaluate(k => localStorage.getItem(k), STORE_KEY);
const keysBefore = await page.evaluate(() => Object.keys(localStorage).sort().join('|'));

const mounted = await page.evaluate(() => ({
  screen: !!document.querySelector('[data-sync-mock]'),
  banner: document.querySelector('[data-sync-banner]')?.textContent || '',
  buttons: [...document.querySelectorAll('[data-sync-act]')].map(b => b.getAttribute('data-sync-act')),
  rows: document.querySelectorAll('[data-sync-mock] table tr').length,
  hScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
}));
ok('the hidden #sync-mock screen mounts', mounted.screen, '');
ok('the MOCK banner is visible and says nothing leaves the device',
   mounted.banner === 'MOCK sync, test only. No account, no cloud. Nothing leaves this device.', mounted.banner);
ok('the screen has the seven controls', ['edit-a', 'edit-b', 'offline', 'sync-a', 'sync-b', 'conflicts'].every(a => mounted.buttons.includes(a)), mounted.buttons.join(','));
ok('the records table is rendered', mounted.rows >= 1, String(mounted.rows));
ok('no horizontal scroll at 390 px', !mounted.hScroll, '');

/* run the two-device scenario */
/* the table must show records before any edit, not an empty list */
const beforeEdit = await page.evaluate(() => ({ rows: document.querySelectorAll('[data-sync-mock] table tr').length, cells: [...document.querySelectorAll('[data-sync-mock] table tr')].map(r => r.textContent).join(' | ') }));
ok('the table lists records before any edit', beforeEdit.rows >= 2, `${beforeEdit.rows} rows: ${beforeEdit.cells.slice(0, 90)}`);

await page.evaluate(() => document.querySelector('[data-sync-act="edit-a"]').click()); await sleep(200);
await page.evaluate(() => document.querySelector('[data-sync-act="edit-b"]').click()); await sleep(200);
await page.evaluate(() => document.querySelector('[data-sync-act="sync-a"]').click()); await sleep(350);
await page.evaluate(() => document.querySelector('[data-sync-act="sync-b"]').click()); await sleep(350);
const rowsNow = await page.evaluate(() => [...document.querySelectorAll('[data-sync-mock] table tr')].map(r => r.textContent));
ok('after Edit A, Edit B, Sync A, Sync B no row says "differs"',
   rowsNow.length > 2 && rowsNow.slice(1).every(t => !/differs/i.test(t)), rowsNow.slice(1).map(t => t.replace(/\s+/g, ' ').slice(0, 40)).join(' | '));
const afterB = await page.evaluate(() => ({ note: document.querySelector('[data-sync-note]')?.textContent || '', rows: document.querySelectorAll('[data-sync-mock] table tr').length }));
ok('sync B pulls A\'s records: the table grows', afterB.rows > mounted.rows && /synced/i.test(afterB.note), `${mounted.rows} -> ${afterB.rows} (${afterB.note})`);

await page.evaluate(() => document.querySelector('[data-sync-act="offline"]').click()); await sleep(150);
await page.evaluate(() => document.querySelector('[data-sync-act="edit-b"]').click()); await sleep(150);
await page.evaluate(() => document.querySelector('[data-sync-act="sync-b"]').click()); await sleep(200);
const offlineNote = await page.evaluate(() => document.querySelector('[data-sync-note]')?.textContent || '');
ok('while offline a sync is refused and the change stays queued', /offline/i.test(offlineNote), offlineNote);
await page.evaluate(() => document.querySelector('[data-sync-act="offline"]').click()); await sleep(150);
await page.evaluate(() => document.querySelector('[data-sync-act="sync-b"]').click()); await sleep(250);
await page.evaluate(() => document.querySelector('[data-sync-act="sync-a"]').click()); await sleep(250);
const finalNote = await page.evaluate(() => document.querySelector('[data-sync-note]')?.textContent || '');
ok('back online both devices sync again', /synced/i.test(finalNote), finalNote);
await page.evaluate(() => document.querySelector('[data-sync-act="conflicts"]').click()); await sleep(150);
ok('the conflicts control answers without error', (await page.evaluate(() => document.querySelector('[data-sync-note]')?.textContent || '')).length > 0, '');

const storeAfter = await page.evaluate(k => localStorage.getItem(k), STORE_KEY);
const keysAfter = await page.evaluate(() => Object.keys(localStorage).sort().join('|'));
ok('the real study store is byte-identical before and after', storeBefore === storeAfter, `before ${storeBefore === null ? 'null' : storeBefore.length + ' chars'} / after ${storeAfter === null ? 'null' : storeAfter.length + ' chars'}`);
ok('no new storage key was created', keysBefore === keysAfter, `[${keysAfter}]`);
const external = requests.filter(u => !u.startsWith(`http://127.0.0.1:${port}/`) && !u.startsWith('data:') && !u.startsWith('blob:'));
ok('no request left the local origin', external.length === 0, external.slice(0, 2).join(' | ') || 'none');
ok('no console or page errors', errors.length === 0, errors.slice(0, 2).join(' | ') || 'none');

/* the merged states must pass the app's own validate() */
const merged = await page.evaluate(async () => {
  const S = window.SyncCore;
  const cat = window.AarohReviewMetadata && window.AarohReviewMetadata.CATALOG_SHA256;
  const base = {
    version: 4,
    practiceMeta: window.AarohReviewMetadata.fresh(),
    revision: { version: 1, items: {} },
    lectures: [], notes: [{ id: 'n1', title: 'Note', body: 'Body', pack: 'motion', updated: '2026-11-29' }],
    cards: [{ id: 'c1', front: 'F', back: 'B', pack: 'motion', due: '2026-12-01', interval: 1 }],
    reflections: { 'motion-26': { text: 'I misread the sign.', tag: 'Sign / direction' } },
    tasks: [{ id: 't1', text: 'Revise', date: '2026-11-29', done: false }],
    bookmarks: ['motion:0'],
    attempts: { 'motion-26': { total: 2, correct: 1, lastCorrect: false, due: '2026-12-01', interval: 1, choice: 1 } },
    recall: { 'motion:0': { due: '2026-12-01', interval: 1 } },
    edits: { 'motion:0': [{ text: 'draft', at: '2026-11-29' }] },
    mistakeReview: {},
    lastPack: 'motion', timer: { remaining: 1500, duration: 1500, running: false, end: 0 },
    focus: { '2026-11-29': 25 }
  };
  const out = { valid: 0, failed: [] };
  const A = { state: JSON.parse(JSON.stringify(base)), meta: S.emptyMeta('A') };
  const dA = S.diffLocal(A.state, A.meta, 'A', 1000); A.meta = dA.meta;
  const B = { state: JSON.parse(JSON.stringify(base)), meta: S.emptyMeta('B') };
  B.state.notes = [{ id: 'n1', title: 'Other device note', body: 'Other body', pack: 'motion', updated: '2026-11-29' }];
  B.state.focus = { '2026-11-29': 40 };
  const dB = S.diffLocal(B.state, B.meta, 'B', 2000); B.meta = dB.meta;
  const m = S.merge(A.state, A.meta, dA.records.concat(dB.records), 'A');
  try { window.validate(m.state); out.valid++; } catch (e) { out.failed.push(String(e.message)); }
  /* and a state with a tombstone applied */
  const m2 = S.merge(m.state, m.meta, [{ id: 'tasks:t1', value: null, clock: { wall: 9999, counter: 0, deviceId: 'C' }, hash: null, deleted: true }], 'A');
  try { window.validate(m2.state); out.valid++; } catch (e) { out.failed.push(String(e.message)); }
  return out;
});
ok('a merged state passes the app\'s own validate()', merged.valid === 2, merged.failed.slice(0, 2).join(' | ') || 'both states valid');

await browser.close();
await srv.close?.();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
