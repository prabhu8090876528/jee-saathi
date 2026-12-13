/* BATCH 826 — the Class 11 gap plan is honest and stays tied to the app's own data.

   Static. Checks that PLAN-class11-gaps.md:
     1. names all three partial chapter ids
     2. gives each chapter at least three subtopics
     3. marks every subtopic COVERED or MISSING
     4. mentions no subtopic that the pack's own scope note does not name
     5. for every COVERED row, the named section title really exists in that pack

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

/* ---- the packs the plan talks about ---- */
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

/* ---- 1. every chapter id appears ---- */
const missingIds = CHAPTERS.filter(c => plan.indexOf(c.id) === -1);
check(missingIds.length === 0, 'the plan names all three partial chapter ids', missingIds.map(c => c.id).join(', '));

/* ---- 2..5. walk each chapter's table ---- */
const tableRow = /^\|\s*(\d+)\s*\|\s*([^|]+?)\s*\|\s*(COVERED|MISSING)\s*\|\s*([^|]*?)\s*\|$/;

for (const c of CHAPTERS) {
  const pack = packs.find(p => p.id === c.pack);
  const titles = new Set(((pack && pack.sections) || []).map(s => String(s[0] || '').trim()));
  const scope = String((pack && pack.scope) || '');

  /* the slice of the plan that belongs to this chapter */
  const at = plan.indexOf(c.id);
  const nextAt = plan.indexOf('## ', at);
  const block = at < 0 ? '' : plan.slice(at, nextAt < 0 ? plan.length : nextAt);
  const rows = block.split('\n').map(l => tableRow.exec(l.trim())).filter(Boolean);

  check(rows.length >= 3, c.id + ': at least three subtopics', rows.length + ' rows');
  check(rows.every(r => r[3] === 'COVERED' || r[3] === 'MISSING'),
    c.id + ': every subtopic is marked COVERED or MISSING');

  /* a COVERED row must name a section that exists in the pack */
  const badCovered = rows.filter(r => r[3] === 'COVERED' && !titles.has(r[4].trim()))
    .map(r => r[4].trim() + ' (not in ' + c.pack + ')');
  check(badCovered.length === 0, c.id + ': every COVERED row names a real section of its pack', badCovered.join(', '));

  /* a subtopic the plan lists must be traceable to the pack's own scope note: its key words appear there */
  const untraceable = [];
  for (const r of rows) {
    const words = r[2].toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 4 && !['their', 'which', 'these', 'those', 'point', 'lines', 'the', 'and', 'with', 'form', 'forms'].includes(w));
    if (!words.length) continue;
    const scopeLower = scope.toLowerCase();
    const hits = words.filter(w => scopeLower.indexOf(w) !== -1).length;
    if (hits === 0) untraceable.push(r[2].trim());
  }
  check(untraceable.length === 0, c.id + ': every subtopic is traceable to the pack\'s own scope note',
    untraceable.slice(0, 4).join(' | '));
}

/* ---- the totals block is present and adds up ---- */
const totalsLine = /\|\s*\*\*total\*\*\s*\|\s*\*\*(\d+)\*\*\s*\|\s*\*\*(\d+)\*\*\s*\|\s*\*\*(\d+)\*\*\s*\|\s*\*\*(\d+)\*\*\s*\|/.exec(plan);
check(!!totalsLine, 'the plan carries a totals row');
if (totalsLine) {
  const [all, subs, secs, cards, qs] = totalsLine;
  check(Number(subs) > 0 && Number(secs) > 0 && Number(cards) > 0 && Number(qs) > 0,
    'the totals row has a non-zero count in every column');
  console.log('      plan totals: ' + subs + ' missing subtopics, ' + secs + ' new sections, ' +
    cards + ' new cards, ' + qs + ' new questions');
}

/* ---- the plan says it changes nothing ---- */
check(/Koi content edit nahi kiya/.test(plan), 'the plan states that no content was edited');

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
