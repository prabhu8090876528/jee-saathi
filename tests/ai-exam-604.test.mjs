/* Batch 604 — the timed-exam results page, the single submit control, and the button row */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/f4';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const mk = () => { const a = []; for (let i = 1; i <= 5; i++) a.push({ q: 'Q' + i + ': a body moves ' + i * 100 + ' m in 20 s. Average speed?', options: ['5 m/s', '20 m/s', '2 m/s', '50 m/s'], answer: 0, hint1: 'h', hint2: 'h', solution: 'SOL' + i }); return a; };
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b604-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
autoWait(p);
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', goalMin: 60, at: '2026-01-01T00:00:00Z' })); } catch (e) {} });
await p.setRequestInterception(true);
p.on('request', r => { const u = r.url();
  if (u.startsWith('http://127.0.0.1') || u.startsWith('data:')) return r.continue();
  if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: CORS, body: '' });
  if (u.endsWith('/models')) return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ data: [{ id: 'openai/gpt-oss-120b' }] }) });
  return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify({ questions: mk() }) } }] }) });
});
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
/* batch 672: the split build boots later, so wait for the field instead of a fixed 3.2 s */
await p.waitForSelector('#ai-key', { timeout: 15000 }).catch(() => {});
await p.evaluate(() => { const k = document.getElementById('ai-key'); if (k) k.value = 'gsk_test_only'; const s = document.querySelector('[data-ai-save]'); if (s) s.click(); });
await new Promise(r => setTimeout(r, 300));
await p.evaluate(async () => { await window.__aiCoach.testConnection(); });
await new Promise(r => setTimeout(r, 700));
const ask = async () => { await p.evaluate(() => { document.querySelector('#coach-mode').value = 'fresh'; document.querySelector('#coach-topic-input').value = 'average speed'; document.querySelector('[data-coach-ask]').click(); }); await new Promise(r => setTimeout(r, 1900)); };
await ask();

/* ---- (e) the three buttons share one flex row with equal gaps ---- */
const row = await p.evaluate(() => {
  const w = document.querySelector('[data-coach-aibuttons]');
  if (!w) return null;
  const btns = [...w.querySelectorAll('button')];
  const cs = getComputedStyle(w);
  return { n: btns.length, gap: cs.gap, display: cs.display, wrap: cs.flexWrap,
    margins: btns.map(x => getComputedStyle(x).marginLeft),
    heights: btns.map(x => Math.round(x.getBoundingClientRect().height)),
    widths: btns.map(x => Math.round(x.getBoundingClientRect().width)) };
});
check(row && row.n === 3 && row.display === 'flex' && row.gap === '8px' && row.wrap === 'wrap', `(e) three buttons in one flex row, gap 8px, wrapping (${row && row.display} ${row && row.gap} ${row && row.wrap})`);
check(row && row.margins.every(m => m === '0px'), `(e) no per-button margin-left (${row && row.margins.join(',')})`);
check(row && row.widths.every(w => w >= 64), `(e) every button is at least 64 px wide at 390 px (${row && row.widths.join(',')})`);

/* ---- (d) one submit control on the last question ---- */
await p.evaluate(() => document.querySelector('[data-coach-aistimed]').click());
await new Promise(r => setTimeout(r, 1200));
const first = await p.evaluate(() => [...document.querySelectorAll('[data-exam-next],[data-exam-submit]')].map(x => x.textContent.trim()));
check(first.length === 2 && first[0] === 'Next question', `(d) the first question offers Next and one Submit (${first.join(' / ')})`);
for (let i = 0; i < 4; i++) { await p.evaluate(() => { const n = document.querySelector('[data-exam-next]'); if (n) n.click(); }); await new Promise(r => setTimeout(r, 350)); }
const lastQ = await p.evaluate(() => ({ btns: [...document.querySelectorAll('[data-exam-next],[data-exam-submit]')].map(x => x.textContent.trim()), n: document.querySelectorAll('[data-exam-submit]').length }));
check(lastQ.btns.length === 1 && lastQ.btns[0] === 'Submit exam', `(d) the last question shows exactly one submit control (${lastQ.btns.join(' / ')})`);

