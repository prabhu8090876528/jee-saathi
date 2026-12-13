/* BATCH 769, PART B (the three Settings buttons) — they must work, not throw.
   Opens Settings, clicks "Export positions" and expects a download and no page error; clicks
   "Inspect legacy positions" and "Download legacy raw" and expects a status message and no error.

   node tests/positions-769.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' :: ' + detail : ''}`); ok ? pass++ : fail++; };

const dl = '/tmp/dl769-' + process.pid;
fs.rmSync(dl, { recursive: true, force: true });
fs.mkdirSync(dl, { recursive: true });

const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 900 });
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 160)));
const client = await page.createCDPSession();
await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });
const wait = ms => new Promise(r => setTimeout(r, ms));

/* a position must exist, or there is nothing to export */
await page.goto(`http://127.0.0.1:${port}/${PAGE}#chapter/phy-11-01/2`, { waitUntil: 'load' });
await wait(1000);
const seeded = await page.evaluate(() => {
  try { return JSON.parse(localStorage.getItem('aaroh-chapter-resume-v1') || 'null'); } catch (e) { return null; }
});
check(!!seeded && seeded.chapters && Object.keys(seeded.chapters).length > 0, 'a reading position is seeded for the export',
  JSON.stringify(seeded).slice(0, 90));

await page.goto(`http://127.0.0.1:${port}/${PAGE}#settings`, { waitUntil: 'load' });
await wait(1000);

const click = async sel => {
  const before = errors.length;
  const found = await page.evaluate(s => { const el = document.querySelector(s); if (el) el.click(); return !!el; }, sel);
  await wait(800);
  const st = await page.evaluate(() => ({
    status: (document.querySelector('#pos-status') || {}).textContent || '',
    legacy: (document.querySelector('#pos-legacy') || {}).textContent || ''
  }));
  return { found, status: st.status.trim(), legacy: st.legacy.trim(), newErrors: errors.slice(before) };
};

const exp = await click('[data-pos-export]');
check(exp.found, 'the Export positions button is on the Settings page');
check(exp.newErrors.length === 0, 'Export positions raises no page error', exp.newErrors.join(' | '));
check(/Exported \d+ position/i.test(exp.status), 'Export positions reports what it exported', exp.status);
await wait(900);
const files = fs.readdirSync(dl);
check(files.some(f => /reading-positions.*\.json$/.test(f)), 'Export positions downloads a file', files.join(', '));

const leg = await click('[data-pos-legacy]');
check(leg.found, 'the Inspect legacy positions button is on the Settings page');
check(leg.newErrors.length === 0, 'Inspect legacy positions raises no page error', leg.newErrors.join(' | '));
check(leg.legacy.length > 0 || leg.status.length > 0, 'Inspect legacy positions shows a message', leg.legacy || leg.status);

const raw = await click('[data-pos-legacy-raw]');
check(raw.found, 'the Download legacy raw button is on the Settings page');
check(raw.newErrors.length === 0, 'Download legacy raw raises no page error', raw.newErrors.join(' | '));
check(raw.status.length > 0, 'Download legacy raw shows a status message', raw.status);

/* the specific failures the owner saw must be gone */
const typeErrors = errors.filter(e => /TypeError/.test(e) && /exportPayload|planLegacyCopy|legacyRaw/.test(e));
check(typeErrors.length === 0, 'none of the three buttons throws the TypeError the owner saw', typeErrors.join(' | '));

fs.rmSync(dl, { recursive: true, force: true });
await browser.close();
srv.close();
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}  [${TAG}]`);
process.exit(fail ? 1 : 0);
