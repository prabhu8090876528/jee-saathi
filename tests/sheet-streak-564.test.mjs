/* Batch 564 — C5 formula sheet (two chapters) and C6 streak + weekly goal (seeded across 3 days). */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = '/scratch/work/treeG1';
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b564b-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 900 });
await page.goto(`http://127.0.0.1:${port}/candidate.html#ai-hub`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2400));
let text = await page.evaluate(() => document.querySelector('#content').innerText);
check(/Formula sheet/.test(text), 'the Hub shows a formula sheet panel');
check(/Print this sheet/.test(text), 'the sheet offers a print action');

// chapter 1: hydrocarb (Chemistry)
const c1 = await page.evaluate(() => {
  const sel = document.getElementById('p563-sheet'); sel.value = 'hydrocarb'; sel.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
});
await new Promise(r => setTimeout(r, 600));
let cards = await page.evaluate(() => document.querySelectorAll('[data-p563-print] .fd-row').length);
check(cards === 16, `hydrocarb shows its 16 formula cards (${cards})`);
text = await page.evaluate(() => document.querySelector('#content').innerText);
check(/General formula of alkanes/.test(text), 'the sheet shows real formula text');

// chapter 2: relfunc (Maths)
await page.evaluate(() => {
  const sel = document.getElementById('p563-sheet'); sel.value = 'relfunc'; sel.dispatchEvent(new Event('change', { bubbles: true }));
});
await new Promise(r => setTimeout(r, 600));
cards = await page.evaluate(() => document.querySelectorAll('[data-p563-print] .fd-row').length);
text = await page.evaluate(() => document.querySelector('#content').innerText);
check(cards === 16 && /Size of a Cartesian product/.test(text), `relfunc shows its 16 cards (${cards})`);

// C6 streak seeded across three days including today
await page.evaluate(() => {
  const d = new Date(); const iso = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  const days = [0, 1, 2].map(k => { const n = new Date(d); n.setDate(n.getDate() - k); return iso(n); });
  const m = JSON.parse(localStorage.getItem('jee-saathi-tools-v1')) || {};
  const mon = new Date(d); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  m.days = days; m.goal = 40; m.week = { start: iso(mon), answered: 25 };
  localStorage.setItem('jee-saathi-tools-v1', JSON.stringify(m));
});
await page.reload({ waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2600));
text = await page.evaluate(() => document.querySelector('#content').innerText);
check(/Study streak and weekly goal/.test(text), 'the Hub shows the streak panel');
check(/3 days in a row/.test(text), 'a three-day streak is reported');
check(/25 of 40 questions \(63%\)/.test(text), 'weekly progress is shown against the goal');

// changing the goal updates the progress line
await page.evaluate(() => { const g = document.getElementById('p563-goalq'); g.value = '50'; g.dispatchEvent(new Event('change', { bubbles: true })); });
await new Promise(r => setTimeout(r, 600));
text = await page.evaluate(() => document.querySelector('#content').innerText);
check(/25 of 50 questions/.test(text), 'a new weekly goal is applied');
await browser.close(); srv.close();
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
