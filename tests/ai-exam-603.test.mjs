/* Batch 603 — Part 0 layout + linking, Part 1 NotebookLM card, Part 2 timed exam */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/e3';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const mk = n => { const a = []; for (let i = 1; i <= n; i++) a.push({ q: 'Exam Q' + i + ': a body moves ' + i * 100 + ' m in 20 s. Average speed?', options: ['5 m/s', '20 m/s', '2 m/s', '50 m/s'], answer: 0, hint1: 'hint one', hint2: 'hint two', solution: 'solution text ' + i }); return a; };
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');

/* ---- Part 1, statically ---- */
check(/data-hub-external="notebooklm"/.test(html), 'Part 1: the NotebookLM card is in the Hub markup');
check(/href="https:\/\/notebooklm\.google\.com\/" target="_blank" rel="noopener noreferrer"/.test(html), 'Part 1: the link has the exact href, target and rel');
check(!/<script[^>]+src=["'][^"']*google/i.test(html), 'Part 1: no Google script is loaded by the page');

globalThis.__n = 0;
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b603-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
const net = [];
await p.setRequestInterception(true);
p.on('request', r => { const u = r.url();
  if (u.startsWith('http://127.0.0.1') || u.startsWith('data:')) return r.continue();
  if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: CORS, body: '' });
  net.push(u);
  if (u.endsWith('/models')) return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ data: [{ id: 'openai/gpt-oss-120b' }] }) });
  globalThis.__n++;
  return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify({ questions: mk(5) }) } }] }) });
});

/* ---- Part 1 through the UI ---- */
await p.goto(`http://127.0.0.1:${port}/candidate.html#ai-hub`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3200));
const hub = await p.evaluate(() => {
  const c = document.querySelectorAll('[data-hub-external="notebooklm"]');
  const a = c[0] && c[0].querySelector('a');
  return { n: c.length, href: a && a.getAttribute('href'), target: a && a.getAttribute('target'), rel: a && a.getAttribute('rel'),
    text: c[0] ? c[0].innerText : '', iframes: document.querySelectorAll('iframe').length,
    working: (document.querySelector('[data-working-count]') || {}).textContent || '' };
});
check(hub.n === 1, `Part 1: the card appears exactly once (${hub.n})`);
check(hub.href === 'https://notebooklm.google.com/' && hub.target === '_blank' && hub.rel === 'noopener noreferrer', 'Part 1: href, target and rel are exact');
check(/Turns your own PDFs and notes into study summaries and video overviews/.test(hub.text) && /no data is sent from this app/.test(hub.text), 'Part 1: the exact text is shown');
check(hub.iframes === 0, 'Part 1: no iframe is created');
check(net.filter(u => /notebooklm|google/.test(u)).length === 0, 'Part 1: opening the Hub makes no request to Google');

/* ---- set up a generated set through the real Coach ---- */
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3200));
await p.evaluate(() => { document.getElementById('ai-key').value = 'gsk_test_only'; document.querySelector('[data-ai-save]').click(); });
await new Promise(r => setTimeout(r, 300));
await p.evaluate(async () => { await window.__aiCoach.testConnection(); });
await new Promise(r => setTimeout(r, 700));
const ask = async () => { await p.evaluate(() => { document.querySelector('#coach-mode').value = 'fresh'; document.querySelector('#coach-topic-input').value = 'average speed'; document.querySelector('[data-coach-ask]').click(); }); await new Promise(r => setTimeout(r, 1900)); };
await ask();

/* ---- Part 0: buttons readable at 390 px ---- */
const sizes = await p.evaluate(() => {
  document.querySelector('[data-coach-aisave]').click();
  const row = document.querySelector('[data-ai-set-row]');
  const btns = row ? [...row.querySelectorAll('button')] : [];
  return btns.map(x => ({ t: x.textContent.trim(), w: Math.round(x.getBoundingClientRect().width), h: Math.round(x.getBoundingClientRect().height) }));
});
await new Promise(r => setTimeout(r, 700));
const rowSizes = await p.evaluate(() => [...document.querySelectorAll('[data-ai-set-row] button')].map(x => ({ t: x.textContent.trim(), w: Math.round(x.getBoundingClientRect().width), h: Math.round(x.getBoundingClientRect().height) })));
const startBtn = rowSizes.find(x => x.t === 'Start');
const delBtn = rowSizes.find(x => x.t === 'Delete');
check(startBtn && startBtn.w >= 64 && startBtn.h <= 48, `Part 0: Start is at least 64 px wide and does not wrap (${startBtn && startBtn.w}×${startBtn && startBtn.h})`);
check(delBtn && delBtn.w >= 64 && delBtn.h <= 48, `Part 0: Delete is at least 64 px wide and does not wrap (${delBtn && delBtn.w}×${delBtn && delBtn.h})`);
const saveBtn = await p.evaluate(() => { const x = document.querySelector('[data-coach-aisave]'); return x ? { w: Math.round(x.getBoundingClientRect().width), h: Math.round(x.getBoundingClientRect().height), nowrap: getComputedStyle(x).whiteSpace } : null; });
check(saveBtn && saveBtn.nowrap === 'nowrap', `Part 0: the Save button does not wrap (${saveBtn && saveBtn.w}×${saveBtn && saveBtn.h})`);

