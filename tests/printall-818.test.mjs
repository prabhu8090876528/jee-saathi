/* BATCH 818, corrected in BATCH 819 — the print-all surface stays clean, and nothing else stops printing.

   Two real defects were measured on the s817 PDF:
     - the last pages carried the app's own chrome, appended to #content after the print-all view
     - every page carried the page number twice: the sheet's own marker and the browser footer

   818 fixed both but broke three things, and this suite now guards the right ones:
     - .pa-num is the CARD's own label ("P01 · 1", "M07 · 14"), not a page number. 818 hid it and every
       card lost its label. It must stay visible in print.
     - the residue rule must apply to the print-all route only. 818 applied it everywhere and the formula
       desk and chapter pages printed blank.
     - the first-time setup sheet sits under <body>, outside #content, and printed alone on the last page.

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

/* the print sheet, from the first @media print to the end of the file */
const prStart = html.indexOf('@media print{');
const pr = prStart < 0 ? '' : html.slice(prStart);

/* ---- 1. the card label stays on paper ---- */
const hidesNum = /\.pa-num\s*\{[^}]*display\s*:\s*none/.test(pr);
check(!hidesNum, 'the print sheet does NOT hide .pa-num — that is the card label, not a page number');

/* ---- 2. no second page number: the @page margin box must be gone ---- */
check(!/@bottom-center/.test(pr), 'the @page margin box that drew a second number is gone');

/* ---- 3. the residue rule is scoped to the print-all route ---- */
const scoped = /body\.pa-printing\s+#content\s*>\s*\*:not\(\.pa-wrap\)\s*\{[^}]*display\s*:\s*none/.test(pr);
const unscoped = /(?:^|\})\s*#content\s*>\s*\*:not\(\.pa-wrap\)\s*\{[^}]*display\s*:\s*none/.test(pr);
check(scoped, 'the residue rule is scoped to body.pa-printing');
check(!unscoped, 'no unscoped #content > *:not(.pa-wrap) rule hides every other view\'s print');

/* the router must set that class, and clear it when the route changes */
check(/classList\.toggle\('pa-printing',\s*r==='printall'\)/.test(html),
  'the router marks the body for the print-all route and clears it elsewhere');

/* ---- 4. the first-time setup sheet cannot reach paper ---- */
check(/\[data-onb-sheet\][^{]*\{[^}]*display\s*:\s*none/.test(pr),
  'the first-time setup sheet under <body> is hidden in print');
check(/\.pa-screen-only\{display:none!important\}/.test(pr), 'the print sheet hides the screen-only controls');
check(/storage-banner[^{]*\{display:none!important\}/.test(pr), 'the print sheet hides the storage banner');

/* ---- 5. no app chrome inside the print-all section ---- */
function printAllSection() {
  const i = html.indexOf('function formulaPrintAll(');
  if (i < 0) return '';
  const rest = html.slice(i + 10);
  const j = rest.search(/\nfunction /);
  return j < 0 ? rest : rest.slice(0, j);
}
const pa = printAllSection();
const RESIDUE = ['Add to Today', 'Planned in this mode', 'Research a question', 'Unit converter', 'Gap finder',
  'Nothing in this mode yet', 'Catch-up', 'Your target'];
const found = RESIDUE.filter(s => pa.indexOf(s) !== -1);
check(found.length === 0, 'no app chrome string appears inside the print-all section', found.join(', '));

/* ---- 6. the print-all section still renders every card, with its label ---- */
check(/PACKS\.forEach/.test(pa), 'the print-all section walks PACKS');
check(/pa-card/.test(pa), 'the print-all section emits the card markup');
check(/pa-num/.test(pa), 'the print-all section emits the card label (pa-num)');

console.log('\nTOTAL ' + (pass + fail) + '  PASS ' + pass + '  FAIL ' + fail + '  [' + TAG + ']');
process.exit(fail ? 1 : 0);
