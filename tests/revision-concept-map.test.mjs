/* Batch AG: the reviewed question -> concept mapping.
 * node tests/revision-concept-map.test.mjs */
import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const html = fs.readFileSync(path.join(ROOT, 'preview-revision.html'), 'utf8');
const DATA = JSON.parse(html.match(/<script id="pv-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };

const questions = DATA.packs.flatMap(p => p.questions.map(q => ({ ...q, packId: p.id })));
const conceptById = {};
for (const [pid, list] of Object.entries(DATA.concepts)) for (const c of list) conceptById[c.id] = { ...c, packId: pid };

/* (a) every question has at least one concept, or the explicit label */
{
  const unmapped = questions.filter(q => !q.concepts || !q.concepts.length);
  ok('(a) every question carries at least one concept id',
     unmapped.length === 0,
     unmapped.length ? `${unmapped.length} unmapped: ` + unmapped.slice(0, 3).map(q => q.id).join(',') : `${questions.length} questions mapped`);
  ok('(a) no question carries the placeholder "no matching concept yet"',
     !questions.some(q => (q.concepts || []).includes('none')), '');
  ok('(a) every mapped concept id exists in the ledger',
     questions.every(q => q.concepts.every(c => !!conceptById[c])),
     questions.flatMap(q => q.concepts.filter(c => !conceptById[c])).slice(0, 3).join(',') || 'all ids resolve');
  ok('(a) a question maps to 1 to 3 concepts',
     questions.every(q => q.concepts.length >= 1 && q.concepts.length <= 3),
     `max ${Math.max(...questions.map(q => q.concepts.length))}`);
}

/* (b) no fallback: the mapping is the reviewed table, not the pack's first concept */
{
  /* the old bug mapped 64 questions to their pack's first concept whatever the stem said.
     Here every mapped question must actually carry the concept's own words. */
  const unexplained = [];
  for (const q of questions) {
    for (const cid of q.concepts) {
      const c = conceptById[cid];
      const words = [c.label.toLowerCase(), ...(c.words || []).map(w => String(w).toLowerCase())];
      const text = (q.stem + ' ' + q.solution).toLowerCase();
      if (!words.some(w => w && text.includes(w))) unexplained.push(`${q.id} -> ${cid}`);
    }
  }
  ok('(b) every mapped question carries its concept’s own words in its stem or solution',
     unexplained.length === 0,
     unexplained.slice(0, 4).join(',') || 'all mappings explained by the text');
  const perPack = {};
  for (const q of questions) perPack[q.packId] = (perPack[q.packId] || new Set()).add(q.concepts[0]);
  ok('(b) each pack spreads its questions over many concepts',
     Object.values(perPack).every(s => s.size >= 3),
     Object.entries(perPack).map(([k, v]) => `${k}:${v.size}`).join(' '));
  const table = fs.readFileSync(path.join(ROOT, 'preview', 'qmap.py'), 'utf8');
  const inTable = [...table.matchAll(/"([a-z]+-q\d+)": \[([^\]]+)\]/g)].map(m => [m[1], m[2].replace(/["\s]/g, '').split(',').filter(Boolean)]);
  const mismatched = questions.filter(q => {
    const row = inTable.find(r => r[0] === q.id);
    return !row || JSON.stringify(row[1]) !== JSON.stringify(q.concepts);
  });
  ok('(b) the shipped mapping is exactly the reviewed table', mismatched.length === 0,
     `${inTable.length} rows in the table, ${mismatched.length} differ`);
}

/* (c) relevance: label or a curated word in the stem or solution, for at least 80 percent */
{
  const below = [], reviewed = [];
  for (const c of Object.values(conceptById)) {
    const mapped = questions.filter(q => q.concepts.includes(c.id));
    if (!mapped.length) continue;
    const words = [c.label.toLowerCase(), ...(c.words || []).map(w => String(w).toLowerCase())];
    const misses = mapped.filter(q => {
      const text = (q.stem + ' ' + q.solution).toLowerCase();
      return !words.some(w => w && text.includes(w));
    });
    const pct = 100 * (mapped.length - misses.length) / mapped.length;
    if (pct < 80) below.push(`${c.id} ${c.label} ${Math.round(pct)}% (${misses.map(q => q.id).join(',')})`);
    if (misses.length) reviewed.push(`${c.id} ${c.label}: ${misses.map(q => q.id).join(',')}`);
  }
  ok('(c) every concept reaches 80 percent relevance or better', below.length === 0,
     below.length ? below.slice(0, 4).join(' | ') : `${Object.values(conceptById).filter(c => questions.some(q => q.concepts.includes(c.id))).length} concepts checked`);
  if (reviewed.length) console.log('     for human review (below 100 percent): ' + reviewed.slice(0, 8).join(' | '));
}

/* (d) a teach card never states the answer of a mapped question */
{
  const leaks = [];
  for (const q of questions) {
    for (const cid of q.concepts) {
      const c = conceptById[cid];
      const ans = q.options[q.answer];
      if (!c || !ans || ans.length <= 2) continue;
      for (const f of ['ideaEn', 'exampleEn', 'ideaHi', 'exampleHi']) {
        if (!c[f]) continue;
        const esc = ans.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp('(^|[^\\w./])' + esc + '($|[^\\w/²³¹⁰°])').test(c[f])) leaks.push(`${q.id} ${cid} ${f} "${ans}"`);
      }
    }
  }
  ok('(d) no teach card states the answer of any question mapped to it', leaks.length === 0,
     leaks.slice(0, 3).join(' | ') || 'all cards clean');
}

/* (e) coverage is recomputed from this table only, and the wording holds */
{
  const recomputed = {};
  for (const q of questions) for (const c of q.concepts) recomputed[c] = (recomputed[c] || 0) + 1;
  const wrong = Object.values(conceptById).filter(c => {
    const n = recomputed[c.id] || 0;
    const want = n === 0 ? 'NOT COVERED' : n === 1 ? 'THIN' : 'COVERED';
    return c.status !== want || c.questions !== n;
  });
  ok('(e) COVERED / THIN / NOT COVERED come from the new table only', wrong.length === 0,
     wrong.slice(0, 3).map(c => `${c.id}:${c.questions}/${c.status}`).join(',') || `${Object.keys(recomputed).length} concepts have questions`);
  ok('(e) the ledger keeps the topics with no questions',
     Object.values(conceptById).filter(c => c.status === 'NOT COVERED').length > 0,
     `${Object.values(conceptById).filter(c => c.status === 'NOT COVERED').length} not covered, ${Object.values(conceptById).filter(c => c.status === 'THIN').length} thin`);
  ok('(e) the progress wording and the no-mastery rule still hold',
     /Syllabus-topic progress:/.test(html) && /topics with a fresh unhinted check/.test(html) &&
     !/(chapter\s+is\s+complete|fully\s+mastered)/i.test(html.replace(/not mastery|not completion|still not mastery/gi, '')), '');
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
