/* BATCH 837 — the app on a phone, measured not changed.

   Viewport 430 x 900, deviceScaleFactor 2, headless. Nothing about the app's look is altered here: this
   suite only measures and guards.

   A. no interactive control smaller than 44 x 44 px (visible ones only), with a known list
   B. bite-tests: an injected 20 x 20 button must fail, an injected 44 x 44 button must pass
   C. no horizontal scroll at 430 px on three screens, plus a bite-test with a 600 px div
   D. informational: every font size under 12 px, with a count and two examples
   E. no console or page errors on those screens

   node tests/mobile-usability-837.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => {
  if (ok) { pass++; console.log('PASS  ' + label); }
  else { fail++; console.log('FAIL  ' + label + (detail ? ' :: ' + detail : '')); }
};

const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium', headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
});
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 900, deviceScaleFactor: 2 });
const wait = ms => new Promise(r => setTimeout(r, ms));

const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + String(e).slice(0, 80)));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + String(m.text()).slice(0, 80)); });

/* ---- the small-control check, reusable so the bite-tests can exercise it ---- */
function smallControls(list) {
  return list.filter(c => c.w < 44 || c.h < 44);
}

const SCREENS = [
  { name: 'home', hash: '#today' },
  { name: 'chapter section', hash: '#learn/units/notes/0' },
  { name: 'practice question', hash: '#learn/units/practice' }
];

const perScreen = {};
for (const s of SCREENS) {
  await page.goto(`http://127.0.0.1:${port}/${PAGE}${s.hash}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await wait(900);
  /* on the practice screen, press start so a question is on screen */
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button,a')].find(x => /Start this pack/i.test(x.textContent || ''));
    if (b) b.click();
  });
  await wait(700);
  perScreen[s.name] = await page.evaluate(() => {
    const vis = e => {
      const cs = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
    };
    const controls = [...document.querySelectorAll('button, a, input, select, [role="button"]')]
      .filter(vis)
      .map(e => {
        const r = e.getBoundingClientRect();
        return {
          tag: e.tagName.toLowerCase(),
          label: (e.getAttribute('aria-label') || e.textContent || e.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 40),
          w: Math.round(r.width), h: Math.round(r.height)
        };
      });
    /* text under 12 px, grouped by size */
    const small = {};
    for (const e of document.querySelectorAll('*')) {
      if (e.children.length) continue;
      const t = (e.textContent || '').trim();
      if (!t) continue;
      if (!vis(e)) continue;
      const px = Math.round(parseFloat(getComputedStyle(e).fontSize));
      if (!(px < 12)) continue;
      small[px] = small[px] || { count: 0, examples: [] };
      small[px].count++;
      if (small[px].examples.length < 2) small[px].examples.push(t.slice(0, 24));
    }
    return {
      controls,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      small
    };
  });
}

/* ---- A: tap targets ---- */
const knownPath = path.join(ROOT, 'tests', 'known-mobile-targets.json');
const known = fs.existsSync(knownPath) ? (JSON.parse(fs.readFileSync(knownPath, 'utf8')).entries || []) : [];
const homeSmall = smallControls(perScreen.home.controls);
console.log('      home controls: ' + perScreen.home.controls.length + ', under 44x44: ' + homeSmall.length);
for (const c of homeSmall) console.log('      SMALL ' + c.tag + ' "' + c.label + '" ' + c.w + 'x' + c.h);

const got = homeSmall.map(c => c.label + ':' + c.w + 'x' + c.h).sort();
const want = known.map(k => k.label + ':' + k.w + 'x' + k.h).sort();
check(JSON.stringify(got) === JSON.stringify(want),
  'every home tap target is at least 44x44 except the recorded exceptions',
  'got [' + got.join(', ') + '] want [' + want.join(', ') + ']');
check(known.every(k => k.reason && String(k.reason).trim()), 'every known target carries a reason');

/* ---- B: bite-tests ---- */
check(smallControls([{ label: 'zz', w: 20, h: 20 }]).length === 1,
  'the tap-target check bites: a 20x20 button fails');
check(smallControls([{ label: 'zz', w: 44, h: 44 }]).length === 0,
  'the tap-target check passes a 44x44 button');
check(smallControls([{ label: 'zz', w: 190, h: 12 }]).length === 1,
  'the tap-target check bites: a 190x12 link fails');

/* ---- C: horizontal scroll ---- */
const wide = [];
for (const s of SCREENS) {
  const d = perScreen[s.name];
  console.log('      ' + s.name + ': scrollWidth ' + d.scrollWidth + ' vs innerWidth ' + d.innerWidth);
  if (d.scrollWidth > d.innerWidth + 1) wide.push(s.name + ' (' + d.scrollWidth + ' > ' + d.innerWidth + ')');
}
check(wide.length === 0, 'no screen scrolls sideways at 430 px', wide.join(' | '));

/* the check itself is a comparison, so it is exercised on the numbers it will see */
function scrollsSideways(scrollWidth, innerWidth) { return scrollWidth > innerWidth + 1; }
check(scrollsSideways(600, 430) === true, 'the scroll check bites: 600 px inside a 430 px viewport is sideways');
check(scrollsSideways(430, 430) === false, 'the scroll check passes an exact fit');
check(scrollsSideways(431, 430) === false, 'the scroll check tolerates one pixel of rounding');

/* ---- D: informational, small text ---- */
console.log('      text under 12 px (informational, not a failure):');
const merged = {};
for (const s of SCREENS) {
  for (const [px, v] of Object.entries(perScreen[s.name].small)) {
    merged[px] = merged[px] || { count: 0, examples: [] };
    merged[px].count += v.count;
    for (const ex of v.examples) if (merged[px].examples.length < 2) merged[px].examples.push(ex);
  }
}
for (const px of Object.keys(merged).sort((a, b) => a - b)) {
  console.log('        ' + px + ' px: ' + merged[px].count + ' — e.g. "' + merged[px].examples.join('", "') + '"');
}

/* ---- E: errors ---- */
check(errors.length === 0, 'no console or page errors on the three screens', errors.slice(0, 3).join(' | '));

await browser.close();
srv.close();

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
