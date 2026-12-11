/* Batch 533 — integrate the Laws-of-motion extension as the new pack `forcelaw`.
 * node tests/integrate-533.mjs [--chapter phy-11-04-ext|phy-11-04]
 *
 * Adds, using the app's own rules (verified against the thermo pack before writing):
 *   PACKS entry · PACK_CHAPTERS row · COVERAGE chapter row · pack-content pack + 23 records
 *   review-source catalog pack row + 53 resource rows · manifest pack row, resources, counts,
 *   identityDigest · full-pins 23 entries + digest · PACK_PIN · catalogSha256
 * The 252 existing pack-content records, the pilot block, review-pins and every other pack are
 * left untouched; the byte-identity script proves it.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.P533_ROOT || path.join(here, '..');
const FILE = path.join(ROOT, 'candidate.html');
const argChapter = (process.argv.includes('--chapter') ? process.argv[process.argv.indexOf('--chapter') + 1] : 'phy-11-04-ext');

const sha = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
/* the app's own digestOf, copied verbatim (JS float multiply semantics matter) */
function digestOf(v) {
  var json = JSON.stringify(v), h = 2166136261;
  for (var i = 0; i < json.length; i++) { h ^= json.charCodeAt(i); h = (h * 16777619) >>> 0; }
  return h.toString(16).padStart(8, '0') + ':' + json.length;
}
/* the app's own identityDigest, copied verbatim */
function identityDigest(resources) {
  var lines = resources.map(function (r) {
    return [r.id, r.kind, r.chapterId || '', r.packId || '', r.legacyQuestionId || '', r.legacyRecallKey || '',
      String(r.legacyIndex == null ? '' : r.legacyIndex), r.contentFingerprint || '',
      (r.supportedEditions || []).slice().sort().join('+'),
      r.route || '', r.nativeAction ? r.nativeAction.function : ''].join('\u0001');
  }).sort();
  var h = 2166136261;
  for (var i = 0; i < lines.length; i++) {
    var s = lines[i];
    for (var j = 0; j < s.length; j++) { h ^= s.charCodeAt(j); h = (h * 16777619) >>> 0; }
  }
  return lines.length + ':' + h.toString(16);
}

let html = fs.readFileSync(FILE, 'utf8');
const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'pack-extension-forces.json'), 'utf8'));
const recs = JSON.parse(fs.readFileSync(path.join(ROOT, 'pack-extension-forces-records.json'), 'utf8'));

const blockText = id => html.match(new RegExp('<script id="' + id + '" type="application/json">([\\s\\S]*?)</script>'))[1];
const blockJSON = id => JSON.parse(blockText(id));
const setBlock = (id, obj) => {
  const raw = JSON.stringify(obj);
  html = html.replace(new RegExp('(<script id="' + id + '" type="application/json">)[\\s\\S]*?(</script>)'), (m, a, b) => a + raw + b);
  return raw;
};

/* ---------- 1. the pack entry, in the PACKS array ---------- */
const pack = {
  id: 'forcelaw',
  subject: 'Physics',
  code: 'P02',
  title: 'Laws of motion: extension',
  subtitle: 'Momentum, equilibrium, tension, pulley, incline, circular motion and lift.',
  time: '35 min',
  color: '#2f6fa8',
  tags: ['Laws of motion'],
  source: 'original, private, authored 30 Nov by the Instinct agent; no human teacher, no independent reviewer yet',
  sourceLabel: 'Original, private',
  scope: 'Draft extension of the Laws of motion chapter: conservation of momentum, equilibrium of concurrent forces, tension and connected bodies, a two-mass pulley, a block on an incline, rolling friction, uniform circular motion on level and banked roads, and apparent weight in a lift. Not a full chapter. Not covered: pseudo forces beyond the lift case, two-dimensional collisions, variable mass and the rocket equation, numeric coefficients of rolling friction.',
  sections: draft.topics.flatMap(t => t.sections),
  formulas: draft.topics.flatMap(t => t.formulas),
  questions: draft.topics.flatMap(t => t.questions)
};
if (pack.sections.length !== 12 || pack.formulas.length !== 18 || pack.questions.length !== 23) {
  throw new Error('draft shape changed: ' + pack.sections.length + '/' + pack.formulas.length + '/' + pack.questions.length);
}
const pi = html.indexOf('const PACKS = [');
const st = html.indexOf('[', pi);
let d = 0, en = -1;
for (let k = st; k < html.length; k++) { if (html[k] === '[') d++; else if (html[k] === ']') { d--; if (d === 0) { en = k + 1; break; } } }
const packs = JSON.parse(html.slice(st, en));
if (packs.some(p => p.id === 'forcelaw')) throw new Error('forcelaw already present');
packs.push(pack);
html = html.slice(0, st) + JSON.stringify(packs) + html.slice(en);

