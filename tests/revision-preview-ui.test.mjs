/* Batch AF: the single-file preview must open from file:// with no network, no failed request,
 * no page error, and must run all five flows. node tests/revision-preview-ui.test.mjs */
import puppeteer from 'puppeteer-core';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const FILE = 'file://' + path.join(ROOT, 'preview-revision.html');
const SHOTS = path.join(here, '.shots');
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const SIZES = [[360, 640], [1280, 800]];

for (const [W, H] of SIZES) {
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'af-')), args: ['--no-sandbox', '--disable-dev-shm-usage', '--allow-file-access-from-files'] });
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H });
  const failed = [], errors = [], external = [];
  page.on('requestfailed', r => failed.push(r.url().slice(0, 90)));
  page.on('pageerror', e => errors.push(String(e.message).slice(0, 120)));
  page.on('request', r => { if (!r.url().startsWith('file://')) external.push(r.url().slice(0, 80)); });

  await page.goto(FILE, { waitUntil: 'load' });
  await sleep(700);

  ok(`${W}x${H}: the preview opens from file://`, (await page.title()).length > 0, await page.title());
  ok(`${W}x${H}: zero failed requests`, failed.length === 0, failed.join(' | ') || 'none');
  ok(`${W}x${H}: zero page errors`, errors.length === 0, errors.join(' | ') || 'none');
  ok(`${W}x${H}: no request leaves the file system`, external.length === 0, external.join(' | ') || 'file:// only');
  ok(`${W}x${H}: it is one self-contained file`, !/type="module"|serviceWorker|<link rel="stylesheet"|src="http/.test(fs.readFileSync(path.join(ROOT, 'preview-revision.html'), 'utf8')), 'no modules, no worker, no external CSS or script');

  const store = await page.evaluate(() => document.getElementById('pv-store').textContent);
  ok(`${W}x${H}: it states where state is kept`, /localStorage|memory for this tab/.test(store), store.slice(0, 70));

  const progressLine = () => page.evaluate(() => document.getElementById('pv-progress-line').textContent);
  ok(`${W}x${H}: the progress line uses the required wording and the source label`,
     /^Syllabus-topic progress: \d+ of \d+ topics with a fresh unhinted check/.test(await progressLine()) &&
     /NTA-Main-2026/.test(await page.evaluate(() => document.getElementById('pv-progress-source').textContent)),
     (await progressLine()).slice(0, 80));

  /* drive each of the five flows */
  for (const flow of ['F1', 'F2', 'F3', 'F4', 'F5']) {
    await page.evaluate(f => {
      const b = [...document.querySelectorAll('#pv-flow-chips .pv-chip')].find(x => x.textContent.startsWith(f));
      b.click();
    }, flow);
    await sleep(200);
    const seen = { questions: 0, teach: 0, hints: 0, wrong: 0, retry: 0, next: 0 };
    for (let step = 0; step < 10; step++) {
      const state = await page.evaluate(() => ({
        badge: document.getElementById('pv-badge').textContent,
        hasOptions: !!document.querySelector('.pv-option'),
        hasTeach: !!document.querySelector('.pv-teach'),
        reason: document.getElementById('pv-reason').textContent
      }));
      if (state.badge === 'CONCEPT TEACH') {
        seen.teach++;
        await page.evaluate(() => [...document.querySelectorAll('#pv-body button')].find(b => /Try the question/.test(b.textContent)).click());
        await sleep(150);
        continue;
      }
      if (state.badge === 'FINISHED') break;
      if (!state.hasOptions) break;
      seen.questions++;
      /* hint tiers */
      for (const label of ['Clue 1', 'Clue 2', 'Concept teach card']) {
        const clicked = await page.evaluate(l => {
          const b = [...document.querySelectorAll('#pv-body .pv-row button')].find(x => x.textContent === l);
          if (!b) return false; b.click(); return true;
        }, label);
        if (clicked) { await sleep(120); seen.hints++; }
      }
      /* answer wrong on purpose, then retry, then answer right */
      const wrongIndex = await page.evaluate(() => {
        const opts = [...document.querySelectorAll('.pv-option')];
        if (!opts.length) return -1;
        const stem = document.querySelector('.pv-stem').textContent;
        const q = window.__revisionPreview.data.packs.flatMap(p => p.questions).find(x => stem === x.stem || stem === x.stemHi);
        if (!q) return 0;
        return (q.answer + 1) % 4;   /* always a wrong option */
      });
      await page.evaluate(i => document.querySelectorAll('.pv-option')[i].click(), wrongIndex);
      await sleep(200);
      const fb = await page.evaluate(() => (document.getElementById('pv-feedback') || {}).textContent || '');
      if (/Not correct/.test(fb)) seen.wrong++;
      const retried = await page.evaluate(() => {
        const b = [...document.querySelectorAll('#pv-feedback button')].find(x => /Retry/.test(x.textContent));
        if (!b) return false; b.click(); return true;
      });
      if (retried) { seen.retry++; await sleep(200); }
      /* now answer correctly */
      const rightIndex = await page.evaluate(() => {
        const opts = [...document.querySelectorAll('.pv-option')];
        if (!opts.length) return -1;
        const stem = document.querySelector('.pv-stem').textContent;
        const q = window.__revisionPreview.data.packs.flatMap(p => p.questions).find(x => stem === x.stem || stem === x.stemHi);
        return q ? q.answer : 0;
      });
      await page.evaluate(i => document.querySelectorAll('.pv-option')[i] && document.querySelectorAll('.pv-option')[i].click(), rightIndex);
      await sleep(200);
      const advanced = await page.evaluate(() => {
        const b = [...document.querySelectorAll('#pv-feedback button')].find(x => /Next question/.test(x.textContent));
        if (!b) return false; b.click(); return true;
      });
      if (advanced) { seen.next++; await sleep(200); }
    }
    ok(`${W}x${H} ${flow}: the flow runs — questions, hint tiers, a wrong answer, retry and next`,
       seen.questions > 0 && seen.hints > 0 && seen.wrong > 0 && seen.retry > 0 && seen.next > 0,
       JSON.stringify(seen));
    const line = await progressLine();
    ok(`${W}x${H} ${flow}: progress keeps the required wording after use`,
       /^Syllabus-topic progress: \d+ of \d+ topics/.test(line), line.slice(0, 70));
    const body = await page.evaluate(() => document.body.innerText);
    ok(`${W}x${H} ${flow}: the page never says the chapter is complete or mastered`,
       !/(chapter\s+is\s+complete|fully\s+mastered)/i.test(body), '');
  }

  /* the not-covered topics are always named */
  const topics = await page.evaluate(() => {
    const d = document.querySelector('.pv-details'); if (d) d.open = true;
    return [...document.querySelectorAll('#pv-remaining .pv-topic')].map(li => li.textContent);
  });
  const ledger = await page.evaluate(() => [...document.querySelectorAll('#pv-ledger .pv-topic')].map(li => li.textContent));
  ok(`${W}x${H}: the remaining-topics list and the ledger name thin and not-covered topics`,
     topics.length > 0 && topics.some(t => /NOT COVERED/.test(t)) &&
     ledger.some(t => /THIN/.test(t)) && ledger.some(t => /NOT COVERED/.test(t)),
     `${topics.length} remaining, ${ledger.length} in the ledger (${ledger.filter(t => /THIN/.test(t)).length} thin, ${ledger.filter(t => /NOT COVERED/.test(t)).length} not covered)`);

  /* switching flows keeps the shared state */
  const before = await page.evaluate(() => JSON.stringify(window.__revisionPreview.engine.state.concepts));
  await page.evaluate(() => [...document.querySelectorAll('#pv-flow-chips .pv-chip')].forEach((b, i) => { if (i < 3) b.click(); }));
  await sleep(200);
  const after = await page.evaluate(() => JSON.stringify(window.__revisionPreview.engine.state.concepts));
  ok(`${W}x${H}: switching flows keeps the same concept state`, before === after, '');

  /* restore an old backup */
  const backup = { kind: 'revision-preview-state', version: 1, state: { version: 1, flow: 'F1', attempts: [], concepts: { k1: { status: 'weak', attempts: [], seen: [], lastAt: 1, lastQuestion: null } } } };
  const tmp = path.join(os.tmpdir(), `rev-backup-${W}.json`);
  fs.writeFileSync(tmp, JSON.stringify(backup));
  await page.evaluate(() => { const d = [...document.querySelectorAll('.pv-details')].pop(); if (d) d.open = true; });
  const input = await page.$('#pv-import');
  await input.uploadFile(tmp);
  await sleep(600);
  const restored = await page.evaluate(() => ({
    note: document.getElementById('pv-restore-note').textContent,
    k1: window.__revisionPreview.engine.conceptState('k1')
  }));
  ok(`${W}x${H}: an older saved state restores without loss`,
     restored.k1 === 'weak' && /restored/i.test(restored.note), JSON.stringify(restored));

  await page.screenshot({ path: path.join(SHOTS, `revision-${W}x${H}.png`) });
  ok(`${W}x${H}: still no page errors after the full run`, errors.length === 0, errors.join(' | ') || 'none');
  ok(`${W}x${H}: still no failed requests after the full run`, failed.length === 0, failed.join(' | ') || 'none');
  await browser.close();
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
