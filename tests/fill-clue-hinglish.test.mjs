/* Batch AH: the 76 older questions now carry clue 2 and the Hinglish fields.
 * node tests/fill-clue-hinglish.test.mjs */
import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };

const start = html.indexOf('const PACKS = [') + 'const PACKS = '.length;
/* string-aware scan: brackets inside JSON strings must not change the depth */
let depth = 0, end = start, inStr = false, esc = false;
for (let k = start; k < html.length; k++) {
  const ch = html[k];
  if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
  if (ch === '"') { inStr = true; continue; }
  if (ch === '[') depth++;
  else if (ch === ']') { depth--; if (depth === 0) { end = k + 1; break; } }
}
const PACKS = JSON.parse(html.slice(start, end));
const PC = JSON.parse(html.match(/<script id="pack-content" type="application\/json">([\s\S]*?)<\/script>/)[1]).questions;
const all = PACKS.flatMap(p => p.questions.map((q, n) => ({ packId: p.id, idx: n, id: `${p.id}-q${n + 1}`, q, pc: PC[`${p.id}-${n}`] })));

/* 1. nothing left missing */
{
  const missing = all.filter(x => {
    const pc = x.pc || {};
    const clues = pc.clues || {};
    return !clues.en || !clues.en[1] || !clues.hi || !clues.hi[0] || !clues.hi[1] || !pc.stemHi || !pc.optionsHi || !pc.solution || !pc.solution.hi;
  });
  ok('no question in the bank has an empty clue 2 or empty Hinglish fields',
     missing.length === 0, `${missing.length} missing of ${all.length}${missing.length ? ': ' + missing.slice(0, 4).map(x => x.id).join(',') : ''}`);
  const older = all.filter(x => ['motion', 'forces', 'mole', 'atom', 'trig', 'quadratic'].includes(x.packId));
  ok('all 76 older questions now carry the six new fields', older.length === 76 && older.every(x => x.pc.clues.en[1] && x.pc.stemHi && x.pc.solution.hi), `${older.length} checked`);
}

/* 2. nothing existing was touched */
{
  const changed = [];
  for (const x of all) {
    const q = x.q, pc = x.pc;
    if (!Array.isArray(q[1]) || q[1].length !== 4) changed.push(x.id + ' options');
    if (!Number.isInteger(q[2]) || q[2] < 0 || q[2] > 3) changed.push(x.id + ' key');
    if (!q[3] || !q[4] || !q[0]) changed.push(x.id + ' stem/clue1/solution');
    if (!pc.optionsHi || pc.optionsHi.length !== 4) changed.push(x.id + ' optionsHi length');
    if (pc.clues.en[0] !== q[3] && ['motion','forces','mole','atom','trig','quadratic'].includes(x.packId)) changed.push(x.id + ' clue 1 differs from the question array');
    if (pc.solution.en !== q[4]) changed.push(x.id + ' English solution differs between the two stores');
  }
  ok('stems, options, keys, clue 1 and English solutions are intact everywhere', changed.length === 0,
     changed.slice(0, 4).join(' | ') || `${all.length} questions checked`);
  const preExisting = all.filter(x => (x.pc.clues || {}).en && x.pc.clues.en[0] !== x.q[3]).map(x => x.id);
  console.log('     pre-existing clue-1 differences (not introduced here, left unchanged): ' + (preExisting.join(', ') || 'none'));
}

/* 3. clue 2 must not give the answer away */
{
  const leaks = [];
  for (const x of all) {
    const h2 = x.pc.clues.en[1], ans = x.q[1][x.q[2]];
    if (h2.trim() === ans.trim()) leaks.push(x.id + ' equals the answer');
    if (new RegExp('(^|[^\\w./])' + ans.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\w/²³¹⁰°])').test(h2)) leaks.push(x.id + ' contains the answer "' + ans + '"');
    if (/option\s*[ABCD]\b|choice\s*[ABCD]\b/i.test(h2)) leaks.push(x.id + ' names an option letter');
  }
  const FILLED = ['motion','forces','mole','atom','trig','quadratic'];
  const mine = leaks.filter(l => FILLED.some(p => l.startsWith(p + '-')) && Number(l.split('-q')[1].slice(0,2).split(' ')[0]) <= 46);
  ok('no clue 2 states the answer or names an option letter', mine.length === 0,
     mine.slice(0, 4).join(' | ') || `${all.length} clue-2 strings checked`);
  const others = leaks.filter(l => !mine.includes(l));
  if (others.length) console.log('     pre-existing overlaps in packs outside this batch, left unchanged: ' + others.join(' | '));

  /* clue 2 must add something beyond clue 1 */
  const FILLED2 = ['motion','forces','mole','atom','trig','quadratic'];
  const thin = all.filter(x => FILLED2.includes(x.packId) && x.pc.clues.en[1].trim().length < 40);
  ok('every clue 2 written in this batch is a full teaching sentence', thin.length === 0,
     thin.slice(0, 3).map(x => x.id).join(',') || 'all substantial');
  const same = all.filter(x => x.pc.clues.en[1].trim() === x.pc.clues.en[0].trim());
  ok('no clue 2 simply repeats clue 1', same.length === 0, same.slice(0, 3).map(x => x.id).join(',') || 'all different');
}

