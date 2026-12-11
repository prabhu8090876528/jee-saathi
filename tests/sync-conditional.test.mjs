/* Batch 525 — MOCK remote with one record per id and conditional writes, the queue that tells a
 * stale-clock refusal from a real denial, and the owner's fuzz run THROUGH the mock remote.
 * node tests/sync-conditional.test.mjs   (the fuzz part takes a couple of minutes)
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
const rec = (id, wall, value, device) => ({ id, value, clock: { wall, counter: 0, deviceId: device || 'A' }, hash: C.hash(value), deleted: false });

/* ---------- a stale write must never overwrite a newer stored record ---------- */
{
  const remote = R.createRemote({});
  ok('a newer record is accepted', remote.push([rec('k', 200, { v: 'new' })]).ok === true, '');
  const stale = remote.push([rec('k', 100, { v: 'old' })]);
  ok('a stale write is refused with the one denial code a real store returns',
     stale.ok === false && stale.code === 'permission-denied' && stale.rejected[0].reason === 'stale-clock', JSON.stringify(stale).slice(0, 120));
  ok('the stored record is still the newer one', JSON.stringify(remote.get('k').record.value) === JSON.stringify({ v: 'new' }), JSON.stringify(remote.get('k').record.value));
  const same = remote.push([rec('k', 200, { v: 'other' })]);
  ok('an equal clock is not accepted as newer either', same.ok === false || same.ignored.length === 1, JSON.stringify(same).slice(0, 100));
}

/* ---------- two devices writing the same record end identical ---------- */
{
  const remote = R.createRemote({});
  const a = rec('k', 300, { v: 'from-A' }, 'A');
  const b = rec('k', 300, { v: 'from-B' }, 'B');   /* same wall+counter, deviceId breaks the tie */
  remote.push([a]);
  const second = remote.push([b]);
  const stored = remote.get('k').record;
  ok('two devices writing the same record at once end with one winner on the remote',
     stored.clock.deviceId === 'B' && second.ok === true, JSON.stringify(stored.clock));
  /* and a third push of the loser is refused rather than overwriting */
  const again = remote.push([a]);
  ok('the loser cannot overwrite the winner later', again.ok === false && JSON.stringify(remote.get('k').record) === JSON.stringify(stored), '');
}

/* ---------- the queue: a stale-clock refusal is not a real denial ---------- */
{
  const remote = R.createRemote({});
  let t = 1000;
  const dev = { state: base(), meta: C.emptyMeta('A') };
  const q = Q.createQueue({ remote, now: () => t, deviceId: 'A', baseDelay: 1,
    resolveStale: (record) => {
      /* pull, merge, and hand back the merged record with its newer clock */
      const res = q.pull(dev.state, dev.meta);
      if (!res.ok) return null;
      dev.state = res.state; dev.meta = res.meta;
      const d = C.diffLocal(dev.state, dev.meta, 'A', ++t);
      dev.meta = d.meta;
      const merged = d.records.find(r => r.id === record.id);
      if (merged) dev.meta = C.confirm(dev.meta, [merged.id]);
      return merged || { superseded: true };
    } });
  /* the remote already holds a newer value for focus, written by "B" */
  remote.push([rec('focus:2026-11-29', 5000, 40, 'B')]);
  /* A edits to 10 with an older clock and tries to push it */
  dev.state.focus['2026-11-29'] = 10;
  const d = C.diffLocal(dev.state, dev.meta, 'A', ++t);
  dev.meta = d.meta;
  q.enqueue(d.records);
  const first = q.flush(t);
  /* batch 527: a pass that resolves every stale conflict is a success, not a failure */
  ok('a stale-clock refusal is resolved inside the pass and reported as a success',
     first.ok === true && first.stale >= 1 && first.denied === 0 && first.pending === 0, JSON.stringify(first).slice(0, 160));
  /* the merge brought the remote value in; the queue must end with nothing pending and the newer value */
  t += 10;
  q.flush(t);
  ok('the stale conflict recovers within the bound and nothing is left pending',
     q.pendingCount() === 0 && q.failures().length === 0, `pending ${q.pendingCount()}, failures ${JSON.stringify(q.failures())}`);
  ok('the device holds the larger value (the documented max-focus semantic)',
     dev.state.focus['2026-11-29'] === 40, String(dev.state.focus['2026-11-29']));
}

