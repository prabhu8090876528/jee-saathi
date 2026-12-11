/* Batch AC: the Coach dialog must keep keyboard focus, and Escape must always close it.
 * node tests/reader-focus-trap.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.AC_ROOT || path.join(here, '..');
const SHOTS = process.env.AC_SHOTS || path.join(here, '.shots');
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { srv, port } = await serve(ROOT);

/* the fixture PDF is generated here so the package runs from a clean copy */
{
  const gen = await import('./fixtures/make-pdf-fixtures.mjs');
  const fix = path.join(here, '.fixtures');
  fs.mkdirSync(fix, { recursive: true });
  fs.writeFileSync(path.join(fix, 'focus.pdf'), gen.makePdf(2));
}

const SIZES = [[390, 800], [360, 640], [1280, 900]];
const OPENERS = ['crop', 'ask about this page'];

for (const [W, H] of SIZES) {
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'ac-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H });
  await page.goto(`http://127.0.0.1:${port}/candidate.html#book-reader`, { waitUntil: 'domcontentloaded' });
  await sleep(2000);
  const frame = await (await page.$('iframe[title="Personal local PDF reader"]')).contentFrame();
  await (await frame.$('#file')).uploadFile(path.join(here, '.fixtures', 'focus.pdf'));
  await sleep(1600);

  const active = () => page.evaluate(() => {
    const f = document.querySelector('iframe[title="Personal local PDF reader"]');
    const inner = f.contentDocument;
    const a = inner.activeElement;
    const d = inner.querySelector('#coach');
    const inFrame = a && a !== inner.body && a !== inner.documentElement;
    return { id: inFrame ? (a.id || a.tagName.toLowerCase()) : '(outside the reader)', inDialog: !!(d && d.open && a && d.contains(a)), open: !!(d && d.open) };
  });
  const openDialog = async opener => {
    await frame.evaluate(() => { const m = document.querySelector('#coach-menu'); if (m) m.hidden = true; });
    if (opener === 'ask about this page') {
      await frame.evaluate(() => document.querySelector('#ask').click()); await sleep(200);
      await frame.evaluate(() => document.querySelector('#ask-direct').click()); await sleep(600);
    } else {
      await frame.evaluate(() => document.querySelector('#ask').click()); await sleep(200);
      await frame.evaluate(() => document.querySelector('#select-part').click()); await sleep(400);
      const off = await page.evaluate(() => { const r = document.querySelector('iframe[title="Personal local PDF reader"]').getBoundingClientRect(); return { x: r.left, y: r.top }; });
      const c = await frame.evaluate(() => { const b = document.querySelector('#page').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
      await page.mouse.move(off.x + c.x + c.w * 0.2, off.y + c.y + c.h * 0.2);
      await page.mouse.down();
      await page.mouse.move(off.x + c.x + c.w * 0.7, off.y + c.y + c.h * 0.6, { steps: 8 });
      await page.mouse.up();
      await sleep(700);
    }
  };

  for (const opener of OPENERS) {
    /* ---- the Tab chain, 14 presses ---- */
    await openDialog(opener);
    const start = await active();
    ok(`${W}x${H} ${opener}: focus starts on Close with the dialog open`, start.open && start.id === 'close', JSON.stringify(start));

    const chain = [];
    for (let i = 0; i < 14; i++) { await page.keyboard.press('Tab'); await sleep(60); const a = await active(); chain.push(a.id + (a.inDialog ? '' : ' OUTSIDE')); }
    ok(`${W}x${H} ${opener}: 14 Tabs all stay inside the dialog`,
       chain.every(x => !x.includes('OUTSIDE')), chain.join(' > '));
    ok(`${W}x${H} ${opener}: the Tab chain never lands on the disabled send button`,
       !chain.some(x => /AI send/i.test(x)), chain.join(' > '));

    const back = [];
    for (let i = 0; i < 14; i++) { await page.keyboard.down('Shift'); await page.keyboard.press('Tab'); await page.keyboard.up('Shift'); await sleep(60); const a = await active(); back.push(a.id + (a.inDialog ? '' : ' OUTSIDE')); }
    ok(`${W}x${H} ${opener}: 14 Shift+Tabs all stay inside the dialog`,
       back.every(x => !x.includes('OUTSIDE')), back.join(' > '));

    /* ---- Escape after 0, 3 and 9 Tabs ---- */
    for (const n of [0, 3, 9]) {
      await openDialog(opener);
      for (let i = 0; i < n; i++) { await page.keyboard.press('Tab'); await sleep(50); }
      const beforeEsc = await active();
      await page.keyboard.press('Escape'); await sleep(400);
      const afterEsc = await active();
      ok(`${W}x${H} ${opener}: Escape after ${n} Tab(s) closes the dialog and returns focus to Ask`,
         beforeEsc.open === true && afterEsc.open === false && afterEsc.id === 'ask',
         `open ${beforeEsc.open} → ${afterEsc.open}; focus ${afterEsc.id}`);
    }

    await page.screenshot({ path: path.join(SHOTS, `focus-${opener.replace(/ /g, '-')}-${W}x${H}.png`) });
  }

  /* ---- focus cannot sit outside the iframe while the dialog is open ---- */
  await openDialog('crop');
  const pulled = await page.evaluate(() => {
    const f = document.querySelector('iframe[title="Personal local PDF reader"]');
    const inner = f.contentDocument;
    const d = inner.querySelector('#coach');
    /* simulate focus escaping to the app page behind the modal */
    const link = document.querySelector('#sidebar a') || document.querySelector('#content a') || document.body;
    if (link && link.focus) link.focus();
    return { outerFocus: document.activeElement ? (document.activeElement.tagName + '#' + document.activeElement.id) : '' };
  });
  await sleep(500);
  const recovered = await active();
  ok(`${W}x${H}: focus that escapes to the app page is pulled back into the dialog`,
     recovered.inDialog === true, `outer focused ${pulled.outerFocus}; then reader focus ${recovered.id}`);
  await page.keyboard.press('Escape'); await sleep(300);
  const closedAfterEscape = await active();
  ok(`${W}x${H}: Escape still closes after the pull-back`, closedAfterEscape.open === false, JSON.stringify(closedAfterEscape));

  await browser.close();
}

await srv.close?.();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
