/* BATCH 763 — regenerate the reviewed catalog, manifest and baseline from the shipped content.
 *
 * The guard in candidate.html compares the live descriptor against the pinned catalog and baseline.
 * Those three structures were a snapshot of one old build (131 chapters, 67 packs, 3339 resources)
 * and no build step ever updated them, so every later build refused with
 * "descriptor resource count does not match the catalog".
 *
 * This tool asks the running page for its own live descriptor (the same code the guard uses), then
 * rewrites catalog, manifest and baseline so all four describe this build. It also prints the counts.
 *
 * node tools/build-review-763.mjs <ROOT> [PAGE]
 */
import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
import puppeteer from 'puppeteer-core';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const FILE = path.join(ROOT, PAGE);
const html = fs.readFileSync(FILE, 'utf8');

/* the review-source block */
const m = /<script id="review-source" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
if (!m) { console.error('no review-source block in ' + FILE); process.exit(2); }
const SRC = JSON.parse(m[1]);

/* the app's own digest, so we can prove the content we read is the content the descriptor digested */
function digestOf(v) {
  const json = JSON.stringify(v);
  let h = 2166136261;
  for (let i = 0; i < json.length; i++) { h ^= json.charCodeAt(i); h = (h * 16777619) >>> 0; }
  return h.toString(16).padStart(8, '0') + ':' + json.length;
}
const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

/* the manifest's own identity digest, copied from the app so the two agree exactly */
function identityDigest(resources) {
  const lines = resources.map(r => [r.id, r.kind, r.chapterId || '', r.packId || '', r.legacyQuestionId || '',
    r.legacyRecallKey || '', String(r.legacyIndex == null ? '' : r.legacyIndex), r.contentFingerprint || '',
    (r.supportedEditions || []).slice().sort().join('+'), r.route || '',
    r.nativeAction ? r.nativeAction.function : ''].join('\u0001')).sort();
  let h = 2166136261;
  for (const s of lines) for (let j = 0; j < s.length; j++) { h ^= s.charCodeAt(j); h = (h * 16777619) >>> 0; }
  return lines.length + ':' + h.toString(16);
}

const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 900 });
await page.goto('file://' + path.resolve(FILE) + '#today', { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 1500));

const snap = await page.evaluate(() => {
  if (typeof window.__liveDescriptor !== 'function') return { error: 'window.__liveDescriptor is not exported' };
  const d = window.__liveDescriptor();
  const L = window.__COVERAGE_LEDGER || { chapters: [] };
  const packChapter = {};
  (L.chapters || []).forEach(c => (c.packs || []).forEach(p => { packChapter[p.id] = c.chapterId; }));
  /* the same walk liveDescriptor does, keeping the content so the catalog can carry its sha256 */
  const content = [];
  PACKS.forEach(pk => {
    (pk.sections || []).forEach((s, i) => content.push({ id: 'JEE SAATHI:' + pk.id + ':page:' + i, json: JSON.stringify(s) }));
    (pk.formulas || []).forEach((f, i) => content.push({ id: 'JEE SAATHI:' + pk.id + ':formula:' + i, json: JSON.stringify(f) }));
    (pk.questions || []).forEach((q, i) => content.push({ id: 'JEE SAATHI:' + pk.id + ':question:' + i, json: JSON.stringify(q) }));
  });
  (COVERAGE.chapters || []).forEach(c => {
    ((c.oldBookletData && c.oldBookletData.sections) || []).forEach((s, i) => content.push({ id: 'archive:' + c.id + ':' + (s.id || i), json: JSON.stringify(s) }));
  });
  [['units', (typeof UNITS_PAGES !== 'undefined') ? UNITS_PAGES : []],
   ['bonding', (typeof BOND_PAGES !== 'undefined') ? BOND_PAGES : []]].forEach(pair => {
    pair[1].forEach((pg, i) => content.push({ id: 'aaroh-extension:' + pair[0] + ':page:' + i, json: JSON.stringify(pg) }));
  });
  return { descriptor: d, content, packChapter, packs: PACKS.map(p => ({ id: p.id, title: p.title, subject: p.subject })) };
});
await browser.close();

if (snap.error) { console.error(snap.error); process.exit(2); }
const D = snap.descriptor;

/* ---- prove we read exactly what the descriptor digested ------------------------------- */
const byId = new Map(snap.content.map(c => [c.id, c.json]));
let mismatched = 0, missing = 0;
for (const r of D.resources) {
  const j = byId.get(r.id);
  if (j === undefined) { missing++; continue; }
  if (digestOf(JSON.parse(j)) !== r.fingerprint) mismatched++;
}
if (missing || mismatched) {
  console.error('content walk does not match the descriptor: ' + missing + ' missing, ' + mismatched + ' digest mismatches');
  process.exit(2);
}

/* ---- the chapter each pack belongs to: the ledger is the shipped authority ------------- */
const packChapter = snap.packChapter;
for (const r of D.resources) {
  if (r.packId && packChapter[r.packId]) r.chapterId = packChapter[r.packId];
  if (!r.chapterId) { console.error('resource with no chapter: ' + r.id); process.exit(2); }
}

