/* BATCH 765 — write every pack's scope note from the NTA 2026 syllabus data.
 * node tools/build-scopes-765.mjs <ROOT> [PAGE]
 * Rewrites only the "scope" field of each pack. Nothing else in the page is touched. */
import fs from 'fs'; import path from 'path';
import { scopeNote, analyse } from './scope-765-lib.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const FILE = path.join(ROOT, PAGE);
let html = fs.readFileSync(FILE, 'utf8');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'nta-2026-scopes.json'), 'utf8'));

/* pack -> chapter, from the ledger the app ships */
const lm = /window\.__COVERAGE_LEDGER=(\{[\s\S]*?\});<\/script>/.exec(html);
const ledger = JSON.parse(lm[1]);
const packChapter = {};
for (const c of ledger.chapters) for (const p of (c.packs || [])) packChapter[p.id] = c.chapterId;

function packSpan(h, id) {
  const at = h.indexOf('{"id":"' + id + '"}') >= 0 ? h.indexOf('{"id":"' + id + '"}') : h.indexOf('{"id":"' + id + '"', h.indexOf('const PACKS = '));
  let d = 0, inS = false, es = false;
  for (let k = at; k < h.length; k++) {
    const c = h[k];
    if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; }
    if (c === '"') { inS = true; continue; }
    if (c === '{') d++; else if (c === '}') { d--; if (d === 0) return [at, k + 1]; }
  }
  return null;
}

const start = html.indexOf('const PACKS = [') + 'const PACKS = '.length;
let packs;
try { packs = JSON.parse(html.slice(start, (() => { let d = 0, inS = false, es = false; for (let k = start; k < html.length; k++) { const c = html[k]; if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; } if (c === '"') { inS = true; continue; } if (c === '[') d++; else if (c === ']') { d--; if (d === 0) return k + 1; } } })())); } catch (e) { console.error('cannot parse PACKS: ' + e.message); process.exit(2); }

let written = 0, skipped = [], partial = [];
const rows = [];
const byChapter = {};
for (const p of packs) { const c = packChapter[p.id]; if (c) (byChapter[c] = byChapter[c] || []).push(p); }
for (const pack of packs) {
  const cid = packChapter[pack.id];
  if (!cid) { skipped.push(pack.id + ' (no chapter)'); continue; }
  const note = scopeNote(byChapter[cid] || [pack], cid, data);
  if (!note) { skipped.push(pack.id + ' (' + cid + ' has no NTA unit)'); continue; }
  const a = analyse(byChapter[cid] || [pack], cid, data);
  rows.push({ pack: pack.id, chapter: cid, covered: a.covered.length, missing: a.missing.length, missingList: a.missing });
  if (a.missing.length) partial.push(cid);

  /* replace only the scope value inside this pack's object */
  const span = packSpan(html, pack.id);
  if (!span) { skipped.push(pack.id + ' (span not found)'); continue; }
  const obj = html.slice(span[0], span[1]);
  const m = /"scope":\s*"(?:[^"\\]|\\.)*"/.exec(obj);
  if (!m) { skipped.push(pack.id + ' (no scope field)'); continue; }
  const replaced = obj.slice(0, m.index) + '"scope":' + JSON.stringify(note) + obj.slice(m.index + m[0].length);
  html = html.slice(0, span[0]) + replaced + html.slice(span[1]);
  written++;
}

fs.writeFileSync(FILE, html);
console.log('scope notes written : ' + written);
console.log('packs with no unit  : ' + skipped.length + (skipped.length ? ' -> ' + skipped.join(', ') : ''));
console.log('packs with missing syllabus items: ' + partial.length);
const seenCh = new Set();
for (const r of rows.filter(x => x.missing)) { if (seenCh.has(r.chapter)) continue; seenCh.add(r.chapter); console.log('  MISSING ' + r.chapter + ' :: ' + r.missingList.join(' | ')); }
