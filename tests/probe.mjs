import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.argv[2] || '/scratch/work/t';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'pr-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 1800));
const t = await p.evaluate(() => (document.querySelector('#content') || {}).innerText || '');
console.log('PRACTICE:', t.slice(0, 120).replace(/\n/g, ' | '));
console.log('ERRORS:', errs.slice(0, 2).join(' || ') || '(none)');
await b.close(); srv.close();
