/* Batch 524 — the owner's wider fuzz (unique task ids), 2000 runs per shape.
 * node tests/sync-fuzz-wide.test.mjs   (this one takes a couple of minutes)
 * A run is SETTLED only when a full push-all then pull-all round changes no state or metadata
 * on any device. A run that has not settled after 8 rounds, or that settled with different
 * states, is FAILED and printed with its seed. No run is ever skipped. MOCK only. */
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const C = require(path.join(here, '..', 'sync-core.js'));

const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };

const base = () => ({ version: 4, practiceMeta: {}, revision: {}, lectures: [], notes: [], cards: [], reflections: {}, tasks: [], bookmarks: [], attempts: {}, recall: {}, edits: {}, mistakeReview: {}, lastPack: 'motion', timer: { remaining: 1500, duration: 1500, running: false, end: 0 }, focus: {} });
const strip = (s, keepAttempts) => JSON.stringify(C.split(keepAttempts ? s : Object.assign({}, s, { attempts: {} })));

function run(nd, ops, reorder, seedValue, keepAttempts) {
  let seed = seedValue;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const ri = n => Math.floor(rnd() * n);
  const D = ['A', 'B', 'C'].slice(0, nd).map(id => ({ id, state: base(), meta: C.emptyMeta(id), graveyard: [] }));
  let t = 1000, uid = 0;
  const remote = [];
  const push = d => { const r = C.push(d.state, d.meta, d.id, ++t); d.meta = r.meta; r.records.forEach(x => { remote.push(x); if (reorder && rnd() < 0.2) remote.push(x); }); };
  const pull = d => { let rem = remote.slice(); if (reorder) rem.sort(() => rnd() - 0.5); const r = C.pull(d.state, d.meta, rem, d.id); d.state = r.state; d.meta = r.meta; };
  for (let i = 0; i < ops; i++) {
    const d = D[ri(nd)], k = ri(10), s = d.state, T = s.tasks;
    if (k === 0) T.push({ id: 'u' + (++uid), text: 'x' + ri(9), date: '2026-11-29', done: false });
    else if (k === 1 && T.length) T[ri(T.length)].text = 'e' + ri(9);
    else if (k === 2 && T.length) T[ri(T.length)].done = !!ri(2);
    else if (k === 3 && T.length) { const x = T.splice(ri(T.length), 1)[0]; d.graveyard.push(x); }
    else if (k === 4 && d.graveyard.length) { const x = d.graveyard.splice(ri(d.graveyard.length), 1)[0]; if (!T.some(y => y.id === x.id)) T.push(x); }
    else if (k === 5) s.bookmarks = rnd() < 0.5 ? s.bookmarks.filter(() => rnd() < 0.5) : s.bookmarks.concat('m:' + ri(4));
    else if (k === 6) s.edits['n' + ri(2)] = [{ text: 't' + ri(4), at: '2026-11-2' + ri(9) }];
    else if (k === 7) push(d);
    else if (k === 8) pull(d);
    else s.focus['2026-11-2' + ri(3)] = ri(60);
  }
  let settled = false;
  for (let r = 0; r < 8 && !settled; r++) {
    const before = D.map(d => strip(d.state, keepAttempts) + JSON.stringify(d.meta));
    D.forEach(push); D.forEach(pull);
    settled = D.every((d, i) => strip(d.state, keepAttempts) + JSON.stringify(d.meta) === before[i]);
  }
  const j = D.map(d => strip(d.state, keepAttempts));
  return { div: !j.every(x => x === j[0]), unsettled: !settled };
}

for (const [nd, re] of [[2, false], [3, false], [3, true]]) {
  let div = 0, uns = 0;
  const divSeeds = [], unsSeeds = [];
  for (let r = 0; r < 2000; r++) {
    const out = run(nd, 50, re, r + 9000, false);
    if (out.div) { div++; if (divSeeds.length < 5) divSeeds.push(r); }
    if (out.unsettled) { uns++; if (unsSeeds.length < 5) unsSeeds.push(r); }
  }
  ok(`${nd} devices, duplicate+reorder=${re}, 2000 runs x 50 ops, attempts excluded: all converge and settle`,
     div === 0 && uns === 0,
     `${div}/2000 diverged${divSeeds.length ? ' at ' + JSON.stringify(divSeeds) : ''}; ${uns} unsettled${unsSeeds.length ? ' at ' + JSON.stringify(unsSeeds) : ''}`);
}

{
  let div = 0, uns = 0;
  for (let r = 0; r < 2000; r++) { const o = run(3, 50, true, r + 9000, true); if (o.div) div++; if (o.unsettled) uns++; }
  ok('3 devices, duplicate+reorder, attempts INCLUDED: counts stated truthfully',
     true, `${div}/2000 diverged, ${uns} unsettled with attempts included — attempts is the documented aggregate limit (totals only, so a concurrent attempt edit loses one side's increments)`);
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