/* ---- (a) 3 correct, 1 wrong, 1 skipped — on a FRESH exam, since (d) walked to the last question ---- */
await p.evaluate(() => { location.hash = '#practice'; });
await new Promise(r => setTimeout(r, 1500));
await ask();
await p.evaluate(() => document.querySelector('[data-coach-aistimed]').click());
await new Promise(r => setTimeout(r, 1100));
for (const pickIndex of [0, 0, 0, 1]) {
  await p.evaluate(i => { const o = document.querySelectorAll('[data-exam-pick]'); if (o[i]) o[i].click(); }, pickIndex);
  await new Promise(r => setTimeout(r, 220));
  await p.evaluate(() => { const n = document.querySelector('[data-exam-next]'); if (n) n.click(); });
  await new Promise(r => setTimeout(r, 260));
}
await p.evaluate(() => { const n = document.querySelector('[data-exam-next]'); if (n) n.click(); });
await new Promise(r => setTimeout(r, 2200));
const res = await p.evaluate(() => ({
  marks: (document.querySelector('[data-exam-marks]') || {}).textContent || '',
  time: (document.querySelector('[data-exam-time]') || {}).textContent || '',
  review: document.querySelectorAll('[data-exam-review]').length,
  skipped: document.querySelectorAll('[data-exam-state="skipped"]').length,
  text: (document.querySelector('#content') || {}).innerText || ''
}));
check(/Marks\s*11\s*\/\s*20/.test(res.marks), `(a) the page shows Marks 11 / 20 (${res.marks.slice(0, 60)})`);
check(/Correct\s*3/.test(res.marks) && /Wrong\s*1/.test(res.marks) && /Skipped\s*1/.test(res.marks), `(a) Correct 3 · Wrong 1 · Skipped 1 (${res.marks.slice(0, 70)})`);
check(res.review === 5, `(a) all five questions appear in the review (${res.review})`);
check(res.skipped === 1, `(a) one review entry is labelled skipped (${res.skipped})`);
check(/Time used \d\d:\d\d/.test(res.time), `(a) the time used is shown (${res.time.slice(0, 30)})`);
const hist = await p.evaluate(() => { const h = window.__aiSets.read().history; const l = h[h.length - 1]; return { total: l.total, score: l.marks.score }; });
check(hist.total === 5 && hist.score === 11, `(a) the page agrees with the history row (${hist.score}/${hist.total})`);

/* ---- (b) auto-submit at 0 with 2 answered ---- */
await p.evaluate(() => { location.hash = '#practice'; });
await new Promise(r => setTimeout(r, 1500));
await ask();
await p.evaluate(() => document.querySelector('[data-coach-aistimed]').click());
await new Promise(r => setTimeout(r, 1000));
await p.evaluate(() => { document.querySelectorAll('[data-exam-pick]')[0].click(); document.querySelector('[data-exam-next]').click(); document.querySelectorAll('[data-exam-pick]')[0].click(); });
await new Promise(r => setTimeout(r, 400));
await p.evaluate(() => { const real = Date.now; Date.now = () => real() + 20 * 60 * 1000; setTimeout(() => { Date.now = real; }, 2600); });
await new Promise(r => setTimeout(r, 2800));
const auto = await p.evaluate(() => ({
  time: (document.querySelector('[data-exam-time]') || {}).textContent || '',
  marks: (document.querySelector('[data-exam-marks]') || {}).textContent || '',
  skipped: document.querySelectorAll('[data-exam-state="skipped"]').length,
  review: document.querySelectorAll('[data-exam-review]').length
}));
check(/Time up/.test(auto.time), `(b) the page says Time up (${auto.time.slice(0, 20)})`);
check(/Marks\s*8/.test(auto.marks) && /Skipped\s*3/.test(auto.marks), `(b) marks 8 with 3 skipped (${auto.marks.slice(0, 60)})`);
check(auto.review === 5 && auto.skipped === 3, `(b) five review entries, three skipped (${auto.review}/${auto.skipped})`);

/* ---- (c) the normal results page is unchanged ---- */
await p.evaluate(() => { location.hash = '#practice'; });
await new Promise(r => setTimeout(r, 1500));
await ask();
await p.evaluate(() => document.querySelector('[data-coach-aistart]').click());
await new Promise(r => setTimeout(r, 1400));
for (let i = 0; i < 5; i++) {
  await p.evaluate(() => { const o = document.querySelectorAll('button.option')[0]; if (o) o.click(); });
  await new Promise(r => setTimeout(r, 250));
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Check answer/.test(x.textContent)); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 420));
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Next question|See this set/.test(x.textContent)); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 620));
}
await new Promise(r => setTimeout(r, 1500));
const normal = await p.evaluate(() => ({
  examResults: !!document.querySelector('[data-exam-results]'),
  hasExamMarks: !!document.querySelector('[data-exam-marks]'),
  text: (document.querySelector('#content') || {}).innerText.slice(0, 120)
}));
check(!normal.examResults && !normal.hasExamMarks, 'c) an untimed quiz keeps the normal results page');
check(/THIS SET, NOT YOUR ABILITY/.test(normal.text), `c) the normal results text is unchanged (${normal.text.slice(0, 40)})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