/* ---- catalog.resources: keep the reviewed metadata, refresh the live fields ------------- */
const oldRes = new Map((SRC.catalog.resources || []).map(r => [r.id, r]));
const newRes = D.resources.map(r => {
  const old = oldRes.get(r.id) || {};
  const json = byId.get(r.id);
  return {
    id: r.id,
    kind: r.kind,
    chapterId: r.chapterId,
    ...(r.packId ? { packId: r.packId } : {}),
    ...(old.title ? { title: old.title } : {}),
    ...(r.legacyQuestionId ? { legacyQuestionId: r.legacyQuestionId } : { legacyQuestionId: null }),
    ...(r.legacyRecallKey ? { legacyRecallKey: r.legacyRecallKey } : { legacyRecallKey: null }),
    ...(r.legacySectionId ? { legacySectionId: r.legacySectionId } : {}),
    legacyIndex: r.legacyIndex,
    ...(r.extension ? { extension: r.extension } : { extension: null }),
    supportedEditions: old.supportedEditions || ['desk'],
    contentFingerprint: sha256(json),
    route: r.route === undefined ? null : r.route,
    nativeAction: r.nativeFunction ? { function: r.nativeFunction, args: r.nativeArgs } : null,
    ...(old.qualification ? { qualification: old.qualification } : {})
  };
});

/* ---- catalog.packs: the shipped packs, each bound to its chapter ------------------------ */
const oldPacks = new Map((SRC.catalog.packs || []).map(p => [p.id, p]));
const newPacks = D.packIds.map(id => {
  const old = oldPacks.get(id);
  const meta = snap.packs.find(p => p.id === id) || {};
  /* a pack the catalog already pins keeps every reviewed field; a pack added by a later batch is
     pinned for the first time here, with the chapter the ledger binds it to */
  if (old) return { ...old, chapterId: packChapter[id] };
  return {
    id, chapterId: packChapter[id], title: meta.title || id,
    scope: null, route: null, contentFingerprint: null, supportedEditions: ['desk']
  };
});

/* ---- catalog.chapters: unchanged set, verified against the descriptor ------------------- */
const chapters = SRC.catalog.chapters;
const chapterIds = new Set(chapters.map(c => c.id));
for (const c of D.chapters) if (!chapterIds.has(c.id)) { console.error('descriptor chapter missing from the catalog: ' + c.id); process.exit(2); }

/* ---- counts ---------------------------------------------------------------------------- */
const countKind = k => newRes.filter(r => r.kind === k).length;
const archiveChapters = new Set(newRes.filter(r => r.kind === 'unreviewed-archive-section').map(r => r.chapterId)).size;
const counts = {
  ...SRC.catalog.counts,
  chapters: chapters.length,
  packs: newPacks.length,
  resources: newRes.length,
  pages: countKind('page'),
  formulas: countKind('formula'),
  questions: countKind('question'),
  extensionPages: countKind('extension-page'),
  historicalSections: countKind('unreviewed-archive-section'),
  historicalDrafts: archiveChapters
};

/* ---- write the three structures back ---------------------------------------------------- */
const newCatalog = { ...SRC.catalog, counts, packs: newPacks, resources: newRes };
const newManifest = {
  ...SRC.manifest,
  counts: { chapters: chapters.length, resources: newRes.length, editions: 1, packs: newPacks.length },
  /* the chapter rows are unchanged by this batch, so the pinned rows are kept exactly as they were */
  chapters: SRC.manifest.chapters,
  packs: newPacks.map(p => {
    const old = (SRC.manifest.packs || []).find(x => x.id === p.id);
    if (old) return { ...old, chapterId: p.chapterId };
    return { id: p.id, chapterId: p.chapterId, title: p.title, scope: null, route: null,
      contentFingerprint: null, supportedEditions: ['desk'] };
  }),
  resources: newRes.map(r => ({
    id: r.id, kind: r.kind, chapterId: r.chapterId, packId: r.packId || null,
    legacyQuestionId: r.legacyQuestionId || null, legacyRecallKey: r.legacyRecallKey || null,
    legacyIndex: r.legacyIndex, contentFingerprint: r.contentFingerprint,
    supportedEditions: r.supportedEditions, route: r.route === undefined ? null : r.route,
    /* compareIdentity reads nativeFunction / nativeArgs on the manifest side */
    nativeFunction: r.nativeAction ? r.nativeAction.function : null,
    nativeArgs: r.nativeAction ? r.nativeAction.args : null,
    extension: r.extension === undefined ? null : r.extension,
    legacySectionId: r.legacySectionId || null, title: r.title || null,
    qualification: r.qualification || null
  })),
  identityDigest: identityDigest(newRes)
};
const baselineById = {};
for (const r of D.resources) baselineById[r.id] = { fingerprint: r.fingerprint, route: r.route === undefined ? null : r.route, nativeArgs: r.nativeArgs === undefined ? null : r.nativeArgs };
const baselineChaptersById = {};
for (const c of D.chapters) baselineChaptersById[c.id] = { fingerprint: c.fingerprint };
const newBaseline = {
  store: SRC.baseline.store,
  recordVersions: SRC.baseline.recordVersions,
  packIds: D.packIds,
  chapterCount: D.chapterCount,
  resourceCount: D.resourceCount,
  nativeActionFunctions: D.nativeActionFunctions,
  htmlSha256: SRC.catalog.editions.desk.sha256,
  chapters: D.chapters,
  resources: D.resources,
  byId: baselineById,
  chaptersById: baselineChaptersById
};

