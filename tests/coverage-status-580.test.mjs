/* Batch 580 — the coverage status and class labels come from the data */
import fs from 'fs'; import path from 'path';
const ROOT = process.argv[2] || '/scratch/work/s';
const h = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const C = JSON.parse(h.match(/const COVERAGE=(\{[\s\S]*?\});\n/)[1]);
const covIds = new Set(C.chapters.map(c => c.id));
const st = h.indexOf('const PACKS = [') + 'const PACKS = '.length;
let d = 0, en = -1, inS = false, es = false;
for (let k = st; k < h.length; k++) { const c = h[k];
  if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; }
  if (c === '"') { inS = true; continue; }
  if (c === '[') d++; else if (c === ']') { d--; if (d === 0) { en = k + 1; break; } } }
const PACKS = JSON.parse(h.slice(st, en));
const pc = JSON.parse(h.match(/<script id="pack-content" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const map = {}; Object.keys(pc.packs || {}).forEach(k => { map[k] = pc.packs[k].chapterId || ''; });
const base = p => { const c = map[p.id] || ''; const b = String(c).replace(/-?b?-?ext$/, '').replace(/-?plus$/, ''); return (b !== c && covIds.has(b)) ? b : c; };
const byTitle = p => { const t = String(p.title || '').replace(/: extension|: JEE-level set/g, '').trim().toLowerCase();
  const hit = C.chapters.filter(x => x.subject === p.subject && String(x.title).replace(/: extension|: JEE-level set/g, '').trim().toLowerCase() === t);
  return hit.length === 1 ? hit[0].id : ''; };
/* batch 804: a pack's own chapterId now wins over the older pack-content mapping. The motion pack carries
   chapterId phy-11-02 (Motion in a Straight Line) while pack-content still maps it to phy-11-03 (Motion in a
   Plane), so the count read 13 of 14; the pack knows which chapter it teaches. */
const covered = new Set(PACKS.filter(p => p.questions && p.questions.length)
  .map(p => {
    if (p.chapterId && covIds.has(p.chapterId)) return p.chapterId;
    const b = base(p);
    return covIds.has(b) ? b : byTitle(p);
  }).filter(id => covIds.has(id)));
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const EXPECT = {
  'Physics|11': 14, 'Chemistry|11': 9, 'Maths|11': 15,   /* 757: mat-11-04; 759: mat-11-12 (this expectation was stale in the 760 workset) */
  'Physics|12': 5, 'Chemistry|12': 4, 'Maths|12': 5
};
const agg = {};
C.chapters.forEach(c => { const k = c.subject + '|' + c.klass; agg[k] = agg[k] || { tot: 0, have: 0 }; agg[k].tot++; if (covered.has(c.id)) agg[k].have++; });
for (const [k, want] of Object.entries(EXPECT)) {
  const got = agg[k] ? agg[k].have : 0;
  const [sub, kl] = k.split('|');
  check(got === want, `Class ${kl} ${sub}: ${got} chapters with a practice pack (expected ${want}) of ${agg[k] ? agg[k].tot : 0} rows`);
}
/* the status string must be derived, and a covered chapter must never say "Not authored yet" */
const coveredNotAuthored = C.chapters.filter(c => covered.has(c.id) && !c.oldBookletPresent).length;
check(coveredNotAuthored > 0, `there are covered chapters with no recovered booklet (${coveredNotAuthored}) that must read "Practice pack available"`);
check(/Practice pack available\. No recovered draft booklet\./.test(h), 'the derived status text "Practice pack available. No recovered draft booklet." exists in the build');
check(/chapterStatus\(c\)/.test(h), 'the coverage tag is rendered from chapterStatus(c), not a fixed string');
check(!/Not authored yet<\/span>/.test(h) || !/'Recovered draft':'Not authored yet'/.test(h), 'no hard-coded ternary still decides the status');
/* class label comes from the chapter */
check(/Class \$\{esc\(c\.klass\)\}/.test(h), 'the coverage class label is rendered from c.klass');
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
