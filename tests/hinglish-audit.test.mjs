/* Batch AJ: the question type (possible / impossible, must / may, sign / value) and the axis direction
 * must agree between the English stem and its Hinglish stem.
 * node tests/hinglish-audit.test.mjs */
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
const OLD = ['motion', 'forces', 'mole', 'atom', 'trig', 'quadratic'];
const rows = PACKS.flatMap(p => p.questions.map((q, n) => ({ packId: p.id, idx: n, id: `${p.id}-q${n + 1}`, q, pc: PC[`${p.id}-${n}`] })))
  .filter(r => OLD.includes(r.packId) && (r.packId !== 'motion' || r.idx < 46));

/* 1. question type words */
{
  const TYPES = [
    { name: 'impossible', en: /\bimpossible\b/i, hi: /\bimpossible\b|asambhav/i },
    { name: 'possible', en: /(?<!im)\bpossible\b/i, hi: /(?<!asam)\bpossible\b|sambhav/i },
    { name: 'must', en: /\bmust\b/i, hi: /\bmust\b|zaroor/i },
    { name: 'may', en: /\bmay\b/i, hi: /\bmay\b|sakta hai|sakti hai|ho sakte/i },
    { name: 'sign', en: /\bsign of\b/i, hi: /\bsign\b/i },
    { name: 'minimum', en: /\bminimum\b/i, hi: /\bminimum\b|kam se kam|sabse kam/i },
    { name: 'maximum', en: /\bmaximum\b/i, hi: /\bmaximum\b|sabse bada|sabse door/i },
    { name: 'not given', en: /not given|you are told only/i, hi: /nahi diya|sirf itna pata|anjaan/i }
  ];
  const bad = [];
  for (const r of rows) {
    for (const t of TYPES) {
      if (t.en.test(r.q[0]) && !t.hi.test(r.pc.stemHi)) bad.push(`${r.id}: ${t.name}`);
    }
  }
  ok('the question type word agrees between the English and Hinglish stem', bad.length === 0,
     bad.slice(0, 6).join(' | ') || `${rows.length} stems compared over 8 type words`);

  /* the reversal the audit found: impossible must never read as possible */
  const q11 = rows.find(r => r.id === 'motion-q11');
  ok('motion-q11 asks for the IMPOSSIBLE pair in Hinglish too',
     /asambhav|impossible/i.test(q11.pc.stemHi) && !/pair sambhav hai/i.test(q11.pc.stemHi), q11.pc.stemHi.slice(-40));
}

/* 2. the axis direction word */
{
  const bad = [];
  for (const r of rows) {
    const m = r.q[0].match(/points (east|west)|(east|west)[- ]positive/i);
    if (!m) continue;
    const axis = (m[1] || m[2]).toLowerCase();
    const other = axis === 'east' ? 'west' : 'east';
    const hi = r.pc.stemHi.toLowerCase();
    if (!hi.includes(axis)) bad.push(`${r.id}: Hinglish never says ${axis}`);
    else if (new RegExp(`positive x ${other}|${other} ko positive`).test(hi)) bad.push(`${r.id}: axis reversed to ${other}`);
  }
  ok('the axis direction agrees between the English and Hinglish stem', bad.length === 0,
     bad.slice(0, 6).join(' | ') || 'every stated axis carried across');

  const q31 = rows.find(r => r.id === 'motion-q31');
  ok('motion-q31 states the west-positive axis and its clue 2 does not claim the motion is west',
     /positive x west/i.test(q31.pc.stemHi) && !/moves west|motion is west/i.test(q31.pc.clues.en[1]), q31.pc.stemHi.slice(0, 60));
  ok('motion-q31 Hinglish solution says the motion is east, matching the key (batch 519 wording)',
     /particle east ki taraf chal raha hai/i.test(q31.pc.solution.hi) && !/particle west ki taraf chal raha hai/i.test(q31.pc.solution.hi), q31.pc.solution.hi.slice(0, 80));
}

/* 3. the specific audit items */
{
  const by = id => rows.find(r => r.id === id);
  ok('q9 Hinglish clue 1 no longer says a pause changes reversals',
     !/reversals badalta/i.test(by('motion-q9').pc.clues.hi[0]) && /position nahi badalti/i.test(by('motion-q9').pc.clues.hi[0]),
     by('motion-q9').pc.clues.hi[0]);
  ok('q17 clue 2 says the single extra leg from 0 m to +2 m',
     /single extra leg from 0 m to \+2 m/i.test(by('motion-q17').pc.clues.en[1]) && /0 m se \+2 m/.test(by('motion-q17').pc.clues.hi[1]),
     by('motion-q17').pc.clues.en[1]);
  const verdict = [/so the speed falls/i, /so the speed grows/i, /speed is growing/i, /speed is dropping/i,
    /reads negative/i, /has an eastward acceleration/i, /local minimum there/i, /is west and/i];
  const leaking = ['motion-q29', 'motion-q30', 'motion-q34', 'motion-q35', 'motion-q38', 'motion-q39']
    .filter(id => verdict.some(v => v.test(by(id).pc.clues.en[1])));
  ok('q29, q30, q34, q35, q38, q39 clue 2 no longer restate the keyed option', leaking.length === 0, leaking.join(',') || 'all six give the method only');
  ok('q46 clue 2 says the expression changes sign, not that the speed has a local minimum',
     /changes sign/i.test(by('motion-q46').pc.clues.en[1]) && !/local minimum/i.test(by('motion-q46').pc.clues.en[1]),
     by('motion-q46').pc.clues.en[1]);
  ok('q44 Hinglish solution drops the garbled clause', !/chahe v = 0 na ho/i.test(by('motion-q44').pc.solution.hi), by('motion-q44').pc.solution.hi.slice(0, 60));
  ok('q5 Hinglish solution describes the legs correctly',
     /9 m aage/.test(by('motion-q5').pc.solution.hi) && /1 m peeche/.test(by('motion-q5').pc.solution.hi), by('motion-q5').pc.solution.hi.slice(0, 80));
  ok('q24 Hinglish clue 1 says every leg length enters the sum positively',
     /positive hi judti|positively/i.test(by('motion-q24').pc.clues.hi[0]), by('motion-q24').pc.clues.hi[0]);
  for (const id of ['motion-q36', 'motion-q37', 'motion-q38', 'motion-q39']) {
    ok(`${id} Hinglish stem asks for the SIGN of the acceleration`, /acceleration ka sign/i.test(by(id).pc.stemHi), by(id).pc.stemHi.slice(-40));
  }
}

/* 4. nothing else moved */
{
  const bad = [];
  for (const r of rows) {
    if (r.pc.clues.en[0] !== r.q[3]) bad.push(r.id + ' clue 1 EN');
    if (r.pc.solution.en !== r.q[4]) bad.push(r.id + ' solution EN');
    if (r.pc.optionsHi.length !== 4) bad.push(r.id + ' optionsHi');
  }
  ok('English clue 1 and the English solutions are untouched', bad.length === 0, bad.slice(0, 4).join(',') || `${rows.length} checked`);
  const dev = rows.filter(r => /[\u0900-\u097F]/.test(r.pc.stemHi + r.pc.clues.hi.join(' ') + r.pc.solution.hi));
  ok('the Hinglish stays Romanized', dev.length === 0, dev.slice(0, 3).map(r => r.id).join(',') || 'no Devanagari');
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
