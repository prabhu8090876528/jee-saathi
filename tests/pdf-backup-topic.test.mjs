/* Batch X: PDF backup export → restore into an empty profile, and restore never replaces.
 * node tests/pdf-backup-topic.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.X_ROOT || path.join(here, '..');
const FIX = process.env.X_PDF || '/scratch/work/pdfx';
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { srv, port } = await serve(ROOT);
const url = `http://127.0.0.1:${port}/reader/index.html`;

async function session() {
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'bk-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 900 });
  await page.goto(url, { waitUntil: 'domcontentloaded' }); await sleep(1500);
  return { page, browser };
}
const books = page => page.evaluate(async () => {
  const db = await new Promise((res, rej) => {
    const q = indexedDB.open('aaroh-private-reader-proof-v2', 1);
    q.onupgradeneeded = () => { const d = q.result; if (!d.objectStoreNames.contains('books')) d.createObjectStore('books', { keyPath: 'id' }); };
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
  });
  return await new Promise((res, rej) => {
    const g = db.transaction('books', 'readonly').objectStore('books').getAll();
    g.onsuccess = () => { db.close(); res(g.result.map(b => ({ id: b.id, title: b.title, topic: b.topic }))); };
    g.onerror = () => rej(g.error);
  });
});

/* 1. save one book with a topic, export the backup */
const a = await session();
await (await a.page.$('#file')).uploadFile(path.join(FIX, 'sample-two-pages.pdf')); await sleep(1400);
await a.page.evaluate(() => { const t = document.querySelector('#topic'); t.value = 'Optics'; t.dispatchEvent(new Event('input', { bubbles: true })); });
await a.page.evaluate(() => document.querySelector('#keep').click()); await sleep(800);
const before = await books(a.page);
ok('a book with a topic is saved before the export', before.length === 1 && before[0].topic === 'Optics', JSON.stringify(before));

const backup = await a.page.evaluate(async () => {
  const btn = document.querySelector('#pdf-backup-export');
  if (!btn) return { error: 'no export button' };
  const origCreate = URL.createObjectURL;
  let captured = null;
  URL.createObjectURL = blob => { captured = blob; return 'blob:captured'; };
  const origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {};
  btn.click();
  await new Promise(r => setTimeout(r, 1200));
  URL.createObjectURL = origCreate; HTMLAnchorElement.prototype.click = origClick;
  if (!captured) return { error: 'nothing downloaded' };
  const text = await captured.text();
  return { json: text };
});
ok('the export produced a backup file', !backup.error && typeof backup.json === 'string', backup.error || (backup.json || '').slice(0, 40));
const parsed = backup.error ? null : JSON.parse(backup.json);
ok('the backup carries the topic with the book', !!parsed && parsed.records.length === 1 && parsed.records[0].topic === 'Optics',
   parsed ? JSON.stringify(parsed.records.map(r => ({ title: r.title, topic: r.topic }))) : '');
await a.browser.close();

/* 2. restore into an empty profile */
const b = await session();
const empty = await books(b.page);
ok('the second profile starts empty', empty.length === 0, String(empty.length));
fs.writeFileSync('/tmp/pdf-backup.json', backup.json);
const input = await b.page.$('#pdf-backup-file');
await input.uploadFile('/tmp/pdf-backup.json'); await sleep(1200);
await b.page.evaluate(() => { const c = document.querySelector('#pdf-backup-agree'); if (c) c.click(); });
await b.page.evaluate(() => { const c = document.querySelector('#pdf-backup-confirm'); if (c) c.click(); });
await sleep(1500);
const restored = await books(b.page);
ok('the restore added a copy into the empty profile', restored.length === 1, JSON.stringify(restored));
ok('the restored copy keeps the topic', restored.length === 1 && restored[0].topic === 'Optics', JSON.stringify(restored));

/* 3. a second restore never replaces or deletes */
await (await b.page.$('#pdf-backup-file')).uploadFile('/tmp/pdf-backup.json'); await sleep(1200);
await b.page.evaluate(() => { const c = document.querySelector('#pdf-backup-agree'); if (c) c.click(); });
await b.page.evaluate(() => { const c = document.querySelector('#pdf-backup-confirm'); if (c) c.click(); });
await sleep(1500);
const twice = await books(b.page);
ok('a second restore adds another copy and deletes nothing', twice.length === 2 && twice.every(r => r.topic === 'Optics'),
   JSON.stringify(twice.map(r => r.title)));
ok('the first restored book is still there with its own id', new Set(twice.map(r => r.id)).size === 2, '');
await b.browser.close();
await srv.close?.();
console.log('\nTOTAL', results.length, ' PASS', results.filter(r => r.pass).length, ' FAIL', results.filter(r => !r.pass).length);
process.exit(results.some(r => !r.pass) ? 1 : 0);
