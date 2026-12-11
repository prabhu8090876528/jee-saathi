/* Batch AN: the vertical-circle exercise flow, keyboard, sizes, and the no-leak checks.
 * node tests/vertical-circle-flow.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const SHOTS = path.join(here, '.shots');
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { srv, port } = await serve(ROOT);
const URL = `http://127.0.0.1:${port}/candidate.html#revise/vertical-circle`;

async function open(W = 390, H = 844, opts = {}) {
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'vc-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H });
  if (opts.reduced) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  const errors = [], net = [];
  page.on('pageerror', e => errors.push(String(e.message).slice(0, 120)));
  page.on('request', r => { const u = r.url(); if (!u.startsWith('http://127.0.0.1') && !u.startsWith('data:') && !u.startsWith('blob:')) net.push(u.slice(0, 70)); });
  await page.goto(URL, { waitUntil: 'domcontentloaded' }); await sleep(1500);
  return { browser, page, errors, net };
}
const click = (page, sel) => page.evaluate(s => { const n = document.querySelector(s); if (n) n.click(); return !!n; }, sel);
async function runToEnd(page) {
  await click(page, '[data-vcx-run]');
  for (let i = 0; i < 40; i++) { await sleep(150); const done = await page.evaluate(() => !!document.querySelector('[data-vcx-next]')); if (done) return true; }
  return false;
}

/* ---------- 1. entry card on the Recall tab ---------- */
{
  const { browser, page } = await open();
  await page.evaluate(() => { location.hash = '#revision'; }); await sleep(800);
  const card = await page.evaluate(() => {
    const a = document.querySelector('a[href="#revise/vertical-circle"]');
    return a ? { text: a.textContent, head: a.closest('section').querySelector('h2').textContent } : null;
  });
  ok('the Recall tab carries the one entry card, in English',
     !!card && card.head === 'Vertical circle: predict, explain, try again', card ? card.head : 'missing');
  await browser.close();
}

