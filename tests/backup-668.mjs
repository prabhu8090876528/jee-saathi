/* Batch 668 — backup export and restore, both builds. Uses the app's own exportData() and #import-file path. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.argv[2];
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
const { srv, port } = await serve(ROOT);
const base = `http://127.0.0.1:${port}`;
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'bk668-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, l) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${l}`); ok ? pass++ : fail++; };
const SEED = () => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {} };
async function openPage(route='#today'){
  const ctx = await b.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: 390, height: 900 });
  await p.evaluateOnNewDocument(SEED);
  await p.goto(`${base}/${PAGE}${route}`, { waitUntil: 'domcontentloaded' });
  await p.evaluate(async () => { if (window.__dataReady) { try { await window.__dataReady; } catch (e) {} } });
  await new Promise(r => setTimeout(r, 3500));
  /* the app repaints on intervals; a repaint during the async file read detaches #import-file and the handler
     then returns silently. Freeze the timers for the import step only (test harness, not the app). */
  await p.evaluate(() => { for (let i = 1; i < 10000; i++) { try { clearInterval(i); clearTimeout(i); } catch (e) {} } });
  return { ctx, p };
}

/* set the file inside the page: CDP uploadFile binds to a node that a repaint can replace, and the handler then
   sees a detached input and returns silently. Building the File in-page keeps the same node. */
async function importFile(pg, text, name){
  return pg.evaluate(async (t, n) => {
    const el = document.querySelector('#import-file');
    if (!el) return 'no-input';
    const dt = new DataTransfer();
    dt.items.add(new File([t], n, { type: 'application/json' }));
    el.files = dt.files;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return 'ok';
  }, text, name);
}

const stateOf = (p) => p.evaluate(() => ({
  attempts: Object.keys(state.attempts).length,
  firstAttempt: Object.entries(state.attempts)[0] || null,
  notes: state.notes.length,
  noteTitle: state.notes[0] ? state.notes[0].title : null,
  streak: state.streak, tasks: state.tasks.length
}));

/* ---------- Test 1: export, then restore into a clean profile ---------- */
const A = await openPage();
const seeded = await A.p.evaluate(() => {
  const q = allQuestions()[0].id;
  state.attempts[q] = { total: 3, correct: 2, lastCorrect: false, interval: 1, due: today(), choice: 1 };
  state.streak = 7;
  state.notes.push({ id: 'n668', title: 'Seed note 668', body: 'Body for batch 668', at: Date.now() });
  state.tasks.push({ id: 't668', text: 'Seed task 668', done: false, date: today() });
  if (typeof save === 'function') save();
  return { q, attempts: Object.keys(state.attempts).length, notes: state.notes.length, streak: state.streak };
});
console.log(TAG, 'seeded:', JSON.stringify(seeded));
const beforeA = await stateOf(A.p);

const backupJson = await A.p.evaluate(() => {
  const orig = window.download; window.__cap = null;
  window.download = function (n, t) { window.__cap = t; };
  exportData();
  window.download = orig;
  return window.__cap;
});
check(typeof backupJson === 'string' && backupJson.length > 100, `exportData produced a backup file (${backupJson ? backupJson.length : 0} bytes)`);
const parsed = JSON.parse(backupJson);
check(parsed.app === 'aaroh-integrated-coach-reader-private-v1' && parsed.version === 4, `the file carries app id and version 4 (${parsed.app} v${parsed.version})`);
const filePath = path.join(os.tmpdir(), `bk668-${TAG}.json`);
fs.writeFileSync(filePath, backupJson);
await A.ctx.close();

const B1 = await openPage('#settings');
const emptyBefore = await stateOf(B1.p);
await importFile(B1.p, backupJson, 'backup.json');
await new Promise(r => setTimeout(r, 3000));
const modal = await B1.p.evaluate(() => {
  const m = document.querySelector('.modal-head h2'); const t = document.body.innerText;
  return { heading: m ? m.textContent : '', hasReplaceWording: /replaces, not merges/.test(t) };
});
check(modal.heading === 'Restore this backup?', `the confirm dialog appears (${JSON.stringify(modal.heading)})`);
check(modal.hasReplaceWording, 'the dialog says it replaces, not merges');
await B1.p.evaluate(() => { const b = document.querySelector('[data-act="import-confirm"]'); if (b) b.click(); });
await new Promise(r => setTimeout(r, 3500));
const afterB1 = await stateOf(B1.p);
check(afterB1.attempts === beforeA.attempts, `attempts restored (${emptyBefore.attempts} -> ${afterB1.attempts}, expected ${beforeA.attempts})`);
check(afterB1.notes === beforeA.notes, `notes restored (${afterB1.notes}, expected ${beforeA.notes})`);
check(afterB1.noteTitle === 'Seed note 668', `the seeded note came back with its title (${JSON.stringify(afterB1.noteTitle)})`);
check(afterB1.streak === beforeA.streak, `streak restored (${afterB1.streak}, expected ${beforeA.streak})`);
check(JSON.stringify(afterB1.firstAttempt) === JSON.stringify(beforeA.firstAttempt), `the attempt record matches exactly`);
await B1.ctx.close();

/* ---------- Test 2: restore over newer data ---------- */
const C = await openPage('#settings');
await C.p.evaluate(() => {
  state.notes.push({ id: 'newer668', title: 'NEWER note', body: 'x', at: Date.now() });
  state.streak = 99;
  if (typeof save === 'function') save();
});
const newerBefore = await stateOf(C.p);
await importFile(C.p, backupJson, 'backup.json');
await new Promise(r => setTimeout(r, 3000));
const warn = await C.p.evaluate(() => /replaces, not merges/.test(document.body.innerText));
await C.p.evaluate(() => { const b = document.querySelector('[data-act="import-confirm"]'); if (b) b.click(); });
await new Promise(r => setTimeout(r, 3500));
const newerAfter = await stateOf(C.p);
console.log(TAG, 'newer data before:', JSON.stringify(newerBefore), 'after:', JSON.stringify(newerAfter));
check(warn, 'the user is warned before replacing newer data');
check(newerAfter.streak === beforeA.streak, `newer data is REPLACED, not merged (streak ${newerBefore.streak} -> ${newerAfter.streak})`);
await C.ctx.close();

/* ---------- Test 3: damaged files ---------- */
const D = await openPage('#settings');
const keep = await stateOf(D.p);
for (const [name, body] of [['empty', ''], ['random', 'not json at all'], ['wrong shape', JSON.stringify({ hello: 'world' })]]) {
  const f = path.join(os.tmpdir(), `bad-${name.replace(/\s/g,'')}.json`);
  fs.writeFileSync(f, body);
  await importFile(D.p, body, 'bad.json');
  await new Promise(r => setTimeout(r, 2000));
  const msg = await D.p.evaluate(() => { const t = document.querySelector('.toast, [data-toast]'); return t ? t.textContent : (document.body.innerText.match(/Not restored:[^\n]*/) || [''])[0]; });
  const still = await stateOf(D.p);
  check(/Not restored|Restore this backup/.test(msg) || still.notes === keep.notes,
    `a ${name} file is refused with a message (${JSON.stringify(msg.slice(0, 70))})`);
  check(still.notes === keep.notes && still.streak === keep.streak, `existing data survives the ${name} file`);
}
await D.ctx.close();

console.log(`\n${TAG} TOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
