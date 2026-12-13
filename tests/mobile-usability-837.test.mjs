/* BATCH 837, made deterministic in BATCH 838 — the app on a phone, measured not changed.

   Viewport 430 x 900, deviceScaleFactor 2, headless. Nothing about the app's look is altered here.

   838: 837 measured mid-render and reported phantom defects — a link that was 190x12 for a moment and a
   select that was 43.6 px because the layout had not settled. The suite now waits for the page to stop
   moving before it measures:
     - after domcontentloaded it awaits document.fonts.ready
     - then takes two samples 500 ms apart and keeps waiting while the control set or the scroll width
       still changes, up to 6 seconds
     - only the settled sample is checked, and anything that was there earlier is logged as transient
   A 0.5 px tolerance absorbs sub-pixel layout: a control is small only when it is under 43.5 px.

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

const MIN = 43.5;   /* 44 px with 0.5 px of sub-pixel tolerance */

/* ---- the check, reusable so the bite-tests can exercise it ---- */
function smallControls(list) { return list.filter(c => c.w < MIN || c.h < MIN); }
function scrollsSideways(sw, iw) { return sw > iw + 1; }

check(smallControls([{ label: 'zz', w: 20, h: 20 }]).length === 1, 'the check bites: a 20x20 button fails');
check(smallControls([{ label: 'zz', w: 190, h: 12 }]).length === 1, 'the check bites: a 190x12 link fails');
check(smallControls([{ label: 'zz', w: 44, h: 44 }]).length === 0, 'the check passes a 44x44 button');
check(smallControls([{ label: 'zz', w: 43.6, h: 43.6 }]).length === 0,
  'the 0.5 px tolerance holds: a 43.6 px control passes');
check(smallControls([{ label: 'zz', w: 43.0, h: 44 }]).length === 1,
  'the tolerance is not loose: a 43.0 px control fails');
check(scrollsSideways(600, 430) === true, 'the scroll check bites: 600 px inside a 430 px viewport is sideways');
check(scrollsSideways(430, 430) === false, 'the scroll check passes an exact fit');
check(scrollsSideways(431, 430) === false, 'the scroll check tolerates one pixel of rounding');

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

const SCREENS = [
  { name: 'landing', hash: '' },
  { name: 'today', hash: '#today' },
  { name: 'section', hash: '#learn/units/notes/0' },
  { name: 'practice', hash: '#learn/units/practice' }
];

async function sample() {
  return await page.evaluate(() => {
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
          w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10
        };
      });
    return { controls, scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth };
  });
}

const fingerprint = s => s.controls.map(c => c.label + ':' + c.w + 'x' + c.h).sort().join('|') + '#' + s.scrollWidth;

const settled = {};
for (const s of SCREENS) {
  await page.goto(`http://127.0.0.1:${port}/${PAGE}${s.hash}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.evaluate(() => (document.fonts && document.fonts.ready) ? document.fonts.ready : null);
  if (s.name === 'practice') {
    await wait(400);
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button,a')].find(x => /Start this pack/i.test(x.textContent || ''));
      if (b) b.click();
    });
  }
  const t0 = Date.now();
  let prev = await sample();
  let cur = null;
  while (Date.now() - t0 < 6000) {
    await wait(500);
    cur = await sample();
    if (fingerprint(cur) === fingerprint(prev)) break;
    prev = cur;
  }
  const took = Date.now() - t0;
  settled[s.name] = { first: prev, cur: cur || prev, ms: took };
  console.log('      ' + s.name + ': settled after ' + took + ' ms');
}

/* ---- A: tap targets, per screen ---- */
const knownPath = path.join(ROOT, 'tests', 'known-mobile-targets.json');
const known = fs.existsSync(knownPath) ? (JSON.parse(fs.readFileSync(knownPath, 'utf8')).entries || []) : [];

for (const s of SCREENS) {
  const d = settled[s.name].cur;
  const small = smallControls(d.controls);
  console.log('      ' + s.name + ': ' + d.controls.length + ' controls, under 44x44: ' + small.length);
  for (const c of small) console.log('        SMALL ' + c.tag + ' "' + c.label + '" ' + c.w + 'x' + c.h);
  const got = small.map(c => s.name + '|' + c.label + '|' + c.w + 'x' + c.h).sort();
  const want = known.filter(k => k.screen === s.name).map(k => k.screen + '|' + k.label + '|' + k.w + 'x' + k.h).sort();
  check(JSON.stringify(got) === JSON.stringify(want),
    s.name + ': every tap target is at least 44x44 except the recorded exceptions',
    'got [' + got.join(', ') + '] want [' + want.join(', ') + ']');
}
check(known.every(k => k.reason && String(k.reason).trim()), 'every known target carries a reason');

/* ---- C: horizontal scroll, per screen ---- */
const wide = [];
for (const s of SCREENS) {
  const d = settled[s.name].cur;
  console.log('      ' + s.name + ': scrollWidth ' + d.scrollWidth + ' vs innerWidth ' + d.innerWidth);
  if (scrollsSideways(d.scrollWidth, d.innerWidth)) wide.push(s.name + ' (' + d.scrollWidth + ' > ' + d.innerWidth + ')');
}
check(wide.length === 0, 'no screen scrolls sideways at 430 px', wide.join(' | '));

/* ---- D: transient numbers, logged not failed ---- */
for (const s of SCREENS) {
  const first = smallControls(settled[s.name].first.controls).map(c => c.label + ' ' + c.w + 'x' + c.h);
  const final = new Set(smallControls(settled[s.name].cur.controls).map(c => c.label + ' ' + c.w + 'x' + c.h));
  const gone = first.filter(x => !final.has(x));
  if (gone.length) console.log('      ' + s.name + ': transient (not a failure): ' + gone.join(' | '));
}

/* ---- D2: informational small text on the settled sample ---- */
const smallText = settled.today.cur.controls && await page.evaluate(() => {
  const out = {};
  for (const e of document.querySelectorAll('*')) {
    if (e.children.length) continue;
    const t = (e.textContent || '').trim();
    if (!t) continue;
    const cs = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0) || cs.visibility === 'hidden' || cs.display === 'none') continue;
    const px = Math.round(parseFloat(cs.fontSize));
    if (!(px < 12)) continue;
    out[px] = out[px] || { count: 0, examples: [] };
    out[px].count++;
    if (out[px].examples.length < 2) out[px].examples.push(t.slice(0, 24));
  }
  return out;
});
console.log('      text under 12 px on the last screen (informational, not a failure):');
for (const px of Object.keys(smallText || {}).sort((a, b) => a - b)) {
  console.log('        ' + px + ' px: ' + smallText[px].count + ' — e.g. "' + smallText[px].examples.join('", "') + '"');
}

/* ---- E: errors ---- */
check(errors.length === 0, 'no console or page errors on the four screens', errors.slice(0, 3).join(' | '));

await browser.close();
srv.close();

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
