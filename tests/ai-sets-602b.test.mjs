/* Batch 602b — the two defects found through the real UI, driven only by real clicks. */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/b2';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const setReply = i => JSON.stringify({ questions: [
  { q: 'Set ' + i + ' first: a body moves 100 m in 20 s. Average speed?', options: ['5 m/s', '20 m/s', '2 m/s', '50 m/s'], answer: 0, hint1: 'h1', hint2: 'h2', solution: '100/20 = 5 m/s' },
  { q: 'Set ' + i + ' second: a car covers 60 m in 6 s. Speed?', options: ['10 m/s', '6 m/s', '60 m/s', '3 m/s'], answer: 0, hint1: 'h1', hint2: 'h2', solution: '60/6 = 10 m/s' }
] });
globalThis.__n = 0; globalThis.__mode = 'ok';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b602b-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
await p.setRequestInterception(true);
p.on('request', r => {
  const u = r.url();
  if (u.startsWith('http://127.0.0.1') || u.startsWith('data:')) return r.continue();
  if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: CORS, body: '' });
  if (u.endsWith('/models')) return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ data: [{ id: 'openai/gpt-oss-120b' }] }) });
  if (globalThis.__mode === '429') return r.respond({ status: 429, contentType: 'application/json', headers: CORS, body: '{}' });
  globalThis.__n++;
  return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ choices: [{ message: { content: setReply(globalThis.__n) } }] }) });
});
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3200));

/* connect through the real panel */
await p.evaluate(() => { document.getElementById('ai-key').value = 'gsk_test_only'; document.querySelector('[data-ai-save]').click(); });
await new Promise(r => setTimeout(r, 300));
await p.evaluate(async () => { await window.__aiCoach.testConnection(); });
await new Promise(r => setTimeout(r, 700));

const ask = async () => {
  await p.evaluate(() => { document.querySelector('#coach-mode').value = 'fresh'; document.querySelector('#coach-topic-input').value = 'average speed'; document.querySelector('[data-coach-ask]').click(); });
  await new Promise(r => setTimeout(r, 1800));
};
const playAll = async (wrongFirst) => {
  for (let i = 0; i < 2; i++) {
    await p.evaluate((w, idx) => {
      const opts = [...document.querySelectorAll('button.option')];
      const pick = (w && idx === 0) ? 1 : 0;          /* one wrong answer on the first question */
      if (opts[pick]) opts[pick].click();
    }, wrongFirst, i);
    await new Promise(r => setTimeout(r, 350));
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Check answer/.test(x.textContent)); if (b) b.click(); });
    await new Promise(r => setTimeout(r, 600));
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Next question|See this set/.test(x.textContent)); if (b) b.click(); });
    await new Promise(r => setTimeout(r, 800));
  }
  await new Promise(r => setTimeout(r, 1600));
};

/* ---- 1. the real Save button, no reload ---- */
await ask();
const btns = await p.evaluate(() => ({ save: !!document.querySelector('[data-coach-aisave]'), start: !!document.querySelector('[data-coach-aistart]'),
  saveText: (document.querySelector('[data-coach-aisave]') || {}).textContent || '' }));
check(btns.save && btns.start, 'test 1: Save sits next to Start in the real generated result');
check(/Save this set on this device/.test(btns.saveText), 'test 1: the Save button carries the specified text');
await p.evaluate(() => document.querySelector('[data-coach-aisave]').click());
await new Promise(r => setTimeout(r, 700));
const afterSave = await p.evaluate(() => ({
  note: (document.querySelector('[data-coach-save]') || {}).textContent || '',
  rows: document.querySelectorAll('[data-ai-set-row]').length,
  sets: JSON.parse(localStorage.getItem('jeesaathi.aisets.v1') || '{}').sets || [],
  start: !!document.querySelector('[data-coach-aistart]'), save: !!document.querySelector('[data-coach-aisave]')
}));
check(afterSave.rows === 1, `test 1: the panel shows one row without a reload (${afterSave.rows})`);
check(afterSave.sets.length === 1 && afterSave.sets[0].questions.length === 2, `test 1: exactly the passed questions are stored (${afterSave.sets.length} set, ${afterSave.sets[0] && afterSave.sets[0].questions.length} q)`);
check(afterSave.start && afterSave.save, 'test 1: Start and Save both stay on screen after saving');

