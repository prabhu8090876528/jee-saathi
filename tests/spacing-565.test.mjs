/* Batch 565 — 0b: field labels sit on their own line below the card heading; the Today button has space above. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.argv[2] || '/scratch/work/treeH0';
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b565s-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 900 });
await page.goto(`http://127.0.0.1:${port}/candidate.html#ai-hub`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2600));
const geo = await page.evaluate(() => {
  const goal = document.getElementById('p563-goal');
  const box = goal ? goal.closest('div') : null;
  const card = goal ? goal.closest('.card') : null;
  const head = card ? card.querySelector('b') : null;
  return { hasGoal: !!goal, boxDisplay: box ? getComputedStyle(box).display : '',
    boxTop: box ? box.getBoundingClientRect().top : 0, headTop: head ? head.getBoundingClientRect().top : 0,
    sameLine: head && box ? Math.abs(head.getBoundingClientRect().top - box.getBoundingClientRect().top) < 2 : true };
});
check(geo.hasGoal, 'the task-breaker goal field is present');
check(geo.boxDisplay === 'block', `the label wrapper is a block element (${geo.boxDisplay})`);
check(!geo.sameLine, `the label starts on its own line below the heading (${Math.round(geo.headTop)} vs ${Math.round(geo.boxTop)})`);

await page.goto(`http://127.0.0.1:${port}/candidate.html#today`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-p563-today]', { timeout: 8000 });
await new Promise(r => setTimeout(r, 400));
const gap = await page.evaluate(() => {
  const b = document.querySelector('[data-p563-practise]');
  if (!b) return -1;
  const card = b.closest('.card');
  const line = card.querySelector('.small');
  return line ? Math.round(b.getBoundingClientRect().top - line.getBoundingClientRect().bottom) : -1;
});
check(gap >= 6, `the Today practise button has space above it (${gap} px)`);
await browser.close(); srv.close();
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
