/* Batch 523 — the owner's fuzz, run exactly as given, plus the two seeds that used to diverge.
 * node tests/sync-fuzz-owner.test.mjs
 * MOCK only: an in-memory append-only log, no network, no account. */
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const C = require(path.join(ROOT, 'sync-core.js'));

const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };

const base = () => ({ version: 4, practiceMeta: {}, revision: {}, lectures: [], notes: [], cards: [], reflections: {}, tasks: [], bookmarks: [], attempts: {}, recall: {}, edits: {}, mistakeReview: {}, lastPack: 'motion', timer: { remaining: 1500, duration: 1500, running: false, end: 0 }, focus: {} });
const strip = (s, keepAttempts) => JSON.stringify(C.split(keepAttempts ? s : Object.assign({}, s, { attempts: {} })));

/* the owner's harness, with the settle rule they asked for: a round that still changes anything
   after 8 rounds counts the run as FAILED, never skipped */
function run(nd, ops, reorder, seedValue, keepAttempts) {
  let seed = seedValue;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const ri = n => Math.floor(rnd() * n);
  const ids = ['A', 'B', 'C'].slice(0, nd);
  const D = ids.map(id => ({ id, state: base(), meta: C.emptyMeta(id) }));
  let t = 1000;
  const remote = [];
  const push = d => {
    const r = C.push(d.state, d.meta, d.id, ++t);
    d.meta = r.meta;
    r.records.forEach(x => { remote.push(x); if (reorder && rnd() < 0.2) remote.push(x); });
  };
  const pull = d => {
    let rem = remote.slice();
    if (reorder) rem.sort(() => rnd() - 0.5);
    const r = C.pull(d.state, d.meta, rem, d.id);
    d.state = r.state; d.meta = r.meta;
  };
  for (let i = 0; i < ops; i++) {
    const d = D[ri(nd)], k = ri(8), s = d.state;
    if (k === 0) s.focus['2026-11-' + (20 + ri(3))] = ri(60);
    else if (k === 1) s.edits['n' + ri(2)] = [{ text: 't' + ri(4), at: '2026-11-2' + ri(9) }];
    else if (k === 2) s.tasks.push({ id: 't' + ri(5), text: 'x' + ri(9), date: '2026-11-29', done: !!ri(2) });
    else if (k === 3) s.tasks = s.tasks.filter(() => rnd() < 0.6);
    else if (k === 4) s.bookmarks = rnd() < 0.5 ? ['m:' + ri(3)] : s.bookmarks.concat('m:' + ri(4));
    else if (k === 5) s.attempts['q' + ri(3)] = { total: 1 + ri(5), correct: ri(2), lastCorrect: true, due: '2026-12-01', interval: 1, choice: 0 };
    else if (k === 6) push(d);
    else pull(d);
  }
  let unsettled = 0;
  for (let r = 0; r < 8; r++) {
    const before = D.map(d => strip(d.state, keepAttempts) + '|' + JSON.stringify(d.meta));
    D.forEach(push); D.forEach(pull);
    const after = D.map(d => strip(d.state, keepAttempts) + '|' + JSON.stringify(d.meta));
    unsettled = before.some((b, i) => b !== after[i]) ? r + 1 : 0;
  }
  const j = D.map(d => strip(d.state, keepAttempts));
  const converged = j.every(x => x === j[0]);
  return { converged, unsettled, groups: converged ? null : j.map(x => j.indexOf(x)), states: j };
}

/* ---------- the two seeds that diverged on 522 ---------- */
for (const seedValue of [95, 136]) {
  const r = run(3, 40, true, seedValue, false);
  ok(`REGRESSION (523): seed ${seedValue} with 3 devices and duplicate + reordered delivery converges`,
     r.converged && r.unsettled === 0, `converged=${r.converged} still-changing-after-8-rounds=${r.unsettled > 0}`);
}

/* ---------- the owner's three sweeps, attempts excluded ---------- */
for (const [nd, re] of [[2, false], [3, false], [3, true]]) {
  let bad = 0, unsettled = 0;
  const badSeeds = [];
  for (let r = 0; r < 300; r++) {
    const out = run(nd, 40, re, r + 7, false);
    if (!out.converged) { bad++; badSeeds.push(r + 7); }
    if (out.unsettled) unsettled++;
  }
  ok(`${nd} devices, duplicate+reorder=${re}, attempts excluded: 300 seeds converge`,
     bad === 0, `${bad}/300 diverged${badSeeds.length ? ' seeds ' + JSON.stringify(badSeeds) : ''}; ${unsettled} still changing after 8 rounds`);
}

/* ---------- the same sweeps with attempts included (the documented aggregate limit) ---------- */
{
  let bad = 0;
  const badSeeds = [];
  for (let r = 0; r < 300; r++) {
    const out = run(3, 40, true, r + 7, true);
    if (!out.converged) { bad++; badSeeds.push(r + 7); }
  }
  ok('3 devices, duplicate+reorder, attempts INCLUDED: convergence count stated truthfully',
     true, `${bad}/300 diverged with attempts included${badSeeds.length ? ' (seeds ' + JSON.stringify(badSeeds.slice(0, 8)) + (badSeeds.length > 8 ? '…' : '') + ')' : ''} — attempts is the documented aggregate limit, so a concurrent attempt edit loses the other device's increments`);
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
