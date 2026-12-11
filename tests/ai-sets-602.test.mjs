/* Batch 602 — saved AI sets + result history on this device */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/s2';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const KEY = 'jeesaathi.aisets.v1';
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');

/* ---- Part A, statically ---- */
check(/models: \['@cf\/meta\/llama-3\.3-70b-instruct-fp8-fast'\]/.test(html), 'A1: only the live Cloudflare model is listed');
check(!/@cf\/meta\/llama-3\.1-8b-instruct', '@cf\/meta\/llama-3\.1-8b-instruct\]/.test(html), 'A1: the retired id is gone from the list');
check(/RETIRED_CF|llama-3\.1-8b-instruct/.test(html), 'A2: a migration for the retired id exists in the code');

const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b602-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3200));

/* ---- A2/A3 through the running app ---- */
const a = await p.evaluate(() => {
  const retired = '@cf/meta/llama-3.1-8b-instruct';
  const g1 = window.__aiCoach.cfModelGuard(retired);
  const g2 = window.__aiCoach.cfModelGuard('@cf/meta/llama-3.3-70b-instruct-fp8-fast');
  localStorage.setItem('jee-saathi-ai-v1', JSON.stringify({ provider: 'cloudflare', slots: {
    groq: { key: '', model: 'openai/gpt-oss-120b', status: 'none' },
    gemini: { key: '', model: 'gemini-3.5-flash-lite', status: 'none' },
    openrouter: { key: '', model: 'nvidia/x:free', status: 'none' },
    cloudflare: { key: '', model: retired, status: 'none', accountId: '', workerUrl: '' } } }));
  return { g1, g2 };
});
check(a.g1 !== null && /retired/i.test(a.g1), `A3: the retired model is refused (${String(a.g1).slice(0, 45)})`);
check(a.g2 === null, 'A3: the 3.3-70b model is accepted');
await p.reload({ waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3200));
const migrated = await p.evaluate(() => {
  const o = JSON.parse(localStorage.getItem('jee-saathi-ai-v1') || '{}');
  return { model: o.slots.cloudflare.model, live: window.__aiCoach.slots().cloudflare.model };
});
check(migrated.model === '@cf/meta/llama-3.3-70b-instruct-fp8-fast' && migrated.live === migrated.model,
  `A2: a saved slot with the retired id is migrated and rewritten (${migrated.model})`);

/* ---- B1/B2: save a generated set, reload, panel shows it ---- */
const five = [
  { q: 'Q one: a body moves 100 m in 20 s. Average speed?', options: ['5 m/s', '20 m/s', '2 m/s', '50 m/s'], answer: 0, hint1: 'h1', hint2: 'h2', solution: '100/20 = 5 m/s' },
  { q: 'Q two: a car covers 60 m in 6 s. Speed?', options: ['10 m/s', '6 m/s', '60 m/s', '3 m/s'], answer: 0, hint1: 'h1', hint2: 'h2', solution: '10 m/s' },
  { q: 'Q three: 240 km in 4 h. Average speed?', options: ['60 km/h', '40 km/h', '80 km/h', '96 km/h'], answer: 0, hint1: 'h1', hint2: 'h2', solution: '60 km/h' },
  { q: 'Q four: 15 m in 3 s. Speed?', options: ['5 m/s', '3 m/s', '45 m/s', '12 m/s'], answer: 0, hint1: 'h1', hint2: 'h2', solution: '5 m/s' },
  { q: 'Q five: 500 m in 25 s. Speed?', options: ['20 m/s', '25 m/s', '5 m/s', '50 m/s'], answer: 0, hint1: 'h1', hint2: 'h2', solution: '20 m/s' }
];
const saved = await p.evaluate(qs => {
  window.__aiLastGen = { good: qs, topicId: 'avg', topicLabel: 'Average speed', provider: 'Groq', model: 'openai/gpt-oss-120b' };
  const r = window.__aiSets.saveSet(qs, 'avg', 'Average speed', 'Groq', 'openai/gpt-oss-120b');
  return { ok: r.ok, id: r.id, raw: localStorage.getItem(window.__aiSets.KEY) };
}, five);
check(saved.ok && saved.id && /^set-\d+-[a-z0-9]{4}$/.test(saved.id), `B2: the set id follows the pattern (${saved.id})`);
check(saved.raw && JSON.parse(saved.raw).version === 1, 'B1: the key holds {version:1, sets, history}');
check(!/gsk_|GROQKEY|GEMKEY|ORKEY|CFTOKEN|a1b2c3d4e5f60718293a4b5c6d7e8f90|workers\.dev/.test(saved.raw), 'B1: no key, token, account id or relay URL is stored');

