/* Batch 527 — parking: a failed record is kept queued and shown, but makes no further remote
 * calls until something un-parks it. MOCK only: in-memory, no network, no account.
 * node tests/sync-parking.test.mjs */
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
const rec = (id, wall, value, device) => ({ id, value, clock: { wall, counter: 0, deviceId: device || 'A' }, hash: C.hash(value), deleted: false });

/* count the remote push calls a record is responsible for */
const pushesFor = (remote) => remote.stats().calls.push;

/* ---------- 1. every genuine denial parks after at most two push calls ---------- */
const GENUINE = [
  ['malformed record', (remote, q) => { q.enqueue([{ id: 'k', value: 1, clock: { wall: 1, counter: 0, deviceId: 'A' }, hash: 'h:1', deleted: false, evil: true }]); }],
  ['oversize record', (remote, q) => { q.enqueue([{ id: 'k', value: 'x'.repeat(900001), clock: { wall: 1, counter: 0, deviceId: 'A' }, hash: 'h:1', deleted: false }]); }],
  ['permissionDenied flag', (remote, q) => { remote.set('permissionDenied', true); q.enqueue([rec('k', 10, { v: 1 })]); }],
  ['not signed in', (remote, q) => { remote.set('authenticated', false); q.enqueue([rec('k', 10, { v: 1 })]); }]
];
for (const [label, setup] of GENUINE) {
  const remote = R.createRemote({});
  let t = 1000;
  const q = Q.createQueue({ remote, now: () => t, deviceId: 'A', baseDelay: 1000, maxDelay: 60000 });
  setup(remote, q);
  const before = pushesFor(remote);
  for (let i = 0; i < 40; i++) { t += 60000; q.flush(t); }     /* 40 flushes over 40 simulated minutes */
  const used = pushesFor(remote) - before;
  ok(`${label}: 40 flushes over 40 simulated minutes make at most 2 remote push calls`, used <= 2, `${used} push calls`);
  ok(`${label}: the record is still queued and listed as permission-denied`,
     q.pendingCount() === 1 && q.failures().length === 1 && q.failures()[0].reason === 'permission-denied',
     `pending ${q.pendingCount()}, failures ${JSON.stringify(q.failures())}`);

  /* un-park path 1: the auth state really changes (the user signs in again / the permission is
     granted), which retries a genuine denial exactly once */
  remote.set('authenticated', true); remote.set('permissionDenied', false);
  const r1 = q.notifyAuthChanged();
  const beforeAuth = pushesFor(remote);
  t += 60000; q.flush(t);
  ok(`${label}: notifyAuthChanged() retries it exactly once`, (pushesFor(remote) - beforeAuth) >= 1 && r1.retried === 1, `retried ${r1.retried}, ${pushesFor(remote) - beforeAuth} push calls`);

  /* un-park path 2: an explicit retry. If the auth retry above already succeeded the record is
     no longer parked, so there is legitimately nothing left to retry. */
  const parkedNow = q.parkedCount();
  const r2 = q.retryParked('all');
  const beforeRetry = pushesFor(remote);
  t += 60000; q.flush(t);
  ok(`${label}: retryParked() retries exactly the parked records, once`,
     r2.retried === parkedNow && (parkedNow === 0 || (pushesFor(remote) - beforeRetry) >= 1),
     `parked before ${parkedNow}, retried ${r2.retried}, ${pushesFor(remote) - beforeRetry} push calls`);

  /* un-park path 3: a newer local version of the same id */
  remote.set('authenticated', true); remote.set('permissionDenied', false);
  q.enqueue([rec('k', 99999, { v: 2 })]);
  const beforeNew = pushesFor(remote);
  t += 60000; q.flush(t);
  ok(`${label}: enqueue of a newer version retries it and clears the parking`,
     (pushesFor(remote) - beforeNew) >= 1 && q.parkedCount() === 0,
     `${pushesFor(remote) - beforeNew} push calls, parked ${q.parkedCount()}`);
}

