/* BATCH 830 — every paragraph written into a note section now reaches the page.

   Before this batch sectionHTML() read s[0]..s[4] only, so paragraphs at index 5 and beyond were written
   into the content but shown nowhere. They now render in a "GOING DEEPER" block after the recall block.

   node tests/render-830.test.mjs <ROOT> [PAGE] [TAG] */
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

/* ---- 1. the renderer reads past s[4] ---- */
check(/s\.slice\(5\)/.test(html), 'sectionHTML() slices the section past index 4');
check(/GOING DEEPER/.test(html), 'the extra paragraphs carry a GOING DEEPER eyebrow');
check(/\.deeper\s*\{/.test(html), 'the deeper block has its own style');
check(/@media print\{[^}]*\.deeper/.test(html) || /\.deeper\{[^}]*break-inside:avoid/.test(html),
  'the deeper block is protected from a page split in print');

/* the block must be guarded so a section without extra fields renders nothing new */
check(/more\.length\?/.test(html), 'the deeper block is emitted only when the section really has extra paragraphs');

/* ---- 2. the data: which sections carry extra fields, and how many paragraphs ---- */
const withExtra = [];
let extraParas = 0;
for (const p of packs) {
  (p.sections || []).forEach((s, i) => {
    const more = Array.isArray(s) ? s.slice(5).filter(x => String(x || '').trim()) : [];
    if (more.length) { withExtra.push(p.id + ' #' + i + ' (' + more.length + ')'); extraParas += more.length; }
  });
}
console.log('      sections with extra paragraphs: ' + withExtra.length + ', paragraphs: ' + extraParas);
check(withExtra.length > 0, 'some sections really do carry extra paragraphs', withExtra.slice(0, 3).join(', '));

/* ---- 3. a simulated render must include every extra paragraph ---- */
function esc(x) { return String(x === undefined || x === null ? '' : x); }
function renderSection(s) {
  const more = (Array.isArray(s) ? s.slice(5) : []).filter(x => String(x || '').trim());
  return (more.length ? '<div class="deeper">' + more.map(x => '<p>' + esc(x) + '</p>').join('') + '</div>' : '');
}
const sample = packs.find(p => (p.sections || []).some(s => Array.isArray(s) && s.length > 5));
const sIdx = sample.sections.findIndex(s => Array.isArray(s) && s.length > 5);
const rendered = renderSection(sample.sections[sIdx]);
const wantParas = sample.sections[sIdx].slice(5).filter(x => String(x || '').trim()).length;
const gotParas = (rendered.match(/<p>/g) || []).length;
check(gotParas === wantParas, 'every extra paragraph of a real section gets its own <p>',
  gotParas + ' of ' + wantParas);

/* ---- 4. a section without extra fields renders no block ---- */
check(renderSection(['t', 'b', 'e', 'tr', 'q']) === '', 'a five-field section renders no deeper block');
check(renderSection(['t', 'b', 'e']) === '', 'a three-field section renders no deeper block');

/* ---- 5. bite-test: dropping the slice would lose paragraphs ---- */
const fakeS = ['t', 'b', 'e', 'tr', 'q', 'extra one', 'extra two'];
check(renderSection(fakeS).match(/<p>/g).length === 2, 'the bite-test: two extra paragraphs render as two <p>');
check(renderSection(fakeS.slice(0, 5)) === '', 'the bite-test: slicing them away leaves no block');

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
