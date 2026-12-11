/* Batch 540 — no Hinglish in an English field, and exactly two clue tiers per language. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.L_ROOT || path.join(here, '..');
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const pc = JSON.parse(html.match(/<script id="pack-content" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const results = [];
const ok = (n, p, d) => { results.push(p); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const MARK = /\b(hai|hota|hoti|karo|karna|ke saath|me|ka|ki|ko|nikalo|lo|sirf|isliye|kitna|wahi|aur|se|par|badalta|aata)\b/i;
const ids = Object.keys(pc.questions).filter(k => k.startsWith('kinext-') || k.startsWith('forcelaw-') || k.startsWith('units-') || k.startsWith('worken-') || k.startsWith('rotext-') || k.startsWith('grav-') || k.startsWith('shm-') || k.startsWith('waves-') || k.startsWith('fluids-') || k.startsWith('solids-') || k.startsWith('thermprop-') || k.startsWith('ktg-') || k.startsWith('atomstr-') || k.startsWith('periodic-') || k.startsWith('chemthermo-') || k.startsWith('equil-') || k.startsWith('redox-') || k.startsWith('orgbasic-') || k.startsWith('hydrocarb-') || k.startsWith('mathsets-') || k.startsWith('relfunc-') || k.startsWith('complexno-') || k.startsWith('straightline-') || k.startsWith('binomial-') || k.startsWith('counting-') || k.startsWith('probability-') || k.startsWith('seqseries-'));
ok('both packs are present in pack-content', ['kinext','forcelaw','units','worken','rotext','grav','shm','waves','fluids','solids','thermprop','ktg','atomstr','periodic','chemthermo','equil','redox','orgbasic','hydrocarb','mathsets','relfunc','complexno','straightline','binomial','counting','probability','seqseries','trigfunc','electrostatics'].every(function(pp){ var n=Object.keys(pc.questions).filter(function(k){return k.indexOf(pp+'-')===0;}).length; return n===21||n===25||n===23||n===15||n===31||n===29||n===27; }), `${ids.length} records`);
const mixed = [];
const badClues = [];
ids.forEach(id => {
  const r = pc.questions[id];
  ['conditions', 'clues', 'solution'].forEach(f => {
    const val = r[f].en; const arr = Array.isArray(val) ? val : [val];
    arr.forEach(x => { if (MARK.test(x)) mixed.push(id + ' ' + f + '.en'); });
  });
  ['en', 'hi'].forEach(l => { if (!Array.isArray(r.clues[l]) || r.clues[l].length !== 2) badClues.push(id + ' clues.' + l); });
});
ok('no English field of any kinext or forcelaw record contains a Hinglish marker word', mixed.length === 0, mixed.slice(0, 4).join(', ') || `${ids.length * 3} fields checked`);
ok('clues.en and clues.hi each have exactly two tiers', badClues.length === 0, badClues.slice(0, 4).join(', ') || 'all records');
/* not every Hinglish line needs a marker word; the real signal is that hi differs from en */
const same = ids.filter(id => JSON.stringify(pc.questions[id].clues.hi) === JSON.stringify(pc.questions[id].clues.en));
ok('every record carries a Hinglish clue pair distinct from its English pair', same.length === 0, same.slice(0, 4).join(', ') || `${ids.length} records`);
const empty = ids.filter(id => pc.questions[id].clues.hi.some(x => !x || !String(x).trim()));
ok('no Hinglish clue is empty', empty.length === 0, empty.slice(0, 4).join(', ') || 'none');
const fails = results.filter(x => !x).length;
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails}  FAIL ${fails}`);
process.exit(fails ? 1 : 0);
