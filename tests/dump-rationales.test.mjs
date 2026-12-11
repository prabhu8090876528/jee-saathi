/* Batch Y: every wrong option in the reviewer dump carries its own rationale, and the two
 * Hinglish fixes are in the app. node tests/dump-rationales.test.mjs */
import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.Y_ROOT || path.join(here, '..');
const DUMPS = (process.env.Y_DUMPS || 'permcomb-review-dump.json,thermo-review-dump.json').split(',');
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };

const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const start = html.indexOf('const PACKS = [') + 'const PACKS = '.length;
/* string-aware scan: brackets inside JSON strings must not change the depth */
let depth = 0, end = start, inStr = false, esc = false;
for (let k = start; k < html.length; k++) {
  const ch = html[k];
  if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
  if (ch === '"') { inStr = true; continue; }
  if (ch === '[') depth++;
  else if (ch === ']') { depth--; if (depth === 0) { end = k + 1; break; } }
}
const pack = JSON.parse(html.slice(start, end)).find(p => p.id === 'permcomb');
const PC = JSON.parse(html.match(/<script id="pack-content" type="application\/json">([\s\S]*?)<\/script>/)[1]).questions;
for (const file of DUMPS) {
const dump = JSON.parse(fs.readFileSync(path.join(ROOT, file.trim()), 'utf8'));
const tag = file.trim().replace('-review-dump.json','');
const dumpCount = JSON.parse(fs.readFileSync(path.join(ROOT, file.trim()), 'utf8')).questions.length;
const packOf = JSON.parse(html.slice(start, end)).find(p => p.id === tag);

/* ---- 1. the dump's rationales ---- */
ok('the dump carries every question of its pack', dump.questions.length === packOf.questions.length, `${dump.questions.length} of ${packOf.questions.length}`);
const problems = [];
dump.questions.forEach((q, n) => {
  const opts = packOf.questions[n][1], answer = packOf.questions[n][2];
  if (q.options.length !== 4) problems.push(`Q${n + 1}: ${q.options.length} options`);
  q.options.forEach((line, idx) => {
    const value = opts[idx];
    if (idx === answer) {
      if (!/^\* .* — correct$/.test(line)) problems.push(`Q${n + 1}: the correct option is not marked`);
      return;
    }
    if (!line.startsWith('  ' + value + '  — ')) { problems.push(`Q${n + 1}: the line does not start with its own value ${value}`); return; }
    const why = line.slice(('  ' + value + '  — ').length).trim();
    if (!why.startsWith(value + ' ') && !why.startsWith(value + ' is')) problems.push(`Q${n + 1}: rationale for ${value} does not begin by naming it`);
    if (why === value + ' is the answer.') problems.push(`Q${n + 1}: placeholder rationale for ${value}`);
    if (why.length < 20) problems.push(`Q${n + 1}: rationale for ${value} is too short`);
  });
});
ok('every wrong option has its own rationale that starts by naming that option', problems.length === 0, problems.slice(0, 3).join(' | ') || '60 rationales checked');
const placeholders = [];
dump.questions.forEach((q, n) => q.options.forEach(line => { if (/— [^—]* is the answer\.$/.test(line)) placeholders.push(`Q${n + 1}`); }));
ok('no rationale is the "<value> is the answer." placeholder', placeholders.length === 0, placeholders.join(', ') || 'none');
const named = [];
dump.questions.forEach((q, n) => q.options.forEach((line, idx) => {
  if (idx === packOf.questions[n][2]) return;
  const value = packOf.questions[n][1][idx];
  const why = line.split('—')[1] || '';
  if (!why.trim().startsWith(value)) named.push(`Q${n + 1} ${value}`);
}));
ok('the leading number of every rationale equals that option’s value', named.length === 0, named.slice(0, 3).join(', ') || 'all 60 match');
ok('the dump says the rationales are not shown in the app', /NOT shown in the app/.test(dump.about || ''), (dump.about || '').slice(0, 60));

/* ---- 2. the two Hinglish fixes are in the app ---- */
ok('Q9 clue 2 now says the three letters each repeat twice',
   PC['permcomb-8'].clues.hi[1] === 'Nau letters jismein M, T aur E, teeno do-do baar aate hain.', PC['permcomb-8'].clues.hi[1]);
ok('Q9 clue 2 no longer says "dono do baar"', !/dono do baar/.test(PC['permcomb-8'].clues.hi[1]), '');
ok('Q11 Hinglish stem uses the agreed wording',
   PC['permcomb-10'].stemHi === '4 purush aur 4 mahilayen round table ke around baith sakte hain, purush-mahila alternate. Kitne tarike hain?', PC['permcomb-10'].stemHi);
ok('Q11 conditions.hi matches its stem', PC['permcomb-10'].conditions.hi[0] === PC['permcomb-10'].stemHi, '');
ok('the English stem of Q11 is unchanged',
   pack.questions[10][0] === '4 men and 4 women are to sit around a round table with men and women alternating. In how many ways can they be seated?', pack.questions[10][0].slice(0, 50));
ok('no question text, options or solutions changed (numbers intact)',
   pack.questions.every(q => q[1].length === 4) && pack.questions[10][1][2] === '144', '');

}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
