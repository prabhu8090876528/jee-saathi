/* Batch 619 — exact word diet round 2 */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/z9';
const BEFORE = { library: 16052, formulas: 13281, settings: 14662, books: 15032, review: 10166, today: 10195, practice: 12352, notebook: 9829, ai: 11012 };
const FILES = ['candidate.html', 'hub-tools-a.js', 'hub-tools-b.js', 'reader-entry.js', 'direction436.js', 'draft-recovery452.js'];
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const SRC = FILES.map(f => fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f), 'utf8') : '').join('\n');
const GONE = [
  'Turns your own PDFs and notes into study summaries',
  'Type or paste a question and pick its chapter',
  'No attempts recorded yet, so no weakness can be named',
  'No attempts recorded yet. Answer a practice question',
  'No provider call. Fresh/generated and verified real-PYQ',
  'It is never written into the app files',
  'At most 30 saved sets and 100 history rows',
  'Separate retained practice with optional Hinglish',
  'Offline: embedded teaching, deterministic tools',
  'selective Class 11 foundation packs',
  'This HTML stores study records in this browser',
  'Recovery file for the subject/exam Coach choice',
  'Live AI requests are disabled in this candidate',
  'Includes your saved notes, personal flashcards',
  'Desk is chapter-first; Studio is session-first. Both contain',
  'Unsaved or conflicted text in another editor',
  'Direct NCERT PDF for this chapter. Opens on ncert.nic.in',
  'Not a newly released sample paper',
  'Use the Coach button for a local guide to the current screen',
];
GONE.forEach((g, i) => check(!SRC.includes(g), `(a) old fragment ${i + 1} is gone from every source file`));

const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b619-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 });
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', goalMin: 60, at: '2026-01-01T00:00:00Z' })); } catch (e) {} });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 110)));
const text = async h => { await p.goto(`http://127.0.0.1:${port}/candidate.html#${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2400)); return p.evaluate(() => document.querySelector('#content').innerText.replace(/\s+/g, ' ')); };
const st = await text('settings');
check(/67 packs: 575 note pages, 971 formula cards, six models, 1462 questions\. Not PYQs or full chapters\./.test(st), '(a) the edition paragraph is the short templated one');
check(/Works offline\. Internet only for source links and YouTube\. AI is not connected\./.test(SRC), '(a) the offline paragraph is in the source (its section is not on the default Settings view)');
check(/Records live in this browser\. Clearing data, private mode/.test(st), '(a) the storage paragraph');
check(/Saves your Coach choice and a copy of Hub prompt drafts\./.test(st), '(a) the recovery paragraph');
check(/Includes notes, flashcards, mistakes, lecture notes, bookmarks, tasks, attempts, schedules and timer\./.test(st), '(a) the backup contents line');
check(/Desk is chapter-first, Studio is session-first\. Same content, separate records\./.test(SRC), '(a) the Desk/Studio line is in the source (same section)');
check(/Not included: unsaved editor text, Coach chats, PDF files, study records, reading positions\. Local only\./.test(st), '(a) the exclusions line');
const bk = await text('books');
check(/Official NCERT PDF for this chapter\. Opens in a new tab\. Other chapters are below\./.test(bk), '(a) the NCERT chapter line');
check(/Official NCERT PDF\. Opens in a new tab\./.test(bk), '(a) the short NCERT line');
check(/Official NTA PDF\. Answer key is separate\. No worked solution\./.test(bk), '(a) the NTA line');
const td = await text('today');
check(/Coach gives a local guide to this screen\. Not AI\. Nothing is sent out\./.test(SRC), '(a) the Coach hint is in the source (the Coach panel is not open on Today)');
const ai = await text('ai');
check(/Opens notebooklm\.google\.com outside the app\. Free with a Google account\. Nothing is sent from this app\./.test(ai), '(a) the NotebookLM card');
check(/AI is not connected/.test(ai), '(a) the AI honesty line is still on the AI Hub');

/* (b) labels unchanged */
const screens = ['today', 'library', 'practice', 'review', 'notebook', 'ai', 'settings', 'books'];
let labels = [];
for (const s of screens) {
  await p.goto(`http://127.0.0.1:${port}/candidate.html#${s}`, { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 2200));
  labels.push(...await p.evaluate(() => [...document.querySelectorAll('#content a, #content button')].map(x => x.textContent.trim()).filter(Boolean)));
}
console.log('LABELS618 ' + JSON.stringify(labels.sort()));
check(labels.length > 60, `(b) the eight screens keep their controls (${labels.length} labels)`);

/* (c) length table */
const now = {};
for (const s of Object.keys(BEFORE)) {
  await p.goto(`http://127.0.0.1:${port}/candidate.html#${s}`, { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 2300));
  now[s] = await p.evaluate(() => document.querySelector('#content').innerText.replace(/\s+/g, ' ').trim().length);
}
console.log('TEXT ' + JSON.stringify(now));
Object.keys(BEFORE).forEach(s => console.log(`  ${s}: ${BEFORE[s]} -> ${now[s]} (${now[s] < BEFORE[s] ? 'down' : 'UP'})`));
check(Object.keys(now).every(s => now[s] < BEFORE[s]), `(c) every screen is shorter (${Object.keys(now).filter(s => now[s] >= BEFORE[s]).join(',') || 'all down'})`);

/* (d) scroll, errors, parse */
for (const w of [360, 390]) {
  await p.setViewport({ width: w, height: 844 });
  const bad = [];
  for (const s of ['today', 'library', 'practice', 'review', 'notebook', 'books', 'ai', 'formulas', 'settings', 'mistakes', 'revision', 'cards', 'ai-hub/flashcards']) {
    await p.goto(`http://127.0.0.1:${port}/candidate.html#${s}`, { waitUntil: 'domcontentloaded' });
    await new Promise(r => setTimeout(r, 2100));
    if (await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)) bad.push(s);
  }
  check(bad.length === 0, `(d) ${w}px: no horizontal scroll (${bad.join(',') || 'none'})`);
}
const parses = await p.evaluate(() => { let bad = 0; document.querySelectorAll('script').forEach(sc => { if ((sc.type || '').indexOf('json') >= 0) return; try { new Function(sc.textContent); } catch (e) { bad++; } }); return bad; });
check(parses === 0, `(d) every inline script parses (${parses} bad)`);
check(errs.length === 0, `(d) no page errors (${errs.slice(0, 1).join('')})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
