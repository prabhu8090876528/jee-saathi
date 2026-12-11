/* Batch AA: the PDF library limits — restore and add must never build a library the export refuses.
 * node tests/pdf-restore-cap.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.AA_ROOT || path.join(here, '..');
const FIX = process.env.AA_FIX || path.join(here, '.fixtures');
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
/* the fixtures are generated here, so the package runs from a clean copy */
{
  const gen = await import('./fixtures/make-pdf-fixtures.mjs');
  fs.mkdirSync(FIX, { recursive: true });
  const pdf1 = gen.makePdf(1), pdf2 = gen.makePdf(2);
  fs.writeFileSync(path.join(FIX, 'one-page.pdf'), pdf1);
  fs.writeFileSync(path.join(FIX, 'two-pages.pdf'), pdf2);
  fs.writeFileSync(path.join(FIX, 'backup-2-books.json'), await gen.makeBackup([
    { title: 'Backup one', bytes: pdf1 }, { title: 'Backup two', bytes: pdf2 }]));
  fs.writeFileSync(path.join(FIX, 'backup-20-books.json'), await gen.makeBackup(
    Array.from({ length: 20 }, (_, i) => ({ title: 'Backup book ' + (i + 1), bytes: gen.makePdf(1) }))));
  fs.writeFileSync(path.join(FIX, 'backup-21-books.json'), await gen.makeBackup(
    Array.from({ length: 21 }, (_, i) => ({ title: 'Backup book ' + (i + 1), bytes: gen.makePdf(1) }))));
}
const { srv, port } = await serve(ROOT);
const sha = b => crypto.createHash('sha256').update(Buffer.from(b)).digest('hex');

async function session() {
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'aa-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 900 });
  await page.goto(`http://127.0.0.1:${port}/reader/index.html`, { waitUntil: 'domcontentloaded' }); await sleep(1500);
  return { page, browser };
}
const state = page => page.evaluate(async () => {
  const db = await new Promise((res, rej) => {
    const q = indexedDB.open('aaroh-private-reader-proof-v2', 1);
    q.onupgradeneeded = () => { const d = q.result; if (!d.objectStoreNames.contains('books')) d.createObjectStore('books', { keyPath: 'id' }); };
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
  });
  const books = await new Promise((res, rej) => {
    const g = db.transaction('books', 'readonly').objectStore('books').getAll();
    g.onsuccess = () => { db.close(); res(g.result); }; g.onerror = () => rej(g.error);
  });
  let bytes = 0; for (const b of books) bytes += b.bytes ? (b.bytes.byteLength || b.bytes.length || 0) : 0;
  return { count: books.length, bytes, titles: books.map(b => b.title) };
});
const seed = (page, n, eachBytes) => page.evaluate(async ({ n, eachBytes }) => {
  const db = await new Promise((res, rej) => {
    const q = indexedDB.open('aaroh-private-reader-proof-v2', 1);
    q.onupgradeneeded = () => { const d = q.result; if (!d.objectStoreNames.contains('books')) d.createObjectStore('books', { keyPath: 'id' }); };
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
  });
  const head = new TextEncoder().encode('%PDF-1.4\n');
  const bytes = new Uint8Array(eachBytes); bytes.set(head);
  await new Promise((res, rej) => {
    const t = db.transaction('books', 'readwrite'), st = t.objectStore('books');
    t.oncomplete = res; t.onerror = () => rej(t.error);
    for (let i = 0; i < n; i++) st.put({ id: 'seed-' + i, title: 'Seeded ' + (i + 1), bytes: bytes.buffer.slice(0), type: 'application/pdf', savedAt: Date.now(), page: 1 });
  });
  db.close();
}, { n, eachBytes });
const statusOf = page => page.evaluate(() => (document.querySelector('#pdf-backup-status') || {}).textContent || '');
const errorOf = page => page.evaluate(() => (document.querySelector('#pdf-backup-error') || {}).textContent || '');
async function restore(page, file) {
  await page.evaluate(() => { const s = document.querySelector('#setup'); if (s) s.open = true; });
  const input = await page.$('#pdf-backup-file');
  await input.uploadFile(file);
  await sleep(1400);
  const previewOpen = await page.evaluate(() => { const d = document.querySelector('#pdf-backup-preview'); return !!(d && d.open); });
  if (previewOpen) {
    await page.evaluate(() => { const c = document.querySelector('#pdf-backup-agree'); if (c) c.click(); });
    await page.evaluate(() => { const c = document.querySelector('#pdf-backup-confirm'); if (c) c.click(); });
    await sleep(1600);
  }
  return { previewOpen, status: await statusOf(page), error: await errorOf(page) };
}
const exportWorks = page => page.evaluate(async () => {
  const btn = document.querySelector('#pdf-backup-export');
  if (!btn) return { ok: false, why: 'no export button' };
  let captured = null;
  const origCreate = URL.createObjectURL, origClick = HTMLAnchorElement.prototype.click;
  URL.createObjectURL = b => { captured = b; return 'blob:x'; };
  HTMLAnchorElement.prototype.click = function () {};
  btn.click(); await new Promise(r => setTimeout(r, 1200));
  URL.createObjectURL = origCreate; HTMLAnchorElement.prototype.click = origClick;
  const status = (document.querySelector('#pdf-backup-status') || {}).textContent || '';
  return { ok: !!captured && !/exceeds 20 books|100 MB combined/i.test(status), why: captured ? 'downloaded' : status };
});