/* ---------- 2. the flow: A → outcome → teach → B → free, with a wrong prediction ---------- */
{
  const { browser, page, errors, net } = await open();
  const keysBefore = await page.evaluate(() => Object.keys(localStorage).sort().join('|'));
  const mounted = await page.evaluate(() => ({ root: !!document.querySelector('.vcx-root'), opts: document.querySelectorAll('[data-vcx-pick]').length, fig: document.querySelector('svg[role="img"]')?.getAttribute('aria-label'), live: document.querySelector('.sim-cause')?.getAttribute('aria-live') }));
  ok('the exercise mounts on #revise/vertical-circle with three choices, a named figure and a polite live caption',
     mounted.root && mounted.opts === 3 && mounted.fig === 'Vertical circle figure' && mounted.live === 'polite', JSON.stringify(mounted));

  const wording = await page.evaluate(() => ({
    h1: document.querySelector('.vcx-root h1')?.textContent,
    lines: [...document.querySelectorAll('.vcx-root .vcx-head p')].map(p => p.textContent),
    demo: /What this demo is|Try it: vertical circle playground|sample interactive demo|not a final design|In the app this sits inside/i.test(document.querySelector('.vcx-root').textContent),
    closing: document.querySelector('.vcx-closing')?.textContent
  }));
  ok('the header reads "Vertical circle" with the one short line',
     wording.h1 === 'Vertical circle' && wording.lines.includes('Predict first, then run it, then try a fresh case.'), wording.h1);
  ok('no standalone-demo wording remains on the page', !wording.demo, String(wording.demo));
  ok('the closing note is the authored-exercise line',
     wording.closing === 'Authored exercise for this one problem. The Coach is not connected to AI; it only gives local guidance.', wording.closing);

  await click(page, '[data-vcx-pick="complete"]'); await sleep(250);
  const running = await page.evaluate(() => { const b = document.querySelector('[data-vcx-run]'); return !!b; });
  ok('a prediction reveals Run ▶', running, '');
  const ended = await runToEnd(page);
  const out = await page.evaluate(() => ({
    bad: !!document.querySelector('.sim-bad'),
    good: !!document.querySelector('.sim-good'),
    misc: document.querySelector('.rev-misc')?.textContent || '',
    next: document.querySelector('[data-vcx-next]')?.textContent
  }));
  ok('a wrong prediction ends the round and shows the misconception box',
     ended && out.bad && !out.good && /Galatfehmi/.test(out.misc),
     `ended=${ended} bad=${out.bad} good=${out.good} misc=${out.misc}`);
  ok('the wrong path offers "Explain, then fresh check"', /Explain, then fresh check/.test(out.next || ''), out.next);

  await click(page, '[data-vcx-next]'); await sleep(400);
  const teach = await page.evaluate(() => ({ on: !!document.querySelector('.rev-teach'), title: document.querySelector('.rev-teach-title')?.textContent, btn: !!document.querySelector('[data-vcx-teach-next]') }));
  ok('the teach screen appears with the one-minute concept', teach.on && teach.title === 'When does the string go slack?', teach.title);

  await click(page, '[data-vcx-teach-next]'); await sleep(400);
  const roundB = await page.evaluate(() => ({ head: document.body.textContent.includes('Fresh check, new speed'), u: (document.body.textContent.match(/u = ([\d.]+) √\(gL\) = /) || [])[1] }));
  ok('Round B is the fresh check at u = 1.20 √(gL)', roundB.head && roundB.u === '1.20', roundB.u);

  await click(page, '[data-vcx-pick="oscillate"]'); await sleep(200);
  const bEnd = await runToEnd(page);
  const bOut = await page.evaluate(() => ({ good: !!document.querySelector('.sim-good'), misc: !!document.querySelector('.rev-misc'), next: document.querySelector('[data-vcx-next]')?.textContent }));
  ok('a right prediction on Round B shows the correct line and no misconception box',
     bEnd && bOut.good && !bOut.misc, JSON.stringify(bOut));
  await click(page, '[data-vcx-next]'); await sleep(400);
  const free = await page.evaluate(() => ({ slider: !!document.querySelector('.sim-slider'), run: !!document.querySelector('[data-vcx-run-free]'), reset: !!document.body.textContent.match(/Reset/) }));
  ok('free play opens with the slider, Run and Reset', free.slider && free.run && free.reset, JSON.stringify(free));

  /* the slider drives the regime strip */
  await page.evaluate(() => { const s = document.querySelector('.sim-slider'); s.value = '2.4'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await sleep(300);
  const slid = await page.evaluate(() => document.querySelector('.sim-slider-label')?.textContent);
  ok('the slider updates the launch speed label', /2\.40/.test(slid || ''), slid);

  const keysAfter = await page.evaluate(() => Object.keys(localStorage).sort().join('|'));
  ok('no storage key was created', keysBefore === keysAfter, keysAfter.slice(0, 60));
  ok('no page errors and no outbound request during the whole flow', errors.length === 0 && net.length === 0, errors.concat(net).join(' | ') || 'clean');
  await browser.close();
}

/* ---------- 3. reduced motion lands on the end state ---------- */
{
  const { browser, page, errors } = await open(390, 844, { reduced: true });
  await click(page, '[data-vcx-pick="complete"]'); await sleep(200);
  await click(page, '[data-vcx-run]'); await sleep(500);
  const st = await page.evaluate(() => ({ next: !!document.querySelector('[data-vcx-next]'), bad: !!document.querySelector('.sim-bad'), t: document.querySelector('.sim-read b:last-child')?.textContent }));
  ok('with prefers-reduced-motion the run lands on the end state immediately, with the result shown',
     st.next && st.bad, JSON.stringify(st));
  ok('reduced motion produced no page errors', errors.length === 0, errors.join(' | ') || 'none');
  await browser.close();
}

/* ---------- 4. route change mid-run leaves nothing behind ---------- */
{
  const { browser, page, errors } = await open();
  await click(page, '[data-vcx-pick="complete"]'); await sleep(200);
  await click(page, '[data-vcx-run]'); await sleep(400);
  const looping = await page.evaluate(() => window.VerticalCircleExercise && document.querySelectorAll('.vcx-root').length);
  await page.evaluate(() => { location.hash = '#revision'; }); await sleep(900);
  const after = await page.evaluate(() => ({ roots: document.querySelectorAll('.vcx-root').length, onRecall: !!document.querySelector('a[href="#revise/vertical-circle"]') }));
  await sleep(600);
  ok('leaving mid-run unmounts the exercise and shows the Recall tab', after.roots === 0 && after.onRecall, JSON.stringify(after));
  ok('no page errors after the route change', errors.length === 0, errors.join(' | ') || 'none');
  await browser.close();
}

/* ---------- 5. keyboard ---------- */
{
  const { browser, page, errors } = await open();
  const focusRing = await page.evaluate(() => {
    const b = document.querySelector('[data-vcx-pick="oscillate"]');
    if (!b) return 'no choice';
    b.focus();
    const cs = getComputedStyle(b);
    const sheet = [...document.styleSheets].some(sh => { try { return [...sh.cssRules].some(r => r.selectorText && /:focus-visible/.test(r.selectorText) && /rev-opt/.test(r.selectorText)); } catch (e) { return false; } });
    return cs.outlineStyle + ' ' + cs.outlineWidth + ' | cssRule=' + sheet;
  });
  ok('the choices carry a visible focus style', /solid|auto/.test(focusRing) || /cssRule=true/.test(focusRing), focusRing);
  const tabbed = [];
  for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); tabbed.push(await page.evaluate(() => document.activeElement && (document.activeElement.getAttribute('data-vcx-pick') || document.activeElement.className || document.activeElement.tagName))); }
  const reachedChoice = tabbed.some(t => /oscillate|slack|complete/.test(String(t)));
  ok('the three choices are reachable by Tab', reachedChoice, tabbed.join(' → ').slice(0, 120));
  await page.evaluate(() => document.querySelector('[data-vcx-pick="oscillate"]').focus());
  await page.keyboard.press('Enter'); await sleep(300);
  const ready = await page.evaluate(() => !!document.querySelector('[data-vcx-run]'));
  ok('Enter on a focused choice records it and reveals Run', ready, '');
  await page.evaluate(() => document.querySelector('[data-vcx-run]').focus());
  await page.keyboard.press('Enter'); await sleep(1200);
  const ran = await page.evaluate(() => !!document.querySelector('[data-vcx-next]') || document.querySelector('.sim-read b')?.textContent !== '0.00 m/s');
  ok('Enter on Run starts the simulation', ran, '');
  ok('keyboard run produced no page errors', errors.length === 0, errors.join(' | ') || 'none');
  await browser.close();
}

