/* BATCH 818 — the print-all surface stays clean.

   Two real defects were measured on the s817 PDF:
     - the last pages carried the app's own chrome (Today catch-up, unit converter, gap finder, research
       panel) because those tools were appended to #content after the print-all view rendered
     - every page carried the page number twice: the sheet's own marker and the browser footer

   This suite is static (no browser) and checks the three things that keep those fixed:
     1. the print-all view replaces #content rather than appending to it
     2. the print sheet hides the app's own number, the storage banner and the first-run modal
     3. the residue strings never appear inside the print-all section

   node tests/printall-818.test.mjs <ROOT> [PAGE] [TAG] */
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

/* ---- 1. the route renders by replacing #content ---- */
check(/#content'\)\.innerHTML=html;/.test(html) || /\.innerHTML\s*=\s*html;/.test(html),
  'the router replaces #content with the rendered html instead of appending to it');

/* the two tool panels that used to be appended after the print-all view must skip that route */
const skipA = /function paint\(\) \{\s*\/\*[^*]*batch 818[^*]*\*\/\s*if \(\(location\.hash \|\| ''\)\.indexOf\('printall'\) !== -1\) return;/;
const skipCount = (html.match(/indexOf\('printall'\) !== -1\) return;/g) || []).length;
check(skipCount >= 2, 'both hub tool panels refuse to paint into the print-all view', 'found ' + skipCount);

/* ---- 2. the print sheet hides what must not print ---- */
function printBlock() {
  const i = html.indexOf('@media print{');
  return i < 0 ? '' : html.slice(i);
}
const pr = printBlock();
check(/\.pa-num\{display:none!important\}/.test(pr), 'the print sheet hides the app\'s own page number');
check(/storage-banner[^{]*\{display:none!important\}/.test(pr), 'the print sheet hides the storage banner');
check(/modal[^{]*\{display:none!important\}/.test(pr), 'the print sheet hides the first-run modal');
check(/\.pa-screen-only\{display:none!important\}/.test(pr), 'the print sheet hides the screen-only controls');

/* ---- 3. no app chrome inside the print-all section ---- */
function printAllSection() {
  const i = html.indexOf('function formulaPrintAll(');
  if (i < 0) return '';
  /* the function ends at the next top-level "function " on a new line */
  const rest = html.slice(i + 10);
  const j = rest.search(/\nfunction /);
  return j < 0 ? rest : rest.slice(0, j);
}
const pa = printAllSection();
const RESIDUE = ['Add to Today', 'Planned in this mode', 'Research a question', 'Unit converter', 'Gap finder',
  'Nothing in this mode yet', 'Catch-up'];
const found = RESIDUE.filter(s => pa.indexOf(s) !== -1);
check(found.length === 0, 'no app chrome string appears inside the print-all section', found.join(', '));

/* ---- the print-all section still renders every card ---- */
check(/PACKS\.forEach/.test(pa), 'the print-all section walks PACKS');
check(/pa-card/.test(pa), 'the print-all section emits the card markup');

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