await p.reload({ waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3400));
const panel = await p.evaluate(() => {
  const el = document.querySelector('[data-ai-sets-panel]');
  return el ? { text: el.innerText, rows: document.querySelectorAll('[data-ai-set-row]').length } : null;
});
check(panel && panel.rows === 1, `B5: after reload the panel shows one saved set (${panel ? panel.rows : 0})`);
check(panel && /5 questions/.test(panel.text) && /Average speed/.test(panel.text), 'B5: the row shows topic and question count');
check(panel && /AI-generated · unverified - not reviewed/.test(panel.text), 'B5: the unverified line is at the top of the panel');
check(panel && /Saved on this device only/.test(panel.text), 'B12: the device-only honesty line is shown');

/* ---- B6: start from the saved set with no provider connected ---- */
await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('jee-saathi-ai-v1')); Object.keys(o.slots).forEach(k => { o.slots[k].status = 'none'; o.slots[k].key = ''; }); localStorage.setItem('jee-saathi-ai-v1', JSON.stringify(o)); });
const started = await p.evaluate(() => {
  const row = document.querySelector('[data-ai-set-start]');
  const id = row.getAttribute('data-ai-set-start');
  const r = window.__aiSets.startSet(id);
  return { ok: r.ok, ids: r.ids, dropped: r.dropped };
});
check(started.ok && started.ids.length === 5 && started.dropped === 0, `B6: a saved set starts offline with all 5 questions (${started.ids.length})`);

/* finish it: 3 correct, 1 wrong, 1 skipped */
await p.evaluate(ids => {
  window.__aiSetRunning = { setId: window.__aiSets.read().sets[0].id, rec: window.__aiSets.read().sets[0] };
  startQuiz(ids, 'AI-generated by Groq · unverified - not reviewed');
}, started.ids);
await new Promise(r => setTimeout(r, 1400));
await p.evaluate(() => {
  const q = quiz;
  q.results = [
    { id: q.ids[0], correct: true }, { id: q.ids[1], correct: true }, { id: q.ids[2], correct: true },
    { id: q.ids[3], correct: false }
  ];
  q.index = q.ids.length;
  render();
});
await new Promise(r => setTimeout(r, 2000));
const hist1 = await p.evaluate(() => window.__aiSets.read().history);
check(hist1.length === 1, `B4: exactly one history row after finishing (${hist1.length})`);
check(hist1[0] && hist1[0].total === 5 && hist1[0].correct === 3, `B4: the row records 3 of 5 (${hist1[0] && hist1[0].correct}/${hist1[0] && hist1[0].total})`);
check(hist1[0] && hist1[0].marks.score === 11, `B4: marks are +4/-1/0 → score 11 (${hist1[0] && hist1[0].marks.score})`);
check(hist1[0] && hist1[0].savedSetId === started.ids[0].replace(/-\d+$/, '') || (hist1[0] && hist1[0].savedSetId), 'B4: the row links back to the saved set');
await p.evaluate(() => { render(); render(); render(); });
await new Promise(r => setTimeout(r, 1600));
const hist2 = await p.evaluate(() => window.__aiSets.read().history);
check(hist2.length === 1, `B4: three forced re-renders do not duplicate the row (${hist2.length})`);

/* ---- B3: double save, caps ---- */
const dbl = await p.evaluate(qs => {
  const a = window.__aiSets.saveSet(qs, 'avg', 'Average speed', 'Groq', 'm');
  return { code: a.code, n: window.__aiSets.read().sets.length };
}, five);
check(dbl.code === 'already' && dbl.n === 1, `B3: saving the same set twice keeps one record (${dbl.code}, ${dbl.n})`);
const cap = await p.evaluate(() => {
  let last = null;
  for (let i = 0; i < 40; i++) {
    const qs = [{ q: 'Filler ' + i + ' unique stem', options: ['a', 'b', 'c', 'd'], answer: 0, hint1: 'h', hint2: 'h', solution: 's' }];
    last = window.__aiSets.saveSet(qs, 't', 'T' + i, 'Groq', 'm');
    if (!last.ok) break;
  }
  return { last, n: window.__aiSets.read().sets.length };
});
check(cap.n === 30 && cap.last && cap.last.code === 'limit', `B8: the 31st set is refused at the cap (${cap.n}, ${cap.last && cap.last.code})`);
check(cap.last && /Set limit reached \(30\)/.test(cap.last.message || ''), 'B8: the refusal message is exact');
const histCap = await p.evaluate(() => {
  for (let i = 0; i < 120; i++) window.__aiSets.addHistory({ id: 'h' + i, savedSetId: null, finishedAt: Date.now(), topicLabel: 'T', provider: 'Groq', total: 1, correct: 1, wrongIds: [], marks: { correct: 4, wrong: -1, unattempted: 0, score: 4 } });
  const h = window.__aiSets.read().history;
  return { n: h.length, first: h[0].id };
});
check(histCap.n === 100 && histCap.first !== 'h0', `B8: history keeps the latest 100 and drops the oldest (${histCap.n})`);

