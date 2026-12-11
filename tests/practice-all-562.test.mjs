/* Batch 562 — Section A: the #practice builder works over every pack and starts a real round. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = '/scratch/work/treeE1';
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b562-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 900 });
await page.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 1600));

let text = await page.evaluate(() => document.querySelector('#content').innerText);
check(/ALL PACKS/.test(text), 'the builder replaces the Motion-only practice screen');
check(/Physics/.test(text) && /Chemistry/.test(text) && /Maths/.test(text), 'subject tabs are present');
check(!/Limited bank/.test(text), 'the "limited bank" sentence is gone');
const chapters = await page.evaluate(() => document.querySelectorAll('[data-p562-pack]').length);
check(chapters >= 12, `a chapter checklist is shown (${chapters} chapters for Physics)`);

// switch to Chemistry and tick a chapter
await page.evaluate(() => document.querySelector('[data-p562-subject="Chemistry"]').click());
await new Promise(r => setTimeout(r, 400));
const chemPacks = await page.evaluate(() => document.querySelectorAll('[data-p562-pack]').length);
check(chemPacks >= 8, `Chemistry shows its chapters (${chemPacks})`);
await page.evaluate(() => document.querySelector('[data-p562-pack="equil"]').click());
await new Promise(r => setTimeout(r, 400));
text = await page.evaluate(() => document.querySelector('#content').innerText);
check(/21 questions selected/.test(text), 'ticking one chapter selects its questions');

// start the round
await page.evaluate(() => document.querySelector('[data-p562-start]').click());
await new Promise(r => setTimeout(r, 900));
const round = await page.evaluate(() => document.querySelector('#content').innerText);
check(/Practice · Chemistry/.test(round) || /question/i.test(round), 'the round starts with the chosen pack');
const opts = await page.evaluate(() => document.querySelectorAll('[data-act="option"]').length);
check(opts > 0, `options are shown (${opts} controls)`);

// answer one question if possible
const answered = await page.evaluate(() => {
  const b = document.querySelector('[data-act="option"]');
  if (!b) return false; b.click(); return true;
});
if (answered) {
  await new Promise(r => setTimeout(r, 500));
  const after = await page.evaluate(() => document.querySelector('#content').innerText);
  check(/Check|solution|reasoning/i.test(after), 'the key and solution are reachable after choosing');
}

// Maths pack round
await page.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 1400));
await page.evaluate(() => document.querySelector('[data-p562-subject="Maths"]').click());
await new Promise(r => setTimeout(r, 400));
const mathsPacks = await page.evaluate(() => document.querySelectorAll('[data-p562-pack]').length);
check(mathsPacks >= 3, `Maths shows its chapters (${mathsPacks})`);
await page.evaluate(() => document.querySelector('[data-p562-pack="complexno"]').click());
await new Promise(r => setTimeout(r, 400));
await page.evaluate(() => document.querySelector('[data-p562-start]').click());
await new Promise(r => setTimeout(r, 900));
const mRound = await page.evaluate(() => document.querySelector('#content').innerText);
const mOpts = await page.evaluate(() => document.querySelectorAll('[data-act="option"]').length);
check(mOpts > 0, `a Maths round starts and shows options (${mOpts} controls)`);

// mixed round across two chapters (a full reload, because the previous round left #practice/session)
await page.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await page.reload({ waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 1600));
await page.waitForSelector('[data-p562-pack="forcelaw"]', { timeout: 5000 });
await page.evaluate(() => document.querySelector('[data-p562-pack="forcelaw"]').click());
await new Promise(r => setTimeout(r, 300));
await page.waitForSelector('[data-p562-pack="kinext"]', { timeout: 5000 });
await page.evaluate(() => document.querySelector('[data-p562-pack="kinext"]').click());
await new Promise(r => setTimeout(r, 400));
const mixed = await page.evaluate(() => document.querySelector('#content').innerText);
check(/questions selected from 2 chapter/.test(mixed), 'two chapters can be mixed in one round');

await browser.close(); srv.close();
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
