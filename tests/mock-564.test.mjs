/* Batch 564 — C4 timed mock: a 1-minute mock, then a forced time-out. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = '/scratch/work/treeG1';
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b564-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 900 });
await page.goto(`http://127.0.0.1:${port}/candidate.html#ai-hub`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2400));
let text = await page.evaluate(() => document.querySelector('#content').innerText);
check(/Timed mock test/.test(text), 'the Hub offers a timed mock');

// 1-minute mock, 5 questions
await page.evaluate(() => {
  document.getElementById('p563-mock-subject').value = 'Chemistry';
  document.getElementById('p563-mock-count').value = '5';
  document.getElementById('p563-mock-min').value = '1';
  document.querySelector('[data-p563-mockstart]').click();
});
await new Promise(r => setTimeout(r, 800));
text = await page.evaluate(() => document.querySelector('#content').innerText);
check(/Time left:/.test(text), 'the mock shows a countdown');
check(/1 of 5/.test(text), 'the mock shows question position');

// answer all five
for (let i = 0; i < 5; i++) {
  await page.evaluate(() => { const o = document.querySelector('[data-p563-mockpick="0"]'); if (o) o.click(); });
  await new Promise(r => setTimeout(r, 250));
  await page.evaluate(() => { const n = document.querySelector('[data-p563-mocknext]'); if (n) n.click(); });
  await new Promise(r => setTimeout(r, 350));
}
text = await page.evaluate(() => document.querySelector('#content').innerText);
check(/Mock result/.test(text), 'submitting shows a result screen');
check(/correct/.test(text) && /s per question/.test(text), 'the result shows the score and time per question');
const attempts = await page.evaluate(() => Object.keys(state.attempts || {}).length);
check(attempts >= 5, `attempts were recorded through the app's own store (${attempts})`);

// forced time-out
await page.evaluate(() => document.querySelector('[data-p563-mockreset]').click());
await new Promise(r => setTimeout(r, 500));
await page.evaluate(() => {
  document.getElementById('p563-mock-subject').value = 'Maths';
  document.getElementById('p563-mock-count').value = '5';
  document.getElementById('p563-mock-min').value = '1';
  document.querySelector('[data-p563-mockstart]').click();
});
await new Promise(r => setTimeout(r, 600));
await page.evaluate(() => { const m = JSON.parse(localStorage.getItem('jee-saathi-tools-v1')); m.mock.endsAt = Date.now() - 1000; localStorage.setItem('jee-saathi-tools-v1', JSON.stringify(m)); });
await page.reload({ waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 2600));
text = await page.evaluate(() => document.querySelector('#content').innerText);
check(/time ran out/.test(text), 'a forced time-out ends the mock and says so');
await browser.close(); srv.close();
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
