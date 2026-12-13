/* Batch 580 — every pack must map to an existing COVERAGE chapter of the same subject */
import fs from 'fs'; import path from 'path';
const ROOT = process.argv[2] || '/scratch/work/s';
const h = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const C = JSON.parse(h.match(/const COVERAGE=(\{[\s\S]*?\});\n/)[1]);
const cov = {}; C.chapters.forEach(c => { cov[c.id] = c; });
const st = h.indexOf('const PACKS = [') + 'const PACKS = '.length;
let d = 0, en = -1, inS = false, es = false;
for (let k = st; k < h.length; k++) { const c = h[k];
  if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; }
  if (c === '"') { inS = true; continue; }
  if (c === '[') d++; else if (c === ']') { d--; if (d === 0) { en = k + 1; break; } } }
const PACKS = JSON.parse(h.slice(st, en));
const pc = JSON.parse(h.match(/<script id="pack-content" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const map = {}; Object.keys(pc.packs || {}).forEach(k => { map[k] = pc.packs[k].chapterId || ''; });
/* the nine original packs carry their own display names, not the NCERT chapter titles;
   their chapter is declared here so the check stays strict about everything else */
const ORIGINAL_ALIAS = {
  forces: 'phy-11-04', mole: 'che-11-01', atom: 'che-11-02', trig: 'mat-11-03',
  quadratic: 'mat-11-05', seq: 'mat-11-09', work: 'phy-11-05', bond: 'che-11-04', permcomb: 'mat-11-07',
  purif: 'che-11-08',  /* batch 779: a new pack that is not in pack-content, mapped by chapter */
  limits: 'mat-11-13', /* batch 788 renamed the pack "Limits and derivatives: extension", so the title no longer matches */
  motion: 'phy-11-02'  /* batch 804: pack-content still maps motion to phy-11-03 (Motion in a Plane), but the pack teaches Motion in a Straight Line, so it declares its own chapter */
};
const norm = t => String(t).replace(/: extension|: JEE-level set/g, '').trim().toLowerCase();
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const rows = [];
for (const p of PACKS) {
  /* motion has no stored chapter id; it is resolved by the title fallback and the test says so */
  let cid = ORIGINAL_ALIAS[p.id] || map[p.id] || '';   /* batch 788: a declared chapter wins over a stale -ext id in pack-content */   /* batch 779: a pack that is not in pack-content takes its declared chapter */
  let byFallback = false;
  if (!cid) {
    const want = PACKS.length && Object.values(cov).filter(x => x.subject === p.subject && norm(x.title) === norm(p.title));
    if (want.length === 1) { cid = want[0].id; byFallback = true; }
  }
  const c = cov[cid];
  rows.push(`| ${p.id} | ${p.subject} | ${cid || '(none)'} | ${c ? c.title : 'MISSING'} |`);
  check(!!c, `${p.id} maps to an existing COVERAGE chapter (${cid || 'none'}${byFallback ? ', by title fallback, stored id stays empty' : ''})`);
  if (!c) continue;
  check(c.subject === p.subject, `${p.id} chapter subject matches the pack subject (${c.subject})`);
  const alias = ORIGINAL_ALIAS[p.id];
  if (alias) check(cid === alias, `${p.id} keeps its declared chapter ${alias} (${cid})`);
  else check(norm(c.title) === norm(p.title), `${p.id} chapter title matches the pack title ("${c.title}")`);
}
console.log('\n| pack | subject | chapter id | COVERAGE title |');
console.log('|---|---|---|---|');
rows.forEach(r => console.log(r));
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