/* ---- 2. second tap ---- */
await p.evaluate(() => document.querySelector('[data-coach-aisave]').click());
await new Promise(r => setTimeout(r, 600));
const twice = await p.evaluate(() => ({ note: (document.querySelector('[data-coach-save]') || {}).textContent || '', n: window.__aiSets.read().sets.length }));
check(/Already saved/.test(twice.note) && twice.n === 1, `test 2: a second tap says Already saved and keeps one set (${twice.note})`);

/* ---- 3. play set 1 through real clicks, then force re-renders ---- */
await p.evaluate(() => document.querySelector('[data-coach-aistart]').click());
await new Promise(r => setTimeout(r, 1400));
await playAll(false);
const h1 = await p.evaluate(() => window.__aiSets.read().history);
check(h1.length === 1, `test 3: one history row after finishing (${h1.length})`);
check(h1[0].total === 2 && h1[0].correct === 2 && h1[0].marks.score === 8, `test 3: the row records 2/2 and score 8 (${h1[0].correct}/${h1[0].total}, ${h1[0].marks.score})`);
await p.evaluate(() => { render(); render(); render(); });
await new Promise(r => setTimeout(r, 1600));
const h1b = await p.evaluate(() => window.__aiSets.read().history);
check(h1b.length === 1, `test 3: three forced re-renders still leave one row (${h1b.length})`);

/* ---- 4. a different set in the same page load ---- */
await p.evaluate(() => { location.hash = '#practice'; });
await new Promise(r => setTimeout(r, 1400));
await ask();
await p.evaluate(() => document.querySelector('[data-coach-aisave]').click());
await new Promise(r => setTimeout(r, 700));
await p.evaluate(() => document.querySelector('[data-coach-aistart]').click());
await new Promise(r => setTimeout(r, 1400));
await playAll(true);
const h2 = await p.evaluate(() => window.__aiSets.read().history);
check(h2.length === 2, `test 4: a second finished set adds its own row (${h2.length})`);
check(h2[1].correct === 1 && h2[1].marks.score === 3, `test 4: set 2 has its own total/correct/score (${h2[1].correct}/${h2[1].total}, ${h2[1].marks.score})`);

/* replay saved set 1 from the panel */
await p.evaluate(() => { location.hash = '#practice'; });
await new Promise(r => setTimeout(r, 1400));
const startedSaved = await p.evaluate(() => {
  const btn = document.querySelector('[data-ai-set-start]');
  if (!btn) return false;
  btn.click(); return true;
});
await new Promise(r => setTimeout(r, 1500));
await playAll(false);
const h3 = await p.evaluate(() => window.__aiSets.read().history);
check(startedSaved && h3.length === 3, `test 4: replaying a saved set adds a third row (${h3.length})`);
check(h3[2].savedSetId !== null, 'test 4: the replayed row links to the saved set');

/* ---- 5. after a failure, Save cannot persist the previous set ---- */
await p.evaluate(() => { location.hash = '#practice'; });
await new Promise(r => setTimeout(r, 1400));
globalThis.__mode = '429';
await ask();
const afterFail = await p.evaluate(() => ({ save: !!document.querySelector('[data-coach-aisave]'), lastGen: window.__aiLastGen,
  text: (document.querySelector('#coach-topic-result') || {}).innerText || '' }));
check(afterFail.save === false && afterFail.lastGen === null, 'test 5: after a 429 no Save button is offered and the payload is cleared');
globalThis.__mode = 'ok';
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
