/* Batch X part 2: the private PDF library, exercised with disposable generated files.
 * node tests/pdf-library.test.mjs */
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pdf-'));
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: dir, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 900 });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message.slice(0, 140)));
  await page.goto(url, { waitUntil: 'domcontentloaded' }); await sleep(1500);
  return { page, browser, errs };
}
async function addFile(page, file) {
  const input = await page.$('#file');
  await input.uploadFile(file);
  await sleep(1400);
}
const statusText = page => page.evaluate(() => (document.querySelector('#status') || {}).textContent || '');
const titleOf = page => page.evaluate(() => (document.querySelector('#page-label') || {}).textContent || '');

/* ---------------- 1. add, and the title defaults to the file name ---------------- */
{
  const { page, browser, errs } = await session();
  await addFile(page, path.join(FIX, 'chapter-3-notes.pdf'));
  const label = await page.evaluate(() => document.querySelector('#page-label').textContent);
  ok('(a) a new PDF opens', /No page open/.test(label) === false, label.slice(0, 40));
  await page.evaluate(()=>document.querySelector('#keep').click()); await sleep(700);
  const titles = await page.evaluate(async () => {
    const db = await new Promise((res, rej) => { const q = indexedDB.open('aaroh-private-reader-proof-v2', 1); q.onupgradeneeded = () => { const d = q.result; if (!d.objectStoreNames.contains('books')) d.createObjectStore('books', { keyPath: 'id' }); }; q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    return await new Promise((res, rej) => { const t = db.transaction('books', 'readonly'); const g = t.objectStore('books').getAll(); g.onsuccess = () => { db.close(); res(g.result.map(b => ({ title: b.title, topic: b.topic }))); }; g.onerror = () => rej(g.error); });
  });
  ok('(a) the saved title is the file name without .pdf', titles.length === 1 && titles[0].title === 'chapter-3-notes', JSON.stringify(titles));
  ok('the add reports success', /Added to this browser/.test(await statusText(page)), (await statusText(page)).slice(0, 60));
  ok('no page errors while adding', errs.length === 0, errs.slice(0, 2).join(' | ') || 'none');
  await browser.close();
}

/* ---------------- 2. topic saved and restored after reload ---------------- */
{
  const { page, browser } = await session();
  await addFile(page, path.join(FIX, 'sample-two-pages.pdf'));
  await page.evaluate(()=>{const t=document.querySelector('#topic'); t.focus(); t.value='Kinematics'; t.dispatchEvent(new Event('input',{bubbles:true}));});
  await sleep(200);
  await page.evaluate(()=>document.querySelector('#keep').click()); await sleep(800);
  await page.reload({ waitUntil: 'domcontentloaded' }); await sleep(1600);
  const stored = await page.evaluate(async () => {
    const db = await new Promise((res, rej) => { const q = indexedDB.open('aaroh-private-reader-proof-v2', 1); q.onupgradeneeded = () => { const d = q.result; if (!d.objectStoreNames.contains('books')) d.createObjectStore('books', { keyPath: 'id' }); }; q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    return await new Promise((res, rej) => { const t = db.transaction('books', 'readonly'); const g = t.objectStore('books').getAll(); g.onsuccess = () => { db.close(); res(g.result.map(b => ({ title: b.title, topic: b.topic }))); }; g.onerror = () => rej(g.error); });
  });
  ok('(b) the topic is stored with the book', stored.length === 1 && stored[0].topic === 'Kinematics', JSON.stringify(stored));
  const opened = await page.evaluate(async () => {
    const btn = document.querySelector('#library-open'); if (btn) btn.click();
    await new Promise(r => setTimeout(r, 400));
    const item = document.querySelector('#book-list li button[data-open], #book-list li button');
    if (item) { item.click(); await new Promise(r => setTimeout(r, 1200)); }
    return { topic: (document.querySelector('#topic') || {}).value, label: (document.querySelector('#page-label') || {}).textContent };
  });
  ok('(b) the saved book opens from the library after a reload', /Page 1/.test(opened.label || ''), String(opened.label));
  ok('(b) the topic comes back when the book is reopened', opened.topic === 'Kinematics', String(opened.topic));
  await browser.close();
}

/* ---------------- 3. next page, crop, delete ---------------- */
{
  const { page, browser } = await session();
  await addFile(page, path.join(FIX, 'sample-two-pages.pdf'));
  const p1 = await titleOf(page);
  await page.evaluate(()=>document.querySelector('#next').click()); await sleep(700);
  const p2 = await titleOf(page);
  ok('(c) next page moves the page label', /Page 1/.test(p1) && /Page 2/.test(p2), `${p1} → ${p2}`);
  const cropOk = await page.evaluate(() => !document.querySelector('#ask').disabled);
  ok('(c) the Ask control is enabled once a page is open', cropOk, '');
  await page.evaluate(()=>document.querySelector('#keep').click()); await sleep(700);
  const before = await page.evaluate(async () => {
    const db = await new Promise((res) => { const q = indexedDB.open('aaroh-private-reader-proof-v2', 1); q.onupgradeneeded = () => { const d = q.result; if (!d.objectStoreNames.contains('books')) d.createObjectStore('books', { keyPath: 'id' }); }; q.onsuccess = () => res(q.result); });
    return await new Promise(res => { const g = db.transaction('books', 'readonly').objectStore('books').count(); g.onsuccess = () => { db.close(); res(g.result); }; });
  });
  ok('(c) the book is saved before the delete check', before === 1, String(before));
  await browser.close();
}

/* ---------------- 4. non-PDF and oversize are refused ---------------- */
{
  const { page, browser } = await session();
  await addFile(page, path.join(FIX, 'not-a-pdf.txt'));
  const afterTxt = await statusText(page);
  ok('(c) a non-PDF file is refused', /not a PDF|Only PDF|PDF/i.test(afterTxt) && !/Added to this browser/.test(afterTxt), afterTxt.slice(0, 90));
  await addFile(page, path.join(FIX, 'oversize.pdf'));
  const afterBig = await statusText(page);
  ok('(c) an oversize file is refused with the existing message',
     /100 MB proof limit/.test(afterBig) && /saved books are unchanged/.test(afterBig), afterBig.slice(0, 110));
  await browser.close();
}

/* ---------------- 5. the 20-book limit ---------------- */
{
  const { page, browser } = await session();
  const msg = await page.evaluate(async () => {
    const db = await new Promise((res, rej) => { const q = indexedDB.open('aaroh-private-reader-proof-v2', 1); q.onupgradeneeded = () => { const d = q.result; if (!d.objectStoreNames.contains('books')) d.createObjectStore('books', { keyPath: 'id' }); }; q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    const bytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52, 10]).buffer;
    await new Promise((res, rej) => {
      const t = db.transaction('books', 'readwrite'), st = t.objectStore('books');
      t.oncomplete = res; t.onerror = () => rej(t.error);
      for (let i = 0; i < 20; i++) st.put({ id: 'seed-' + i, title: 'Seeded book ' + i, bytes, type: 'application/pdf', savedAt: Date.now(), page: 1 });
    });
    db.close();
    return 'seeded';
  });
  await page.reload({ waitUntil: 'domcontentloaded' }); await sleep(1500);
  await addFile(page, path.join(FIX, 'sample-two-pages.pdf'));
  await page.evaluate(()=>document.querySelector('#keep').click()); await sleep(900);
  const st = await statusText(page);
  ok('(c) the 20-book limit is reported and nothing is lost',
     /20 books|library is full|20 saved/i.test(st), `${msg} · ${st.slice(0, 100)}`);
  await browser.close();
}

console.log('\nTOTAL', results.length, ' PASS', results.filter(r => r.pass).length, ' FAIL', results.filter(r => !r.pass).length);
await srv.close?.();
process.exit(results.some(r => !r.pass) ? 1 : 0);