/* ---------- 6. three sizes: no horizontal scroll, readouts clear of the nav ---------- */
for (const [W, H] of [[360, 640], [390, 844], [1280, 800]]) {
  const { browser, page } = await open(W, H);
  await click(page, '[data-vcx-pick="complete"]'); await sleep(200);
  await runToEnd(page);
  await sleep(300);
  const strip = await page.evaluate(() => {
    const leg = document.querySelector('.sim-scale-legend');
    if (!leg) return { missing: true };
    const spans = [...leg.querySelectorAll('span')].map(s => { const b = s.getBoundingClientRect(); return { t: s.textContent, x: b.x, right: b.right }; });
    const lb = leg.getBoundingClientRect();
    let overlap = false;
    for (let i = 0; i < spans.length - 1; i++) if (spans[i].right > spans[i + 1].x - 0.5) overlap = true;
    return { names: spans.map(s => s.t), overlap, inside: spans.every(s => s.x >= lb.x - 1 && s.right <= lb.right + 1) };
  });
  ok(`${W}x${H}: the regime names do not touch and stay inside the strip`, !strip.missing && !strip.overlap && strip.inside, JSON.stringify(strip));
  const geo = await page.evaluate(() => {
    const de = document.documentElement;
    const readouts = [...document.querySelectorAll('.sim-read')];
    const dock = document.querySelector('#uc-dock');
    const d = dock && getComputedStyle(dock).display !== 'none' ? dock.getBoundingClientRect() : null;
    const overlap = readouts.some(r => { const b = r.getBoundingClientRect(); return d && b.bottom > d.top && b.top < d.bottom; });
    return { hScroll: de.scrollWidth > de.clientWidth + 1, readouts: readouts.length, overlap, width: de.scrollWidth };
  });
  ok(`${W}x${H}: no horizontal scroll and the readouts do not sit under the bottom nav`,
     !geo.hScroll && geo.readouts >= 2 && !geo.overlap, JSON.stringify(geo));
  await page.evaluate(() => window.scrollTo(0, 0)); await sleep(150);
  await page.screenshot({ path: path.join(SHOTS, `vcx-${W}.png`) });
  await browser.close();
}

