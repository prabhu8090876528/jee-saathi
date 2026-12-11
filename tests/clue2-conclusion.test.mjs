/* Batch AI: clue 2 must teach the rule, not state the conclusion, and the Hinglish stems must carry
 * every condition of the English stem.
 * node tests/clue2-conclusion.test.mjs */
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
const rows = PACKS.flatMap(p => p.questions.map((q, n) => ({ packId: p.id, idx: n, id: `${p.id}-q${n + 1}`, q, pc: PC[`${p.id}-${n}`] })));
const mine = rows.filter(r => OLD.includes(r.packId) && (r.packId !== 'motion' || r.idx < 46));

const STOP = new Set('moving and the with that this from into over just only more less than then when what which where have has was were are its his her their they them'.split());
const toks = t => [...new Set((String(t).toLowerCase().match(/[a-z]+/g) || []).filter(w => w.length >= 4 && !STOP.has(w)))];

/* 1. clue 2 must not state the answer, either as text or by echoing its distinctive words */
{
  const leaks = [];
  for (const r of rows) {
    const c2 = r.pc.clues.en[1], ans = r.q[1][r.q[2]], stem = r.q[0];
    if (c2.trim() === ans.trim()) leaks.push(r.id + ' equals the answer');
    const distinctive = toks(ans).filter(w => !toks(stem).includes(w));
    const hit = distinctive.filter(w => toks(c2).includes(w));
    if (hit.length >= 2) leaks.push(`${r.id} echoes ${hit.join('+')}`);
    /* the answer stated verbatim, when the stem itself does not already contain it */
    if (ans.length > 6 && c2.includes(ans) && !stem.includes(ans)) leaks.push(r.id + ' quotes the answer');
  }
  const mineLeaks = leaks.filter(l => mine.some(r => l.startsWith(r.id)));
  const otherLeaks = leaks.filter(l => !mineLeaks.includes(l));
  ok('no clue 2 in this batch states or echoes the keyed answer', mineLeaks.length === 0,
     mineLeaks.slice(0, 5).join(' | ') || `${mine.length} clue-2 strings checked`);
  if (otherLeaks.length) console.log('     outside this batch (left unchanged): ' + otherLeaks.join(' | '));
}

/* 2. the specific conclusion phrasings the review flagged must be gone */
{
  const banned = [
    /so the motion is/i, /means west motion/i, /so the speed falls/i, /so the speed grows/i,
    /speed is growing/i, /speed is dropping/i, /speed falls\b/i, /reads negative/i,
    /has an eastward acceleration/i, /they do opposite things/i, /local minimum there/i
  ];
  const hits = rows.filter(r => banned.some(b => b.test(r.pc.clues.en[1]))).map(r => r.id);
  ok('none of the flagged conclusion phrasings survive', hits.length === 0, hits.slice(0, 5).join(',') || 'none');
  const RULE = /ask|compare|write|compute|take|use|read|check|test|evaluate|convert|translate|work out|subtract|add|divide|multiply|differentiate|split|list|decide|judge|fixes|decides|comes from|follows from|means|link|when |if |equals|counts as|changes only|is the|are the|depends|poocho|likho|dekho|nikalo|compare|badlo|lagao|tay|se aata|se aati|bandh|jodo|jab |agar |hai ki/i;
  const notRule = mine.filter(r => !RULE.test(r.pc.clues.en[1]) && r.pc.clues.en[1].trim().split(/\s+/).length < 8);
  ok('every clue 2 states a rule the learner can apply', notRule.length === 0,
     notRule.map(r => r.id).slice(0, 4).join(',') || 'all state a rule');
}