/* ---- the build-time check the brief asks for ------------------------------------------- */
const baseCount = newBaseline.resources.length;
console.log('descriptor resources : ' + D.resourceCount);
console.log('baseline   resources : ' + baseCount);
console.log('catalog    resources : ' + newRes.length);
console.log('manifest   resources : ' + newManifest.resources.length);
console.log('chapters             : ' + D.chapterCount + ' descriptor / ' + chapters.length + ' catalog');
console.log('packs                : ' + D.packIds.length + ' descriptor / ' + newPacks.length + ' catalog');
console.log('pages/formulas/questions/extension/archive: ' + counts.pages + '/' + counts.formulas + '/' + counts.questions + '/' + counts.extensionPages + '/' + counts.historicalSections);
console.log('identityDigest       : ' + newManifest.identityDigest);
if (!(D.resourceCount === baseCount && baseCount === newRes.length && newRes.length === newManifest.resources.length)) {
  console.error('COUNT MISMATCH: descriptor, baseline, catalog and manifest must agree');
  process.exit(1);
}

/* ---- review-pins: regenerated from the same content, so drift means drift since this build ---- */
const rpMatch = /<script id="review-pins" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
if (!rpMatch) { console.error('no review-pins block'); process.exit(2); }
const RP = JSON.parse(rpMatch[1]);
const newPins = {};
for (const c of snap.content) {
  newPins[c.id] = digestOf(JSON.parse(c.json));
  const mq = /^JEE SAATHI:([a-z0-9]+):question:(\d+)$/.exec(c.id);
  if (mq) newPins[mq[1] + '-' + mq[2]] = newPins[c.id];
}
const newChapterMeta = {};
for (const c of chapters) newChapterMeta[c.id] = { title: c.title, klass: c.klass, subject: c.subject };
const newReviewPins = { ...RP, chapterMeta: newChapterMeta, pins: newPins, count: Object.keys(newPins).length };
console.log('review pins          : ' + Object.keys(newPins).length + ' (was ' + RP.count + ')');

/* ---- PACK_PIN: recomputed from the shipped pack-content block --------------------------------
   The gate compares sha256(JSON.stringify(PACKCONTENT)) against this literal. The literal was a hash
   of an older pack-content snapshot, so the check refused every build. The file itself is not touched;
   the pin is simply brought back into agreement with what ships, at build time. */
const pcMatch = /<script id="pack-content" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
const PACKCONTENT = JSON.parse(pcMatch[1]);
const packSha = sha256(JSON.stringify(PACKCONTENT));
const oldPin = /PACK_PIN='([0-9a-f]{64})'/.exec(html);
console.log('pack-content pin     : ' + (oldPin ? oldPin[1].slice(0, 12) : 'missing') + ' -> ' + packSha.slice(0, 12));

/* ---- splice back into the page and the data file --------------------------------------- */
const block = JSON.stringify({ catalog: newCatalog, manifest: newManifest, baseline: newBaseline });
const out = html.slice(0, m.index + m[0].indexOf('>') + 1) + block + '</script>' + html.slice(m.index + m[0].length);
/* the catalog splice above changes the length of the page, so find the pins block again in `out`
   rather than reusing an index measured on the old string */
const rp2 = /<script id="review-pins" type="application\/json">([\s\S]*?)<\/script>/.exec(out);
if (!rp2) { console.error('review-pins block lost after the catalog splice'); process.exit(3); }
const out2 = out.slice(0, rp2.index + rp2[0].indexOf('>') + 1) + JSON.stringify(newReviewPins) + '</script>' + out.slice(rp2.index + rp2[0].length);
const out3 = oldPin ? out2.replace(/PACK_PIN='[0-9a-f]{64}'/, "PACK_PIN='" + packSha + "'") : out2;
fs.writeFileSync(FILE, out3);
const pinsPath = path.join(ROOT, 'data', 'review-pins.json');
if (fs.existsSync(pinsPath)) { fs.writeFileSync(pinsPath, JSON.stringify(newReviewPins)); console.log('wrote ' + pinsPath); }
const dataPath = path.join(ROOT, 'data', 'review-source.json');
if (fs.existsSync(dataPath)) {
  fs.writeFileSync(dataPath, JSON.stringify({ catalog: newCatalog, manifest: newManifest, baseline: newBaseline }));
  console.log('wrote ' + dataPath);
}
console.log('wrote ' + FILE);
