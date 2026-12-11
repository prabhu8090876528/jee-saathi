/* Batch AM: chip quality — no boilerplate concepts, content-grounded chips, and the group clear of the dock.
 * node tests/coach-chip-fixes.test.mjs */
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
const BOILER = ['explanation','answer','doubt','page','context','live','ai','connected','sent','shown','above','guide','local','screen','coach','device','nothing','externally','general','simulated'];

async function open(W, H, hash) {
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'am-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H });
  const errors = [], net = [];
  page.on('pageerror', e => errors.push(String(e.message).slice(0, 120)));
  page.on('request', r => { const u = r.url(); if (!u.startsWith('http://127.0.0.1') && !u.startsWith('data:') && !u.startsWith('blob:')) net.push(u.slice(0, 70)); });
  await page.goto(`http://127.0.0.1:${port}/candidate.html${hash}`, { waitUntil: 'domcontentloaded' }); await sleep(1700);
  return { browser, page, errors, net };
}
async function ask(page, doubt) {
  const openPanel = await page.evaluate(() => document.querySelector('#uc-panel').open);
  if (!openPanel) {
    await page.evaluate(() => document.querySelector('#uc-open').click()); await sleep(200);
    await page.evaluate(() => { const m = document.querySelector('#uc-menu'); if (m && !m.hidden) document.querySelector('#uc-direct').click(); });
    await sleep(250);
  }
  await page.evaluate(d => { document.querySelector('#uc-question').value = d; document.querySelector('#uc-help').click(); }, doubt);
  await sleep(450);
  return page.evaluate(() => ({
    chips: [...document.querySelectorAll('#uc-followups .uc-chip')].map(b => b.textContent),
    answer: document.querySelector('#uc-answer').textContent,
    ctx: document.querySelector('#uc-context').textContent
  }));
}

/* ---------- 1. the "Explain explanation" case and the stop list ---------- */
{
  const { browser, page, errors, net } = await open(390, 844, '#learn');
  const r = await ask(page, 'what does the sign convention mean here?');
  /* the concept carried by a chip: the quoted term, the part before a colon, or the noun after "Explain" */
  const conceptOf = c => {
    const q = c.match(/"([^"]+)"/); if (q) return q[1].toLowerCase().trim();
    const e = c.match(/^Explain (.+?) in simpler terms/i); if (e) return e[1].toLowerCase().trim();
    const k = c.match(/^([^:]+):/); if (k) return k[1].toLowerCase().trim();
    return '';
  };
  const concepts = r.chips.map(conceptOf).filter(Boolean);
  ok('no chip is built on a Coach boilerplate word',
     !concepts.some(c => BOILER.some(w => c === w || c.split(/\s+/).includes(w))), concepts.join(' | ') || 'no concepts');
  ok('the "Explain explanation" chip is gone', !r.chips.some(c => /explain explanation/i.test(c)), r.chips.join(' / '));
  ok('no chip repeats the same noun phrase', new Set(concepts).size === concepts.length, concepts.join(' | '));

  /* ---------- 2. a doubt with no usable concept ---------- */
  const bare = await ask(page, 'what?');
  ok('a doubt with no usable concept drops that chip and keeps the others',
     bare.chips.length >= 1 && !bare.chips.some(c => /explain\s+in simpler|simpler terms\.$/.test(c) && !/\w/.test(c.replace('Explain', ''))),
     bare.chips.join(' / '));
  ok('still no boilerplate concept after a contentless doubt',
     !bare.chips.map(c => { const q = c.match(/"([^"]+)"/); return q ? q[1].toLowerCase() : ''; }).filter(Boolean).some(c => BOILER.includes(c)),
     bare.chips.join(' / '));
  ok('no page errors and no network on the Learn screen', errors.length === 0 && net.length === 0, errors.concat(net).join(' | ') || 'clean');
  await browser.close();
}