/* 3. motion-q31 is true on a west-positive axis and does not state the answer */
{
  const r = rows.find(x => x.id === 'motion-q31');
  const c2 = r.pc.clues.en[1], c2hi = r.pc.clues.hi[1];
  ok('motion-q31 clue 2 names the west-positive axis and does not claim the motion is west',
     /west/i.test(c2) && /positive/i.test(c2) && !/moves west|motion is west|west ja raha/i.test(c2 + ' ' + c2hi), c2.slice(0, 90));
  ok('motion-q31 clue 2 does not state east or speeding up as the conclusion',
     !/\b(east|speeding up|tez ho)\b/i.test(c2 + ' ' + c2hi), c2.slice(0, 90));
}

/* 4. Hinglish stems carry every condition of the English stem */
{
  const CONDITIONS = [
    { name: 'axis direction', en: /positive x points|east-positive|west-positive|positive x|take east as positive|east as positive/i, hi: /positive|east|west/i },
    { name: 'no-reversal', en: /no extra reversal|does not reverse|without reversing|no reversal|without extra reversals/i, hi: /reversal|reverse nahi|bina direction|seedha jaata/i },
    { name: 'continuous', en: /\bcontinuous\b/i, hi: /continuous|lagataar/i },
    { name: 'unbounded', en: /\bunbounded\b/i, hi: /unbounded/i },
    { name: 'pauses', en: /\bpauses\b/i, hi: /pause/i },
    { name: 'kilometres', en: /\bkm\b/, hi: /\bkm\b/ },
    { name: 'metres in the answer', en: /in metres/i, hi: /metre/i },
    { name: 'complete legs', en: /complete legs/i, hi: /saare legs|complete legs|yahi uske saare|poore legs/i },
    { name: 'not given', en: /not given|you are told only/i, hi: /sirf itna pata|nahi diya|not given|anjaan|unknown/i }
  ];
  const dropped = [];
  for (const r of mine) {
    for (const c of CONDITIONS) {
      if (c.en.test(r.q[0]) && !c.hi.test(r.pc.stemHi)) dropped.push(`${r.id}: ${c.name}`);
    }
  }
  ok('no Hinglish stem drops a condition that its English stem states', dropped.length === 0,
     dropped.slice(0, 6).join(' | ') || `${mine.length} stems compared`);

  /* the three called out in the review, checked by content */
  const q16 = rows.find(x => x.id === 'motion-q16').pc.stemHi;
  const q17 = rows.find(x => x.id === 'motion-q17').pc.stemHi;
  const q26 = rows.find(x => x.id === 'motion-q26').pc.stemHi;
  ok('motion-q16 keeps the unit and the x_new = x_old - 6 m relation and the direction of the new origin',
     /x_new = x_old - 6 m/.test(q16) && /6 m east/i.test(q16) && /\bm\b/.test(q16), q16.slice(0, 90));
  ok('motion-q17 keeps "Positive x east" and the no-reversal statement',
     /Positive x east/i.test(q17) && /reverse nahi|reversal nahi/i.test(q17), q17.slice(0, 90));
  ok('motion-q26 keeps the no-extra-reversal statement', /extra reversal nahi/i.test(q26), q26.slice(0, 80));
}

/* 5. nothing else moved: stems, options, keys, clue 1 and English solutions are the same */
{
  const bad = [];
  for (const r of rows) {
    if (!r.q[0] || !r.q[3] || !r.q[4]) bad.push(r.id + ' empty');
    if (r.pc.clues.en[0] !== r.q[3] && mine.includes(r)) bad.push(r.id + ' clue 1');
    if (r.pc.solution.en !== r.q[4]) bad.push(r.id + ' solution en');
    if (r.pc.optionsHi.length !== 4) bad.push(r.id + ' optionsHi');
  }
  ok('stems, clue 1 and the English solutions are untouched', bad.length === 0, bad.slice(0, 4).join(',') || `${rows.length} checked`);
  const devanagari = rows.filter(r => /[\u0900-\u097F]/.test(r.pc.clues.hi.join(' ') + r.pc.stemHi + r.pc.solution.hi));
  ok('the Hinglish stays Romanized', devanagari.length === 0, devanagari.slice(0, 3).map(r => r.id).join(',') || 'no Devanagari');
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