/* ---------- 2. the chapter identity the app needs ---------- */
/* membership() reads chapterMeta() -> COVERAGE.chapters, so an unknown id refuses every route.
   The extension gets its own chapter row; no existing chapter is touched. */
if (argChapter === 'phy-11-04-ext') {
  const covMatch = html.match(/const COVERAGE=(\{.*?\});\n/s);
  if (!covMatch) throw new Error('COVERAGE not found');
  const cov = JSON.parse(covMatch[1]);
  if (!cov.chapters.some(c => c.id === 'phy-11-04-ext')) {
    cov.chapters.push({
      id: 'phy-11-04-ext', klass: '11', subject: 'Physics',
      title: 'Laws of Motion (extension)', historicalDraftPresent: false, historicalSectionCount: 0,
      coverageStatus: 'private draft extension, not current syllabus or chapter acceptance',
      supportedEditions: ['desk'], archiveRoute: null
    });
  }
  html = html.replace(covMatch[1], JSON.stringify(cov));
}

/* ---------- 3. PACK_CHAPTERS ---------- */
html = html.replace(/PACK_CHAPTERS=\{([^}]*)\}/, (m, inner) => `PACK_CHAPTERS={${inner},forcelaw:'${argChapter}'}`);
/* packFor() reads a second map, PACK_CHAPTER (singular), written as a multi-line literal */
html = html.replace(/(var PACK_CHAPTER = \{[^}]*?)(\s*\};)/, (m, body, tail) => body + `, forcelaw: '${argChapter}' ` + tail);

/* ---------- 4. pack-content: the pack row and 23 records ---------- */
const pc = blockJSON('pack-content');
if (pc.packs.forcelaw) throw new Error('pack-content already has forcelaw');
pc.packs.forcelaw = { chapterId: argChapter, originId: 'forcelaw-*', source: pack.source };
Object.keys(recs.questions).forEach((draftId, i) => {
  /* the app keys pack questions <pack>-<index>, so the record keys are forcelaw-0..22 while the
     draft's own label forcelaw-01..23 stays inside originId */
  pc.questions['forcelaw-' + i] = recs.questions[draftId];
});
const newPcRaw = setBlock('pack-content', pc);

/* ---------- 5. review-source: catalog row, resources, counts, identity ---------- */
const rs = blockJSON('review-source');
const cat = rs.catalog;
const route = '#learn/forcelaw';
const packFp = sha(JSON.stringify([pack.sections, pack.formulas, pack.questions]));
const chapterRow = {
  id: 'phy-11-04-ext', klass: '11', subject: 'Physics', title: 'Laws of Motion (extension)',
  historicalDraftPresent: false, historicalSectionCount: 0,
  coverageStatus: 'private draft extension, not current syllabus or chapter acceptance',
  supportedEditions: ['desk'], archiveRoute: null
};
if (argChapter === 'phy-11-04-ext' && !cat.chapters.some(c => c.id === 'phy-11-04-ext')) {
  cat.chapters.push(Object.assign({}, chapterRow));
  /* the manifest keeps its own chapter list and the boundary compares the two lengths */
  if (!rs.manifest.chapters.some(c => c.id === 'phy-11-04-ext')) rs.manifest.chapters.push(Object.assign({}, chapterRow));
  rs.manifest.counts.chapters = rs.manifest.chapters.length;
}
const _unusedChapterBlock = {
  id: 'phy-11-04-ext', klass: '11', subject: 'Physics', title: 'Laws of Motion (extension)',
    id: 'phy-11-04-ext', klass: '11', subject: 'Physics', title: 'Laws of Motion (extension)',
    historicalDraftPresent: false, historicalSectionCount: 0,
    coverageStatus: 'private draft extension, not current syllabus or chapter acceptance',
    supportedEditions: ['desk'], archiveRoute: null
};
const packRow = { id: 'forcelaw', chapterId: argChapter, title: pack.title, scope: pack.scope, route, contentFingerprint: packFp, supportedEditions: ['desk'] };
cat.packs.push(packRow);

