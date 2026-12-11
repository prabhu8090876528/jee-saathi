/* Batch 537 — no raw underscore notation may appear in any forcelaw string. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.P537_ROOT || path.join(here, '..');
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const results = [];
const ok = (n, p, d) => { results.push(p); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };

const packs = (() => { const i = html.indexOf('const PACKS = ['); const st = html.indexOf('[', i); let d = 0, en = -1, inStr = false, esc = false; for (let k = st; k < html.length; k++) { const ch = html[k]; if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; } if (ch === '"') { inStr = true; continue; } if (ch === '[') d++; else if (ch === ']') { d--; if (d === 0) { en = k + 1; break; } } } return JSON.parse(html.slice(st, en)); })();
const fw = packs.find(p => p.id === 'forcelaw');
const pc = JSON.parse(html.match(/<script id="pack-content" type="application\/json">([\s\S]*?)<\/script>/)[1]);

const UNDERSCORE = /[A-Za-z]_[A-Za-z]/;
const CARET = /\^/;
const strings = [];
fw.sections.forEach((s, i) => s.forEach((x, j) => { if (typeof x === 'string') strings.push([`section ${i}.${j}`, x]); }));
fw.formulas.forEach((f, i) => f.forEach((x, j) => { if (typeof x === 'string') strings.push([`formula ${i}.${j}`, x]); }));
fw.questions.forEach((q, i) => { strings.push([`question ${i} stem`, q[0]]); strings.push([`question ${i} hint`, q[3]]); strings.push([`question ${i} solution`, q[4]]); });
Object.keys(pc.questions).filter(k => k.startsWith('forcelaw')).forEach(k => {
  const r = pc.questions[k];
  for (const l of ['en', 'hi']) {
    r.conditions[l].forEach((x, j) => strings.push([`${k} conditions.${l}.${j}`, x]));
    r.clues[l].forEach((x, j) => strings.push([`${k} clues.${l}.${j}`, x]));
    strings.push([`${k} solution.${l}`, r.solution[l]]);
  }
  strings.push([`${k} stemHi`, r.stemHi]);
});

const withU = strings.filter(([, s]) => UNDERSCORE.test(s));
ok('no forcelaw string has an underscore between letters', withU.length === 0, withU.slice(0, 3).map(([n, s]) => n + ': ' + s.slice(0, 40)).join(' | ') || `${strings.length} strings checked`);
const withC = strings.filter(([, s]) => CARET.test(s));
ok('no forcelaw string has a caret', withC.length === 0, withC.slice(0, 3).map(([n]) => n).join(',') || 'none');

/* the four fixed cards carry the new text */
const forms = fw.formulas.map(f => f[1]);
ok('the momentum cards use words and subscripts, not underscores',
   forms.includes('Σp before = Σp after') && forms.includes('m₁v₁ = − m₂v₂'), forms.slice(0, 2).join(' | '));
ok('the tension and rolling cards carry the new text',
   forms.includes('T = m₂ a') && forms.includes('f (rolling) < f (kinetic), same N'), '');
const gun = fw.formulas.find(f => f[1] === 'm₁v₁ = − m₂v₂');
ok('the gun/bullet card says what 1 and 2 mean', /1 = gun, 2 = bullet/.test(gun[2]), gun[2].slice(0, 60));
const tra = fw.formulas.find(f => f[1] === 'T = m₂ a');
ok('the tension card says what m₂ is', /trailing body/.test(tra[2]), tra[2].slice(0, 60));

const fails = results.filter(x => !x).length;
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails}  FAIL ${fails}`);
process.exit(fails ? 1 : 0);
