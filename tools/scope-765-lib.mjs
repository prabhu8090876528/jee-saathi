/* BATCH 765 — the shared rule that both the scope generator and the scope suite use.
   A syllabus phrase counts as taught by a pack when enough of its own words appear in the pack's
   notes and formulas. Nothing here is tuned per chapter. */

const STOP = new Set(('a an the of and or to in on for with its their by as at from into is are be ' +
  'that this these those it such other various including etc').split(' '));

/* words that carry no topic: they decide nothing about whether a sub-topic is taught */
const GENERIC = new Set(('concept concepts nature law laws theory chemical general basic simple type types ' +
  'idea ideas important feature features application applications use uses different elementary principle ' +
  'principles method methods relation relations form forms various including their its idea').split(' '));

export function tokens(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .map(w => w.replace(/(ing|ed|es|s)$/, ''))
    .filter(w => w.length > 1 && !STOP.has(w) && !GENERIC.has(w));
}

/* the text a pack actually teaches: every note section and every formula card */
export function packText(pack) {
  const parts = [];
  (pack.sections || []).forEach(s => parts.push(s.join(' ')));
  (pack.formulas || []).forEach(f => parts.push(f.join(' ')));
  return tokens(parts.join(' ')).join(' ');
}

const SHARE = 0.6;

/* a phrase is taught when at least 60% of its own content words are in the pack text */
/* a word counts as present when the pack carries it or a longer word built on the same stem
   (stoichiometry / stoichiometric, formulae / formula, percentage / percent) */
function present(w, have) {
  if (have.has(w)) return true;
  const stem = w.slice(0, Math.max(4, w.length - 3));
  for (const h of have) if (h.startsWith(stem) || w.startsWith(h.slice(0, Math.max(4, h.length - 3)))) return true;
  return false;
}

export function taught(phrase, packTokens) {
  const want = tokens(phrase);
  if (!want.length) return true;
  const have = new Set(packTokens.split(' '));
  const hit = want.filter(w => present(w, have)).length;
  return hit / want.length >= SHARE;
}

/* the analysis is per chapter: a chapter's unit phrases are judged against the union of that
   chapter's packs, because the status belongs to the chapter, not to one pack */
export function analyse(packOrPacks, chapterId, data) {
  const entry = (data.chapters || {})[chapterId];
  if (!entry) return null;
  const packs = Array.isArray(packOrPacks) ? packOrPacks : [packOrPacks];
  const text = packs.map(packText).join(' ');
  const covered = [], missing = [];
  for (const p of entry.phrases) (taught(p, text) ? covered : missing).push(p);
  return { unit: entry.unitTitle || entry.unit, covered, missing };
}

/* the generated note. One shape, so the status rule and the text cannot disagree. */
export function scopeNote(pack, chapterId, data) {
  const a = analyse(pack, chapterId, data);
  if (!a) return null;
  const head = 'NTA 2026 ' + String(a.unit).replace(/\.$/, '') + '. ';
  const teaches = 'This pack teaches ' + a.covered.join('; ') + '. ';
  if (!a.missing.length) {
    return head + teaches + 'Every sub-topic the unit names for this chapter is covered, and the chapter is marked present.';
  }
  return head + teaches +
    'Not a full chapter: the unit also names ' + a.missing.join('; ') +
    ', which this pack does not teach. Those are listed as missing, and the chapter is marked partial until a content batch fills them.';
}