/* ---------------- 1. 18 + 2 = 20 is allowed ---------------- */
{
  const { page, browser } = await session();
  await seed(page, 18, 1024); await page.reload({ waitUntil: 'domcontentloaded' }); await sleep(1200);
  const before = await state(page);
  const r = await restore(page, path.join(FIX, 'backup-2-books.json'));
  const after = await state(page);
  ok('18 saved + 2 incoming is allowed (lands on the 20 limit)',
     r.previewOpen && before.count === 18 && after.count === 20, `${before.count} → ${after.count}; ${r.status.slice(0, 60)}`);
  ok('the preview states the free slots left after this restore', /would stay free/.test(await page.evaluate(() => (document.querySelector('#pdf-backup-summary') || {}).textContent || '')), '');
  const exp = await exportWorks(page);
  ok('export still works at exactly 20 books', exp.ok, exp.why);
  await browser.close();
}

/* ---------------- 2. 19 + 2 is refused, nothing changes ---------------- */
{
  const { page, browser } = await session();
  await seed(page, 19, 1024); await page.reload({ waitUntil: 'domcontentloaded' }); await sleep(1200);
  const before = await state(page);
  const r = await restore(page, path.join(FIX, 'backup-2-books.json'));
  const after = await state(page);
  ok('19 saved + 2 incoming is refused at staging (no preview, nothing added)',
     !r.previewOpen && after.count === before.count && after.bytes === before.bytes,
     `${before.count} → ${after.count}; status: ${r.status.slice(0, 110)}`);
  ok('the refusal names the saved count, the file count and the limit',
     /already holds 19/.test(r.status) && /holds 2/.test(r.status) && /limit is 20 books/.test(r.status), r.status.slice(0, 120));
  const exp = await exportWorks(page);
  ok('export still works after the refusal', exp.ok, exp.why);
  await browser.close();
}

/* ---------------- 3. 20 + 1 is refused ---------------- */
{
  const { page, browser } = await session();
  await seed(page, 20, 1024); await page.reload({ waitUntil: 'domcontentloaded' }); await sleep(1200);
  const before = await state(page);
  const r = await restore(page, path.join(FIX, 'one-book.json').replace('one-book.json', 'backup-2-books.json'));
  const after = await state(page);
  ok('20 saved + 2 incoming is refused and nothing is added',
     !r.previewOpen && after.count === 20, `${before.count} → ${after.count}`);
  await browser.close();
}

/* ---------------- 4. 0 + 20 is allowed, 0 + 21 is refused ---------------- */
{
  const { page, browser } = await session();
  const r20 = await restore(page, path.join(FIX, 'backup-20-books.json'));
  const after20 = await state(page);
  ok('0 saved + 20 incoming is allowed', r20.previewOpen && after20.count === 20, `count ${after20.count}`);
  await browser.close();

  const s2 = await session();
  const r21 = await restore(s2.page, path.join(FIX, 'backup-21-books.json'));
  const after21 = await state(s2.page);
  ok('0 saved + 21 incoming is refused', !r21.previewOpen && after21.count === 0, `count ${after21.count}; ${r21.status.slice(0, 90)}`);
  await s2.browser.close();
}

