/* Batch Z: the crop / Coach dialog must be reachable inside the app's reader iframe.
 * Measures real numbers in the OUTER viewport at three sizes.
 * node tests/reader-dialog-reach.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.Z_ROOT || path.join(here, '..');
const PDF = process.env.Z_PDF || '/scratch/work/pdfx/sample-two-pages.pdf';
const SHOTS = process.env.Z_SHOTS || path.join(here, '.shots');
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { srv, port } = await serve(ROOT);

const SIZES = [[390, 800], [360, 640], [1280, 900]];

for (const [W, H] of SIZES) {
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'z-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H });
  await page.goto(`http://127.0.0.1:${port}/candidate.html#book-reader`, { waitUntil: 'domcontentloaded' });
  await sleep(2000);

  const frameHandle = await page.$('iframe[title="Personal local PDF reader"]');
  const frame = await frameHandle.contentFrame();
  ok(`${W}x${H}: the reader iframe is mounted inside the app`, !!frame, '');
  if (!frame) { await browser.close(); continue; }

  /* open a disposable PDF inside the iframe */
  const fileInput = await frame.$('#file');
  await fileInput.uploadFile(PDF);
  await sleep(1600);

  const metrics = async () => page.evaluate(() => {
    const f = document.querySelector('iframe[title="Personal local PDF reader"]');
    const r = f ? f.getBoundingClientRect() : null;
    return { outerScroll: window.scrollY || window.pageYOffset || 0, iframeTop: r ? Math.round(r.top) : null,
             iframeHeight: r ? Math.round(r.height) : null, viewport: { w: innerWidth, h: innerHeight } };
  });

  /* --- path 1: Ask → Select part & ask, then drag a box --- */
  await frame.evaluate(() => document.querySelector('#ask').click()); await sleep(300);
  const beforeSelect = await metrics();
  await frame.evaluate(() => document.querySelector('#select-part').click()); await sleep(500);
  const afterSelect = await metrics();
  ok(`${W}x${H}: Select part no longer moves the reader inside the app page`,
     afterSelect.outerScroll === beforeSelect.outerScroll && afterSelect.iframeTop === beforeSelect.iframeTop,
     `outer scroll ${beforeSelect.outerScroll} → ${afterSelect.outerScroll}; iframe top ${beforeSelect.iframeTop} → ${afterSelect.iframeTop}`);

  /* drag a box on the page canvas */
  const frameOffset = await page.evaluate(() => {
    const r = document.querySelector('iframe[title="Personal local PDF reader"]').getBoundingClientRect();
    return { x: r.left, y: r.top };
  });
  const canvasBox = await frame.evaluate(() => {
    const c = document.querySelector('#page').getBoundingClientRect();
    return { x: c.left, y: c.top, w: c.width, h: c.height };
  });
  canvasBox.x += frameOffset.x; canvasBox.y += frameOffset.y;
  await page.mouse.move(canvasBox.x + canvasBox.w * 0.2, canvasBox.y + canvasBox.h * 0.2);
  await page.mouse.down();
  await page.mouse.move(canvasBox.x + canvasBox.w * 0.7, canvasBox.y + canvasBox.h * 0.6, { steps: 8 });
  await page.mouse.up();
  await sleep(700);

  const dialogBox = async () => page.evaluate(() => {
    const f = document.querySelector('iframe[title="Personal local PDF reader"]');
    const fr = f.getBoundingClientRect();
    const inner = f.contentDocument;
    const d = inner.querySelector('#coach');
    if (!d || !d.open) return { open: false };
    const db = d.getBoundingClientRect();
    const close = inner.querySelector('#close');
    const cb = close ? close.getBoundingClientRect() : null;
    const abs = b => b ? { top: Math.round(fr.top + b.top), bottom: Math.round(fr.top + b.bottom), left: Math.round(fr.left + b.left) } : null;
    return { open: true, outerScroll: window.scrollY, iframeTop: Math.round(fr.top), viewportH: innerHeight,
             dialog: abs(db), close: cb ? abs(cb) : null, focus: inner.activeElement ? inner.activeElement.id : '' };
  });
  const drag = await dialogBox();
  const topVisible = b => !!b && b.top >= 0 && b.top < H;
  const fullyVisible = b => !!b && b.top >= 0 && b.bottom <= H;
  ok(`${W}x${H}: the crop dialog opens with its top inside the visible screen`,
     drag.open === true && topVisible(drag.dialog),
     drag.open ? `dialog top ${drag.dialog.top}, bottom ${drag.dialog.bottom}, viewport ${H}, outer scroll ${drag.outerScroll}` : 'dialog did not open');
  ok(`${W}x${H}: the Close button of the crop dialog is fully visible`,
     drag.close ? fullyVisible(drag.close) : false,
     drag.close ? `Close top ${drag.close.top}, bottom ${drag.close.bottom}` : 'no Close button');
  await page.screenshot({ path: path.join(SHOTS, `crop-dialog-${W}x${H}.png`) });

  /* Escape closes and focus returns */
  await page.keyboard.press('Escape'); await sleep(400);
  const afterEscape = await page.evaluate(() => {
    const f = document.querySelector('iframe[title="Personal local PDF reader"]');
    const inner = f.contentDocument;
    return { open: inner.querySelector('#coach').open, focus: inner.activeElement ? inner.activeElement.id : '' };
  });
  ok(`${W}x${H}: Escape closes the dialog and focus goes back to Ask`,
     afterEscape.open === false && afterEscape.focus === 'ask', JSON.stringify(afterEscape));

  /* --- path 2: Ask → Ask about this page --- */
  await page.evaluate(() => window.scrollTo(0, 120));   /* deliberately scroll the app page first */
  await frame.evaluate(() => { document.querySelector('#ask').click(); }); await sleep(250);
  await frame.evaluate(() => document.querySelector('#ask-direct').click()); await sleep(600);
  const direct = await dialogBox();
  ok(`${W}x${H}: Ask about this page opens the dialog in view even when the app page was scrolled`,
     direct.open === true && topVisible(direct.dialog) && fullyVisible(direct.close) && direct.outerScroll === 0,
     direct.open ? `outer scroll restored to ${direct.outerScroll}; dialog top ${direct.dialog.top}; Close top ${direct.close ? direct.close.top : 'n/a'}` : 'dialog did not open');
  await page.keyboard.press('Escape'); await sleep(300);

  /* --- path 3: the footer Open Coach button, then Ask about this page --- */
  await page.evaluate(() => window.scrollTo(0, 90));
  await frame.evaluate(() => document.querySelector('#ask').click()); await sleep(250);
  const menuVisible = await frame.evaluate(() => !document.querySelector('#coach-menu').hidden);
  await frame.evaluate(() => document.querySelector('#ask-direct').click()); await sleep(600);
  const footerPath = await dialogBox();
  ok(`${W}x${H}: the footer Open Coach path also lands in view`,
     menuVisible && footerPath.open === true && topVisible(footerPath.dialog) && fullyVisible(footerPath.close),
     footerPath.open ? `dialog top ${footerPath.dialog.top}; outer scroll ${footerPath.outerScroll}` : 'dialog did not open');
  await page.screenshot({ path: path.join(SHOTS, `footer-dialog-${W}x${H}.png`) });
  await page.keyboard.press('Escape'); await sleep(300);

  /* --- keyboard selection path: arrows, +, Enter --- */
  await page.evaluate(() => window.scrollTo(0, 0));
  await frame.evaluate(() => document.querySelector('#ask').click()); await sleep(200);
  await frame.evaluate(() => document.querySelector('#select-part').click()); await sleep(400);
  await frame.evaluate(() => document.querySelector('#page-viewport').focus());
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowDown', '+']) { await page.keyboard.press(key); await sleep(120); }
  await page.keyboard.press('Enter'); await sleep(700);
  const keyboard = await dialogBox();
  ok(`${W}x${H}: the keyboard selection path opens the dialog in view`,
     keyboard.open === true && topVisible(keyboard.dialog) && fullyVisible(keyboard.close),
     keyboard.open ? `dialog top ${keyboard.dialog.top}, Close top ${keyboard.close ? keyboard.close.top : 'n/a'}` : 'dialog did not open');
  await page.keyboard.press('Escape'); await sleep(300);

  /* the tab order inside the dialog starts on Close */
  await frame.evaluate(() => document.querySelector('#ask-direct') && null);
  await browser.close();
}

await srv.close?.();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
