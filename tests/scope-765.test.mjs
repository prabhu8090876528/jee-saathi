/* BATCH 765 — the suite that keeps the generated scope notes honest.
   For all 69 packs:
     (a) every syllabus phrase for the pack's chapter is either taught by the pack (its notes and
         formulas) or named in the pack's own scope note as not carried;
     (b) a not-carried entry that names this chapter's own syllabus material is only allowed when the
         chapter reads partial — a pack that lists syllabus material and still says "present" is the
         defect this batch exists to kill;
     (c) coverageStatus is partial whenever the not-carried list names syllabus material.
   (b) is read together with (c): the brief also requires every missing syllabus item to be listed by
   name and to make the chapter partial, so (b) cannot forbid the listing outright.

   node tests/scope-765.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs'; import path from 'path';
import { loadBuild } from './lib-build.mjs';
import { analyse, taught, packText, tokens } from '../tools/scope-765-lib.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' :: ' + detail : ''}`); ok ? pass++ : fail++; };

const B = loadBuild(ROOT, PAGE);
check(!!B.packs, 'the shipped source carries the PACKS array', B.packsFrom || 'not found');
check(!!B.ledger, 'the ledger is shipped inside the app');

const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'nta-2026-scopes.json'), 'utf8'));
check(Object.keys(data.chapters || {}).length >= 60, 'the NTA 2026 phrase data is present', String(Object.keys(data.chapters || {}).length) + ' chapters');

const packChapter = {};
for (const c of B.ledger.chapters) for (const p of (c.packs || [])) packChapter[p.id] = c.chapterId;
const row = cid => B.ledger.chapters.find(c => c.chapterId === cid);

/* the not-carried part of a scope note: everything after the marker the notes use */
function notCarried(scope) {
  const s = String(scope || '');
  const m = /(NOT covered|Not covered|does not teach|Not a full chapter)/i.exec(s);
  if (!m) return '';
  return s.slice(m.index);
}
const norm = s => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

let aFail = [], bFail = [], cFail = [];
const withUnit = B.packs.filter(p => packChapter[p.id] && data.chapters[packChapter[p.id]]);
/* the analysis is per chapter, over the union of its packs, exactly as the generator does it */
const byChapter = {};
for (const p of withUnit) (byChapter[packChapter[p.id]] = byChapter[packChapter[p.id]] || []).push(p);

for (const pack of withUnit) {
  const cid = packChapter[pack.id];
  const a = analyse(byChapter[cid], cid, data);
  const scope = String(pack.scope || '');
  const tail = norm(notCarried(scope));
  const status = row(cid) ? row(cid).coverageStatus : null;

  /* (a) taught, or named in the scope note */
  for (const phrase of a.missing) {
    const named = tail.includes(norm(phrase).split(' ').slice(0, 4).join(' ')) || tail.includes(norm(phrase));
    if (!named) aFail.push({ pack: pack.id, chapter: cid, phrase });
  }

  /* (c) partial whenever the not-carried list names syllabus material */
  const carriesSyllabus = a.missing.length > 0;
  if (carriesSyllabus && status !== 'partial') cFail.push({ pack: pack.id, chapter: cid, status, missing: a.missing.slice(0, 2) });

  /* (b) with (c): a pack that lists syllabus material must not read present */
  if (carriesSyllabus && status === 'present') bFail.push({ pack: pack.id, chapter: cid, missing: a.missing.slice(0, 2) });
}

console.log(`      packs checked: ${withUnit.length} with an NTA unit · ${B.packs.length - withUnit.length} without (no unit text, not judged)`);
check(aFail.length === 0, '(a) every missing syllabus phrase is named in the pack scope note',
  aFail.slice(0, 6).map(x => `${x.pack}/${x.chapter}: "${x.phrase}"`).join(' | ') + (aFail.length > 6 ? ` (+${aFail.length - 6} more)` : ''));
check(bFail.length === 0, '(b) no pack lists syllabus material and still reads present',
  bFail.slice(0, 6).map(x => `${x.pack}/${x.chapter}`).join(' | '));
check(cFail.length === 0, '(c) coverageStatus is partial whenever the list names syllabus material',
  cFail.slice(0, 6).map(x => `${x.pack}/${x.chapter} is ${x.status}`).join(' | '));

/* the notes must be the generated shape, so text and status cannot drift apart again */
const generated = withUnit.filter(p => /^NTA 2026 /.test(String(p.scope || '')));
check(generated.length === withUnit.length, 'every pack with an NTA unit carries a generated note', `${generated.length}/${withUnit.length}`);

/* a generated note that names nothing missing must read as complete, and the other way round */
let mismatch = [];
for (const pack of withUnit) {
  const cid = packChapter[pack.id];
  const a = analyse(byChapter[cid], cid, data);
  const saysMissing = /Not a full chapter/i.test(String(pack.scope || ''));
  if (saysMissing !== (a.missing.length > 0)) mismatch.push(pack.id);
}
check(mismatch.length === 0, 'the note says "not a full chapter" exactly when something is missing', mismatch.slice(0, 6).join(', '));

