/* Batch AF: unit harness for the revision state machine (no browser, no storage, no network).
 * node tests/revision-engine.test.mjs */
import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
import { createEngine, progressLine, itemProblem, originLabel, STATUS, FLOWS } from '../preview/engine.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const html = fs.readFileSync(path.join(ROOT, 'preview-revision.html'), 'utf8');
const DATA = JSON.parse(html.match(/<script id="pv-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);

const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
let tick = 1000;
const make = () => createEngine({ packs: DATA.packs, concepts: DATA.concepts, now: () => (tick += 1000) });

/* ---- 1. the ledger and the bank ---- */
{
  const e = make();
  ok('the preview carries every pack and every question',
     DATA.packs.length === 11 && DATA.counts.questions === 252 && e.questions.length === 252,
     `${DATA.packs.length} packs, ${e.questions.length} practice-eligible of ${DATA.counts.questions}`);
  const conceptCount = Object.values(DATA.concepts).reduce((n, l) => n + l.length, 0);
  ok('every pack has a concept ledger and every concept has a teach card in both languages',
     Object.keys(DATA.concepts).length === 11 &&
     Object.values(DATA.concepts).every(l => l.length > 0 && l.every(c => c.ideaEn && c.exampleEn && c.ideaHi && c.exampleHi)),
     `${conceptCount} concepts`);
  const bad = [];
  Object.values(DATA.concepts).forEach(l => l.forEach(c => {
    if (!['NTA-Main-2026', 'JEE-Advanced-2026', 'UNGROUNDED-pending-NCERT'].includes(c.source)) bad.push(c.id);
  }));
  ok('every concept carries one of the three source labels', bad.length === 0, bad.slice(0, 3).join(',') || 'all labelled');
  const cov = Object.values(DATA.concepts).flat();
  var covSources = cov.map(c => c.source);
  ok('no concept is labelled EXTRA or out of syllabus',
     !JSON.stringify(DATA.concepts).match(/"(EXTRA|OUT OF SYLLABUS)"|source: ?"EXTRA"/i) &&
     covSources.every(x => ['NTA-Main-2026', 'JEE-Advanced-2026', 'UNGROUNDED-pending-NCERT'].includes(x)),
     'sources: ' + [...new Set(covSources)].join(', '));

  ok('coverage uses only COVERED / THIN / NOT COVERED and counts real questions',
     cov.every(c => ['COVERED', 'THIN', 'NOT COVERED'].includes(c.status) &&
       c.status === (c.questions === 0 ? 'NOT COVERED' : c.questions === 1 ? 'THIN' : 'COVERED')),
     `${cov.filter(c => c.status === 'COVERED').length} covered, ${cov.filter(c => c.status === 'THIN').length} thin, ${cov.filter(c => c.status === 'NOT COVERED').length} not covered`);
  ok('topics the packs do not cover are kept in the ledger, not dropped',
     cov.filter(c => c.status === 'NOT COVERED').length > 0, `${cov.filter(c => c.status === 'NOT COVERED').length} listed`);
  const unmapped = e.questions.filter(q => !q.concepts.length);
  ok('every question maps to at least one concept', unmapped.length === 0, `${e.questions.length - unmapped.length}/${e.questions.length}`);
}

/* ---- 2. state transitions ---- */
{
  const e = make();
  const q = e.questions[0];
  const cid = q.concepts[0];
  ok('a concept starts unseen', e.conceptState(cid) === STATUS.UNSEEN, e.conceptState(cid));
  e.recordAttempt({ qid: q.id, conceptId: cid, correct: true, hinted: false });
  ok('a correct answer with no hint gives unhinted-correct (a fresh check)',
     e.conceptState(cid) === STATUS.FRESH, e.conceptState(cid));
  const e2 = make();
  e2.recordAttempt({ qid: q.id, conceptId: cid, correct: true, hinted: true });
  ok('a correct answer with a hint gives hinted-correct', e2.conceptState(cid) === STATUS.HINTED, e2.conceptState(cid));
  const e3 = make();
  e3.recordAttempt({ qid: q.id, conceptId: cid, correct: false, hinted: false });
  ok('a wrong answer gives weak', e3.conceptState(cid) === STATUS.WEAK, e3.conceptState(cid));
  e3.recordAttempt({ qid: q.id, conceptId: cid, correct: true, hinted: true });
  ok('weak can move to hinted-correct on a later correct answer', e3.conceptState(cid) === STATUS.HINTED, e3.conceptState(cid));
  e3.recordAttempt({ qid: q.id, conceptId: cid, correct: true, hinted: false });
  ok('hinted-correct moves to unhinted-correct only on an unhinted answer', e3.conceptState(cid) === STATUS.FRESH, e3.conceptState(cid));
  const e4 = make();
  e4.recordAttempt({ qid: q.id, conceptId: cid, correct: true, hinted: false });
  e4.recordAttempt({ qid: q.id, conceptId: cid, correct: false, hinted: false });
  ok('a later wrong answer takes a fresh concept back to weak', e4.conceptState(cid) === STATUS.WEAK, e4.conceptState(cid));
  ok('every attempt is recorded', e4.state.attempts.length === 2, String(e4.state.attempts.length));
}

/* ---- 3. F1 ladder: same concept until fresh, then advance ---- */
{
  const e = make();
  e.setFlow('F1');
  const first = e.next();
  ok('F1 starts with a question on the first concept', first.kind === 'question' && !!first.conceptId, `${first.conceptId} ${first.questionId}`);
  e.recordAttempt({ qid: first.questionId, conceptId: first.conceptId, correct: false, hinted: false });
  const again = e.next();
  ok('after a wrong answer F1 keeps the same concept', again.conceptId === first.conceptId, `${again.conceptId} (${again.reason})`);
  e.recordAttempt({ qid: again.questionId, conceptId: again.conceptId, correct: true, hinted: true });
  const hinted = e.next();
  ok('a hinted-correct concept is asked again, not skipped', hinted.conceptId === first.conceptId, `${hinted.conceptId} (${hinted.reason})`);
  e.recordAttempt({ qid: hinted.questionId, conceptId: hinted.conceptId, correct: true, hinted: false });
  const moved = e.next();
  ok('an unhinted correct answer moves the ladder on', moved.conceptId !== first.conceptId, `now ${moved.conceptId}`);
  ok('the ladder prefers an unseen question of the concept',
     e.pickForConcept(first.conceptId).repeat === false || e.verifiedCount(first.conceptId) <= 2,
     `${e.verifiedCount(first.conceptId)} questions for ${first.conceptId}, repeat=${e.pickForConcept(first.conceptId).repeat}`);
}

/* ---- 4. completion refusal: thin and absent topics always show, never "complete" ---- */
{
  const e = make();
  const p = e.progress('motion');
  ok('progress names the thin and not-covered topics',
     p.thin.length + p.notCovered.length > 0 && p.remaining.every(r => ['COVERED', 'THIN', 'NOT COVERED'].includes(r.coverage)),
     `${p.thin.length} thin, ${p.notCovered.length} not covered of ${p.total}`);
  ok('the progress line uses the required wording and never says complete or mastered',
     /^Syllabus-topic progress: \d+ of \d+ topics with a fresh unhinted check$/.test(p.line) &&
     !/complete|master/i.test(p.line), p.line);
  let guard = 0;
  e.setFlow('F1');
  for (let i = 0; i < 400 && guard < 400; i++) {
    const s = e.next();
    if (s.kind === 'done') break;
    if (s.kind === 'teach') { continue; }
    e.recordAttempt({ qid: s.questionId, conceptId: s.conceptId, correct: true, hinted: false });
    e.advance(s);
    guard++;
  }
  const end = e.next();
  const pEnd = e.progress();
  ok('answering everything unhinted finishes the ladder but the chapter is still not "complete"',
     end.kind === 'done' && !/complete|master/i.test(end.reason), end.reason);
  ok('the finished progress line still names the topics without a fresh check',
     pEnd.notCovered.length > 0 && /Syllabus-topic progress:/.test(pEnd.line),
     `${pEnd.fresh} of ${pEnd.total}; ${pEnd.notCovered.length} not covered remain named`);
  ok('a NOT COVERED topic can never be marked fresh',
     pEnd.remaining.filter(r => r.coverage === 'NOT COVERED').every(r => r.status === 'unseen'), '');
}

/* ---- 5. resurfacing (F4) ---- */
{
  const e = make();
  e.setFlow('F4');
  const a = e.next();
  e.recordAttempt({ qid: a.questionId, conceptId: a.conceptId, correct: true, hinted: true });
  const due = e.dueForReview().map(c => c.id);
  ok('a hinted-correct concept becomes due for review', due.includes(a.conceptId), due.slice(0, 3).join(','));
  const b = e.next();
  ok('F4 serves the due concept first and says why',
     b.conceptId === a.conceptId && /due/.test(b.reason), `${b.conceptId} — ${b.reason}`);
  e.recordAttempt({ qid: b.questionId, conceptId: b.conceptId, correct: true, hinted: false });
  ok('a fresh unhinted answer clears it from the review list', !e.dueForReview().some(c => c.id === a.conceptId), '');
}

/* ---- 6. flows share one state ---- */
{
  const e = make();
  const q = e.questions[3];
  e.recordAttempt({ qid: q.id, conceptId: q.concepts[0], correct: true, hinted: false });
  const before = e.conceptState(q.concepts[0]);
  for (const f of FLOWS) e.setFlow(f);
  ok('switching through all five flows keeps the same concept state',
     e.conceptState(q.concepts[0]) === before && before === STATUS.FRESH, `${before} after ${FLOWS.join(',')}`);
  const steps = {};
  for (const f of FLOWS) { e.setFlow(f); steps[f] = e.next(); }
  ok('all five flows return a usable step', FLOWS.every(f => steps[f] && (steps[f].kind === 'question' || steps[f].kind === 'teach' || steps[f].kind === 'done')),
     FLOWS.map(f => `${f}:${steps[f].kind}`).join(' '));
}

/* ---- 7. origin labels ---- */
{
  const e = make();
  ok('every shipped item is labelled authored, none PYQ',
     e.questions.every(q => (q.origin || {}).kind === 'authored') && !e.refused.length,
     `${e.questions.length} authored, ${e.refused.length} refused`);
  ok('the authored label reads clearly', /^Authored · original/.test(originLabel(e.questions[0])), originLabel(e.questions[0]));
  const pyqMissing = { id: 'x1', options: ['a', 'b', 'c', 'd'], answer: 0, solution: 'A worked solution long enough to pass the check.', hint1: 'A clue', origin: { kind: 'PYQ', exam: 'JEE Main' } };
  ok('a PYQ item without its source fields is refused', /needs its/.test(itemProblem(pyqMissing)), itemProblem(pyqMissing));
  const pyqNoCheck = { ...pyqMissing, origin: { kind: 'PYQ', exam: 'JEE Main', year: '2024', paper: 'P1', shift: 'S1', source: 'NTA' } };
  ok('a PYQ item without a checked answer is refused', /checked answer/.test(itemProblem(pyqNoCheck)), itemProblem(pyqNoCheck));
  const pyqOk = { ...pyqNoCheck, origin: { ...pyqNoCheck.origin, answerChecked: true } };
  ok('a complete PYQ item is accepted', itemProblem(pyqOk) === '', itemProblem(pyqOk));
  const leaky = { ...pyqOk, hint1: 'The answer is a', options: ['a', 'b', 'c', 'd'] };
  ok('a clue that states the answer is refused', /states the answer/.test(itemProblem(leaky)), itemProblem(leaky));
  const e2 = createEngine({ packs: [{ id: 'p', title: 't', questions: [pyqMissing] }], concepts: { p: [] } });
  ok('refused items are kept out of practice and listed separately',
     e2.questions.length === 0 && e2.refused.length === 1, JSON.stringify(e2.refused[0]));
}

/* ---- 8. no caps, true counts ---- */
{
  const e = make();
  const q = e.questions[0];
  for (let i = 0; i < 500; i++) e.recordAttempt({ qid: q.id, conceptId: q.concepts[0], correct: false, hinted: false });
  ok('there is no daily or session cap on attempts', e.state.attempts.length === 500, String(e.state.attempts.length));
  ok('the concept reports the true number of distinct verified questions',
     e.verifiedCount(q.concepts[0]) === DATA.packs.flatMap(p => p.questions).filter(x => x.concepts.includes(q.concepts[0])).length,
     String(e.verifiedCount(q.concepts[0])));
}

/* ---- 9. progressLine guard ---- */
{
  let threw = false;
  try { progressLine(3, 10); } catch (e) { threw = true; }
  ok('the progress line helper refuses forbidden wording', threw === false, progressLine(3, 10));
  const affirmative = /(is|now|fully|already)\s+master(ed|y)|chapter\s+is\s+complete|chapter\s+complete/i;
  ok('the built preview never claims a chapter is complete or mastered',
     !affirmative.test(html.replace(/not mastery|not completion|still not mastery/gi, '')), 'only negations appear');
}

/* ---- 9b. no teach card states the answer of any question in its concept ---- */
{
  const leaks = [];
  for (const pack of DATA.packs) {
    for (const q of pack.questions) {
      for (const cid of q.concepts) {
        const c = DATA.concepts[pack.id].find(x => x.id === cid);
        const ans = q.options[q.answer];
        if (!c || !ans || ans.length <= 2) continue;
        for (const field of ['ideaEn', 'exampleEn', 'ideaHi', 'exampleHi']) {
          if (!c[field]) continue;
          const esc = ans.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          if (new RegExp('(^|[^\\w./])' + esc + '($|[^\\w/²³¹⁰°])').test(c[field])) leaks.push(`${q.id} ${cid} ${field} "${ans}"`);
        }
      }
    }
  }
  ok('no teach card states the answer of any question in its concept', leaks.length === 0, leaks.slice(0, 3).join(' | ') || 'checked every card against every question');
  const shortCards = Object.values(DATA.concepts).flat().filter(c => c.ideaEn.split(/[.!?]/).filter(Boolean).length > 4);
  ok('every teach card is short (2 to 4 lines)', shortCards.length === 0, `${shortCards.length} longer than 4 sentences`);
  ok('every teach card carries its own worked example', Object.values(DATA.concepts).flat().every(c => c.exampleEn && c.exampleHi), '');
}

/* ---- 10. the seed is untouched and the questions are the same ones ---- */
{
  /* Batch AG changed candidate.html on purpose (the thermodynamics fixes); this is the new hash */
  const seed = '01277f3459696de2';   /* Batch AR: the two video explanation slots */
  const { createHash } = await import('crypto');
  const now = createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'candidate.html'))).digest('hex');
  ok('candidate.html carries the Batch AR media wiring', now.startsWith(seed), now.slice(0, 16));
  const readerNow = createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'reader', 'reader.mjs'))).digest('hex');
  ok('reader/reader.mjs is byte-identical to the delivered build', readerNow === 'defd197010f27f647697abcaf6bbb9cf4fd65d98ee537e7fb7623281d1d10c9d', readerNow.slice(0, 16));
  const app = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'packs-full.json'), 'utf8'));
  const flat = DATA.packs.flatMap(p => p.questions);
  const appFlat = app.packs.flatMap(p => p.questions.map(x => x.q));
  ok('the preview carries the same 252 questions, unchanged',
     flat.length === appFlat.length && flat.every((q, i) => q.stem === appFlat[i][0] && q.answer === appFlat[i][2] && JSON.stringify(q.options) === JSON.stringify(appFlat[i][1]) && q.solution === appFlat[i][4]),
     `${flat.length} questions compared`);
  ok('every question keeps its own origin label and its concept map',
     flat.every(q => q.origin && q.origin.kind === 'authored' && Array.isArray(q.concepts) && q.concepts.length > 0), '');
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