/* ---------- 3. at least one chip carries a word from the displayed snapshot ---------- */
{
  const { browser, page } = await open(390, 844, '#learn');
  const screens = [
    { hash: '#learn', name: 'Learn' },
    { hash: '#practice', name: 'Practice' },
    { hash: '#formulas', name: 'Formulas' }
  ];
  for (const s of screens) {
    await page.evaluate(h => { location.hash = h; }, s.hash); await sleep(900);
    const r = await ask(page, 'what does the sign convention mean here?');
    const ctx = r.ctx.toLowerCase();
    const carried = r.chips.filter(c => {
      const words = (c.toLowerCase().match(/[a-z]{5,}/g) || []);
      return words.some(w => ctx.includes(w) && !BOILER.includes(w));
    });
    ok(`${s.name}: at least one chip carries a word from the displayed screen context`, carried.length >= 1,
       carried[0] ? carried[0] : r.chips.join(' / '));
    /* the option leak guard still holds on Practice */
    if (s.hash === '#practice') {
      const opts = await page.evaluate(() => [...document.querySelectorAll('#content .option')].map(o => o.textContent.trim()).filter(x => x.length > 2));
      const leak = r.chips.filter(c => opts.some(o => c.toLowerCase().includes(o.toLowerCase())));
      ok('Practice chips still never contain an option text', leak.length === 0, leak.join(' | ') || `${opts.length} options checked`);
    }
  }
  await browser.close();
}

/* ---------- 4. the group is fully visible and clear of the dock at three sizes ---------- */
for (const [W, H] of [[360, 640], [390, 844], [1280, 800]]) {
  const { browser, page } = await open(W, H, '#practice');
  const r = await ask(page, 'what does the sign convention mean here?');
  await sleep(350);
  const geo = await page.evaluate(() => {
    const box = document.querySelector('#uc-followups');
    const chips = [...document.querySelectorAll('#uc-followups .uc-chip')];
    const panel = document.querySelector('#uc-panel');
    const dock = document.querySelector('#uc-dock');
    const b = box.getBoundingClientRect(), p = panel.getBoundingClientRect();
    const d = dock && getComputedStyle(dock).display !== 'none' ? dock.getBoundingClientRect() : null;
    return {
      chips: chips.length,
      inPanel: b.top >= p.top - 1 && b.bottom <= p.bottom + 1,
      dockOverlap: d ? chips.some(c => { const r2 = c.getBoundingClientRect(); return r2.bottom > d.top && r2.top < d.bottom; }) : false,
      viewport: b.bottom <= innerHeight + 1,
      focus: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : ''
    };
  });
  ok(`${W}x${H}: the chip group renders and stays inside the dialog`, r.chips.length >= 1 && geo.inPanel, JSON.stringify({ chips: geo.chips, inPanel: geo.inPanel }));
  ok(`${W}x${H}: no chip sits under the bottom nav`, !geo.dockOverlap && geo.viewport, `dockOverlap ${geo.dockOverlap}`);
  ok(`${W}x${H}: focus was not pulled away from the question field`, geo.focus === 'uc-question', geo.focus);
  await browser.close();
}

/* ---------- 5. the tap path still works and adds nothing ---------- */
{
  const { browser, page, errors, net } = await open(390, 844, '#learn');
  const keysBefore = await page.evaluate(() => Object.keys(localStorage).sort().join('|'));
  const r = await ask(page, 'what does the sign convention mean here?');
  const text = await page.evaluate(() => {
    const chip = document.querySelector('#uc-followups .uc-chip');
    const t = chip.textContent; chip.click(); return t;
  });
  await sleep(450);
  const after = await page.evaluate(() => ({
    field: document.querySelector('#uc-question').value,
    answer: document.querySelector('#uc-answer').textContent,
    chips: [...document.querySelectorAll('#uc-followups .uc-chip')].map(b => b.textContent)
  }));
  ok('a chip tap still sends through the existing path with no extra Send',
     after.field === text && after.answer.length > 20 && after.chips.length >= 1, `field="${after.field.slice(0, 40)}"`);
  ok('the answer after a tap is still the honest local guide', /local guide|not sent to AI|not connected/i.test(after.answer), after.answer.slice(0, 60));
  const keysAfter = await page.evaluate(() => Object.keys(localStorage).sort().join('|'));
  ok('no new localStorage key', keysBefore === keysAfter, keysAfter.slice(0, 60));
  ok('no page errors and no network during the whole run', errors.length === 0 && net.length === 0, errors.concat(net).join(' | ') || 'clean');
  await browser.close();
}

await srv.close?.();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
