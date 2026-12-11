/* Batch 595 — the 2025 Main PYQ set: data integrity, shift order and chapConf handling */
import fs from 'fs'; import path from 'path';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import os from 'os';
const ROOT = process.argv[2] || '/scratch/work/ny';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };

const D = JSON.parse(fs.readFileSync(path.join(ROOT, 'pyq', 'pyq2025.json'), 'utf8'));
check(D.length === 754, `754 records (${D.length})`);
const mcq = D.filter(q => q.type === 'MCQ'), sa = D.filter(q => q.type === 'SA');
check(mcq.length === 599 && sa.length === 155, `exactly 599 MCQ / 155 SA (${mcq.length} / ${sa.length})`);
check(D.every(q => ['Physics', 'Chemistry', 'Maths'].includes(q.subj)), 'every subj is in the allowed set');
const disk = new Set(fs.readdirSync(path.join(ROOT, 'pyq', 'img')));
const refs = new Set(); D.forEach(q => { if (q.stem) refs.add(q.stem.replace(/^img\//, '')); (q.opts || []).forEach(o => refs.add(o.replace(/^img\//, ''))); });
const missing = [...refs].filter(r => !disk.has(r));
check(missing.length === 0, `every referenced image exists on disk (${refs.size} refs, ${missing.length} missing)`);
check(mcq.every(q => Array.isArray(q.opts) && q.opts.length === 4 && q.opts.every(o => disk.has(o.replace(/^img\//, '')))), 'every MCQ has 4 existing option images');
check(mcq.every(q => Number.isInteger(q.ans) && q.ans >= 1 && q.ans <= 4), 'every MCQ answer is an integer 1-4');
check(sa.every(q => typeof q.ans === 'string' && /^-?\d+(\.\d+)?$/.test(q.ans.trim())), 'every SA answer is a numeric string');
check(sa.every(q => q.opts === null), 'every SA record has null options');
check(D.every(q => ['ok', 'uncertain', null].includes(q.chapConf ?? null)), 'chapConf is only ok / uncertain / null');
check(D.some(q => q.chap === null), `some records are untagged (${D.filter(q => q.chap === null).length})`);
check(D.some(q => q.chapConf === 'uncertain'), `some records are uncertain (${D.filter(q => q.chapConf === 'uncertain').length})`);

/* the README ships for traceability */
check(fs.existsSync(path.join(ROOT, 'pyq', 'README2025.json')), 'pyq/README2025.json ships with the app');

const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b595-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3200));
await p.evaluate(() => document.querySelector('[data-pyq-mode="pyq"]').click());
await new Promise(r => setTimeout(r, 1400));

const order = await p.evaluate(() => [...document.querySelectorAll('#pyq-shift option')].slice(1).map(o => o.value));
check(order.length === 20, `the shift list holds both years (${order.length} shifts)`);
const first2026 = order.findIndex(s => /2026/.test(s));
const last2026 = order.map((s, i) => /2026/.test(s) ? i : -1).filter(i => i >= 0).pop();
const first2025 = order.findIndex(s => /2025/.test(s));
check(first2026 === 0, `the list starts with a 2026 shift (${order[0]})`);
check(first2025 === last2026 + 1, 'every 2026 shift comes before every 2025 shift');
check(order[order.length - 1].indexOf('Jan 2025') >= 0, `the January 2025 shifts sort last (${order[order.length - 1]})`);
check(/8 Apr 2026 Shift 2/.test(order[0]), `the newest shift is still 8 Apr 2026 Shift 2 (${order[0]})`);

await p.select('#pyq-shift', order[first2025]); await new Promise(r => setTimeout(r, 900));
const y25 = await p.evaluate(() => {
  const card = document.querySelector('[data-pyq-card]');
  return { text: card ? card.innerText : '', imgs: document.querySelectorAll('img.pyq-img').length,
    shift: card ? card.innerText.split('\n')[0] : '' };
});
check(/2025/.test(y25.shift), `a 2025 shift renders its own questions (${y25.shift})`);
check(y25.imgs > 0, `the 2025 question images render (${y25.imgs} on screen)`);

/* chapConf handling on screen */
const chip = await p.evaluate(() => {
  const cards = [...document.querySelectorAll('[data-pyq-card]')];
  return cards.slice(0, 6).map(c => c.innerText);
});
const anyApprox = chip.some(t => /\(approx\)/.test(t));
const anyGeneral = chip.some(t => /General/.test(t));
check(anyApprox || anyGeneral, `chapter chips follow chapConf (approx ${anyApprox}, General ${anyGeneral})`);

/* the ledger counts the 2025 tags the way the brief asks */
const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'coverage-ledger.json'), 'utf8'));
check(L.totals.pyq2025 === D.filter(q => q.chap && (q.chapConf === 'ok')).length,
  `the ledger counts 2025 confident tags only (${L.totals.pyq2025})`);
check(L.totals.pyq2025Untagged === D.filter(q => !q.chap).length, `untagged 2025 records are not counted (${L.totals.pyq2025Untagged})`);
check(L.totals.pyq2025UncertainNotCounted === D.filter(q => q.chap && q.chapConf === 'uncertain').length,
  `uncertain 2025 tags are counted separately (${L.totals.pyq2025UncertainNotCounted})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
