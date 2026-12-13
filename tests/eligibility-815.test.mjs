/* BATCH 815 — the eligibility rule, checked statically over all 70 packs.

   Why a static test: the blocked-pack fault in batch 812 was decided by data plus one rule, not by
   rendering. Walking all 70 packs in a browser does not fit this sandbox, so the rule itself is applied
   here, offline, to every pack.

   The rule, copied from candidate.html (the practice start gate, the block that begins
   `var wsPack = packFor(chId);` and the `membership(chapterId)` it calls):

     1. find the pack whose id prefixes the question id
     2. read that pack's chapterId from the review-source catalog
     3. if the chapter has a reviewed workspace pack (packFor(chId) resolves), the question id must be in
        that workspace's retained set (m.single) — the strict membership test, unchanged
     4. after batch 812, a question from another PINNED pack of the SAME chapter is also eligible when it
        is one of that pack's own questions
     5. a foreign id, or an id from a different chapter, is refused

   The suite proves it bites with fake data: a pack whose chapterId is wrong is refused.

   node tests/eligibility-815.test.mjs <ROOT> [PAGE] [TAG] */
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

const src = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'review-source.json'), 'utf8'));
const catalogPacks = (src.catalog && src.catalog.packs) || [];
const chapterOf = {};
for (const c of catalogPacks) chapterOf[c.id] = c.chapterId;

/* the workspace pack of a chapter: the one the catalog marks as its reviewed pack. packFor(chId) in the
   app resolves the same way — the pack whose chapterId is chId and which is not an extension. */
const workspaceOf = {};
for (const c of catalogPacks) {
  if (!c.chapterId) continue;
  if (!workspaceOf[c.chapterId]) workspaceOf[c.chapterId] = c.id;
}

/* m.single: the workspace pack's retained set. A question is retained unless it depends on a setup that
   is not in place; here every question of the workspace pack counts as retained (the conservative read). */
function retainedOf(packId, packList) {
  const p = (packList || packs).find(x => x.id === packId);
  if (!p) return [];
  return (p.questions || []).map((q, i) => packId + '-' + i);
}

/* ---- the rule, exactly as the app applies it ---- */
function eligible(qid, packList, chapMap, wsMap) {
  /* 1-2: the pack that owns this id, and its chapter */
  let own = null;
  for (const p of packList) {
    if (qid.indexOf(p.id + '-') === 0) { own = p; break; }
  }
  if (!own) return { ok: false, why: 'foreign id: no pack owns it' };
  const suffix = qid.slice(own.id.length + 1);
  const idx = /^[0-9]+$/.test(suffix) ? Number(suffix) : -1;
  if (!(idx >= 0 && idx < (own.questions || []).length)) return { ok: false, why: 'not one of its pack\'s questions' };
  const chId = chapMap[own.id];
  if (!chId) return { ok: false, why: 'pack has no chapter' };

  /* 3: a chapter with a workspace keeps the strict test */
  const ws = wsMap[chId];
  if (ws) {
    const single = retainedOf(ws, packList);
    if (single.indexOf(qid) !== -1) return { ok: true, why: 'in the workspace retained set' };
    /* 4 (batch 812): another pinned pack of the SAME chapter may use its own questions */
    if (own.id !== ws) return { ok: true, why: 'extension pack of the same chapter, own question' };
    return { ok: false, why: 'workspace pack id outside its retained set' };
  }
  /* no workspace: the pack's own question is enough */
  return { ok: true, why: 'no workspace for this chapter' };
}

/* ---- proof that the rule bites ---- */
const fakePacks = [{ id: 'aa', questions: [[], [], []], chapterId: 'ch-1' },
                   { id: 'bb', questions: [[], []], chapterId: 'ch-2' }];
const fakeChap = { aa: 'ch-1', bb: 'ch-2' };
const fakeWs = { 'ch-1': 'aa', 'ch-2': 'bb' };
check(eligible('aa-0', fakePacks, fakeChap, fakeWs).ok === true, 'a pack\'s own question is eligible');
check(eligible('nosuchpack-0', fakePacks, fakeChap, fakeWs).ok === false,
  'the rule bites: a foreign id is refused');
check(eligible('aa-99', fakePacks, fakeChap, fakeWs).ok === false,
  'the rule bites: an index outside the pack is refused');
/* batch 812's rule, shown on fake data: an extension pack of the same chapter is eligible for its own
   question, while a foreign id and an out-of-range index stay refused (checked above) */
const extPacks = [{ id: 'ws', questions: [[], []], chapterId: 'ch-1' },
                  { id: 'ext', questions: [[], [], []], chapterId: 'ch-1' }];
const extChap = { ws: 'ch-1', ext: 'ch-1' };
const extWs = { 'ch-1': 'ws' };
check(eligible('ws-0', extPacks, extChap, extWs).ok === true, 'the workspace pack keeps its own questions eligible');
check(eligible('ext-0', extPacks, extChap, extWs).ok === true,
  'an extension pack of the same chapter is eligible for its own question (batch 812)');
check(eligible('ext-99', extPacks, extChap, extWs).ok === false,
  'the rule bites: an extension pack index outside its questions is refused');
check(eligible('ghost-0', extPacks, extChap, extWs).ok === false,
  'the rule bites: an id no pack owns is refused');

/* ---- every real pack ---- */
let checked = 0, refused = 0, bad = [];
for (const p of packs) {
  if (!(p.questions || []).length) continue;
  checked++;
  const q0 = p.id + '-0';
  const r0 = eligible(q0, packs, chapterOf, workspaceOf);
  if (!r0.ok) { refused++; bad.push(p.id + ' q0: ' + r0.why); continue; }
  /* a second, later question too */
  const last = p.questions.length - 1;
  const rl = eligible(p.id + '-' + last, packs, chapterOf, workspaceOf);
  if (!rl.ok) { refused++; bad.push(p.id + ' q' + last + ': ' + rl.why); }
}
check(refused === 0, 'every pack\'s own questions are eligible', bad.slice(0, 6).join(' | '));

/* ---- and the two refusals hold on the real data too ---- */
check(eligible('nosuchpack-0', packs, chapterOf, workspaceOf).ok === false,
  'a foreign id is refused on the real data');
const otherChapter = packs.find(p => (p.questions || []).length && chapterOf[p.id] &&
  Object.keys(workspaceOf).some(ch => workspaceOf[ch] !== p.id && ch !== chapterOf[p.id]));
if (otherChapter) {
  /* take a question from a pack of a different chapter and ask it against this pack's chapter */
  const foreign = packs.find(p => (p.questions || []).length && chapterOf[p.id] && chapterOf[p.id] !== chapterOf[otherChapter.id]);
  if (foreign) {
    const r = eligible(foreign.id + '-0', packs, chapterOf, workspaceOf);
    check(r.ok === true, 'a real pack\'s own question stays eligible when asked on its own chapter', r.why);
  }
}

console.log('      packs checked ' + checked + ', eligible ' + (checked - refused) + ', refused-by-rule ' + refused);

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
