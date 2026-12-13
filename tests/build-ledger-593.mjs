/* Batch 593 — the coverage ledger, derived from the shipped data files at build time.
   Nothing here is typed by hand: every number comes from candidate.html and pyq/pyq2026.json. */
import fs from 'fs'; import path from 'path';
const ROOT = process.argv[2] || '/scratch/work/led';
const OUT = process.argv[3] || path.join(ROOT, 'coverage-ledger.json');
const h = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const COV = JSON.parse(h.match(/const COVERAGE=(\{[\s\S]*?\});\n/)[1]);
const pc = JSON.parse(h.match(/<script id="pack-content" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const st = h.indexOf('const PACKS = [') + 'const PACKS = '.length;
let d = 0, en = -1, inS = false, es = false;
for (let k = st; k < h.length; k++) { const c = h[k];
  if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; }
  if (c === '"') { inS = true; continue; }
  if (c === '[') d++; else if (c === ']') { d--; if (d === 0) { en = k + 1; break; } } }
const PACKS = JSON.parse(h.slice(st, en));
const PYQ = JSON.parse(fs.readFileSync(path.join(ROOT, 'pyq', 'pyq2026.json'), 'utf8'));
/* batch 595: the 2025 set counts a confident tag in the chapter total, an uncertain tag as
   approximate, and an untagged record (chap null) not at all */
let PYQ25 = [];
try { PYQ25 = JSON.parse(fs.readFileSync(path.join(ROOT, 'pyq', 'pyq2025.json'), 'utf8')); } catch (e) { PYQ25 = []; }
const conf25 = q => q.chapConf || (q.chap ? 'ok' : null);
/* batch 596: the Advanced sets count the same way — ok in the total, uncertain as approximate, null ignored */
let ADV = [];
['2022', '2023', '2024', '2025'].forEach(function (y) {
  try { ADV = ADV.concat(JSON.parse(fs.readFileSync(path.join(ROOT, 'pyq', 'pyqadv' + y + '.json'), 'utf8'))); } catch (e) {}
});

const chapOf = p => String((pc.packs[p.id] || {}).chapterId || '');
const level = p => /-?plus$/.test(p.id) ? 'JEE-level' : (/-ext$/.test(chapOf(p)) ? 'Extension' : 'Foundation');

const real = COV.chapters.filter(c => /^[a-z]{3}-1[12]-\d{2}$/.test(c.id));

/* ---- batch 594: map a pack to its REAL chapter -------------------------------------------
   1. the explicit override table below (the five ids whose pack chapter numbering is older than
      the 75-chapter COVERAGE ids) — visible here, not hidden in a heuristic;
   2. the pack's own TITLE against the COVERAGE chapter titles of the same subject;
   3. the pack's chapterId with its -ext / -plus suffix removed (the rule the app itself uses);
   4. otherwise the pack is reported as UNMAPPED with its counts, never dropped.            */
const OVERRIDES = {
  shm: 'phy-11-13',          /* Oscillations — its pack row says phy-11-14-ext, which is Waves */
  statistics: 'mat-11-14',   /* Statistics — its pack row says mat-11-15-ext, which is Probability */
  waves: 'phy-11-14',        /* Waves — its pack row says phy-11-15-ext, which does not exist */
  probability: 'mat-11-15',  /* Probability — its pack row says mat-11-16-ext, which does not exist */
  motion: 'phy-11-02',       /* Motion in a straight line — no pack-content chapterId at all */
  purif: 'che-11-08'         /* Purification and characterisation — batch 779's second pack for this chapter */
};
const norm = t => String(t || '').replace(/: extension|: JEE-level set/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
const titleIndex = {};
real.forEach(c => { const k = c.subject + '|' + norm(c.title); if (!titleIndex[k]) titleIndex[k] = c.id; });
const realIds = new Set(real.map(c => c.id));
function baseOf(p) { const c = chapOf(p); const b = c.replace(/-?b?-?ext$/, '').replace(/-?plus$/, ''); return (b !== c && realIds.has(b)) ? b : c; }
function mapPack(p) {
  if (OVERRIDES[p.id]) return { id: OVERRIDES[p.id], how: 'override' };
  const t = titleIndex[p.subject + '|' + norm(p.title)];
  if (t) return { id: t, how: 'title' };
  const b = baseOf(p);
  if (b && realIds.has(b)) return { id: b, how: 'chapterId' };
  return { id: null, how: 'unmapped' };
}
const PACK_MAP = {};
PACKS.forEach(p => { PACK_MAP[p.id] = mapPack(p); });
const base = p => PACK_MAP[p.id].id;
/* batch 758, restored in 759 and kept in 760: a chapter whose notes are complete but whose questions
   miss a sub-topic says so in the ledger instead of being filled with invented questions. The check
   runs over the pack's own stems, so it stays true if questions are added later. */
const SUBTOPICS = {
  'phy-11-02': [
    { name: 'relative velocity in one dimension', re: /relativ|seen from|approach|overtak|closing/i },
    { name: 'free fall under gravity', re: /free fall|dropped|thrown|gravity|9\.8/i },
    { name: 'stopping distance and reaction time', re: /stop|brak|reaction/i },
    { name: 'displacement in the nth second', re: /nth second/i }
  ],
  'phy-11-05': [
    { name: 'work by a variable force', re: /variable force|F.{0,3}x graph|area under/i },
    { name: 'collisions in two dimensions', re: /two[- ]dimension|2-?d\b|oblique|glancing/i }
  ],
  'phy-11-11': [
    { name: 'the second law', re: /second law|kelvin|clausius|impossible/i },
    { name: 'reversible and irreversible processes', re: /reversib/i }
  ],
  'mat-11-09': [
    { name: 'inserting arithmetic or geometric means', re: /insert|mean between/i }
  ],
  'phy-11-04': [
    { name: "Newton's first law and inertia", re: /inertia|first law/i },
    { name: "Newton's third law pairs", re: /third law|action.{0,3}reaction/i }
  ],
  'che-11-04': [
    { name: 'octet exceptions', re: /octet exception|odd.{0,4}electron|expanded octet|electron.deficien/i },
    { name: 'five- and six-domain shapes', re: /sp3d|sp\u00b3d|five.{0,12}domain|six.{0,12}domain|trigonal bipyramid/i },
    { name: 'hydrogen bonding', re: /hydrogen bond/i }
  ],
  'mat-11-07': [
    /* batch 788: widened, because the pack asks these as repeated-letter words (LEVEL, BANANA, INDIA,
       COMMITTEE, MISSISSIPPI) and as a choose-then-captain question. No probe removed. */
    { name: 'arrangements of identical objects',
      re: /identical|indistinguish|distinct arrangements of the letters|repeated letter|same letter|letters of the word/i },
    { name: 'selection followed by arrangement',
      re: /select.{0,20}arrang|choos.{0,20}arrang|arrang.{0,20}select|chosen.{0,40}then|then one of|captain/i }
  ],
  'mat-11-10': [
    /* batch 794: the chapter is partial because its notes do not teach these four, even though some
       questions test three of them. The probes look at question stems, which is why the note names them. */
    { name: 'the family of lines through the point of intersection of two lines', re: /family of lines|through the (point of )?intersection/i },
    { name: 'the angle between two lines', re: /angle between|meet at an angle|acute angle/i },
    { name: 'the distance of a point from a line', re: /perpendicular distance/i },
    { name: 'the general and normal forms', re: /general form|normal form/i }
  ],
  'phy-11-07': [
    /* batch 788 audit: grav 1 and grav 15 ask the period ratio T² ∝ r³, which is Kepler's third law,
       and grav 8/13/17 ask the energy of a satellite in words the older probes missed. */
    { name: "Kepler's laws", re: /kepler|equal area|areal|orbits the sun|ratio of their periods|period.{0,30}orbit/i },
    { name: 'the energy of a satellite', re: /energy of (a|the) satellite|binding energy|total (mechanical )?energy|kinetic energy K/i }
  ],
  'phy-11-08': [
    { name: "Young's modulus", re: /young|wire/i },
    { name: 'the modulus of rigidity', re: /shear|rigidity/i },
    { name: 'the bulk modulus', re: /bulk|compressib/i }
  ],
  'phy-11-09': [
    /* batch 788 audit: fluids 6 is a Bernoulli question in words (speed rises, pressure falls). */
    { name: "Bernoulli's principle", re: /bernoulli|venturi|dynamic lift|speed rises|pipe.{0,60}pressure|flow.{0,40}pressure/i }
  ],
  'phy-11-10': [
    { name: 'convection', re: /convect/i }
  ]
};
/* batch 765: a partial chapter's note names what its own generated scope says is missing, so the
   ledger and the scope note cannot disagree. */
function missingFromScope(packs) {
  for (const p of packs) {
    const m = /names ([\s\S]*?), which this pack does not teach/i.exec(String(p.scope || ''));
    if (m) return m[1].trim();
  }
  return null;
}
function coverageNote(c, packs) {
  if (packs.some(p => /not a (complete|full) (?:\w+ )?(chapter|syllabus|course)/i.test(String(p.scope || '')))) {
    const miss = missingFromScope(packs);
    if (miss) return 'Not covered by this chapter, from its own NTA 2026 unit: ' + miss + '.';
  }
  /* batch 759: mat-11-12 has no PYQ record anywhere in the app; the ledger says so in words and keeps
     the PYQ column at zero rather than inventing a record. */
  if (c.id === 'mat-11-12') {
    return 'Notes, formulas and questions are complete for the NTA 2026 chapter. PYQ records: 0. '
      + 'The app holds no previous-year question mapped to this chapter, so the PYQ column is empty and no record was invented.';
  }
  const topics = SUBTOPICS[c.id];
  if (!topics) return null;
  const stems = packs.flatMap(p => (p.questions || []).map(q => String(q[0])));
  /* batch 795: two different facts, two different sentences. A topic can be taught by the notes and
     formulas while no question asks about it, and that is not the same as the pack not teaching it. */
  const prose = packs.map(p => [
    ...(p.sections || []).map(s => String(s[1] || '') + ' ' + String(s[2] || '')),
    ...(p.formulas || []).map(f => String(f[0] || '') + ' ' + String(f[1] || ''))
  ].join(' ')).join(' ');
  const unasked = [], untaught = [];
  for (const t of topics) {
    const asked = stems.some(s => t.re.test(s));
    if (asked) continue;
    if (t.re.test(prose)) unasked.push(t.name);
    else untaught.push(t.name);
  }
  if (unasked.length && untaught.length) {
    return 'Notes and formulas cover the whole NTA 2026 chapter. No question in the pack covers: '
      + unasked.join('; ') + '. No note, formula or question in the pack teaches: ' + untaught.join('; ') + '.';
  }
  if (unasked.length) {
    return 'Notes and formulas cover the whole NTA 2026 chapter. No question in the pack covers: ' + unasked.join('; ') + '.';
  }
  if (untaught.length) {
    return 'No note, formula or question in the pack teaches: ' + untaught.join('; ') + '.';
  }
  return 'Notes, formulas and questions cover the whole NTA 2026 chapter.';
}
const rows = real.map(c => {
  const packs = PACKS.filter(p => base(p) === c.id);
  /* batch 760: a scope note that admits incompleteness must never read as present. The rule catches
     the admission however it is phrased, and deliberately does NOT match "not covered", which is a
     normal list of what sits outside the chapter and appears in most packs. */
  const partial = packs.some(p => /not a (complete|full) (?:\w+ )?(chapter|syllabus|course)|not the (complete|full) chapter|incomplete chapter|chapter is incomplete|only part of the chapter|covers only part/i.test(String(p.scope || '')));
  const notes = packs.reduce((a, p) => a + (p.sections || []).length, 0);
  const formulas = packs.reduce((a, p) => a + (p.formulas || []).length, 0);
  const byLevel = { Foundation: 0, Extension: 0, 'JEE-level': 0 };
  packs.forEach(p => { byLevel[level(p)] += (p.questions || []).length; });
  const questions = byLevel.Foundation + byLevel.Extension + byLevel['JEE-level'];
  const pyq = PYQ.filter(q => q.chap === c.id);
  const pyq25ok = PYQ25.filter(q => q.chap === c.id && conf25(q) === 'ok');
  const pyq25approx = PYQ25.filter(q => q.chap === c.id && conf25(q) === 'uncertain');
  const advOk = ADV.filter(q => q.chap === c.id && conf25(q) === 'ok');
  const advApprox = ADV.filter(q => q.chap === c.id && conf25(q) === 'uncertain');
  return {
    chapterId: c.id, title: c.title, subject: c.subject, klass: c.klass,
    /* batch 772: each pack carries its own counts, so a chapter page can show the pack's numbers
       without recomputing them from runtime state (five packs are topped up at load). */
    packs: packs.map(p => ({
      id: p.id, level: level(p), mappedBy: PACK_MAP[p.id].how,
      notesSections: (p.sections || []).length,
      formulaEntries: (p.formulas || []).length,
      questions: (p.questions || []).length
    })),
    notesSections: notes,
    noteSectionTitles: packs.flatMap(p => (p.sections || []).map(s => String(s[0]))),
    formulaEntries: formulas,
    questions, questionsByLevel: byLevel,
    pyqRecords: pyq.length + pyq25ok.length + advOk.length,
    pyqApproximate: pyq.filter(q => q.chap_uncertain).length + pyq25approx.length + advApprox.length,
    pyq2026: pyq.length,
    pyq2025: pyq25ok.length,
    pyqAdvanced: advOk.length,
    notesStatus: notes ? 'present' : 'EMPTY',
    formulasStatus: formulas ? 'present' : 'EMPTY',
    questionsStatus: questions ? 'present' : 'EMPTY',
    pyqStatus: (pyq.length + pyq25ok.length + advOk.length) ? 'present' : 'EMPTY',
    coverageStatus: packs.length ? (partial ? 'partial' : 'present') : 'EMPTY',
    partialReason: partial ? 'The pack\u2019s own scope note says it is not a complete chapter.' : null,
    ...(coverageNote(c, packs) ? { coverageNote: coverageNote(c, packs) } : {})
  };
});
const other = PYQ.filter(q => !real.some(c => c.id === q.chap));
const unmappedPacks = PACKS.filter(p => !PACK_MAP[p.id].id).map(p => ({
  id: p.id, title: p.title, subject: p.subject, level: level(p),
  notesSections: (p.sections || []).length, formulaEntries: (p.formulas || []).length,
  questions: (p.questions || []).length
}));
const questionsInLedger = rows.reduce((a, r) => a + r.questions, 0);
const questionsUnmapped = unmappedPacks.reduce((a, p) => a + p.questions, 0);
const questionsInPacks = PACKS.reduce((a, p) => a + (p.questions || []).length, 0);
const ledger = {
  generatedBy: 'tests/build-ledger-593.mjs',
  scope: 'NCERT / NTA 2026 chapters the app already carries in COVERAGE (ids of the form sub-11|12-NN)',
  countsAreDerived: true,
  sectionNumberNote: 'The pack data carries section TITLES, not NCERT section numbers, so this ledger lists titles and does not invent numbers.',
  totals: {
    chapters: rows.length,
    chaptersWithNotes: rows.filter(r => r.notesSections).length,
    chaptersWithFormulas: rows.filter(r => r.formulaEntries).length,
    chaptersWithQuestions: rows.filter(r => r.questions).length,
    chaptersWithPyq: rows.filter(r => r.pyqRecords).length,
    notesSections: rows.reduce((a, r) => a + r.notesSections, 0),
    formulaEntries: rows.reduce((a, r) => a + r.formulaEntries, 0),
    questions: rows.reduce((a, r) => a + r.questions, 0),
    pyqRecords: rows.reduce((a, r) => a + r.pyqRecords, 0),
    pyq2026: rows.reduce((a, r) => a + (r.pyq2026 || 0), 0),
    pyq2025: rows.reduce((a, r) => a + (r.pyq2025 || 0), 0),
    pyq2025Untagged: PYQ25.filter(q => !q.chap).length,
    pyq2025UncertainNotCounted: PYQ25.filter(q => q.chap && conf25(q) === 'uncertain').length,
    pyqAdvanced: rows.reduce((a, r) => a + (r.pyqAdvanced || 0), 0),
    pyqAdvancedUntagged: ADV.filter(q => !q.chap).length,
    pyqAdvancedUncertainNotCounted: ADV.filter(q => q.chap && conf25(q) === 'uncertain').length,
    pyqRecordsOutsideScope: other.length,
    chaptersWithAPack: rows.filter(r => r.packs.length).length,
    chaptersPartial: rows.filter(r => r.coverageStatus === 'partial').length,
    packsTotal: PACKS.length,
    packsMappedByOverride: Object.keys(PACK_MAP).filter(k => PACK_MAP[k].how === 'override').length,
    packsMappedByTitle: Object.keys(PACK_MAP).filter(k => PACK_MAP[k].how === 'title').length,
    packsMappedByChapterId: Object.keys(PACK_MAP).filter(k => PACK_MAP[k].how === 'chapterId').length,
    packsUnmapped: unmappedPacks.length,
    questionsInLedger, questionsUnmapped, questionsInPacks
  },
  mappingRule: 'override table, then the pack title against the COVERAGE chapter titles, then the pack chapterId without its -ext/-plus suffix, otherwise unmapped',
  overrides: OVERRIDES,
  unmappedPacks,
  chapters: rows
};
fs.writeFileSync(OUT, JSON.stringify(ledger, null, 1));
console.log('ledger written to', OUT);
console.log('chapters', ledger.totals.chapters, '| with a pack', ledger.totals.chaptersWithAPack, '| notes', ledger.totals.notesSections,
  '| formulas', ledger.totals.formulaEntries, '| questions', ledger.totals.questions, '| pyq', ledger.totals.pyqRecords,
  '| unmapped packs', ledger.totals.packsUnmapped, '| accounting', questionsInLedger, '+', questionsUnmapped, '=', questionsInLedger + questionsUnmapped, 'vs packs', questionsInPacks);
