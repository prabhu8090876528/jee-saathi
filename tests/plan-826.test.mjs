/* BATCH 826, made truthful in BATCH 828 — the Class 11 gap plan is checked against the real content.

   827's suite only asked that the named section exists somewhere in the pack, so a COVERED row pointing at
   the wrong section still passed. It now reads the section INDEX from the plan and checks that index's
   title and body, so a wrong mapping fails.

   For every COVERED row:
     - the index is valid for that pack
     - the title written in the plan equals the real title at that index
     - at least one keyword of the subtopic appears in that section's title or body
   For every MISSING row:
     - the plan lists at least two search terms
     - none of those terms appears in ANY section title or body of the pack — the test searches itself and
       does not trust the plan

   node tests/plan-826.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import path from 'path';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';

let pass = 0, fail = 0;
const check = (ok, label, detail) => {
  if (ok) { pass++; console.log('PASS  ' + label); }
  else { fail++; console.log('FAIL  ' + label + (detail ? ' :: ' + detail : '')); }
};

const planPath = path.join(ROOT, 'PLAN-class11-gaps.md');
check(fs.existsSync(planPath), 'the plan file exists');
const plan = fs.existsSync(planPath) ? fs.readFileSync(planPath, 'utf8') : '';

const html = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');
const start = html.indexOf('const PACKS = ') + 'const PACKS = '.length;
const packs = JSON.parse((() => {
  let d = 0, inS = false, es = false;
  for (let k = start; k < html.length; k++) {
    const c = html[k];
    if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; }
    if (c === '"') { inS = true; continue; }
    if (c === '[') d++; else if (c === ']') { d--; if (d === 0) return html.slice(start, k + 1); }
  }
  throw new Error('PACKS not parsed');
})());

const CHAPTERS = [
  { id: 'mat-11-10', pack: 'straightline' },
  { id: 'mat-11-13', pack: 'limits' },
  { id: 'mat-11-15', pack: 'probability' }
];

/* keywords per subtopic — what a section teaching it would have to mention */
const KEYWORDS = {
  'Cartesian system of rectangular coordinates in a plane': ['cartesian'],
  'Distance formula': ['distance'],
  'Section formula and the midpoint': ['section formula'],
  'Slope and the point-slope, two-point and intercept forms': ['slope'],
  'Intersection of two lines and the condition for concurrence': ['intersection'],
  'Locus and its equation': ['locus'],
  'Centroid, orthocentre and circumcentre of a triangle': ['centroid', 'orthocentre', 'circumcentre'],
  'Angle between two lines': ['angle between'],
  'Distance of a point from a line': ['distance of a point'],
  'General form of the equation of a line': ['general form'],
  'Normal form of the equation of a line': ['normal form'],
  'Family of lines through the point of intersection of two lines': ['family'],
  'Idea of a limit and its standard forms': ['limit'],
  'Indeterminate forms and how to resolve them': ['indeterminate'],
  'Limits at infinity and the exponential': ['infinity'],
  'Derivative as a limit': ['derivative as a limit'],
  'Standard derivatives (xⁿ, sin, cos, tan, eˣ, ln x)': ['standard derivatives'],
  'Sum, difference and constant multiple rules': ['constant multiple'],
  'Product rule': ['product rule'],
  'Quotient rule': ['quotient rule'],
  'Derivatives of order two and d²y/dx²': ['order two'],
  'Rate of change of quantities and related rates': ['rate of change'],
  'Derivative of an inverse function': ['inverse function'],
  'Derivative of an implicit function': ['implicit'],
  'Graphs of simple functions': ['graph'],
  'Idea of probability and the classical definition': ['equally likely', 'classical'],
  'Conditional probability and the multiplication rule': ['conditional'],
  'Total probability rule': ['total probability', 'conditional'],
  "Baye's theorem with prior, likelihood and posterior": ['baye'],
  'Random variable and its discrete probability distribution': ['random variable'],
  'Probabilities sum to 1': ['probability distribution', 'random variable'],
  'Mean E(X) = Σ x P(x)': ['mean'],
  'Variance of a random variable': ['variance'],
  'Bernoulli trials with the binomial distribution': ['bernoulli', 'binomial']
};

/* words too generic to prove a mapping on their own */
const GENERIC = new Set(['conditional', 'probability', 'limit', 'limits', 'mean', 'slope', 'distance',
  'section', 'form', 'forms', 'line', 'lines', 'derivative', 'derivatives', 'graph', 'rule', 'random']);
