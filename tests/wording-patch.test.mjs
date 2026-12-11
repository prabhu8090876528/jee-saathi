/* Batch 519: (A) the reduced-motion note and its Hinglish pair, (B) the five east-west solution openings.
 * node tests/wording-patch.test.mjs */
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
const BASE = `http://127.0.0.1:${port}/candidate.html`;

const NOTE_ANIM = 'Preview stops here, before the string goes taut again.';
const NOTE_RED = 'Shown at the moment the string goes slack. No projectile path is drawn.';
const HI_RED = 'Yahan woh moment dikhaya hai jab string dhili padi; uske baad ka projectile path nahi dikhaya gaya.';
const HI_ANIM = 'yeh preview string ke dobara tanne se theek pehle rok diya gaya hai';

const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'wp-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });

/* ---------- A. the two paths through the vertical-circle round ---------- */
for (const reduced of [true, false]) {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  if (reduced) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  const errors = [];
  page.on('pageerror', e => errors.push(String(e.message).slice(0, 120)));
  await page.goto(`${BASE}#revise/vertical-circle`, { waitUntil: 'domcontentloaded' }); await sleep(1500);
  await page.evaluate(() => document.querySelector('[data-vcx-pick="slack"]').click()); await sleep(200);
  await page.evaluate(() => document.querySelector('[data-vcx-run]').click());
  for (let i = 0; i < 40; i++) { await sleep(150); if (await page.evaluate(() => !!document.querySelector('[data-vcx-next]'))) break; }
  await sleep(300);
  const r = await page.evaluate(() => ({
    note: document.querySelector('.sim-endnote')?.textContent || '',
    noteHidden: document.querySelector('.sim-endnote')?.hidden,
    body: document.querySelector('.vcx-root')?.innerText || '',
    outcome: [...document.querySelectorAll('.vcx-root p')].map(p => p.textContent).join(' ')
  }));
  const tag = reduced ? 'reduced motion' : 'animated';
  if (reduced) {
    ok(`${tag}: the note describes the slack moment, not a stopped preview`,
       !r.noteHidden && r.note.includes(NOTE_RED) && !r.note.includes('goes taut again'), r.note);
    ok(`${tag}: the Hinglish explanation matches that state`,
       r.outcome.includes(HI_RED) && !/dobara tanne/.test(r.outcome), r.outcome.slice(0, 80));
    ok(`${tag}: no "preview stops before the string goes taut" wording anywhere on the page`,
       !r.body.includes('before the string goes taut'), '');
  } else {
    ok(`${tag}: the note is unchanged`,
       !r.noteHidden && r.note.includes(NOTE_ANIM), r.note);
    ok(`${tag}: the Hinglish says "preview", not "demo"`,
       r.outcome.includes(HI_ANIM) && !/demo string/.test(r.outcome), r.outcome.slice(0, 80));
  }
  ok(`${tag}: no page errors`, errors.length === 0, errors[0] || 'none');
  await page.close();
}

/* ---------- B. the five east-west solutions ---------- */
{
  const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
  const grab = sid => JSON.parse(html.match(new RegExp('<script id="' + sid + '" type="application/json">([\\s\\S]*?)</script>'))[1]);
  const pc = grab('pack-content'), pilot = grab('pilot-content');
  const i = html.indexOf('const PACKS = [') + 'const PACKS = '.length;
  let depth = 0, end = -1;
  for (let k = i; k < html.length; k++) { if (html[k] === '[') depth++; else if (html[k] === ']') { depth--; if (!depth) { end = k + 1; break; } } }
  const motion = JSON.parse(html.slice(i, end)).find(p => p.id === 'motion');

  const WANT = [
    ['motion-26', '+3', 'east', 'east', 'up'],
    ['motion-27', '+4', 'east', 'east', 'down'],
    ['motion-28', '-5', 'east', 'west', 'up'],
    ['motion-29', '-6', 'east', 'west', 'down'],
    ['motion-30', '-7', 'west', 'east', 'up']
  ];
  for (const [id, v, dir, moves, change] of WANT) {
    const idx = +id.split('-')[1];
    const q = motion.questions[idx];
    const en = q[4], packEn = pc.questions[id].solution.en, packHi = pc.questions[id].solution.hi;
    const pilotEn = pilot.questions[id].solution.en, pilotHi = pilot.questions[id].solution.hi;
    const firstEn = en.slice(0, en.indexOf('. ') + 1);
    ok(`${id}: the first sentence names v = ${v} and positive x points ${dir}`,
       firstEn.includes('v = ' + v + ' m/s') && firstEn.includes('positive x points ' + dir) && firstEn.includes('moves ' + moves), firstEn);
    /* the key must still point at the option that matches the motion and the speed change */
    const wantOption = 'Moving ' + moves + ' and ' + (change === 'up' ? 'speeding up' : 'slowing down');
    ok(`${id}: the answer index still points at "${wantOption}"`, q[1][q[2]] === wantOption, `index ${q[2]} = "${q[1][q[2]]}"`);
    const tail = en.slice(firstEn.length).trim();
    const wantTail = ['motion-26', 'motion-28', 'motion-30'].includes(id)
      ? 'The acceleration points in the same direction as the velocity, so speed increases.'
      : 'The acceleration points opposite to the velocity, so speed decreases.';
    ok(`${id}: the second sentence is untouched`, tail === wantTail, tail);
    ok(`${id}: the pack-content English solution matches the base array`, packEn === en && pilotEn === en, '');
    ok(`${id}: the Hinglish first sentence names v = ${v} and the axis`,
       packHi.startsWith('Yahan v = ' + v + ' m/s hai aur positive x ' + dir + ' ki taraf hai'), packHi.slice(0, 70));
    ok(`${id}: the Hinglish tail is unchanged`,
       pilotHi === packHi && !/Diye gaye positive axis ke saath/.test(packHi), '');
  }
}

await browser.close();
await srv.close?.();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
