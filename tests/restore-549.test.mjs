/* Batch 549 A6 — pin the 547 wording so a later batch cannot silently revert it. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.R549 || path.join(here, '..');
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const packs = (() => { const i = html.indexOf('const PACKS = ['); const st = html.indexOf('[', i); let d = 0, en = -1, inStr = false, esc = false; for (let k = st; k < html.length; k++) { const ch = html[k]; if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; } if (ch === '"') { inStr = true; continue; } if (ch === '[') d++; else if (ch === ']') { d--; if (d === 0) { en = k + 1; break; } } } return JSON.parse(html.slice(st, en)); })();
const pc = JSON.parse(html.match(/<script id="pack-content" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const work = packs.find(p => p.id === 'work'), fl = packs.find(p => p.id === 'forcelaw');
const rows = []; const ok = (n, p, d) => { rows.push(p); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };

ok('work-12 stem keeps the smooth-surface clause', work.questions[12][0].startsWith('On a smooth horizontal surface,'), work.questions[12][0].slice(0, 50));
ok('work-13 stem keeps the smooth-surface clause', work.questions[13][0].startsWith('On a smooth horizontal surface,'), work.questions[13][0].slice(0, 50));
ok('work-14 stem keeps the smooth-surface clause', work.questions[14][0].startsWith('On a smooth horizontal surface,'), work.questions[14][0].slice(0, 50));
ok('work-13 hint states the negligible-impulse condition',
  work.questions[13][3] === 'Momentum is conserved when the net external impulse on the pair is negligible.', work.questions[13][3].slice(0, 60));
ok('the collisions page title no longer says "not always energy"',
  work.sections[4][0] === 'Collisions keep momentum when external impulse is negligible', work.sections[4][0]);
ok('the collisions page body has no "in every collision" or "always leaves"',
  !/in every collision/i.test(work.sections[4][1]) && !/always leaves/i.test(work.sections[4][1]), '');
ok('the collisions page body says the total energy is not lost',
  /total energy of the closed system is not lost/i.test(work.sections[4][1]), '');
ok('the collisions page body ties the converted kinetic energy to relative motion',
  /relative motion/i.test(work.sections[4][1]) && /converted into heat, sound and deformation/i.test(work.sections[4][1]), '');
ok('the page-5 worked example carries the surface condition',
  work.sections[4][2].startsWith('On a smooth horizontal surface,'), work.sections[4][2].slice(0, 50));
ok('the sticking-collision card condition states the impulse condition',
  /net external impulse on the pair is negligible/i.test(work.formulas[5][2]), work.formulas[5][2]);
ok('the forcelaw gun stem says it is free to recoil on a smooth surface',
  /free to recoil on a smooth horizontal surface/.test(fl.questions[1][0]), fl.questions[1][0].slice(0, 70));
ok('the forcelaw gun Hinglish stem carries the same clause',
  /smooth horizontal surface par free recoil/.test(pc.questions['forcelaw-1'].stemHi), pc.questions['forcelaw-1'].stemHi.slice(0, 50));
ok('the forcelaw gun clue tier 1 stays number-free',
  !/\d/.test(pc.questions['forcelaw-1'].clues.en[0]), pc.questions['forcelaw-1'].clues.en[0]);
const fails = rows.filter(x => !x).length;
console.log(`\nTOTAL ${rows.length}  PASS ${rows.length - fails}  FAIL ${fails}`);
process.exit(fails ? 1 : 0);