/* single words that are distinctive enough on their own */
const DISTINCTIVE = new Set(['implicit', 'indeterminate', 'bernoulli', 'binomial', 'variance', 'locus',
  'centroid', 'intersection', 'infinity']);

const COVERED = /^\|\s*\d+\s*\|\s*([^|]+?)\s*\|\s*COVERED\s*\|\s*(\d+)\s*\|\s*([^|]+?)\s*\|\s*([^|]*?)\s*\|$/;
const MISSING = /^\|\s*\d+\s*\|\s*([^|]+?)\s*\|\s*MISSING\s*\|\s*searched:\s*([^|]+?)\s*\|\s*([^|]*?)\s*\|$/;

/* the plan's own section of the file for a chapter */
function chapterBlock(id) {
  const at = plan.indexOf(id);
  if (at < 0) return '';
  const next = plan.indexOf('## ', at);
  return plan.slice(at, next < 0 ? plan.length : next);
}

const missingIds = CHAPTERS.filter(c => plan.indexOf(c.id) === -1);
check(missingIds.length === 0, 'the plan names all three partial chapter ids', missingIds.map(c => c.id).join(', '));

/* ---- the check, reusable so a fake plan can exercise it ---- */
function auditPlan(text, packList) {
  const bad = [];
  for (const c of CHAPTERS) {
    const pack = packList.find(p => p.id === c.pack);
    const secs = (pack && pack.sections) || [];
    const at = text.indexOf(c.id);
    const next = at < 0 ? -1 : text.indexOf('## ', at);
    const block = at < 0 ? '' : text.slice(at, next < 0 ? text.length : next);
    for (const line of block.split('\n')) {
      const t = line.trim();
      let m = COVERED.exec(t);
      if (m) {
        const sub = m[1].trim(), idx = Number(m[2]), title = m[3].trim();
        if (!(idx >= 0 && idx < secs.length)) { bad.push(c.id + ' "' + sub + '": index ' + idx + ' out of range'); continue; }
        const real = String(secs[idx][0] || '').trim();
        if (real.toLowerCase() !== title.toLowerCase()) {
          bad.push(c.id + ' "' + sub + '": index ' + idx + ' is "' + real + '" but the plan says "' + title + '"');
          continue;
        }
        const blob = (String(secs[idx][0] || '') + ' ' + String(secs[idx][1] || '')).toLowerCase();
        /* batch 829: the evidence phrase written in the plan is what gets checked, and it must be literally
           present in the cited section. A generic single word ("conditional", "probability", "limit") can no
           longer carry a row: the phrase needs two or more words, or one distinctive term. */
        const evidence = String(m[4] || '').replace(/^["']|["']$/g, '').trim().toLowerCase();
        if (!evidence) { bad.push(c.id + ' "' + sub + '": no evidence phrase'); continue; }
        if (GENERIC.has(evidence)) {
          bad.push(c.id + ' "' + sub + '": evidence "' + evidence + '" is a generic word, not a distinctive phrase');
          continue;
        }
        if (evidence.split(/\s+/).filter(Boolean).length < 2 && !DISTINCTIVE.has(evidence)) {
          bad.push(c.id + ' "' + sub + '": evidence "' + evidence + '" is a single generic word');
          continue;
        }
        if (blob.indexOf(evidence) === -1) {
          bad.push(c.id + ' "' + sub + '": section ' + idx + ' never contains the evidence "' + evidence + '"');
          continue;
        }
        const kw = KEYWORDS[sub] || [];
        if (!kw.length) { bad.push(c.id + ' "' + sub + '": no keywords defined for this subtopic'); continue; }
        if (!kw.some(k => blob.indexOf(k) !== -1)) {
          bad.push(c.id + ' "' + sub + '": section ' + idx + ' never mentions ' + kw.join(' / '));
        }
        continue;
      }
      m = MISSING.exec(t);
      if (m) {
        const sub = m[1].trim();
        const terms = m[2].split(',').map(x => x.trim()).filter(Boolean);
        if (terms.length < 2) { bad.push(c.id + ' "' + sub + '": fewer than two search terms'); continue; }
        const all = secs.map(s => (String(s[0] || '') + ' ' + String(s[1] || '')).toLowerCase()).join(' ');
        const hit = terms.filter(term => all.indexOf(term.toLowerCase()) !== -1);
        if (hit.length) bad.push(c.id + ' "' + sub + '": marked MISSING but the pack mentions "' + hit[0] + '"');
      }
    }
  }
  return bad;
}

/* ---- the real plan ---- */
const problems = auditPlan(plan, packs);
check(problems.length === 0, 'every COVERED row points at the right section and every MISSING row is really missing',
  problems.slice(0, 6).join(' | '));

/* ---- per chapter shape ---- */
for (const c of CHAPTERS) {
  const block = chapterBlock(c.id);
  const rows = block.split('\n').map(l => l.trim()).filter(l => COVERED.test(l) || MISSING.test(l));
  check(rows.length >= 3, c.id + ': at least three subtopics', rows.length + ' rows');
  const covered = rows.filter(l => / COVERED /.test(l)).length;
  const missing = rows.filter(l => / MISSING /.test(l)).length;
  console.log('      ' + c.id + ': ' + rows.length + ' subtopics (' + covered + ' covered, ' + missing + ' missing)');
}

/* ---- the totals row must add up from the plan's own rows ---- */
const totalsLine = /\|\s*\*\*total\*\*\s*\|\s*\*\*(\d+)\*\*\s*\|\s*\*\*(\d+)\*\*\s*\|\s*\*\*(\d+)\*\*\s*\|\s*\*\*(\d+)\*\*\s*\|\s*\*\*(\d+)\*\*\s*\|\s*\*\*(\d+)\*\*\s*\|\s*\*\*(\d+)\*\*\s*\|/.exec(plan);
check(!!totalsLine, 'the plan carries a totals row with sections, subtopics, covered, missing, new sections, cards and questions');
if (totalsLine) {
  const nums = totalsLine.slice(1).map(Number);
  const [secs, subs, cov, miss, newSecs, cards, qs] = nums;
  check(cov + miss === subs, 'the totals row adds up (covered + missing = subtopics)', cov + ' + ' + miss + ' vs ' + subs);
  check(subs > 0 && newSecs > 0 && cards > 0 && qs > 0, 'the totals row has a non-zero count in every column');
  console.log('      plan totals: ' + secs + ' sections today, ' + subs + ' subtopics, ' + miss +
    ' missing -> ' + newSecs + ' new sections, ' + cards + ' cards, ' + qs + ' questions');
}

check(/Koi content edit nahi kiya/.test(plan), 'the plan states that no content was edited');

/* ---- the suite must bite: a fake plan with a wrong index fails ---- */
const fakePlan = [
  '## mat-11-10',
  '| 1 | Angle between two lines | COVERED | 7 | Lines through the origin and the axes | "angle between" |',
  '## mat-11-13',
  '## mat-11-15'
].join('\n');
const fakeBad = auditPlan(fakePlan, packs);
check(fakeBad.length >= 1 && /section 7 never|index 7 is/.test(fakeBad[0]),
  'the check bites: a COVERED row on the wrong section fails', JSON.stringify(fakeBad.slice(0, 2)));

const fakeMissing = [
  '## mat-11-10',
  '| 1 | Angle between two lines | MISSING | searched: angle between, two lines | nothing |',
  '## mat-11-13',
  '## mat-11-15'
].join('\n');
check(auditPlan(fakeMissing, packs).length >= 1,
  'the check bites: a subtopic marked MISSING that the pack really teaches fails');

const fakeGeneric = [
  '## mat-11-10',
  '| 1 | Angle between two lines | COVERED | 4 | Angle between two lines | "line" |',
  '## mat-11-13',
  '## mat-11-15'
].join('\n');
check(auditPlan(fakeGeneric, packs).length >= 1 && /generic word/.test(auditPlan(fakeGeneric, packs)[0]),
  'the check bites: a row whose evidence is a generic word fails', JSON.stringify(auditPlan(fakeGeneric, packs).slice(0, 2)));

const fakeGood = [
  '## mat-11-10',
  '| 1 | Angle between two lines | COVERED | 4 | Angle between two lines | "angle between" |',
  '## mat-11-13',
  '## mat-11-15'
].join('\n');
check(auditPlan(fakeGood, packs).length === 0,
  'the check passes a COVERED row on the right index', JSON.stringify(auditPlan(fakeGood, packs)));

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