/* ---------- 6b. Batch AP: the live caption picks its text from the regime ---------- */
{
  const { browser, page, errors } = await open();
  await click(page, '[data-vcx-pick="slack"]'); await sleep(150);
  await runToEnd(page);
  await click(page, '[data-vcx-next]'); await sleep(300);
  await click(page, '[data-vcx-pick="oscillate"]'); await sleep(150);
  await runToEnd(page);
  await click(page, '[data-vcx-next]'); await sleep(300);

  /* free play, a run that completes: the caption must never claim T heads to 0 */
  await page.evaluate(() => { const s = document.querySelector('.sim-slider'); s.value = '2.25'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await sleep(250);
  await click(page, '[data-vcx-run-free]');
  const heads = new Set();
  for (let i = 0; i < 30; i++) { await sleep(100); const h = await page.evaluate(() => document.querySelector('.sim-cause b')?.textContent); if (h) heads.add(h); const done = await page.evaluate(() => /Completes|String goes slack|swings back/.test(document.querySelector('.sim-outcome-line')?.textContent || '')); if (done) break; }
  await sleep(400);
  const end = await page.evaluate(() => ({ line: document.querySelector('.sim-outcome-line')?.textContent, cause: document.querySelector('.sim-cause b')?.textContent, body: document.querySelector('.sim-cause p')?.textContent }));
  ok('a completing run never shows "Why T is heading to 0"', !heads.has('Why T is heading to 0'), [...heads].join(' | '));
  ok('a completing run shows the "stays above 0" caption while climbing',
     heads.has('Why T is falling but stays above 0') || /Why it completed/.test(end.cause || ''), [...heads].join(' | '));
  ok('the completing run ends with the T-above-0 explanation',
     /Completes the circle/.test(end.line || '') && /0 se upar/.test(end.body || ''), (end.body || '').slice(0, 60));

  /* free play, a slack run: here the "heading to 0" caption is correct */
  await page.evaluate(() => { const s = document.querySelector('.sim-slider'); s.value = '2.00'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await sleep(250);
  await click(page, '[data-vcx-run-free]');
  const heads2 = new Set();
  for (let i = 0; i < 30; i++) { await sleep(100); const h = await page.evaluate(() => document.querySelector('.sim-cause b')?.textContent); if (h) heads2.add(h); const done = await page.evaluate(() => /Completes|String goes slack|swings back/.test(document.querySelector('.sim-outcome-line')?.textContent || '')); if (done) break; }
  ok('a slack run does show "Why T is heading to 0" while climbing', heads2.has('Why T is heading to 0'), [...heads2].join(' | '));
  ok('the slack run ends with the slack explanation', await page.evaluate(() => /String goes slack/.test(document.querySelector('.sim-outcome-line')?.textContent || '')), '');
  ok('no page errors during the boundary captions', errors.length === 0, errors.join(' | ') || 'none');
  await browser.close();
}

/* ---------- 6c. Batch AQ: a full completing lap must switch to "rising" after the top ---------- */
{
  const { browser, page, errors } = await open();
  await click(page, '[data-vcx-pick="slack"]'); await sleep(150);
  await runToEnd(page);
  await click(page, '[data-vcx-next]'); await sleep(300);
  await click(page, '[data-vcx-pick="oscillate"]'); await sleep(150);
  await runToEnd(page);
  await click(page, '[data-vcx-next]'); await sleep(300);
  await page.evaluate(() => { const s = document.querySelector('.sim-slider'); s.value = '2.60'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await sleep(250);
  await click(page, '[data-vcx-run-free]');
  const seq = [];
  for (let i = 0; i < 45; i++) {
    await sleep(100);
    const h = await page.evaluate(() => document.querySelector('.sim-cause b')?.textContent);
    if (h && seq[seq.length - 1] !== h) seq.push(h);
    if (/Completes|String goes slack|swings back/.test(await page.evaluate(() => document.querySelector('.sim-outcome-line')?.textContent || ''))) break;
  }
  ok('a completing lap at 2.60√(gL) switches from the falling text to the rising text after the top',
     seq.includes('Why speed is rising') && seq.includes('Why T is falling but stays above 0') && seq.indexOf('Why speed is rising') > seq.indexOf('Why T is falling but stays above 0'),
     seq.join(' → '));
  ok('the completing lap ends with the completion text, not a falling or rising claim',
     /Why it completed/.test(seq[seq.length - 1] || ''), seq[seq.length - 1] || '');
  ok('no page errors during the full lap', errors.length === 0, errors.join(' | ') || 'none');
  await browser.close();
}

/* ---------- 7. the CSS shipped as a file is exactly what the module injects ---------- */
{
  const css = fs.readFileSync(path.join(ROOT, 'vertical-circle-exercise.css'), 'utf8');
  const js = fs.readFileSync(path.join(ROOT, 'vertical-circle-exercise.js'), 'utf8');
  const m = js.match(/var VCX_CSS = ("(?:[^"\\]|\\.)*");/);
  const embedded = m ? JSON.parse(m[1]) : '';
  ok('the module injects exactly the shipped scoped CSS', embedded === css, `${embedded.length} vs ${css.length} bytes`);
  ok('every CSS selector is prefixed with .vcx-root', css.split('\n').filter(l => /\{/.test(l)).every(l => /^\.vcx-root|^@media/.test(l.trim()) || /^\s*$/.test(l)), '');
}

await srv.close?.();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
