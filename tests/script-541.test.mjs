/* Batch 541 — character hygiene and observer wording (heuristic, not proof). */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.S541_ROOT || path.join(here, '..');
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const results = [];
const ok = (n, p, d) => { results.push(p); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const packs = (() => { const i = html.indexOf('const PACKS = ['); const st = html.indexOf('[', i); let d = 0, en = -1, inStr = false, esc = false; for (let k = st; k < html.length; k++) { const ch = html[k]; if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; } if (ch === '"') { inStr = true; continue; } if (ch === '[') d++; else if (ch === ']') { d--; if (d === 0) { en = k + 1; break; } } } return JSON.parse(html.slice(st, en)); })();
const pc = JSON.parse(html.match(/<script id="pack-content" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const fw = packs.find(p => p.id === 'forcelaw'), kx = packs.find(p => p.id === 'kinext'), un = packs.find(p => p.id === 'units'), we = packs.find(p => p.id === 'worken'), ro = packs.find(p => p.id === 'rotext'), gr = packs.find(p => p.id === 'grav'), sh = packs.find(p => p.id === 'shm'), wv = packs.find(p => p.id === 'waves'), fl = packs.find(p => p.id === 'fluids'), so = packs.find(p => p.id === 'solids'), tp = packs.find(p => p.id === 'thermprop'), kt = packs.find(p => p.id === 'ktg'), at = packs.find(p => p.id === 'atomstr'), pd = packs.find(p => p.id === 'periodic'), ct = packs.find(p => p.id === 'chemthermo'), eq = packs.find(p => p.id === 'equil'), rx = packs.find(p => p.id === 'redox'), ob = packs.find(p => p.id === 'orgbasic'), hc = packs.find(p => p.id === 'hydrocarb'), ms = packs.find(p => p.id === 'mathsets'), rf = packs.find(p => p.id === 'relfunc'), cx = packs.find(p => p.id === 'complexno'), sl = packs.find(p => p.id === 'straightline'), bn = packs.find(p => p.id === 'binomial'), cn = packs.find(p => p.id === 'counting'), pr = packs.find(p => p.id === 'probability'), ss = packs.find(p => p.id === 'seqseries'), tf = packs.find(p => p.id === 'trigfunc');

/* 1. no Cyrillic, CJK or Arabic anywhere in the two packs' content */
const BAD = /[\u0400-\u04FF\u3040-\u30FF\u4E00-\u9FFF\u0600-\u06FF\uAC00-\uD7AF]/;
const strings = [];
const walk = (o, p) => { if (typeof o === 'string') strings.push([p, o]); else if (Array.isArray(o)) o.forEach((x, i) => walk(x, p + '[' + i + ']')); else if (o && typeof o === 'object') Object.keys(o).forEach(k => walk(o[k], p + '.' + k)); };
walk(fw, 'forcelaw'); walk(kx, 'kinext'); walk(un, 'units'); walk(we, 'worken'); walk(ro, 'rotext'); walk(gr, 'grav'); walk(sh, 'shm'); walk(wv, 'waves'); walk(fl, 'fluids'); walk(so, 'solids'); walk(tp, 'thermprop'); walk(kt, 'ktg'); walk(at, 'atomstr'); walk(pd, 'periodic'); walk(ct, 'chemthermo'); walk(eq, 'equil'); walk(rx, 'redox'); walk(ob, 'orgbasic'); walk(hc, 'hydrocarb'); walk(ms, 'mathsets'); walk(rf, 'relfunc'); walk(cx, 'complexno'); walk(sl, 'straightline'); walk(bn, 'binomial'); walk(cn, 'counting'); walk(pr, 'probability'); walk(ss, 'seqseries'); walk(tf, 'trigfunc');
['forcelaw', 'kinext', 'units', 'worken', 'rotext', 'grav', 'shm', 'waves', 'fluids', 'solids', 'thermprop', 'ktg', 'atomstr', 'periodic', 'chemthermo', 'equil', 'redox', 'orgbasic', 'hydrocarb', 'mathsets', 'relfunc', 'complexno', 'straightline', 'binomial', 'counting', 'probability', 'seqseries', 'trigfunc'].forEach(p => Object.keys(pc.questions).filter(k => k.startsWith(p + '-')).forEach(k => walk(pc.questions[k], 'pack-content.' + k)));
const bad = strings.filter(([, s]) => BAD.test(s));
ok('no Cyrillic, CJK, Hangul or Arabic character in forcelaw or kinext content', bad.length === 0, bad.slice(0, 3).map(([p, s]) => p + ': ' + s.slice(0, 30)).join(' | ') || `${strings.length} strings checked`);

/* 2. observer wording: any kinext section example or solution that says "relative" must name the observer */
const OBS = /seen from|as seen|from the (bank|walker|person|slower|faster|ground|observer)/i;
const rel = [];
kx.sections.forEach((s, i) => { [s[1], s[2], s[3]].forEach((x, j) => { if (/relative/i.test(x)) rel.push(['section' + i + '.' + (j + 1), x]); }); });
kx.questions.forEach((q, i) => { if (/relative/i.test(q[4])) rel.push(['q' + (i + 1) + ' solution', q[4]]); });
const missing = rel.filter(([, s]) => !OBS.test(s));
ok('every kinext section or solution that says "relative" names the observer', missing.length === 0, missing.slice(0, 3).map(([p]) => p).join(', ') || `${rel.length} checked`);

/* 3. the corrupt word is gone */
const corrupt = strings.filter(([, s]) => /saap|екш| Cyrillic/.test(s));
ok('the corrupt Hinglish word is gone', corrupt.length === 0, corrupt.length + ' hits');

/* 4. keys, options and stems unchanged in count and shape */
ok('kinext still has 25 questions with 4 options each and a valid key', kx.questions.length === 25 && kx.questions.every(q => q[1].length === 4 && q[2] >= 0 && q[2] < 4), '');
const fails = results.filter(x => !x).length;
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails}  FAIL ${fails}`);
process.exit(fails ? 1 : 0);