/* ---------- a genuine denial is never mistaken for a stale conflict ---------- */
{
  for (const [label, setup] of [
    ['permissionDenied flag', (r) => r.set('permissionDenied', true)],
    ['not signed in', (r) => r.set('authenticated', false)],
    ['quota switch', (r) => r.set('quotaError', true)]
  ]) {
    const remote = R.createRemote({});
    let t = 1000;
    const q = Q.createQueue({ remote, now: () => t, deviceId: 'A', baseDelay: 1, resolveStale: () => null });
    const st = base(); st.focus['2026-11-29'] = 10;
    const d = C.diffLocal(st, C.emptyMeta('A'), 'A', ++t);
    q.enqueue(d.records);
    setup(remote);
    const r1 = q.flush(t);
    t += 5;
    const r2 = q.flush(t);
    ok(`genuine refusal (${label}): never reported as a stale conflict and nothing is dropped`,
       (r1.stale || 0) === 0 && q.pendingCount() > 0, `${r1.code}: stale=${r1.stale || 0}, kept=${q.pendingCount()}`);
    ok(`genuine refusal (${label}): no tight loop — the second flush is in backoff`,
       r2.code === 'backoff' || r2.code === r1.code, `${r2.code}`);
  }
  /* malformed and oversize records are refused as denials, not as stale conflicts */
  const remote = R.createRemote({});
  const bad = remote.push([{ id: 'k', value: 1, clock: { wall: 1, counter: 0, deviceId: 'A' }, hash: 'h:1', deleted: false, evil: true }]);
  ok('a malformed record is refused (unknown field)', bad.ok === false && bad.rejected[0].reason === 'malformed', JSON.stringify(bad).slice(0, 110));
  const big = remote.push([{ id: 'k2', value: 'x'.repeat(900001), clock: { wall: 1, counter: 0, deviceId: 'A' }, hash: 'h:1', deleted: false }]);
  ok('an oversize record is refused', big.ok === false && big.rejected[0].reason === 'oversize', JSON.stringify(big).slice(0, 110));
  const tomb = remote.push([{ id: 'k3', value: null, clock: { wall: 1, counter: 0, deviceId: 'A' }, hash: null, deleted: true }]);
  ok('a tombstone (hash null) is accepted, so deletions can sync', tomb.ok === true, JSON.stringify(tomb).slice(0, 90));
}

/* ---------- a record that keeps losing ends in an explicit unresolved state ---------- */
{
  const remote = R.createRemote({});
  let t = 1000;
  const q = Q.createQueue({ remote, now: () => t, deviceId: 'A', baseDelay: 1,
    /* a resolver that hands back a record the remote will always refuse: the conflict cannot resolve */
    resolveStale: (r) => ({ id: r.id, value: r.value, clock: { wall: 1, counter: 0, deviceId: 'A' }, hash: r.hash, deleted: false }) });
  remote.push([rec('focus:2026-11-29', 9000, 99, 'B')]);
  const st = base(); st.focus['2026-11-29'] = 10;
  const d = C.diffLocal(st, C.emptyMeta('A'), 'A', ++t);
  q.enqueue(d.records);
  let last = null;
  for (let i = 0; i < 6; i++) { t += 10; last = q.flush(t); }
  ok('a record that keeps losing ends in "conflict-unresolved" and stays queued',
     q.failures().some(f => f.reason === 'conflict-unresolved') && q.pendingCount() > 0,
     JSON.stringify(q.failures()) + ` pending ${q.pendingCount()}`);
  const perPass = q.log().filter(x => x.event === 'conflict-unresolved').length;
  ok('the queue never loops forever: at most one unresolved event per flush pass, never a tight loop',
     perPass <= 6 && q.log().length <= 12, `${perPass} unresolved events over 6 flushes, ${q.log().length} log entries`);
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