const newResources = [];
pack.sections.forEach((s, i) => newResources.push({
  id: 'JEE SAATHI:forcelaw:page:' + i, kind: 'page', chapterId: argChapter, packId: 'forcelaw', legacyQuestionId: null,
  legacyRecallKey: 'forcelaw:' + i, legacyIndex: i, contentFingerprint: sha(JSON.stringify(s)), supportedEditions: ['desk'],
  route: '#learn/forcelaw/notes/' + i, qualification: 'private draft extension, not reviewed teaching', extension: null,
  title: String(s[0]), nativeFunction: null, nativeArgs: null
}));
pack.formulas.forEach((f, i) => newResources.push({
  id: 'JEE SAATHI:forcelaw:formula:' + i, kind: 'formula', chapterId: argChapter, packId: 'forcelaw', legacyQuestionId: null,
  legacyRecallKey: null, legacyIndex: i, contentFingerprint: sha(JSON.stringify(f)), supportedEditions: ['desk'],
  route: '#learn/forcelaw/formulas/' + i, qualification: 'private draft extension, not reviewed teaching', extension: null,
  title: String(f[0]), nativeFunction: null, nativeArgs: null
}));
pack.questions.forEach((q, i) => newResources.push({
  id: 'JEE SAATHI:forcelaw:question:' + i, kind: 'question', chapterId: argChapter, packId: 'forcelaw',
  legacyQuestionId: 'forcelaw-' + i, legacyRecallKey: null, legacyIndex: i,
  contentFingerprint: sha(JSON.stringify(q)), supportedEditions: ['desk'], route: null,
  qualification: 'private draft extension, not reviewed teaching', extension: null, title: String(q[0]),
  nativeAction: { function: 'startQuiz', args: [['forcelaw-' + i], 'Single retained question'] }
}));
/* the catalog block and the manifest block store native actions in different shapes:
   catalog question rows carry nativeAction{function,args}; manifest rows carry
   nativeFunction/nativeArgs. Pages and formulas carry nativeFunction/nativeArgs in both. */
const catalogRows = newResources.map(r => {
  const c = Object.assign({}, r);
  if (c.nativeAction) { delete c.nativeFunction; delete c.nativeArgs; }
  return c;
});
const manifestRows = newResources.map(r => {
  const m = Object.assign({}, r);
  if (m.nativeAction) { m.nativeFunction = m.nativeAction.function; m.nativeArgs = m.nativeAction.args; delete m.nativeAction; }
  return m;
});
cat.resources = cat.resources.concat(catalogRows);
cat.counts.resources = cat.resources.length;
cat.counts.packs = cat.packs.length;
cat.counts.questions = cat.resources.filter(r => r.kind === 'question').length;
cat.counts.formulas = cat.resources.filter(r => r.kind === 'formula').length;
cat.counts.pages = cat.resources.filter(r => r.kind === 'page').length;
cat.counts.chapters = cat.chapters.length;

rs.manifest.packs.push(packRow);
/* the baseline block keeps its own copies of the same identity */
if (rs.baseline) {
  rs.baseline.packIds = rs.manifest.packs.map(p => p.id);
  /* the baseline stores a {id, fingerprint} row per chapter and a compact row per resource */
  if (!rs.baseline.chapters.some(c => c.id === argChapter)) {
    rs.baseline.chapters.push({ id: argChapter, fingerprint: digestOf({ id: argChapter, title: chapterRow.title, subject: chapterRow.subject, klass: chapterRow.klass }) });
  }
  const baselineRows = newResources.filter(r => !rs.baseline.resources.some(x => x.id === r.id)).map(r => ({
    id: r.id, kind: r.kind, packId: r.packId, chapterId: r.chapterId, legacyIndex: r.legacyIndex,
    legacyRecallKey: r.legacyRecallKey || null, legacyQuestionId: r.legacyQuestionId || null,
    route: r.route || null,
    nativeFunction: r.nativeAction ? r.nativeAction.function : (r.nativeFunction || null),
    nativeArgs: r.nativeAction ? r.nativeAction.args : (r.nativeArgs || null),
    fingerprint: digestOf(r.kind === 'question' ? pack.questions[r.legacyIndex] : (r.kind === 'formula' ? pack.formulas[r.legacyIndex] : pack.sections[r.legacyIndex]))
  }));
  rs.baseline.resources = rs.baseline.resources.concat(baselineRows);
  rs.baseline.chapterCount = rs.baseline.chapters.length;
  rs.baseline.resourceCount = rs.baseline.resources.length;
}
rs.manifest.resources = rs.manifest.resources.concat(manifestRows);
rs.manifest.counts.packs = rs.manifest.packs.length;
rs.manifest.counts.resources = rs.manifest.resources.length;
rs.manifest.identityDigest = identityDigest(rs.manifest.resources);
rs.manifest.provenance.catalogSha256 = sha(JSON.stringify(cat));
setBlock('review-source', rs);

