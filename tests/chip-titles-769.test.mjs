/* BATCH 769, PART E — the mock builder must show whole chapter names.
   Opens the mock test builder at 430 px and asserts that every chapter chip carries the chapter's
   full title from the data, that no chip ends in a bare letter or a dangling colon, and that no chip
   is clipped. Fails if it finds zero chips.

   node tests/chip-titles-769.test.mjs <ROOT> [PAGE] [TAG] */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' :: ' + detail : ''}`); ok ? pass++ : fail++; };

const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 900 });
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 140)));

await page.goto(`http://127.0.0.1:${port}/${PAGE}#practice`, { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 900));

/* the builder lives behind the practice route: open it the way a student would */
const opened = await page.evaluate(() => {
  const hit = [...document.querySelectorAll('a,button,[role="button"]')]
    .find(el => /mock test builder|build a mock|mock builder/i.test(el.textContent || ''));
  if (hit) { hit.click(); return true; }
  return false;
});
await new Promise(r => setTimeout(r, 900));

const data = await page.evaluate(() => {
  const chips = [...document.querySelectorAll('[data-mock-chapter]')].map(el => ({
    id: el.getAttribute('data-mock-chapter'),
    text: el.textContent.replace(/\s+/g, ' ').trim(),
    clipped: el.scrollWidth > el.clientWidth + 1,
    overflow: el.scrollWidth > el.parentElement.clientWidth + 1
  }));
  const titles = {};
  try { (typeof PACKS !== 'undefined' ? PACKS : []).forEach(p => { titles[p.id] = String(p.title || ''); }); } catch (e) {}
  return { chips, titles };
});

console.log(`      mock builder opened by click: ${opened}`);
console.log(`      chapter chips found: ${data.chips.length}`);
check(data.chips.length > 0, 'the mock test builder renders chapter chips', String(data.chips.length));

const truncated = data.chips.filter(c => {
  const full = data.titles[c.id] || '';
  return full && !c.text.startsWith(full);
});
check(truncated.length === 0, 'every chip carries the chapter\'s full title from the data',
  truncated.slice(0, 4).map(c => `"${c.text}" vs "${data.titles[c.id]}"`).join(' | '));

const dangling = data.chips.filter(c => {
  const name = c.text.replace(/\s*\(\d+\)\s*$/, '');
  return /[A-Za-z]$/.test(name) === false || /:$/.test(name) || /\b[a-z]$/.test(name) === false && false;
});
const bad = data.chips.filter(c => {
  const name = c.text.replace(/\s*\(\d+\)\s*$/, '').trim();
  return name.length < 6 || /:$/.test(name) || /(^|\s)[a-z]$/.test(name) && name.split(' ').pop().length === 1;
});
check(bad.length === 0, 'no chip ends in a dangling colon or a bare letter',
  bad.slice(0, 4).map(c => `"${c.text}"`).join(' | '));

const clipped = data.chips.filter(c => c.clipped || c.overflow);
check(clipped.length === 0, 'no chip is clipped at 430 px', clipped.slice(0, 4).map(c => c.text).join(' | '));

/* a chip that wraps to a second line is fine; one that pushes the row sideways is not */
const rowWide = await page.evaluate(() => {
  const row = document.querySelector('[data-mock-chapters="1"]');
  return row ? { w: row.scrollWidth, client: row.clientWidth } : null;
});
check(!!rowWide && rowWide.w <= rowWide.client + 1, 'the chip row does not scroll sideways at 430 px', JSON.stringify(rowWide));

check(errors.length === 0, 'no page errors while opening the builder', errors.slice(0, 3).join(' | '));

await browser.close();
srv.close();
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}  [${TAG}]`);
process.exit(fail ? 1 : 0);
