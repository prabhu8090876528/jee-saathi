/* Batch AR: the player at three widths. Separate file so one slow browser cannot take the flow suite down.
 * node tests/media-sizes.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { srv, port } = await serve(ROOT);
const URL = `http://127.0.0.1:${port}/candidate.html`;

for (const [W, H] of [[360, 640], [390, 844], [1280, 800]]) {
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'ms-')), args: ['--no-sandbox', '--disable-dev-shm-usage', `--window-size=${W},${H}`] });
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H });
  await page.goto(URL, { waitUntil: 'domcontentloaded' }); await sleep(1500);
  await page.evaluate(() => { location.hash = '#practice'; }); await sleep(400);
  await page.evaluate(() => startQuiz(['motion-16'], 'Single retained question')); await sleep(700);
  await page.evaluate(() => { const o = document.querySelector('.option'); if (o) o.click(); }); await sleep(250);
  await page.evaluate(() => { const c = document.querySelector('[data-act="quiz-check"]'); if (c && !c.disabled) c.click(); }); await sleep(450);
  await page.evaluate(() => { document.querySelector('[data-vx-open]').click(); }); await sleep(400);
  const geo = await page.evaluate(() => {
    const de = document.documentElement, v = document.querySelector('video');
    const vb = v.getBoundingClientRect();
    return { hScroll: de.scrollWidth > de.clientWidth + 1, vw: Math.round(vb.width), vh: Math.round(vb.height), maxH: Math.round(innerHeight * 0.7) + 2 };
  });
  ok(`${W}x${H}: the player fits without horizontal scroll and stays under the max height`,
     !geo.hScroll && geo.vh <= geo.maxH && geo.vw <= (W - 16), JSON.stringify(geo));
  await browser.close();
}
await srv.close?.();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
