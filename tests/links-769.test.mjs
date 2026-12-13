/* BATCH 769 / 770 — the build must not ask for files it does not ship.
   Parses candidate.html, collects every <script src>, every <link href> and the manifest link, and
   fails if any of them names a file that is not in the zip. Also fails if the 26 dead script
   references this batch removed come back, and if it cannot parse the document at all.

   node tests/links-769.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs'; import path from 'path';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' :: ' + detail : ''}`); ok ? pass++ : fail++; };

const file = path.join(ROOT, PAGE);
check(fs.existsSync(file), 'the page is on disk', PAGE);
const html = fs.readFileSync(file, 'utf8');

/* the 24 tags and the manifest link batch 769 removed, plus the two equally dead ones it found */
const REMOVED = ['coach-module.js', 'media-explanations.js', 'notes-sample.js', 'hub-tools-sample.js',
  'notes-forces.js', 'sync-core.js', 'sync-mock-remote.js', 'sync-queue.js', 'sync-mock-screen.js',
  'vertical-circle-exercise.js', 'html2canvas.min.js', 'screen-crop.js', 'reader-entry.js',
  'task-registry247.js', 'hub248.js', 'chapter-resume250.js', 'reading-resume252.js',
  'reading-resume263.js', 'focusdesk253.js', 'focusdesk254.js', 'mistake-review236.js',
  'direction436.js', 'chapter-backup441.js', 'draft-recovery452.js',
  'slope-extension.mjs', 'coach-local-prep455.mjs'];

const scripts = [...html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi)].map(m => m[1]);
const manifests = [...html.matchAll(/<link\b[^>]*\brel\s*=\s*["']manifest["'][^>]*>/gi)].map(m => m[0]);
const manifestHref = (manifests[0] || '').match(/href\s*=\s*["']([^"']+)["']/);
const links = [...html.matchAll(/<link\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/gi)].map(m => m[1]);

console.log(`      script src references: ${scripts.length}`);
console.log(`      manifest links: ${manifests.length}${manifestHref ? ' -> ' + manifestHref[1] : ''}`);
for (const s of scripts) console.log(`        ${s}`);

check(scripts.length === 0, 'the page asks for no external script', scripts.join(', '));
check(manifests.length <= 1, 'the page carries at most one manifest link', String(manifests.length));

/* nothing that was removed may come back */
const back = REMOVED.filter(n => html.includes(n));
check(back.length === 0, 'none of the 26 removed references is back in the page', back.join(', '));

/* every reference the page makes must exist next to it — script, manifest and icons alike */
const localRefs = [...new Set(scripts.concat(links).concat(manifestHref ? [manifestHref[1]] : [])
  .filter(h => !/^(https?:|data:|mailto:|#)/.test(h))
  .map(h => h.replace(/^\.\//, '').split('?')[0]))];
const missing = localRefs.filter(f => !fs.existsSync(path.join(ROOT, f)));
console.log(`      local references checked: ${localRefs.length} (${localRefs.join(', ')})`);
check(missing.length === 0, 'every file the page references exists in the zip', missing.join(', '));
check(localRefs.length > 0, 'the page references at least the manifest and its icons, so the check is not empty',
  String(localRefs.length));

/* the page still carries its own inline code: a document with no script at all is not this build */
const inline = [...html.matchAll(/<script\b(?![^>]*\bsrc)[^>]*>/gi)].length;
check(inline > 5, 'the page still carries its inline script blocks', `${inline} inline scripts`);

/* the guard against passing by checking nothing */
check(REMOVED.length >= 26, 'the dead-reference list is populated, so the check has something to test', `${REMOVED.length} names`);
check(/<html/i.test(html) && /<\/html>/i.test(html), 'the document parsed as a whole page');

console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}  [${TAG}]`);
process.exit(fail ? 1 : 0);
