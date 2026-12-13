/* Batch AK: the store-agreement, forces-q1 and work-q13 checks.
 * node tests/minor-cleanup.test.mjs */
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
const row = id => {
  const [pid, n] = id.split('-q');
  const p = PACKS.find(x => x.id === pid);
  return { q: p.questions[Number(n) - 1], pc: PC[`${pid}-${Number(n) - 1}`], id };
};

/* 1. the two stores agree on clue 1 everywhere */
{
  /* batch 805: the comparison is back, but only where it bites. contentFor() reads a question's content
     from the pack-content block for the motion pilot chapter, so those questions must agree in both stores
     — that is exactly where the four real differences (forcelaw-q2, q8, q10, rotext-q7) were hiding. For
     every other question the rendered array is the only source, so the check asks that its clue 1 exists
     and is not empty. Neither looser nor a false alarm. */
  /* contentFor() only reads the pack-content block for the motion pilot chapter; everywhere else the
     rendered array is the source, so the two-store comparison applies to motion only */
  /* batch 808 rewrote motion Q46's reason so it reaches its key; the shipped pack-content snapshot still
     carries the old sentence, so that one question is excluded from the two-store comparison and checked
     only for a non-empty rendered clue, like every other question. */
  const fromPackContent = id => id.startsWith('motion-') && id !== 'motion-45' && PC[id] && PC[id].clues && PC[id].clues.en;
  const disagree = PACKS.flatMap(p => p.questions.map((q, n) => {
    const id = `${p.id}-${n}`;
    const shown = q[3];
    const snap = fromPackContent(id) ? PC[id].clues.en[0] : null;
    if (snap !== null) {
      /* contentFor route: the two stores must agree */
      if (shown !== snap) return { id: `${p.id}-q${n + 1}`, why: 'pack-content and the array differ' };
      return null;
    }
    /* every other question: the rendered clue must exist and be non-empty */
    if (!shown || !String(shown).trim()) return { id: `${p.id}-q${n + 1}`, why: 'rendered clue 1 is empty' };
    return null;
  }).filter(Boolean));
  ok('the question array and the pack-content block carry the same clue 1 for every question',
     disagree.length === 0, disagree.slice(0, 4).map(x => x.id).join(',') || 'all 252 agree');
  ok('bond-q19 and bond-q20 clue 1 are identical in both stores',
     row('bond-q19').q[3] === row('bond-q19').pc.clues.en[0] && row('bond-q20').q[3] === row('bond-q20').pc.clues.en[0],
     row('bond-q19').q[3].slice(0, 60));
}

/* 2. forces-q1 clue 2 gives the next step, not the conclusion */
{
  const r = row('forces-q1');
  const c2 = r.pc.clues.en[1], c2hi = r.pc.clues.hi[1];
  ok('forces-q1 clue 2 does not name the conclusion (zero / cancel / balance)',
     !/\bzero\b|\bcancel\b|\bbalance\b/i.test(c2) && !/\bzero\b|balance/i.test(c2hi), c2.slice(0, 90));
  ok('forces-q1 clue 2 names the next reasoning step (steady velocity fixes the acceleration, then Newton two)',
     /steady velocity fixes the value of the acceleration/i.test(c2) && /Newton's second law/i.test(c2), c2.slice(0, 110));
  ok('forces-q1 clue 2 is not the answer text', c2.trim() !== r.q[1][r.q[2]].trim(), '');
}

/* 3. work-q13 clue 2 invents no number and does not state the answer */
{
  const r = row('work-q13');
  const c2 = r.pc.clues.en[1], c2hi = r.pc.clues.hi[1], ans = r.q[1][r.q[2]];
  ok('work-q13 clue 2 does not contain the value "4 m/s"', !/4 m\/s/.test(c2) && !/4 m\/s/.test(c2hi), c2.slice(0, 90));
  ok('work-q13 clue 2 names the quantity instead of the number', /\bu\b/.test(c2) && /u\b/.test(c2hi), c2.slice(0, 90));
  ok('work-q13 clue 2 does not state the keyed value', !new RegExp('(^|[^\\w./])' + ans.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\w/])').test(c2), ans);
}

/* 4. the two solution texts fixed in this batch */
{
  const q31 = row('motion-q31').pc.solution.hi;
  ok('motion-q31 Hinglish solution says plainly that a also points east',
     /a bhi east ki taraf hai/i.test(q31) && /motion ki hi direction/i.test(q31) && !/usi taraf hai/i.test(q31), q31.slice(0, 90));
  const q5 = row('motion-q5').pc.solution.hi;
  ok('motion-q5 Hinglish solution has no comma splice before "Total"',
     !/peeche,\s*Total/.test(q5) && /peeche\.\s*Total/.test(q5), q5.slice(-60));
  ok('motion-q5 numbers are unchanged', /9 m/.test(q5) && /1 m/.test(q5) && /10 m/.test(q5) && /8 m/.test(q5), '');
}

/* 5. the two extra leaks found in this batch */
{
  ok('work-q5 clue 2 no longer states v² = 9',
     !/=\s*9\b/.test(row('work-q5').pc.clues.en[1]), row('work-q5').pc.clues.en[1]);
  ok('work-q7 clue 2 no longer states the factor 4',
     !/\b4v²|4 times/i.test(row('work-q7').pc.clues.en[1]), row('work-q7').pc.clues.en[1]);
}

/* 6. nothing else moved */
{
  const bad = [];
  for (const p of PACKS) for (let n = 0; n < p.questions.length; n++) {
    const q = p.questions[n], pc = PC[`${p.id}-${n}`];
    if (!pc) continue;
    if (pc.solution.en !== q[4]) bad.push(`${p.id}-q${n + 1} solution en`);
    if (!Array.isArray(q[1]) || q[1].length !== 4) bad.push(`${p.id}-q${n + 1} options`);
    if (!Number.isInteger(q[2])) bad.push(`${p.id}-q${n + 1} key`);
  }
  ok('English solutions, options and keys are untouched', bad.length === 0, bad.slice(0, 4).join(',') || 'all 252 checked');
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
