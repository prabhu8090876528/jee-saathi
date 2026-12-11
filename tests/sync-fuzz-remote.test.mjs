/* Batch 525 — the owner's fuzz shape run THROUGH the mock remote with one-record-per-id
 * conditional writes. node tests/sync-fuzz-remote.test.mjs   (a few minutes)
 * MOCK only: in-memory, no network, no account. */
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const C = require(path.join(ROOT, 'sync-core.js'));
const R = require(path.join(ROOT, 'sync-mock-remote.js'));
const Q = require(path.join(ROOT, 'sync-queue.js'));
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const base = () => ({ version: 4, practiceMeta: {}, revision: {}, lectures: [], notes: [], cards: [], reflections: {}, tasks: [], bookmarks: [], attempts: {}, recall: {}, edits: {}, mistakeReview: {}, lastPack: 'motion', timer: { remaining: 1500, duration: 1500, running: false, end: 0 }, focus: {} });
const strip = (s, keepAttempts) => JSON.stringify(C.split(keepAttempts ? s : Object.assign({}, s, { attempts: {} })));

function runThroughRemote(nd, ops, delayed, seedValue, keepAttempts) {
  let seed = seedValue;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const ri = n => Math.floor(rnd() * n);
  const remote = R.createRemote({ mode: 'conditional', duplicateDelivery: !!delayed, reorderedDelivery: !!delayed });
  const D = ['A', 'B', 'C'].slice(0, nd).map(id => ({ id, state: base(), meta: C.emptyMeta(id), graveyard: [], clock: 1000, q: null }));
  let t = 1000, uid = 0;
  D.forEach(d => {
    d.q = Q.createQueue({ remote, now: () => d.clock, deviceId: d.id, baseDelay: 1,
      resolveStale: (record) => {
        const res = d.q.pull(d.state, d.meta);
        if (!res.ok) return null;
        d.state = res.state; d.meta = res.meta;
        const dd = C.diffLocal(d.state, d.meta, d.id, ++d.clock);
        d.meta = dd.meta;
        const merged = dd.records.find(r => r.id === record.id);
        if (merged) d.meta = C.confirm(d.meta, [merged.id]);
        return merged || { superseded: true };
      } });
  });
  const pushAll = d => { d.clock += 1; const dd = C.diffLocal(d.state, d.meta, d.id, d.clock); d.meta = dd.meta; d.q.enqueue(dd.records); const r = d.q.flush(d.clock); if (r.ok) d.meta = C.confirm(d.meta, r.acceptedIds || []); };
  const pullAll = d => { d.clock += 1; const r = d.q.pull(d.state, d.meta); if (r.ok) { d.state = r.state; d.meta = r.meta; } };
  for (let i = 0; i < ops; i++) {
    const d = D[ri(nd)], k = ri(10), s = d.state, T = s.tasks;
    if (k === 0) T.push({ id: 'u' + (++uid), text: 'x' + ri(9), date: '2026-11-29', done: false });
    else if (k === 1 && T.length) T[ri(T.length)].text = 'e' + ri(9);
    else if (k === 2 && T.length) T[ri(T.length)].done = !!ri(2);
    else if (k === 3 && T.length) { const x = T.splice(ri(T.length), 1)[0]; d.graveyard.push(x); }
    else if (k === 4 && d.graveyard.length) { const x = d.graveyard.splice(ri(d.graveyard.length), 1)[0]; if (!T.some(y => y.id === x.id)) T.push(x); }
    else if (k === 5) s.bookmarks = rnd() < 0.5 ? s.bookmarks.filter(() => rnd() < 0.5) : s.bookmarks.concat('m:' + ri(4));
    else if (k === 6) s.edits['n' + ri(2)] = [{ text: 't' + ri(4), at: '2026-11-2' + ri(9) }];
    else if (k === 7) pushAll(d);
    else if (k === 8) pullAll(d);
    else s.focus['2026-11-2' + ri(3)] = ri(60);
  }
  let settled = false;
  for (let r = 0; r < 8 && !settled; r++) {
    const before = D.map(d => strip(d.state, keepAttempts) + JSON.stringify(d.meta));
    D.forEach(pushAll); D.forEach(pullAll);
    settled = D.every((d, i) => strip(d.state, keepAttempts) + JSON.stringify(d.meta) === before[i] && d.q.pendingCount() === 0);
  }
  const j = D.map(d => strip(d.state, keepAttempts));
  return { div: !j.every(x => x === j[0]), unsettled: !settled };
}

for (const [nd, delayed, label] of [[2, false, '2 devices'], [3, false, '3 devices'], [3, true, '3 devices, delayed and duplicated delivery']]) {
  let div = 0, uns = 0;
  const seeds = [];
  for (let r = 0; r < 2000; r++) {
    const out = runThroughRemote(nd, 50, delayed, r + 9000, false);
    if (out.div) { div++; if (seeds.length < 5) seeds.push(r + 9000); }
    if (out.unsettled) uns++;
  }
  ok(`fuzz through the mock remote — ${label}, 2000 runs x 50 ops: all converge and settle`,
     div === 0 && uns === 0, `${div}/2000 diverged${seeds.length ? ' at ' + JSON.stringify(seeds) : ''}; ${uns} unsettled`);
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