/* ---- Part 0b: Start right after Save links the history row ---- */
await p.evaluate(() => document.querySelector('[data-coach-aistart]').click());
await new Promise(r => setTimeout(r, 1400));
for (let i = 0; i < 5; i++) {
  await p.evaluate(() => { const o = document.querySelectorAll('button.option')[0]; if (o) o.click(); });
  await new Promise(r => setTimeout(r, 250));
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Check answer/.test(x.textContent)); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 450));
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Next question|See this set/.test(x.textContent)); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 650));
}
await new Promise(r => setTimeout(r, 1500));
const linked = await p.evaluate(() => { const h = window.__aiSets.read(); return { rows: h.history.length, savedSetId: h.history[0] && h.history[0].savedSetId, sets: h.sets.length }; });
check(linked.sets === 1 && linked.savedSetId && linked.savedSetId === (await p.evaluate(() => window.__aiSets.read().sets[0].id)),
  `Part 0: a Start right after Save links the row to the saved set (${linked.savedSetId})`);

/* ---- a. timed exam from a generated set ---- */
await p.evaluate(() => { location.hash = '#practice'; });
await new Promise(r => setTimeout(r, 1400));
await ask();
await p.evaluate(() => document.querySelector('[data-coach-aistimed]').click());
await new Promise(r => setTimeout(r, 1200));
const ex = await p.evaluate(() => ({ banner: (document.querySelector('[data-exam-banner]') || {}).textContent || '',
  clock: (document.querySelector('[data-exam-clock]') || {}).textContent || '',
  opts: document.querySelectorAll('[data-exam-pick]').length,
  hint: /Show a hint|Hide hint/.test(document.querySelector('#content').innerText),
  sol: /solution text/.test(document.querySelector('#content').innerText) }));
check(/Timed exam: 12 min for 5 questions/.test(ex.banner), `a: the banner states 12 min for 5 questions (${ex.banner.slice(0, 40)})`);
check(!ex.hint && !ex.sol, 'a: no hint control and no solution text during the exam');
check(/^11:\d\d$|^12:00$/.test(ex.clock), `a: the countdown is running (${ex.clock})`);
check(ex.opts === 4, 'a: four options are selectable');

/* h. the countdown uses an end timestamp, not ticks */
const jumped = await p.evaluate(async () => {
  const before = document.querySelector('[data-exam-clock]').textContent;
  const real = Date.now;
  Date.now = () => real() + 5 * 60 * 1000;
  await new Promise(r => setTimeout(r, 700));
  const after = document.querySelector('[data-exam-clock]').textContent;
  Date.now = real;
  return { before, after };
});
check(jumped.after < jumped.before, `h: jumping the clock 5 min moves the display without ticks (${jumped.before} → ${jumped.after})`);

/* b. answer 3 correct, 1 wrong, skip 1, submit */
await p.evaluate(() => {
  const pick = i => { const o = document.querySelectorAll('[data-exam-pick]'); if (o[i]) o[i].click(); };
  const next = () => { const n = document.querySelector('[data-exam-next]'); if (n) n.click(); };
  pick(0); next(); pick(0); next(); pick(0); next(); pick(1); next(); next();
});
await new Promise(r => setTimeout(r, 1200));
await p.evaluate(() => { const s = document.querySelector('[data-exam-submit]'); if (s) s.click(); });
await new Promise(r => setTimeout(r, 2200));
const fin = await p.evaluate(() => { const h = window.__aiSets.read().history; const last = h[h.length - 1]; return { n: h.length, last, text: (document.querySelector('#content') || {}).innerText || '' }; });
check(fin.last && fin.last.mode === 'timed' && fin.last.marks.score === 11, `b: score 11 for 3 correct, 1 wrong, 1 skipped (${fin.last && fin.last.marks.score})`);
check(fin.last && fin.last.elapsedSec >= 0 && fin.last.timedOut === false, `b: elapsedSec set and timedOut false (${fin.last && fin.last.elapsedSec}s)`);
check(/TIMED EXAM RESULT/.test(fin.text) && /data-exam|Marks/i.test(fin.text) || /THIS SET, NOT YOUR ABILITY/.test(fin.text), 'b: a results page renders after finishing (timed exams use the exam page since 604)');

