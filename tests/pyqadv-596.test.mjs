/* Batch 596 — JEE Advanced 2022-2025: data integrity, paper order, chapConf and the player */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/na';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const YEARS = ['2022', '2023', '2024', '2025'];
const EXP = { 2022: 69, 2023: 76, 2024: 69, 2025: 54 };
const sets = {}; YEARS.forEach(y => { sets[y] = JSON.parse(fs.readFileSync(path.join(ROOT, 'pyq', 'pyqadv' + y + '.json'), 'utf8')); });
const all = YEARS.flatMap(y => sets[y].map(q => ({ ...q, year: y })));
check(all.length === 268, `268 Advanced records (${all.length})`);
YEARS.forEach(y => check(sets[y].length === EXP[y], `${y}: ${EXP[y]} records (${sets[y].length})`));
check(all.every(q => ['Physics', 'Chemistry', 'Maths'].includes(q.subj)), 'every subj is allowed');
const disk = new Set(fs.readdirSync(path.join(ROOT, 'pyq', 'img')));
const refs = new Set(); all.forEach(q => { if (q.stem) refs.add(q.stem.replace(/^img\//, '')); (q.opts || []).forEach(o => refs.add(o.replace(/^img\//, ''))); });
check([...refs].every(r => disk.has(r)), `every referenced Advanced image exists (${refs.size} refs, 0 missing)`);
check(all.filter(q => q.type === 'MCQ').every(q => Array.isArray(q.opts) && q.opts.length === 4 && q.opts.every(o => disk.has(o.replace(/^img\//, '')))), 'every MCQ has 4 existing option images');
check(all.filter(q => q.type === 'MCQ').every(q => Number.isInteger(q.ans) && q.ans >= 0 && q.ans <= 4), 'every MCQ answer is an integer in range');
check(all.filter(q => q.type === 'SA').every(q => typeof q.ans === 'string' && /^-?\d+(\.\d+)?$/.test(q.ans.trim()) && q.opts === null), 'every SA has a numeric-string answer and null opts');
check(fs.existsSync(path.join(ROOT, 'pyq', 'READMEadv.json')), 'pyq/READMEadv.json ships for traceability');
/* the answer convention is not the same in every year — derived, not assumed */
const base = {}; YEARS.forEach(y => { base[y] = sets[y].filter(q => q.type === 'MCQ').some(q => Number(q.ans) === 0) ? 0 : 1; });
check(base['2022'] === 0 && base['2023'] === 0 && base['2024'] === 1 && base['2025'] === 1,
  `answer convention per year is 2022:0 2023:0 2024:1 2025:1 (${JSON.stringify(base)})`);

/* Main data untouched */
const main26 = JSON.parse(fs.readFileSync(path.join(ROOT, 'pyq', 'pyq2026.json'), 'utf8'));
const main25 = JSON.parse(fs.readFileSync(path.join(ROOT, 'pyq', 'pyq2025.json'), 'utf8'));
check(main26.length === 668 && main25.length === 754, `the Main packs are untouched (${main26.length} / ${main25.length})`);

const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b596-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3400));
await p.evaluate(() => document.querySelector('[data-pyq-mode="pyq"]').click());
await new Promise(r => setTimeout(r, 1200));
await p.evaluate(() => document.querySelector('[data-pyq-section="adv"]').click());
await new Promise(r => setTimeout(r, 1200));

const order = await p.evaluate(() => [...document.querySelectorAll('[data-pyq-adv]')].map(x => x.textContent.trim().split(' · ')[0]));
check(order.length === 8, `eight Advanced papers are listed (${order.length})`);
check(JSON.stringify(order) === JSON.stringify(['2025 Advanced Paper 1', '2025 Advanced Paper 2', '2024 Advanced Paper 1', '2024 Advanced Paper 2', '2023 Advanced Paper 1', '2023 Advanced Paper 2', '2022 Advanced Paper 1', '2022 Advanced Paper 2']),
  'papers are newest year first, Paper 1 before Paper 2');

for (const y of YEARS) {
  const paper = y + ' Advanced Paper 1';
  await p.evaluate(s => { const b = [...document.querySelectorAll('[data-pyq-adv]')].find(x => x.textContent.indexOf(s) === 0); if (b) b.click(); }, paper);
  await new Promise(r => setTimeout(r, 900));
  const shown = await p.evaluate(() => document.querySelectorAll('[data-pyq-card]').length);
  check(shown === sets[y].filter(q => q.shift === paper).length, `${paper} shows its real included count (${shown})`);
  const imgs = await p.evaluate(() => document.querySelectorAll('img.pyq-img').length);
  check(imgs > 0, `${paper} renders its images (${imgs})`);
  const q = sets[y].find(x => x.shift === paper && x.type === 'MCQ');
  const s = sets[y].find(x => x.shift === paper && x.type === 'SA');
  if (q) {
    const pick = base[y] === 0 ? Number(q.ans) + 1 : Number(q.ans);
    const ok = await p.evaluate((k, v) => { const c = document.querySelector('[data-pyq-card="' + k + '"]'); if (!c) return false; const b = c.querySelector('[data-pyq-pick="' + v + '"]'); if (!b) return false; b.click(); return true; }, paper + '#' + q.n, pick);
    await new Promise(r => setTimeout(r, 400));
    await p.evaluate(k => { const b = document.querySelector('[data-pyq-check="' + k + '"]'); if (b) b.click(); }, paper + '#' + q.n);
    await new Promise(r => setTimeout(r, 700));
    const txt = await p.evaluate(k => { const c = document.querySelector('[data-pyq-card="' + k + '"]'); return c ? c.innerText : ''; }, paper + '#' + q.n);
    check(ok && /Official answer/.test(txt) && /·\s*\+3\s*·/.test(txt), `${y} MCQ plays: the correct pick scores +3 (${txt.split('\n').slice(-1)[0]})`);
  }
  if (s) {
    await p.evaluate((k, v) => { const c = document.querySelector('[data-pyq-card="' + k + '"]'); if (!c) return; const i = c.querySelector('input'); if (i) { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); } }, paper + '#' + s.n, String(s.ans));
    await new Promise(r => setTimeout(r, 400));
    await p.evaluate(k => { const b = document.querySelector('[data-pyq-check="' + k + '"]'); if (b) b.click(); }, paper + '#' + s.n);
    await new Promise(r => setTimeout(r, 700));
    const txt = await p.evaluate(k => { const c = document.querySelector('[data-pyq-card="' + k + '"]'); return c ? c.innerText : ''; }, paper + '#' + s.n);
    check(/Official answer/.test(txt), `${y} SA plays and reveals its answer (${txt.split('\n').slice(-1)[0]})`);
  }
}
/* chapConf: an untagged Advanced record shows no chapter name */
const untagged = await p.evaluate(() => {
  const cards = [...document.querySelectorAll('[data-pyq-card]')];
  const c = cards.find(x => /General/.test(x.innerText));
  return c ? c.innerText.split('\n').slice(0, 3).join(' / ') : '';
});
check(!!untagged, `an untagged Advanced record shows a General chip (${untagged.slice(0, 60)})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
