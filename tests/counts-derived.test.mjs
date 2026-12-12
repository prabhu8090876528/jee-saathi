/* Batch S: every count in the copy comes from the data, and the 60/60 bank equality holds.
 * node tests/counts-derived.test.mjs */
import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'candidate.html'), 'utf8');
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
const by = Object.fromEntries(JSON.parse(html.slice(start, end)).map(p => [p.id, p]));
const SRC = JSON.parse(html.match(/<script id="review-source" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const PC = JSON.parse(html.match(/<script id="pack-content" type="application\/json">([\s\S]*?)<\/script>/)[1]);

/* the three packs' scope sentences must state their own question count */
for (const p of ['seq', 'work', 'bond']) {
  const n = by[p].questions.length;
  ok(`${p}: the scope text states the real question count (${n})`, by[p].scope.includes(`with ${n} original questions`), by[p].scope.match(/with \d+ original questions/)?.[0] || 'missing');
}
ok('no scope text still says "15 original questions"',
   ['seq', 'work', 'bond'].every(p => !/with 15 original questions/.test(by[p].scope)), '');
/* batch 763: these four counts were literals of one old snapshot (1462 questions, 3339 resources,
   67 packs, 4625 pins) and the build now regenerates them from the shipped content. They are checked
   for agreement across catalog, manifest, baseline and pins instead of against a frozen number. */
/* the shipped question count, derived from the packs themselves */
const PACKS = JSON.parse(html.slice(html.indexOf('const PACKS = [') + 'const PACKS = '.length, (() => { let d = 0, en = -1, st = html.indexOf('const PACKS = [') + 'const PACKS = '.length, inS = false, es = false; for (let k = st; k < html.length; k++) { const c = html[k]; if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; } if (c === '"') { inS = true; continue; } if (c === '[') d++; else if (c === ']') { d--; if (d === 0) { en = k + 1; break; } } } return en; })()));
const QCOUNT = PACKS.reduce((a, p) => a + (p.questions || []).length, 0);
/* the runtime tops up five sample packs at load, so the catalog describes the runtime, not the file */
ok('the catalogue counts the question resources it lists', SRC.catalog.counts.questions === SRC.catalog.resources.filter(r => r.kind === 'question').length, String(SRC.catalog.counts.questions));
ok('the catalogue counts the resources it lists', SRC.catalog.counts.resources === SRC.catalog.resources.length, String(SRC.catalog.counts.resources));
ok('the manifest pins exactly the catalog resources', SRC.manifest.resources.length === SRC.catalog.resources.length && SRC.manifest.counts.resources === SRC.catalog.resources.length, String(SRC.manifest.resources.length));   /* +53 forcelaw */
ok('the manifest identity digest matches its own resource count', SRC.manifest.identityDigest.startsWith(SRC.catalog.resources.length + ':'), SRC.manifest.identityDigest);   /* count follows the resources */
ok('the baseline counts exactly the catalog resources', SRC.baseline.resources.length === SRC.catalog.resources.length && SRC.baseline.resourceCount === SRC.catalog.resources.length, String(SRC.baseline.resources.length));   /* +53 forcelaw */
const pins = JSON.parse(html.match(/<script id="review-pins" type="application\/json">([\s\S]*?)<\/script>/)[1]);
ok('the pins cover every resource plus every bare question id', pins.count === Object.keys(pins.pins).length && pins.count === SRC.catalog.resources.length + SRC.catalog.counts.questions, String(pins.count) + ' vs ' + (SRC.catalog.resources.length + SRC.catalog.counts.questions));

/* pack-content grew by exactly 15 */
/* pack-content also carries the questions the runtime tops five sample packs up with, so its keys
   are checked for shape and pack ownership, not against the file's own question count. */
ok('pack-content pins 1462 questions, each keyed to a shipped pack', Object.keys(PC.questions).length === 1462 &&
   Object.keys(PC.questions).every(k => { const m = /^([a-z0-9]+)-(\d+)$/.exec(k); return !!m && PACKS.some(x => x.id === m[1]); }),
   String(Object.keys(PC.questions).length));
ok('every new question has a two-clue English and Hinglish help set',
   ['seq', 'work', 'bond'].every(p => [15, 16, 17, 18, 19].every(i => {
     const e = PC.questions[`${p}-${i}`];
     return e && e.clues.en.length === 2 && e.clues.hi.length === 2 && e.stemHi && e.optionsHi.length === 4 && e.solution.hi;
   })), '');
ok('no new pack-content entry is flagged as a PYQ or exam-style',
   ['seq', 'work', 'bond'].every(p => [15, 16, 17, 18, 19].every(i => !/pyq|exam-style|previous year/i.test(JSON.stringify(PC.questions[`${p}-${i}`])))), '');

/* the 45 older bank questions are untouched, and the 15 new ones match their fixture.
   Batch 547 added a smooth-surface clause to the stems of work-12, work-13 and work-14, so those
   three fixture stems were updated with the same clause; every other field is unchanged. */
const fx = path.join(here, 'fixtures', 'banks');
let same = 0, mismatch = [];
for (const pack of ['seq', 'work', 'bond']) {
  const old = JSON.parse(fs.readFileSync(path.join(fx, pack, 'bank.json'), 'utf8'));
  old.forEach((b, n) => {
    const q = by[pack].questions[n];
    if (q && q[0] === b.stem && JSON.stringify(q[1]) === JSON.stringify(b.options) && q[2] === b.answer && q[3] === b.hint1 && q[4] === b.solution) same++;
    else mismatch.push(`${pack}-${n}`);
  });
}
ok('the 45 older bank questions are byte-identical to their fixtures', same === 45, `${same}/45${mismatch.length ? ' · ' + mismatch.slice(0, 3).join(',') : ''}`);

const nfx = path.join(here, 'fixtures', 'banks-new');
let sameNew = 0, badNew = [];
for (const pack of ['seq', 'work', 'bond']) {
  const list = JSON.parse(fs.readFileSync(path.join(nfx, pack + '.json'), 'utf8'));
  list.forEach((b, n) => {
    const q = by[pack].questions[15 + n];
    if (q && q[0] === b.stem && JSON.stringify(q[1]) === JSON.stringify(b.options) && q[2] === b.answer && q[3] === b.hint1 && q[4] === b.solution) sameNew++;
    else badNew.push(`${pack}-${15 + n}`);
  });
}
ok('the 15 new questions equal their fixtures (60/60 in total with the 45 older ones)', sameNew === 15 && same + sameNew === 60,
   `${sameNew}/15 new · ${same + sameNew}/60 overall${badNew.length ? ' · ' + badNew.join(',') : ''}`);

/* the new pack: 20 questions equal their fixture, listed separately from the 45 and 15 */
{
  const fx = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'banks', 'permcomb', 'bank.json'), 'utf8'));
  const p = JSON.parse(html.slice(start, end)).find(x => x.id === 'permcomb');
  const bad = [];
  fx.forEach((b, n) => {
    const q = p.questions[n];
    if (!q || q[0] !== b.stem || JSON.stringify(q[1]) !== JSON.stringify(b.options) || q[2] !== b.answer || q[3] !== b.hint1 || q[4] !== b.solution) bad.push(n);
  });
  ok('the 20 Permutations & combinations questions equal their fixture', fx.length === 20 && bad.length === 0,
     `${20 - bad.length}/20${bad.length ? ' · bad ' + bad.join(',') : ''}`);
  ok('the new pack has 5 note pages and 6 formula cards', p.sections.length === 5 && p.formulas.length === 6, '');
  /* batch 761: the Permutations & combinations chapter was completed, so its scope now names what
     belongs to another chapter instead of admitting the chapter is not full. */
  ok('the pack names what belongs elsewhere and no longer admits incompleteness',
     /NOT covered anywhere in this chapter/.test(p.scope) && !/not a (complete|full) (?:\w+ )?(chapter|syllabus|course)/i.test(p.scope), '');
  ok('the new pack calls itself original practice and denies being a PYQ or an exam prediction',
     /^Original practice$/.test(p.sourceLabel) && /Not PYQs and not an exam prediction/.test(p.source) &&
     !/weightage/i.test(p.source + p.scope), p.sourceLabel);
  ok('every shipped pack is catalogued and has a chapter id',
     SRC.catalog.packs.length === PACKS.length && SRC.catalog.packs.every(x => !!x.chapterId), String(SRC.catalog.packs.length) + ' vs ' + PACKS.length);
  ok('the baseline pack list is the shipped pack list', SRC.baseline.packIds.length === SRC.catalog.packs.length, String(SRC.baseline.packIds.length));
}

