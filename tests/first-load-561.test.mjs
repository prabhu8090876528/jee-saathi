/* Batch 561 — A2: a first load straight into #practice, #today or #learn must not show a Blocked message. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = '/scratch/work/treeE1';
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b561-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
for (const route of ['#practice', '#today', '#learn']) {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 900 });
  await page.goto(`http://127.0.0.1:${port}/candidate.html${route}`, { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 1500));
  const text = await page.evaluate(() => document.body.innerText || '');
  const blocked = /Blocked:/.test(text) || /Practice unavailable/.test(text);
  const ok = !blocked;
  console.log(`${ok ? 'PASS' : 'FAIL'}  first load at ${route} shows no Blocked message`);
  ok ? pass++ : fail++;
  await page.close();
}
await browser.close(); srv.close();
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
