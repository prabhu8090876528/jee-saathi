/* Batch X: rename a saved book, and delete it with the confirmation accepted. */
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
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'rd-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 900 });
page.on('dialog', async d => { await d.accept(); });      // accept the delete confirmation
await page.goto(`http://127.0.0.1:${port}/reader/index.html`, { waitUntil: 'domcontentloaded' }); await sleep(1500);
const books = () => page.evaluate(async () => {
  const db = await new Promise((res, rej) => { const q = indexedDB.open('aaroh-private-reader-proof-v2', 1);
    q.onupgradeneeded = () => { const d = q.result; if (!d.objectStoreNames.contains('books')) d.createObjectStore('books', { keyPath: 'id' }); };
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  return await new Promise((res, rej) => { const g = db.transaction('books', 'readonly').objectStore('books').getAll();
    g.onsuccess = () => { db.close(); res(g.result.map(b => ({ id: b.id, title: b.title }))); }; g.onerror = () => rej(g.error); });
});
await (await page.$('#file')).uploadFile(path.join(FIX, 'sample-two-pages.pdf')); await sleep(1400);
await page.evaluate(() => document.querySelector('#keep').click()); await sleep(800);
ok('a book is saved to rename', (await books()).length === 1, JSON.stringify(await books()));
const renamed = await page.evaluate(async () => {
  const btn = document.querySelector('#library-open'); if (btn) btn.click();
  await new Promise(r => setTimeout(r, 500));
  const input = document.querySelector('#book-list li input[aria-label="Display title"]');
  if (!input) return { error: 'no title input' };
  input.value = 'My renamed chapter';
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await new Promise(r => setTimeout(r, 700));
  return { value: input.value };
});
const after = await books();
ok('(c) rename persists the new title', !renamed.error && after.length === 1 && after[0].title === 'My renamed chapter', JSON.stringify(after));
const deleted = await page.evaluate(async () => {
  const btn = [...document.querySelectorAll('#book-list li button')].find(b => /delete|remove/i.test(b.textContent || '') || b.hasAttribute('data-delete'));
  if (!btn) return { error: 'no delete control' };
  btn.click();
  await new Promise(r => setTimeout(r, 900));
  return { clicked: true };
});
await sleep(800);
const left = await books();
ok('(c) delete with the confirmation accepted removes the book', !deleted.error && left.length === 0, deleted.error || JSON.stringify(left));
await browser.close(); await srv.close?.();
console.log('\nTOTAL', results.length, ' PASS', results.filter(r => r.pass).length, ' FAIL', results.filter(r => !r.pass).length);
process.exit(results.some(r => !r.pass) ? 1 : 0);
