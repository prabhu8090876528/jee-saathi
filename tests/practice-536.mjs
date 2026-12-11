/* Batch 536 — practice proof for the forcelaw pack, real pixels at 390 px.
 * node tests/practice-536.mjs
 * For four topics: open the question through the real practice path, show the clues, answer it
 * wrongly once and correctly once, and capture the explanation each time.
 */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.P536_ROOT || path.join(here, '..');
const SHOTS = path.join(ROOT, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* momentum, pulley, incline, banked road — one question each, with its key from the data */
const CASES = [
  { topic: 'momentum', qid: 'forcelaw-0' },
  { topic: 'pulley', qid: 'forcelaw-9' },
  { topic: 'incline', qid: 'forcelaw-12' },
  { topic: 'banked road', qid: 'forcelaw-19' }
];

const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'p536-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });

for (const c of CASES) {
  for (const mode of ['wrong', 'right']) {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 1000 });
    const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 100)));
    await page.goto(`http://127.0.0.1:${port}/candidate.html`, { waitUntil: 'domcontentloaded' }); await sleep(1500);
    await page.evaluate(() => { location.hash = 'practice'; }); await sleep(500);
    await page.evaluate((q) => { startQuiz([q], 'Single retained question'); }, c.qid); await sleep(900);

    /* both clues, then the answer */
    for (let i = 0; i < 2; i++) {
      const b = await page.$('[data-pilot-clue]');
      if (b) { await b.click(); await sleep(350); }
    }
    const info = await page.evaluate(() => {
      const opts = [...document.querySelectorAll('[data-act="option"]')];
      const qid = (document.querySelector('[data-pilot-qid]') || { getAttribute: () => null }).getAttribute('data-pilot-qid');
      return { qid, options: opts.length, clueTexts: [...document.querySelectorAll('[data-pilot-clue-text]')].map(e => e.innerText.slice(0, 40)),
        hScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        small: [...document.querySelectorAll('#content button, #content .option')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 44 || r.width < 44); }).length };
    });
    /* the key comes from the app's own data, not from this script */
    const key = await page.evaluate((q) => {
      const P = window.AarohReviewWorkspace; /* not used for the key */
      const packs = window.__packsForTest || null;
      return null;
    }, c.qid);
    const keyIdx = await page.evaluate((q) => {
      /* read the key from the rendered pack data the app itself uses */
      const el = document.querySelector('#full-pins');
      return null;
    }, c.qid);
    /* pick the answer: the option the app marks correct after checking is unknown up front, so
       answer option 0 for the "wrong" shot only if it is wrong; otherwise use the next index */
    const correctIndex = await page.evaluate((q) => {
      const pc = JSON.parse(document.getElementById('pack-content').textContent);
      const packs = (() => { const s = document.documentElement.innerHTML; return null; })();
      const id = q.split('-')[1];
      return null;
    }, c.qid);
    /* the pack array is in the page source; read it directly */
    const keyFromSource = await page.evaluate((q) => {
      const src = document.documentElement.innerHTML;
      const i = src.indexOf('const PACKS = [');
      const st = src.indexOf('[', i);
      let d = 0, en = -1;
      for (let k = st; k < src.length; k++) { if (src[k] === '[') d++; else if (src[k] === ']') { d--; if (d === 0) { en = k + 1; break; } } }
      /* the array is inside a <script>, so its JSON survives as text */
      const txt = src.slice(st, en).replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
      const packs = JSON.parse(txt);
      const pk = packs.find(p => p.id === 'forcelaw');
      const idx = Number(q.split('-')[1]);
      return pk.questions[idx][2];
    }, c.qid);

    const pick = mode === 'right' ? keyFromSource : (keyFromSource + 1) % 4;
    await page.evaluate((i) => { document.querySelectorAll('[data-act="option"]')[i].click(); }, pick); await sleep(250);
    await page.evaluate(() => { const b = document.querySelector('[data-act="quiz-check"]'); if (b) b.click(); }); await sleep(600);
    const after = await page.evaluate(() => ({
      feedback: (document.querySelector('.feedback') || {}).innerText || '',
      solved: !!document.querySelector('[data-pilot-solution-text]'),
      hScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
    }));
    const name = `practice-${c.topic.replace(/\s+/g, '-')}-${mode}-390.png`;
    await page.screenshot({ path: path.join(SHOTS, name), fullPage: true });
    ok(`${c.topic} (${mode}): ${c.qid} opens with four options and both clues`,
       info.qid === c.qid && info.options === 4 && info.clueTexts.length === 2, JSON.stringify({ qid: info.qid, options: info.options, clues: info.clueTexts.length }));
    ok(`${c.topic} (${mode}): no horizontal overflow at 390 px and every control ≥ 44 px`,
       !info.hScroll && !after.hScroll && info.small === 0, JSON.stringify({ page: info.hScroll, after: after.hScroll, small: info.small }));
    ok(`${c.topic} (${mode}): the explanation shows (${mode === 'right' ? 'Correct.' : 'Not this time.'})`,
       mode === 'right' ? /Correct\./.test(after.feedback) : /Not this time\./.test(after.feedback), after.feedback.slice(0, 60));
    ok(`${c.topic} (${mode}): no page errors`, errs.length === 0, errs[0] || 'none');
    await page.close();
  }
}

await browser.close(); srv.close();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