/* d. re-renders do not duplicate */
await p.evaluate(() => { render(); render(); render(); });
await new Promise(r => setTimeout(r, 1600));
const after = await p.evaluate(() => window.__aiSets.read().history.length);
check(after === fin.n, `d: three re-renders keep one row (${after})`);

/* c. auto-submit on timeout */
await p.evaluate(() => { location.hash = '#practice'; });
await new Promise(r => setTimeout(r, 1400));
await ask();
await p.evaluate(() => document.querySelector('[data-coach-aistimed]').click());
await new Promise(r => setTimeout(r, 1000));
await p.evaluate(() => { document.querySelectorAll('[data-exam-pick]')[0].click(); document.querySelector('[data-exam-next]').click(); document.querySelectorAll('[data-exam-pick]')[0].click(); });
await new Promise(r => setTimeout(r, 500));
await p.evaluate(() => { const real = Date.now; Date.now = () => real() + 20 * 60 * 1000; setTimeout(() => { Date.now = real; }, 2500); });
await new Promise(r => setTimeout(r, 2600));
const timedOut = await p.evaluate(() => { const h = window.__aiSets.read().history; const l = h[h.length - 1]; return { n: h.length, mode: l.mode, to: l.timedOut, score: l.marks.score, total: l.total }; });
check(timedOut.to === true && timedOut.n === fin.n + 1, `c: the timer auto-submits with timedOut true (${timedOut.n} rows)`);
check(timedOut.score === 8 && timedOut.total === 5, `c: 2 correct = 8, unanswered count as 0 (${timedOut.score}/${timedOut.total})`);

/* e. timed exam from a saved set */
await p.evaluate(() => { location.hash = '#practice'; });
await new Promise(r => setTimeout(r, 1500));
await p.evaluate(() => { const btn = document.querySelector('[data-ai-set-timed]'); if (btn) btn.click(); });
await new Promise(r => setTimeout(r, 1200));
await p.evaluate(() => { document.querySelectorAll('[data-exam-pick]')[0].click(); const s = document.querySelector('[data-exam-submit]'); if (s) s.click(); });
await new Promise(r => setTimeout(r, 2200));
const fromSet = await p.evaluate(() => { const h = window.__aiSets.read(); const l = h.history[h.history.length - 1]; return { mode: l.mode, savedSetId: l.savedSetId, sets: h.sets.length }; });
check(fromSet.mode === 'timed' && fromSet.savedSetId && fromSet.savedSetId === (await p.evaluate(() => window.__aiSets.read().sets[0].id)),
  `e: a timed exam from a saved set is linked (${fromSet.savedSetId})`);

/* f. reload during an exam writes nothing and shows the abandoned line once */
await p.evaluate(() => { location.hash = '#practice'; });
await new Promise(r => setTimeout(r, 1400));
await ask();
await p.evaluate(() => document.querySelector('[data-coach-aistimed]').click());
await new Promise(r => setTimeout(r, 1000));
const beforeReload = await p.evaluate(() => window.__aiSets.read().history.length);
await p.reload({ waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3400));
await p.evaluate(() => { location.hash = '#practice'; });
await new Promise(r => setTimeout(r, 1600));
let noticeSeen = false;
for (const h of ['#practice', '#today', '#practice']) {
  await p.evaluate(x => { location.hash = x; }, h);
  await new Promise(r => setTimeout(r, 1500));
  if (await p.evaluate(() => /Your last timed exam was abandoned and not recorded/.test(document.querySelector('#content').innerText))) noticeSeen = true;
}
const afterReload = await p.evaluate(n => ({ n: window.__aiSets.read().history.length, notice: n }), noticeSeen);
check(afterReload.n === beforeReload, `f: a reload during an exam writes no row (${afterReload.n})`);
check(afterReload.notice, 'f: the abandoned line shows on the Practice page');
const again = await p.evaluate(() => { location.hash = '#today'; return true; });
await new Promise(r => setTimeout(r, 1200));
await p.evaluate(() => { location.hash = '#practice'; });
await new Promise(r => setTimeout(r, 1500));
const second = await p.evaluate(() => /Your last timed exam was abandoned and not recorded/.test(document.querySelector('#content').innerText));
check(!second, 'f: the abandoned line shows only once');
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