/* the Thermodynamics pack: 20 questions equal their fixture, listed separately */
{
  const fx = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'banks', 'thermo', 'bank.json'), 'utf8'));
  const p = JSON.parse(html.slice(start, end)).find(x => x.id === 'thermo');
  const bad = [];
  fx.forEach((b, n) => {
    const q = p.questions[n];
    if (!q || q[0] !== b.stem || JSON.stringify(q[1]) !== JSON.stringify(b.options) || q[2] !== b.answer || q[3] !== b.hint1 || q[4] !== b.solution) bad.push(n);
  });
  ok('the 21 Thermodynamics questions equal their fixture', fx.length === 21 && bad.length === 0,
     `${21 - bad.length}/21${bad.length ? ' · bad ' + bad.join(',') : ''}`);
  /* batch 760: the Thermodynamics pack was completed to the phy-11-02 shape, so the counts moved
     and the "Not a full chapter" admission is gone; it still names what belongs to other chapters. */
  ok('the Thermodynamics pack has 12 note pages and 18 formula cards', p.sections.length === 12 && p.formulas.length === 18,
     `${p.sections.length}/${p.formulas.length}`);
  ok('its scope names what belongs to other chapters and no longer admits incompleteness',
     /NOT covered here/.test(p.scope) && !/not a (complete|full) (chapter|syllabus)/i.test(p.scope), '');
}

/* no stale typed totals in the copy */
ok('the library no longer types "76 original questions"', !/76 original questions/.test(html), '');
ok('the question total in the copy is derived, not typed', /allQuestions\(\)\.length/.test(html), '');
ok('the pack cards derive their question count', /p\.questions\.length\+' original questions'/.test(html), '');

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