/* ---------- batch 767: phrase integrity ---------- */
/* every phrase a note lists as not covered must be a whole topic, not a fragment cut at a comma */
const listed = [];
for (const pack of withUnit) {
  const tail = notCarried(String(pack.scope || ''));
  const m = /names ([\s\S]*?), which this pack does not teach/i.exec(tail);
  if (m) for (const ph of m[1].split(';')) listed.push({ pack: pack.id, phrase: ph.trim() });
}
const fragments = listed.filter(x => {
  const ph = x.phrase;
  return ph.split(/\s+/).length < 2 ||
    /\b[a-z]$/.test(ph) ||
    /\b(and|or|of|in|with|for|to|by|the|a)$/i.test(ph) ||
    /,$/.test(ph) ||
    /^\W*[a-z]\b/.test(ph);
});
console.log(`      not-covered phrases inspected: ${listed.length}`);
for (const x of listed) console.log(`        ${x.pack}: ${x.phrase}`);
check(fragments.length === 0, 'no not-covered phrase is a fragment cut at a comma',
  fragments.slice(0, 6).map(x => `${x.pack}: "${x.phrase}"`).join(' | '));

/* the three named cases, with the exact expected text */
const sOf = id => String((B.packs.find(p => p.id === id) || {}).scope || '');
const rOf = id => (B.ledger.chapters.find(c => c.chapterId === id) || {});
const atomScope = sOf('atom'), bondScope = sOf('bond'), limScope = sOf('limits'), statScope = sOf('statistics');
check(atomScope.includes('shapes of s, p and d orbitals'), 'che-11-02 names "shapes of s, p and d orbitals" whole',
  (atomScope.match(/shapes of[^;]*/) || [''])[0]);
check(!/shapes of s;/.test(atomScope) && !/shapes of s,/.test(atomScope.replace('shapes of s, p and d orbitals', '')), 'che-11-02 no longer lists "shapes of s" as a fragment');
check(atomScope.includes('variation of the wave function and its square with r for 1s and 2s orbitals'),
  'che-11-02 names the radial-variation topic again, in clean text',
  (atomScope.match(/variation of[^;]*/) || [''])[0]);
/* batch 782 taught the three sub-topics 767 forced missing, so che-11-02 is present now */
check(rOf('che-11-02').coverageStatus === 'present', 'che-11-02 reads present after 782 closed its gap', String(rOf('che-11-02').coverageStatus));
check(bondScope.includes('the concept of hybridization involving s, p and d orbitals'), 'che-11-04 names the hybridization phrase whole',
  (bondScope.match(/hybridization[^;]*/) || [''])[0]);
check(limScope.includes('inverse trigonometric functions') || !/inverse trigonometric/.test(limScope), 'mat-11-13 names "inverse trigonometric functions", never the fragment',
  (limScope.match(/inverse trigonometric[^;]*/) || ['not listed'])[0]);
check(!/calculation of mean(;|,)/.test(statScope) || /calculation of mean, median/.test(statScope), 'mat-11-14 names "mean, median" together when it names the mean at all',
  (statScope.match(/calculation of mean[^;]*/) || ['not listed'])[0]);

/* ---------- batch 766 regression cases, named ---------- */
const byId = id => B.packs.find(p => p.id === id);
const scopeOf = id => String((byId(id) || {}).scope || '');

check(!/wave motion/i.test(notCarried(scopeOf('waves'))), 'phy-11-14 does not list "Wave motion" as not covered',
  notCarried(scopeOf('waves')).slice(0, 60));
check(/wave motion/i.test(scopeOf('waves')), 'phy-11-14 instead counts wave motion among what it teaches');
check(!/motion of a satellite/i.test(notCarried(scopeOf('grav'))), 'phy-11-07 does not list "motion of a satellite" as not covered',
  notCarried(scopeOf('grav')).slice(0, 60));
check(/motion of a satellite/i.test(scopeOf('grav')), 'phy-11-07 instead counts satellite motion among what it teaches');
const bad = B.packs.filter(p => /\uFFFD/.test(String(p.scope || '')) || /\uFFFD/.test(JSON.stringify(p.sections)) );
check(bad.length === 0, 'no scope note or note section carries U+FFFD', bad.map(p => p.id).join(', '));
const atomNote = scopeOf('atom');
check(!/\?\s*and\s*\?/.test(atomNote) && /variation of the wave function/i.test(atomNote), 'che-11-02\'s note is clean text for the wave-function phrase', atomNote.slice(atomNote.indexOf('variation of') >= 0 ? atomNote.indexOf('variation of') : 0, 90));
check(!/\?/.test(B.packs.map(p => String(p.scope || '')).join(' ')), 'no scope note contains a stray question mark where a symbol belongs');

/* the defect this batch exists for: a chapter's own unit material sitting in a present pack */
const presentWithSyllabusInList = withUnit.filter(p => {
  const cid = packChapter[p.id];
  const r = row(cid);
  if (!r || r.coverageStatus !== 'present') return false;
  const tail = norm(notCarried(p.scope));
  return data.chapters[cid].phrases.some(ph => tail.includes(norm(ph)));
});
check(presentWithSyllabusInList.length === 0, 'no present pack carries its own unit material in a not-covered list',
  presentWithSyllabusInList.map(p => p.id).join(', '));

console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}  [${TAG}]`);
process.exit(fail ? 1 : 0);