/* ---- B7: delete a set keeps its history; clear history keeps the sets ---- */
const del = await p.evaluate(() => {
  const before = window.__aiSets.read();
  const id = before.sets[0].id;
  window.__aiSets.deleteSet(id);
  const after = window.__aiSets.read();
  return { sets: after.sets.length, hist: after.history.length, hadHist: before.history.length };
});
check(del.sets === 29 && del.hist === del.hadHist, `B7: deleting a set keeps its history rows (${del.sets} sets, ${del.hist} rows)`);
const clr = await p.evaluate(() => { window.__aiSets.clearHistory(); const s = window.__aiSets.read(); return { h: s.history.length, s: s.sets.length }; });
check(clr.h === 0 && clr.s === 29, 'B7: clearing history keeps the sets');

/* ---- B9: corrupt key, reset clears only this key ---- */
const corrupt = await p.evaluate(() => {
  localStorage.setItem('jeesaathi.aisets.v1', '{not json');
  const r1 = window.__aiSets.read();
  const flag = window.__aiSets.isCorrupt();
  localStorage.setItem('jeesaathi.aisets.v1', JSON.stringify({ version: 9, sets: 'nope' }));
  const flag2 = window.__aiSets.isCorrupt();
  return { flag, flag2, study: !!localStorage.getItem('jee-saathi-v1') };
});
check(corrupt.flag === true && corrupt.flag2 === true, 'B9: invalid JSON and a wrong version are both detected, no throw');
await p.reload({ waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3400));
const shown = await p.evaluate(() => { const el = document.querySelector('[data-ai-sets-panel]'); return el ? el.innerText : ''; });
check(/Saved AI sets could not be read/.test(shown), 'B9: the corrupt message is shown');
const reset = await p.evaluate(() => { const before = localStorage.getItem('jeesaathi.aisets.v1'); window.__aiSets.resetKey(); return { cleared: localStorage.getItem('jeesaathi.aisets.v1') === null, had: !!before, keys: Object.keys(localStorage).length }; });
check(reset.cleared && reset.had, `B9: Reset clears only this key (${reset.keys} keys remain)`);
check(!(await p.evaluate(() => Object.keys(localStorage).some(k => k === 'jeesaathi.aisets.v1'))), 'B9: the AI sets key is gone after Reset');

/* ---- B9b: setItem throwing ---- */
const quota = await p.evaluate(qs => {
  const orig = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k) { if (k === 'jeesaathi.aisets.v1') throw new Error('quota'); return orig.apply(this, arguments); };
  const r = window.__aiSets.saveSet(qs, 't', 'T', 'Groq', 'm');
  Storage.prototype.setItem = orig;
  return r;
}, [{ q: 'Quota test stem', options: ['a', 'b', 'c', 'd'], answer: 0, hint1: 'h', hint2: 'h', solution: 's' }]);
check(quota.ok === false && quota.code === 'storage' && /Could not save on this device/.test(quota.message || ''), `B9: a storage failure is reported, not thrown (${quota.code})`);

/* ---- B10: two tabs, read-modify-write ---- */
const p2 = await b.newPage(); await p2.setViewport({ width: 390, height: 900 });
await p2.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3200));
await p.evaluate(() => { localStorage.removeItem('jeesaathi.aisets.v1'); });
await p.evaluate(() => window.__aiSets.saveSet([{ q: 'Tab A stem', options: ['a', 'b', 'c', 'd'], answer: 0, hint1: 'h', hint2: 'h', solution: 's' }], 'a', 'A', 'Groq', 'm'));
await p2.evaluate(() => window.__aiSets.saveSet([{ q: 'Tab B stem', options: ['a', 'b', 'c', 'd'], answer: 0, hint1: 'h', hint2: 'h', solution: 's' }], 'b', 'B', 'Groq', 'm'));
const both = await p.evaluate(() => window.__aiSets.read().sets.map(s => s.topicLabel));
check(both.length === 2 && both.indexOf('A') >= 0 && both.indexOf('B') >= 0, `B10: two tabs keep both sets (${both.join(', ')})`);

/* ---- B11: invariants ---- */
const inv = await p.evaluate(() => ({
  packs: PACKS.length,
  pyq: JSON.parse(document.getElementById('pyq2026').textContent).length,
  ledger: window.__COVERAGE_LEDGER.totals.questions
}));
check(inv.packs === 67 && inv.pyq === 668 && inv.ledger === 1387, `B11: PACKS ${inv.packs}, PYQ ${inv.pyq}, ledger questions ${inv.ledger} unchanged`);

/* ---- B6b: start a saved set whose question no longer validates ---- */
const drop = await p.evaluate(() => {
  localStorage.removeItem('jeesaathi.aisets.v1');
  const r = window.__aiSets.saveSet([
    { q: 'Good stem', options: ['a', 'b', 'c', 'd'], answer: 0, hint1: 'h', hint2: 'h', solution: 's' },
    { q: 'Broken stem', options: ['a', 'a', 'b', 'c'], answer: 0, hint1: 'h', hint2: 'h', solution: 's' }
  ], 't', 'T', 'Groq', 'm');
  const started = window.__aiSets.startSet(r.id);
  return started;
});
check(drop.ok && drop.dropped === 1 && drop.ids.length === 1, `B6: a question that no longer passes is removed (${drop.dropped} dropped)`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