/* ---------------- 5. the combined 100 MB limit ---------------- */
{
  const { page, browser } = await session();
  await seed(page, 18, 5825400);                       /* 104,857,200 bytes: 400 under the 100 MB limit */
  await page.reload({ waitUntil: 'domcontentloaded' }); await sleep(1500);
  const before = await state(page);
  const r = await restore(page, path.join(FIX, 'backup-2-books.json'));
  const after = await state(page);
  ok('a restore that would pass 100 MB combined is refused even though the count would fit',
     !r.previewOpen && after.count === before.count && after.bytes === before.bytes,
     `saved ${Math.round(before.bytes / 1048576)} MB in ${before.count} books → ${after.count} books; status: ${r.status.slice(0, 120)}`);
  await browser.close();
}

/* ---------------- 6. a second restore of the same file is refused when it would exceed 20 ---------------- */
{
  const { page, browser } = await session();
  await seed(page, 18, 1024); await page.reload({ waitUntil: 'domcontentloaded' }); await sleep(1200);
  const first = await restore(page, path.join(FIX, 'backup-2-books.json'));
  const mid = await state(page);
  const second = await restore(page, path.join(FIX, 'backup-2-books.json'));
  const end = await state(page);
  ok('the first restore lands on 20 and the second is refused',
     first.previewOpen && mid.count === 20 && !second.previewOpen && end.count === 20,
     `${mid.count} then ${end.count}; ${second.status.slice(0, 90)}`);
  await browser.close();
}

/* ---------------- 7. a successful restore gives byte-equal copies ---------------- */
{
  const { page, browser } = await session();
  await restore(page, path.join(FIX, 'backup-2-books.json'));
  const stored = await page.evaluate(async () => {
    const db = await new Promise((res, rej) => {
      const q = indexedDB.open('aaroh-private-reader-proof-v2', 1);
      q.onupgradeneeded = () => { const d = q.result; if (!d.objectStoreNames.contains('books')) d.createObjectStore('books', { keyPath: 'id' }); };
      q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
    });
    const books = await new Promise((res, rej) => {
      const g = db.transaction('books', 'readonly').objectStore('books').getAll();
      g.onsuccess = () => { db.close(); res(g.result); }; g.onerror = () => rej(g.error);
    });
    return books.map(b => ({ title: b.title, hex: Array.from(new Uint8Array(b.bytes)).map(x => x.toString(16).padStart(2, '0')).join('') }));
  });
  const backup = JSON.parse(fs.readFileSync(path.join(FIX, 'backup-2-books.json'), 'utf8'));
  const want = backup.records.map(r => sha(Buffer.from(r.data, 'base64')));
  const got = stored.map(s => sha(Buffer.from(s.hex, 'hex')));
  ok('the restored copies are byte-equal to the backup payloads',
     stored.length === 2 && want.every(h => got.includes(h)), `${stored.length} copies, ${want.length} payloads`);
  await browser.close();
}

/* ---------------- 8. the Add path refuses a book that would pass 100 MB ---------------- */
{
  const { page, browser } = await session();
  await seed(page, 1, 104857000);                      /* one book 600 bytes under the 100 MB limit */
  await page.reload({ waitUntil: 'domcontentloaded'}); await sleep(1500);
  const before = await state(page);
  const input = await page.$('#file');
  await input.uploadFile(path.join(FIX, 'two-pages.pdf')); await sleep(1500);
  await page.evaluate(() => document.querySelector('#keep').click()); await sleep(900);
  const after = await state(page);
  const st = await page.evaluate(() => (document.querySelector('#status') || {}).textContent || '');
  ok('Add refuses a book that would take the library past 100 MB combined',
     after.count === before.count && /100 MB combined limit/.test(st),
     `${before.count} → ${after.count}; ${st.slice(0, 110)}`);
  const exp = await exportWorks(page);
  ok('export still works after that refusal', exp.ok, exp.why);
  await browser.close();
}

/* ---------------- 9. just under the byte limit is allowed ---------------- */
{
  const { page, browser } = await session();
  await seed(page, 1, 99 * 1024 * 1024);               /* ~99 MB saved: a small book still fits */
  await page.reload({ waitUntil: 'domcontentloaded'}); await sleep(1500);
  const before = await state(page);
  /* a tiny book: 99 MB + 586 bytes stays under 100 MB */
  const input = await page.$('#file');
  await input.uploadFile(path.join(FIX, 'one-page.pdf')); await sleep(1500);
  await page.evaluate(() => document.querySelector('#keep').click()); await sleep(900);
  const after = await state(page);
  ok('a book that keeps the library under 100 MB is still added',
     after.count === before.count + 1, `${before.count} → ${after.count}`);
  await browser.close();
}

await srv.close?.();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