/* ---------- 2. a conflict that never resolves parks after 3 attempts, then goes quiet ---------- */
{
  const remote = R.createRemote({});
  let t = 1000;
  let resolveCalls = 0;
  const q = Q.createQueue({ remote, now: () => t, deviceId: 'A', baseDelay: 1000, maxDelay: 60000,
    resolveStale: (r) => { resolveCalls++; return { id: r.id, value: r.value, clock: { wall: 1, counter: 0, deviceId: 'A' }, hash: r.hash, deleted: false }; } });
  remote.push([rec('focus:2026-11-29', 9000, 99, 'B')]);
  q.enqueue([rec('focus:2026-11-29', 10, 10)]);
  const before = pushesFor(remote);
  q.flush(t);
  const afterFirst = pushesFor(remote) - before;
  ok('an unresolvable conflict is attempted three times inside one pass',
     resolveCalls === 3 && q.failures()[0]?.reason === 'conflict-unresolved', `${resolveCalls} resolver calls, ${afterFirst} push calls, ${JSON.stringify(q.failures())}`);
  const beforeQuiet = pushesFor(remote);
  for (let i = 0; i < 12; i++) { t += 60000; q.flush(t); }
  ok('after parking it makes 0 further remote calls over 12 passes', pushesFor(remote) === beforeQuiet, `${pushesFor(remote) - beforeQuiet} calls over 12 passes`);
  ok('it stays queued and listed as conflict-unresolved', q.pendingCount() === 1 && q.failures()[0].reason === 'conflict-unresolved', JSON.stringify(q.failures()));

  /* a pull that brings a changed stored clock un-parks it */
  remote.push([rec('focus:2026-11-29', 9500, 120, 'B')]);
  q.pull(base(), C.emptyMeta('A'));
  ok('a pull that brings a changed stored clock un-parks a conflict-unresolved record',
     q.parkedCount() === 0, `parked ${q.parkedCount()}`);
}

/* ---------- 3. a flush that resolves everything returns ok:true ---------- */
{
  const remote = R.createRemote({});
  let t = 1000;
  const dev = { state: base(), meta: C.emptyMeta('A') };
  const q = Q.createQueue({ remote, now: () => t, deviceId: 'A', baseDelay: 1,
    resolveStale: (record) => {
      const res = q.pull(dev.state, dev.meta);
      if (!res.ok) return null;
      dev.state = res.state; dev.meta = res.meta;
      const d = C.diffLocal(dev.state, dev.meta, 'A', ++t); dev.meta = d.meta;
      const merged = d.records.find(r => r.id === record.id);
      if (merged) dev.meta = C.confirm(dev.meta, [merged.id]);
      return merged || { superseded: true };
    } });
  remote.push([rec('focus:2026-11-29', 5000, 40, 'B')]);
  dev.state.focus['2026-11-29'] = 10;
  const d = C.diffLocal(dev.state, dev.meta, 'A', ++t); dev.meta = d.meta;
  q.enqueue(d.records);
  const r = q.flush(t);
  ok('a flush that resolves all stale conflicts and leaves nothing pending returns ok:true',
     r.ok === true && r.pending === 0 && r.stale >= 1, JSON.stringify(r).slice(0, 140));
}

/* ---------- 4. a parked record never blocks the others ---------- */
{
  const remote = R.createRemote({});
  let t = 1000;
  const q = Q.createQueue({ remote, now: () => t, deviceId: 'A', baseDelay: 1 });
  remote.set('permissionDenied', true);
  q.enqueue([rec('bad', 10, { v: 'bad' })]);
  q.flush(t);                                     /* parks "bad" */
  remote.set('permissionDenied', false);
  q.enqueue([rec('good', 20, { v: 'good' })]);
  t += 60000;
  const r = q.flush(t);
  ok('a parked record does not block a healthy one', r.ok === true && remote.get('good').record !== null && q.liveCount() === 0,
     `ok=${r.ok}, good stored=${JSON.stringify(remote.get('good').record && remote.get('good').record.value)}, live ${q.liveCount()}`);
  ok('the parked record is still visible as a failure', q.failures().some(f => f.id === 'bad' && f.reason === 'permission-denied'), JSON.stringify(q.failures()));
}

/* ---------- 5. a flush with only parked records is a success with sent:0 ---------- */
{
  const remote = R.createRemote({});
  let t = 1000;
  const q = Q.createQueue({ remote, now: () => t, deviceId: 'A', baseDelay: 1 });
  remote.set('permissionDenied', true);
  q.enqueue([rec('bad', 10, { v: 1 })]);
  q.flush(t);
  const r = q.flush(t + 60000);
  ok('a flush whose only problems are parked records returns ok:true with sent:0 and lists them',
     r.ok === true && r.sent === 0 && r.failures.length === 1, JSON.stringify(r).slice(0, 140));
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