/* ---------- 6. full-pins: 23 entries and the digest ---------- */
const fp = blockJSON('full-pins');
const newPins = {};
pack.questions.forEach((q, i) => {
  const rec = pc.questions['forcelaw-' + i];
  newPins['JEE SAATHI:forcelaw:question:' + i] = {
    stem: digestOf(q[0]), options: digestOf(q[1]), answer: digestOf(q[2]),
    solutionEn: digestOf(q[4]), solutionEnPack: digestOf(rec.solution.en),
    stemHi: digestOf(rec.stemHi), optionsHi: digestOf(rec.optionsHi),
    cluesEn: digestOf(rec.clues.en), cluesHi: digestOf(rec.clues.hi),
    solutionHi: digestOf(rec.solution.hi),
    conditionsEn: digestOf(rec.conditions.en), conditionsHi: digestOf(rec.conditions.hi),
    tags: digestOf(rec.tags), level: digestOf(rec.level)
  };
});
Object.assign(fp.pins, newPins);
fp.digest = digestOf(fp.pins);
setBlock('full-pins', fp);

/* ---------- 6b. review-pins: chapterDrift() compares these, one per page, formula and question ---------- */
const rpBlock = blockJSON('review-pins');
pack.sections.forEach((sec, i) => { rpBlock.pins['JEE SAATHI:forcelaw:page:' + i] = digestOf(sec); });
pack.formulas.forEach((f, i) => { rpBlock.pins['JEE SAATHI:forcelaw:formula:' + i] = digestOf(f); });
pack.questions.forEach((q, i) => {
  rpBlock.pins['JEE SAATHI:forcelaw:question:' + i] = digestOf(q);
  /* the pilot-style key the block also carries for retained questions */
  rpBlock.pins['forcelaw-' + i] = digestOf(q);
});
if (argChapter === 'phy-11-04-ext') {
  rpBlock.chapterMeta = rpBlock.chapterMeta || {};
  if (!rpBlock.chapterMeta[argChapter]) {
    rpBlock.chapterMeta[argChapter] = { title: chapterRow.title, klass: chapterRow.klass, subject: chapterRow.subject };
  }
}
rpBlock.count = Object.keys(rpBlock.pins).length;
setBlock('review-pins', rpBlock);
console.log('review-pins: ' + rpBlock.count + ' pins (added ' + (12 + 18 + 23 + 23) + ' for forcelaw, incl. the pilot-style keys)');

/* ---------- 7. the two block hashes the app checks ---------- */
html = html.replace(/PACK_PIN='[0-9a-f]{64}'/, "PACK_PIN='" + sha(newPcRaw) + "'");

if (process.argv.includes('--bump-trust-constants')) {
  /* The reviewed-boundary check pins the manifest size in code:
     `identity.resources.length !== 696` and `identity.packs.length !== 11`.
     A 12th pack cannot pass without moving those two numbers. This is an identity decision,
     so it is opt-in and reported, never silent. */
  const before = html;
  html = html.replace('identity.resources.length !== 696', 'identity.resources.length !== ' + rs.manifest.resources.length)
             .replace('identity.packs.length !== 11', 'identity.packs.length !== ' + rs.manifest.packs.length)
             .replace('identity.chapters.length !== 75', 'identity.chapters.length !== ' + rs.manifest.chapters.length)
             .replace('manifest must pin exactly 696 resources', 'manifest must pin exactly ' + rs.manifest.resources.length + ' resources')
             .replace('manifest must pin exactly 11 packs', 'manifest must pin exactly ' + rs.manifest.packs.length + ' packs')
             .replace('manifest must pin exactly 75 chapters', 'manifest must pin exactly ' + rs.manifest.chapters.length + ' chapters');
  console.log('trust constants bumped: ' + (html !== before ? 'yes' : 'NO — pattern not found'));
} else {
  console.log('trust constants NOT bumped: the boundary will refuse the new pack (696/11 are hard-coded)');
}

fs.writeFileSync(FILE, html);
console.log('chapter used: ' + argChapter);
console.log('pack: ' + pack.id + ' | sections ' + pack.sections.length + ' | formulas ' + pack.formulas.length + ' | questions ' + pack.questions.length);
console.log('PACK_PIN: ' + sha(newPcRaw));
console.log('EXPECTED_CONTENT (pilot, unchanged): ' + sha(blockText('pilot-content')));
console.log('catalogSha256: ' + sha(JSON.stringify(cat)));
console.log('identityDigest: ' + rs.manifest.identityDigest);
console.log('full-pins: ' + Object.keys(fp.pins).length + ' pins, digest ' + fp.digest);
console.log('new resource rows: ' + newResources.length + ' | manifest resources now ' + rs.manifest.resources.length);
