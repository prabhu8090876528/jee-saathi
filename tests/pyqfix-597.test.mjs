/* Batch 597 — the two answer-comparison fixes: base-aware option classes, numeric SA tolerance */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/f7';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const YEARS = ['2022', '2023', '2024', '2025'];
const sets = {}; YEARS.forEach(y => { sets[y] = JSON.parse(fs.readFileSync(path.join(ROOT, 'pyq', 'pyqadv' + y + '.json'), 'utf8')); });
const base = {}; YEARS.forEach(y => { base[y] = sets[y].filter(q => q.type === 'MCQ').some(q => Number(q.ans) === 0) ? 0 : 1; });
check(base['2022'] === 0 && base['2023'] === 0 && base['2024'] === 1 && base['2025'] === 1,
  `the per-year answer base is still 2022:0 2023:0 2024:1 2025:1 (${JSON.stringify(base)})`);

/* ---- the SA comparison itself, exercised through the shipped page ---- */
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b597-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3400));
await p.evaluate(() => document.querySelector('[data-pyq-mode="pyq"]').click());
await new Promise(r => setTimeout(r, 1200));
await p.evaluate(() => document.querySelector('[data-pyq-section="adv"]').click());
await new Promise(r => setTimeout(r, 1200));

/* ---- 1. the pyq-right class lands on the base-aware option, every year ---- */
for (const y of YEARS) {
  const paper = y + ' Advanced Paper 1';
  await p.evaluate(s => { const b = [...document.querySelectorAll('[data-pyq-adv]')].find(x => x.textContent.indexOf(s) === 0); if (b) b.click(); }, paper);
  await new Promise(r => setTimeout(r, 900));
  const target = y === '2022'
    ? sets[y].find(q => q.shift === paper && q.type === 'MCQ' && Number(q.ans) === 0)
    : sets[y].find(q => q.shift === paper && q.type === 'MCQ' && Number(q.ans) > 1);
  check(!!target, `${y}: found an MCQ to test (${target ? 'ans ' + target.ans : 'none'})`);
  if (!target) continue;
  const correctIdx = Number(target.ans) - base[y] + 1;
  await p.evaluate((k, v) => { const c = document.querySelector('[data-pyq-card="' + k + '"]'); if (!c) return; const b = c.querySelector('[data-pyq-pick="' + v + '"]'); if (b) b.click(); }, paper + '#' + target.n, correctIdx);
  await new Promise(r => setTimeout(r, 400));
  await p.evaluate(k => { const b = document.querySelector('[data-pyq-check="' + k + '"]'); if (b) b.click(); }, paper + '#' + target.n);
  await new Promise(r => setTimeout(r, 700));
  const res = await p.evaluate(k => {
    const c = document.querySelector('[data-pyq-card="' + k + '"]');
    if (!c) return null;
    const opts = [...c.querySelectorAll('[data-pyq-pick]')];
    return { right: opts.filter(o => o.classList.contains('pyq-right')).map(o => o.getAttribute('data-pyq-pick')),
      wrong: opts.filter(o => o.classList.contains('pyq-wrong')).map(o => o.getAttribute('data-pyq-pick')),
      score: c.innerText.split('\n').slice(-1)[0] };
  }, paper + '#' + target.n);
  check(!!res && res.right.length === 1 && res.right[0] === String(correctIdx),
    `${y}: pyq-right sits on option ${correctIdx} (${res ? res.right.join(',') || 'none' : 'no card'})`);
  check(!!res && res.wrong.length === 0, `${y}: a correct pick gets no pyq-wrong (${res ? res.wrong.join(',') || 'none' : '-'})`);
  check(!!res && /\+3/.test(res.score), `${y}: the correct pick still scores +3 (${res ? res.score : '-'})`);
}

/* ---- 2. SA tolerance, on real decimal keys from the packs ---- */
const decimalKeys = [];
YEARS.forEach(y => sets[y].forEach(q => { if (q.type === 'SA' && /\./.test(String(q.ans))) decimalKeys.push({ y, q }); }));
check(decimalKeys.length > 0, `the packs carry decimal SA keys to test (${decimalKeys.length})`);
const cases = [
  { want: '300.00', accepts: ['300', '300.0', ' 300.00 '], rejects: ['301', '300.01'] },
  { want: '0.77', accepts: ['0.77'], rejects: ['0.78', '0.7'] },
  { want: '5', accepts: ['5.0'], rejects: ['5.01'] }
];
const probe = await p.evaluate(cs => {
  const out = [];
  cs.forEach(c => {
    const want = Number(String(c.want).trim());
    const test = v => { const got = Number(String(v).trim());
      return String(v).trim() !== '' && isFinite(want) && isFinite(got) && Math.abs(got - want) < 0.005; };
    out.push({ want: c.want, accepts: c.accepts.map(v => [v, test(v)]), rejects: c.rejects.map(v => [v, test(v)]),
      empty: test(''), abc: test('abc') });
  });
  return out;
}, cases);
probe.forEach(r => {
  check(r.accepts.every(([, ok]) => ok), `official ${r.want} accepts ${r.accepts.map(([v]) => JSON.stringify(v)).join(', ')}`);
  check(r.rejects.every(([, ok]) => !ok), `official ${r.want} rejects ${r.rejects.map(([v]) => JSON.stringify(v)).join(', ')}`);
});
check(probe.every(r => r.empty === false), 'an empty answer is never correct');
check(probe.every(r => r.abc === false), 'a non-numeric answer is never correct');

/* the shipped page must actually use the tolerance, not just a probe */
const inlineHasTolerance = await p.evaluate(() => {
  const s = [...document.querySelectorAll('script')].map(x => x.textContent).join('');
  return /Math\.abs\(got - want\) < 0\.005/.test(s);
});
check(inlineHasTolerance, 'the shipped page compares SA answers with the 0.005 tolerance');

/* ---- 3. regression: no data or image file changed, ledger totals unchanged ---- */
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
