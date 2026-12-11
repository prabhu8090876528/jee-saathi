/* Batch AB: the Coach dialog must be reachable whatever the outer body scroll is.
 * 3 sizes × 3 openers × outer body.scrollTop 0 / 70 / 140, measured in the OUTER viewport.
 * node tests/reader-body-scroll.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.AB_ROOT || path.join(here, '..');
const SHOTS = process.env.AB_SHOTS || path.join(here, '.shots');
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { srv, port } = await serve(ROOT);

/* the fixtures are generated here so the package runs from a clean copy */
{
  const gen = await import('./fixtures/make-pdf-fixtures.mjs');
  const fix = path.join(here, '.fixtures');
  fs.mkdirSync(fix, { recursive: true });
  fs.writeFileSync(path.join(fix, 'two-pages.pdf'), gen.makePdf(2));
}

const SIZES = [[390, 800], [360, 640], [1280, 900]];
const SCROLLS = [0, 70, 140];
const OPENERS = ['ask about this page', 'mouse crop', 'keyboard crop'];

for (const [W, H] of SIZES) {
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'ab-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H });
  await page.goto(`http://127.0.0.1:${port}/candidate.html#book-reader`, { waitUntil: 'domcontentloaded' });
  await sleep(2000);
  const frameHandle = await page.$('iframe[title="Personal local PDF reader"]');
  const frame = await frameHandle.contentFrame();
  const fileInput = await frame.$('#file');
  await fileInput.uploadFile(path.join(here, '.fixtures', 'two-pages.pdf'));
  await sleep(1600);

  for (const scroll of SCROLLS) {
    for (const opener of OPENERS) {
      /* put the outer page where the defect needs it: body.scrollTop, not window */
      const setScroll = await page.evaluate(target => {
        document.body.scrollTop = target;
        document.documentElement.scrollTop = target;
        window.scrollTo(0, 0);            /* the window itself stays at 0, as in the report */
        return { body: document.body.scrollTop, docEl: document.documentElement.scrollTop, win: window.scrollY };
      }, scroll);

      await frame.evaluate(() => { const m = document.querySelector('#coach-menu'); if (m && !m.hidden) m.hidden = true; });
      if (opener === 'ask about this page') {
        await frame.evaluate(() => document.querySelector('#ask').click()); await sleep(200);
        await frame.evaluate(() => document.querySelector('#ask-direct').click()); await sleep(600);
      } else if (opener === 'mouse crop') {
        await frame.evaluate(() => document.querySelector('#ask').click()); await sleep(200);
        await frame.evaluate(() => document.querySelector('#select-part').click()); await sleep(400);
        const offset = await page.evaluate(() => {
          const r = document.querySelector('iframe[title="Personal local PDF reader"]').getBoundingClientRect();
          return { x: r.left, y: r.top };
        });
        const c = await frame.evaluate(() => {
          const b = document.querySelector('#page').getBoundingClientRect();
          return { x: b.left, y: b.top, w: b.width, h: b.height };
        });
        await page.mouse.move(offset.x + c.x + c.w * 0.2, offset.y + c.y + c.h * 0.2);
        await page.mouse.down();
        await page.mouse.move(offset.x + c.x + c.w * 0.7, offset.y + c.y + c.h * 0.6, { steps: 8 });
        await page.mouse.up();
        await sleep(700);
      } else {
        await frame.evaluate(() => document.querySelector('#ask').click()); await sleep(200);
        await frame.evaluate(() => document.querySelector('#select-part').click()); await sleep(400);
        await frame.evaluate(() => document.querySelector('#page-viewport').focus());
        for (const k of ['ArrowRight', 'ArrowDown', '+']) { await page.keyboard.press(k); await sleep(100); }
        await page.keyboard.press('Enter'); await sleep(700);
      }

      const m = await page.evaluate(() => {
        const f = document.querySelector('iframe[title="Personal local PDF reader"]');
        const fr = f.getBoundingClientRect();
        const inner = f.contentDocument;
        const d = inner.querySelector('#coach');
        if (!d || !d.open) return { open: false, bodyScroll: document.body.scrollTop };
        const db = d.getBoundingClientRect(), cb = inner.querySelector('#close').getBoundingClientRect();
        return { open: true, bodyScroll: document.body.scrollTop, winScroll: window.scrollY,
                 dialog: { top: Math.round(fr.top + db.top), bottom: Math.round(fr.top + db.bottom) },
                 close: { top: Math.round(fr.top + cb.top), bottom: Math.round(fr.top + cb.bottom) },
                 viewportH: innerHeight };
      });
      const label = `${W}x${H} · body ${scroll} · ${opener}`;
      ok(`${label}: the dialog opens with its top inside the viewport`,
         m.open === true && m.dialog.top >= 0 && m.dialog.top < H,
         m.open ? `dialog top ${m.dialog.top} (body scroll now ${m.bodyScroll}, window ${m.winScroll})` : 'dialog did not open');
      ok(`${label}: the whole Close button is inside the viewport`,
         m.open === true && m.close.top >= 0 && m.close.bottom <= H,
         m.open ? `Close ${m.close.top} to ${m.close.bottom} of ${H}` : 'no Close button');
      await page.keyboard.press('Escape'); await sleep(300);
    }
  }
  await page.screenshot({ path: path.join(SHOTS, `body-scroll-${W}x${H}.png`) });
  await browser.close();
}

await srv.close?.();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