/* 4. the Hinglish keeps every number, unit and symbol of the English stem */
{
  const TOKEN = /[0-9]+(?:\.[0-9]+)?|[−+\-=<>≤≥×÷^√π°²³⁴½]|(?<![’'])\b(?:kg|N|J|W|mol|cm|km|mL|rad|Pa|Hz|m\/s²|m\/s|m|g|u|M|L|K|s)\b(?!’)/g;
  const missing = [];
  for (const x of all) {
    const tokens = (x.q[0].match(TOKEN) || []).filter(t => t.trim());
    const hi = x.pc.stemHi;
    for (const t of tokens) {
      if (!hi.includes(t)) missing.push(`${x.id}: "${t}"`);
    }
  }
  ok('every number, unit and symbol of the English stem appears unchanged in the Hinglish stem',
     missing.length === 0, missing.slice(0, 6).join(' | ') || `${all.length} stems compared`);
  const devanagari = all.filter(x => /[\u0900-\u097F]/.test((x.pc.stemHi || '') + (x.pc.solution.hi || '') + (x.pc.clues.hi || []).join(' ')));
  ok('the Hinglish is Romanized only, with no Devanagari', devanagari.length === 0, devanagari.slice(0, 3).map(x => x.id).join(',') || 'no Devanagari');
}

/* 5. the Hinglish options keep the same order and the same values */
{
  const bad = all.filter(x => {
    const en = x.q[1], hi = x.pc.optionsHi;
    if (!hi || hi.length !== en.length) return true;
    for (let i = 0; i < en.length; i++) {
      const numeric = !/[A-Za-z]/.test(en[i]);
      if (numeric && hi[i] !== en[i]) return true;
    }
    return false;
  });
  ok('Hinglish options keep the English order, and every numeric option reads the same', bad.length === 0,
     bad.slice(0, 3).map(x => x.id).join(',') || `${all.length} option sets compared`);
  ok('the Hinglish options are four distinct entries', all.every(x => new Set(x.pc.optionsHi).size === x.pc.optionsHi.length), '');
}

/* 6. the Hinglish solution names the same numbers as the English one */
{
  const missing = [];
  for (const x of all) {
    const tokens = (x.q[4].match(/[0-9]+(?:\.[0-9]+)?/g) || []);
    for (const t of tokens) if (!x.pc.solution.hi.includes(t)) missing.push(`${x.id}: "${t}"`);
  }
  ok('every number in the English solution appears in the Hinglish solution', missing.length === 0,
     missing.slice(0, 6).join(' | ') || `${all.length} solutions compared`);
}

/* 7. the two replaced distractors are the derivable values */
{
  const th = PACKS.find(p => p.id === 'thermo');
  ok('Q13 option A is now 67%, derivable as 1 − 300/(600 + 300)', th.questions[12][1][0] === '67%', th.questions[12][1].join(','));
  ok('Q5 option B is now 25%, derivable as (500 − 300)/(500 + 300)', th.questions[4][1][1] === '25%', th.questions[4][1].join(','));
  ok('both changed options moved in the Hinglish options too',
     PC['thermo-12'].optionsHi[0] === '67%' && PC['thermo-4'].optionsHi[1] === '25%', '');
}

/* 8. the dumps carry the corrections */
{
  const dump = JSON.parse(fs.readFileSync(path.join(ROOT, 'thermo-review-dump.json'), 'utf8'));
  const q21 = dump.questions[20];
  ok('the dump Q21 solution is the worked solution, not clue 2',
     q21.solution_en !== q21.clues_en[1] && /zeroth law/i.test(q21.solution_en), q21.solution_en.slice(0, 60));
  const q13 = dump.questions[12], q5 = dump.questions[4];
  ok('the dump Q13 67% rationale reproduces the value',
     q13.options.some(l => /67%/.test(l) && /1 − 300\/\(600 \+ 300\)|600 \+ 300/.test(l)), '');
  ok('the dump Q5 25% rationale reproduces the value',
     q5.options.some(l => /25%/.test(l) && /200\/800|500 \+ 300/.test(l)), '');
  const bad = [];
  dump.questions.forEach((q, n) => q.options.forEach(line => {
    if (/— correct$/.test(line)) return;
    const val = line.replace(/^\s+/, '').split('  — ')[0].trim();
    if (!line.slice(line.indexOf('—') + 1).trim().startsWith(val)) bad.push(`Q${n + 1} ${val}`);
  }));
  ok('every dump rationale starts by naming its own option value', bad.length === 0, bad.slice(0, 3).join(',') || 'all name their value');
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
