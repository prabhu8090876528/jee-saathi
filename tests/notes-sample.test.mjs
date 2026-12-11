/* Batch 514: the private sample notes page. node tests/notes-sample.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { srv, port } = await serve(ROOT);
const BASE = `http://127.0.0.1:${port}/candidate.html`;

/* the app's own Motion pack, read straight out of candidate.html */
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
function motionPack() {
  const i = html.indexOf('const PACKS = [');
  const start = html.indexOf('[', i);
  let d = 0, end = -1;
  for (let k = start; k < html.length; k++) {
    if (html[k] === '[') d++;
    else if (html[k] === ']') { d--; if (d === 0) { end = k + 1; break; } }
  }
  const arr = JSON.parse(html.slice(start, end));
  return arr.find(p => p.id === 'motion');
}
const PACK = motionPack();

const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'nx-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });

/* 1. three sizes: renders, no horizontal scroll, no page errors */
for (const [W, H] of [[360, 640], [390, 844], [1280, 800]]) {
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e.message).slice(0, 140)));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 140)); });
  await page.goto(`${BASE}#notes-sample`, { waitUntil: 'domcontentloaded' }); await sleep(1500);
  const geo = await page.evaluate(() => {
    const de = document.documentElement, c = document.querySelector('#content');
    return {
      page: !!document.querySelector('[data-nsx-page]'),
      h1: document.querySelector('.nsx h1')?.textContent,
      hScroll: de.scrollWidth > de.clientWidth + 1,
      contentScroll: c ? c.scrollWidth > c.clientWidth + 1 : null,
      cards: document.querySelectorAll('[data-nsx-card]').length
    };
  });
  ok(`${W}x${H}: the sample renders with no horizontal scroll`,
     geo.page && geo.h1 === 'Motion in a straight line' && !geo.hScroll && geo.contentScroll === false && geo.cards === 8, JSON.stringify(geo));
  ok(`${W}x${H}: no page errors and no console errors`, errors.length === 0, errors[0] || 'none');
  await page.close();
}

/* 2. both diagrams exist and carry text alternatives */
{
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(`${BASE}#notes-sample`, { waitUntil: 'domcontentloaded' }); await sleep(1500);
  const svg = await page.evaluate(() => {
    return [...document.querySelectorAll('.nsx figure svg')].map(s => {
      const lab = s.getAttribute('aria-labelledby') || '';
      const ids = lab.split(/\s+/).filter(Boolean);
      const texts = ids.map(id => document.getElementById(id)?.textContent || '');
      return {
        role: s.getAttribute('role'),
        label: lab,
        title: s.querySelector('title')?.textContent || '',
        desc: s.querySelector('desc')?.textContent || '',
        resolved: texts.filter(Boolean).length,
        caption: s.closest('figure')?.querySelector('figcaption')?.textContent?.length || 0
      };
    });
  });
  ok('two diagrams are present', svg.length === 2, String(svg.length));
  ok('both diagrams are exposed as images with a resolvable text alternative',
     svg.length === 2 && svg.every(s => s.role === 'img' && s.resolved >= 2 && s.title && s.desc.length > 40), JSON.stringify(svg.map(s => ({ role: s.role, resolved: s.resolved, t: s.title.slice(0, 24) }))));
  ok('both diagrams have a visible caption too', svg.every(s => s.caption > 40), String(svg.map(s => s.caption)));
  await page.close();
}

/* 3. every formula and condition on the page is the app's own card text, verbatim */
{
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(`${BASE}#notes-sample`, { waitUntil: 'domcontentloaded' }); await sleep(1500);
  const shown = await page.evaluate(() => ({
    formulas: [...document.querySelectorAll('[data-nsx-formula]')].map(e => e.getAttribute('data-nsx-formula')),
    names: [...document.querySelectorAll('[data-nsx-card]')].map(e => e.getAttribute('data-nsx-card')),
    rows: [...document.querySelectorAll('[data-nsx-card]')].map(c => [...c.querySelectorAll('.nsx-row b')].map(b => b.textContent).join('|')),
    uses: [...document.querySelectorAll('.nsx-use')].map(e => e.textContent.replace(/^Try:\s*/, '')),
    example: document.querySelector('[data-nsx-example]')?.textContent || ''
  }));
  const cardFormulas = PACK.formulas.map(f => f[1]);
  const cardUses = PACK.formulas.map(f => f[4]);
  ok('the approved short format shows eight cards', shown.names.length === 8, shown.names.join(' | '));
  ok('the five Motion-pack formula cards are unchanged in the app', cardFormulas.length === 5 &&
     cardFormulas[0] === 'v̄ = Δx / Δt' && cardFormulas[1] === 'speed̄ = distance / Δt' &&
     cardFormulas[2] === 'v = u + at' && cardFormulas[3] === 's = ut + ½at²' && cardFormulas[4] === 'v² = u² + 2as',
     cardFormulas.join(' | '));
  ok('four of the pack formulas appear verbatim on the page (average speed is worded "total distance / total time" in the approved text)',
     [cardFormulas[0], cardFormulas[2], cardFormulas[3], cardFormulas[4]].every(f => shown.formulas.includes(f)), shown.formulas.join(' | '));
  ok('every card carries the approved Use / Note / Watch rows',
     shown.rows.length === 8 && shown.rows.every(r => r === 'Use|Note|Watch'), shown.rows[0] || '');
  ok('the first five worked uses are the pack\'s own uses',
     shown.uses.slice(0, 5).every((u, i) => u === cardUses[i]), shown.uses.slice(0, 5).join(' | '));
  ok('the card names start with the pack\'s five names in order',
     shown.names.slice(0, 5).every((n, i) => n === PACK.formulas[i][0]), shown.names.slice(0, 5).join(' | '));
  const q = PACK.questions[16];
  ok('the worked example is still question 17, with 26 m distance and +2 m displacement',
     shown.example.includes('26 m') && shown.example.includes('+2 m') && /question 17/.test(shown.example), shown.example.slice(0, 80));
  ok('the page states it is a private preview sample', /Private preview sample · not adopted/.test(await page.evaluate(() => document.body.innerText)), '');
  await page.close();
}

/* 4. the route is reachable only by typing it: nothing links to it */
{
  const files = fs.readdirSync(ROOT).filter(f => /\.(html|js|mjs)$/.test(f));
  const linked = files.filter(f => f !== 'notes-sample.js' && fs.readFileSync(path.join(ROOT, f), 'utf8').includes('#notes-sample'));
  ok('no app file links to #notes-sample', linked.length === 0, linked.join(', ') || 'none');
}

/* 5. other routes are untouched: rendered text hashes against the 513 baseline */
{
  const baseline = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'route-baseline-513.json'), 'utf8'));
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  for (const route of Object.keys(baseline)) {
    await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' }); await sleep(1500);
    const text = await page.evaluate(() => document.querySelector('#content')?.innerText || '');
    const h = crypto.createHash('sha256').update(text).digest('hex');
    ok(`${route}: rendered text is unchanged from the 513 baseline`, h === baseline[route], `${h.slice(0, 16)} vs ${baseline[route].slice(0, 16)}`);
  }
  await page.close();
}

await browser.close();
await srv.close?.();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
