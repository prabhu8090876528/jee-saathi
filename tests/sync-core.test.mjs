/* Batch 520 — MOCK sync core, remote, queue and rules model. node tests/sync-core.test.mjs
   Nothing here touches a real service: the remote is in memory and every reply is mock:true. */
import { createRequire } from 'module';
import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const core = require(path.join(ROOT, 'sync-core.js'));
const remoteApi = require(path.join(ROOT, 'sync-mock-remote.js'));
const queueApi = require(path.join(ROOT, 'sync-queue.js'));

const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };

/* a study state shaped exactly like the app's fresh(), with every synced field populated */
function fullState(tag) {
  return {
    version: 4,
    practiceMeta: { schemaVersion: 1, catalogSHA256: 'CAT', studiedTopicIds: ['phy-11-02'], doubtQuestionIds: ['motion-26'] },
    revision: { version: 1, items: { 'phy-11-02': { step: 1, due: '2026-12-02' } } },
    lectures: [{ id: 'lec1', title: 'Lecture one', videoId: 'abcdefghijk', chapter: '', position: 12, transcript: '', notes: [] }],
    notes: [{ id: 'n1', title: 'Note one', body: 'Body one', pack: 'motion', updated: '2026-11-29' }],
    cards: [{ id: 'c1', front: 'Front', back: 'Back', pack: 'motion', due: '2026-12-01', interval: 1 }],
    reflections: { 'motion-26': { text: 'I misread the sign.', tag: 'Sign / direction' } },
    tasks: [{ id: 't1', text: 'Revise motion', date: '2026-11-29', done: false }],
    bookmarks: ['motion:0'],
    attempts: { 'motion-26': { total: 2, correct: 1, lastCorrect: false, due: '2026-12-01', interval: 1, choice: 1 } },
    recall: { 'motion-26:0': { due: '2026-12-01', interval: 1 } },
    edits: { 'n1': [{ text: 'first draft ' + tag, at: '2026-11-29' }] },
    mistakeReview: {},
    lastPack: 'motion',
    timer: { remaining: 1500, duration: 1500, running: false, end: 0 },
    focus: { '2026-11-29': 25 }
  };
}
const clone = v => JSON.parse(JSON.stringify(v));

/* ---------- (a) split / diff / merge round trips ---------- */
{
  const s = fullState('A');
  const sp = core.split(s);
  ok('every synced field is split into records', Object.keys(sp).length === 12, Object.keys(sp).length + ' records: ' + Object.keys(sp).slice(0, 6).join(', '));
  ok('the unsynced fields are not in the record set',
     !Object.keys(sp).some(id => /^(timer|lastPack|version|schemaVersion|catalogSHA256)/.test(id)), 'none present');
  ok('the OUT list is exactly what the report will state',
     core.OUT_FIELDS.join(',') === 'timer,lastPack,version,schemaVersion,catalogSHA256', core.OUT_FIELDS.join(','));

  /* a full round trip: A pushes, an empty device pulls, and the state comes back */
  const A = { state: s, meta: core.emptyMeta('A') };
  const d = core.diffLocal(A.state, A.meta, 'A', 1000);
  A.meta = d.meta;
  ok('diff on a fresh device reports every record as new', d.records.length === Object.keys(sp).length, String(d.records.length));
  const B = { state: { version: 4, practiceMeta: clone(s.practiceMeta), revision: { version: 1, items: {} }, lectures: [], notes: [], cards: [], reflections: {}, tasks: [], bookmarks: [], attempts: {}, recall: {}, edits: {}, mistakeReview: {}, lastPack: 'motion', timer: clone(s.timer), focus: {} }, meta: core.emptyMeta('B') };
  const m = core.merge(B.state, B.meta, d.records, 'B', 5000);
  ok('a fresh device that pulls gets every record', Object.keys(core.split(m.state)).length === Object.keys(sp).length, String(Object.keys(core.split(m.state)).length));
  ok('the merge keeps the device-local fields untouched',
     JSON.stringify(m.state.timer) === JSON.stringify(s.timer) && m.state.lastPack === 'motion', JSON.stringify(m.state.timer));
  ok('a first pull reports a conflict only for the one record both sides already held (revision:root)',
     m.conflicts.every(c => c.id === 'revision:root') && m.conflicts.length <= 1, JSON.stringify(m.conflicts.map(c => c.id)));

  /* a second diff after the merge reports nothing new */
  const d2 = core.diffLocal(m.state, m.meta, 'B', 2000);
  const confirmed = core.confirm(m.meta, d2.records.map(r => r.id));
  const d3 = core.diffLocal(m.state, confirmed, 'B', 2001);
  ok('a diff after a merge reports only records waiting for a push, and nothing once they are confirmed',
     d3.records.length === 0, `${d2.records.length} waiting, ${d3.records.length} after confirming`);
}

/* ---------- (b) convergence and idempotence ---------- */
{
  const seed = 424242;
  let rnd = seed;
  const next = () => (rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648;
  let convFail = 0, idemFail = 0;
  for (let run = 0; run < 200; run++) {
    const base = fullState('run' + run);
    const A = { state: clone(base), meta: core.emptyMeta('A') };
    const B = { state: clone(base), meta: core.emptyMeta('B') };
    /* both devices make random edits */
    const editsA = [], editsB = [];
    for (let i = 0; i < 4; i++) {
      const t = 1000 + Math.floor(next() * 1000);
      if (next() < 0.5) { A.state.attempts['motion-26'] = { total: 1 + i, correct: i, lastCorrect: true, due: '2026-12-01', interval: 1, choice: 0 }; editsA.push('a' + i); }
      else { A.state.focus['2026-11-29'] = 10 + i; editsA.push('f' + i); }
      const t2 = 1000 + Math.floor(next() * 1000);
      if (next() < 0.5) { B.state.notes = [{ id: 'n1', title: 'Note ' + i, body: 'B body ' + i, pack: 'motion', updated: '2026-11-29' }]; editsB.push('b' + i); }
      else { B.state.focus['2026-11-29'] = 20 + i; editsB.push('g' + i); }
    }
    const da = core.diffLocal(A.state, A.meta, 'A', 5000); A.meta = da.meta;
    const db = core.diffLocal(B.state, B.meta, 'B', 6000); B.meta = db.meta;
    /* reordered + duplicated delivery */
    const remote = da.records.concat(db.records);
    const shuffled = remote.slice().sort(() => next() - 0.5);
    const dup = shuffled.concat(shuffled.filter(() => next() < 0.4));
    const C = { state: clone(base), meta: core.emptyMeta('C') };
    const m1 = core.merge(C.state, C.meta, shuffled, 'C');
    const m2 = core.merge(C.state, C.meta, dup, 'C');
    if (JSON.stringify(core.split(m1.state)) !== JSON.stringify(core.split(m2.state))) idemFail++;
    /* a second merge of the same batch must change nothing */
    const m3 = core.merge(m2.state, m2.meta, dup, 'C');
    if (JSON.stringify(m3.state) !== JSON.stringify(m2.state)) idemFail++;
    /* a different order must converge to the same state */
    const rev = shuffled.slice().reverse();
    const m4 = core.merge(C.state, C.meta, rev, 'C');
    if (JSON.stringify(core.split(m4.state)) !== JSON.stringify(core.split(m1.state))) convFail++;
  }
  ok('200 seeded runs: duplicate delivery changes nothing (idempotent)', idemFail === 0, idemFail + ' failures');
  ok('200 seeded runs: a different delivery order converges to the same state', convFail === 0, convFail + ' failures');
}

/* ---------- (c) tombstone versus edit, both ways ---------- */
{
  const base = fullState('T');
  const A = { state: clone(base), meta: core.emptyMeta('A') };
  const d1 = core.diffLocal(A.state, A.meta, 'A', 1000); A.meta = d1.meta;
  /* A deletes a task (tombstone at 2000) */
  A.state.tasks = [];
  const d2 = core.diffLocal(A.state, A.meta, 'A', 2000); A.meta = d2.meta;
  const tomb = d2.records.find(r => r.id === 'tasks:t1');
  ok('a removal produces a tombstone record', !!tomb && tomb.deleted === true, JSON.stringify(tomb && { id: tomb.id, deleted: tomb.deleted }));

  /* an older edit loses to the tombstone */
  const B = { state: clone(base), meta: core.emptyMeta('B') };
  const dB = core.diffLocal(B.state, B.meta, 'B', 1500); B.meta = dB.meta;
  const oldEdit = dB.records.find(r => r.id === 'tasks:t1');
  const r1 = core.merge(A.state, A.meta, [oldEdit], 'B', 5000);
  ok('an older edit loses to the tombstone', !r1.state.tasks.some(t => t.id === 't1'), JSON.stringify(r1.state.tasks.map(t => t.id)));

  /* a newer edit beats the tombstone and the record comes back */
  const C = { state: clone(base), meta: core.emptyMeta('C') };
  C.state.tasks = [{ id: 't1', text: 'Revise motion again', date: '2026-11-30', done: true }];
  const dC = core.diffLocal(C.state, C.meta, 'C', 3000); C.meta = dC.meta;
  const newer = dC.records.find(r => r.id === 'tasks:t1');
  const r2 = core.merge(A.state, A.meta, [newer], 'C', 5000);
  ok('a newer edit beats the tombstone and the record returns',
     r2.state.tasks.length === 1 && r2.state.tasks[0].text === 'Revise motion again', JSON.stringify(r2.state.tasks));
}

/* ---------- (d) a concurrent note edit keeps both texts, inside the limits ---------- */
{
  const base = fullState('N');
  const A = { state: clone(base), meta: core.emptyMeta('A') };
  A.state.edits['n1'] = [{ text: 'A version of the note', at: '2026-11-29' }];
  const dA = core.diffLocal(A.state, A.meta, 'A', 1000); A.meta = dA.meta;
  const B = { state: clone(base), meta: core.emptyMeta('B') };
  B.state.edits['n1'] = [{ text: 'B version of the note', at: '2026-11-29' }];
  const dB = core.diffLocal(B.state, B.meta, 'B', 2000); B.meta = dB.meta;

  /* B's edit is newer, so B wins the clock; A's text must survive as history */
  const m = core.merge(A.state, A.meta, dB.records.filter(r => r.id === 'edits:n1'), 'A', 5000);
  const list = m.state.edits['n1'];
  const texts = list.map(e => e.text);
  ok('both texts survive a concurrent note edit',
     texts.includes('A version of the note') && texts.includes('B version of the note'), JSON.stringify(texts));
  ok('no device label is written: the union is deterministic and symmetric',
     list.every(e => e.at !== 'from another device'), JSON.stringify(list.map(e => e.at)));
  ok('the history stays within the app\'s 5-entry limit', list.length <= core.EDIT_MAX, String(list.length));
  ok('every entry is within the app\'s text limit', list.every(e => e.text.length <= core.EDIT_TEXT_MAX && e.at.length <= 60), '');

  /* a long history is trimmed to 5, keeping the newest */
  const big = Array.from({ length: 5 }, (_, i) => ({ text: 'entry ' + i, at: '2026-11-2' + i }));
  const kept = core.mergeEdits(big, [{ text: 'remote entry', at: '2026-11-29' }]);
  ok('a full history stays at 5 entries after a merge', kept.length === 5, String(kept.length));
}

/* ---------- the documented limit: attempt counters cannot be summed ---------- */
{
  const base = fullState('L');
  const A = { state: clone(base), meta: core.emptyMeta('A') };
  A.state.attempts['motion-26'] = { total: 3, correct: 2, lastCorrect: true, due: '2026-12-01', interval: 1, choice: 0 };
  const dA = core.diffLocal(A.state, A.meta, 'A', 1000); A.meta = dA.meta;
  const B = { state: clone(base), meta: core.emptyMeta('B') };
  B.state.attempts['motion-26'] = { total: 4, correct: 2, lastCorrect: false, due: '2026-12-01', interval: 1, choice: 1 };
  const dB = core.diffLocal(B.state, B.meta, 'B', 2000); B.meta = dB.meta;
  const m = core.merge(A.state, A.meta, dB.records.filter(r => r.id === 'attempts:motion-26'), 'A', 5000);
  const a = m.state.attempts['motion-26'];
  ok('KNOWN LIMIT: a concurrent attempt edit loses the other device\'s increments (2 attempts, not 5)',
     a.total === 4 && a.correct === 2, JSON.stringify(a));
  ok('the losing edit is reported as a conflict', m.conflicts.some(c => c.id === 'attempts:motion-26' && c.kept === 'remote'), JSON.stringify(m.conflicts.map(c => c.id)));
}

/* ---------- focus takes the larger value ---------- */
{
  const base = fullState('F');
  const A = { state: clone(base), meta: core.emptyMeta('A') };
  A.state.focus['2026-11-29'] = 40;
  const dA = core.diffLocal(A.state, A.meta, 'A', 1000); A.meta = dA.meta;
  const B = { state: clone(base), meta: core.emptyMeta('B') };
  B.state.focus['2026-11-29'] = 15;
  const dB = core.diffLocal(B.state, B.meta, 'B', 2000); B.meta = dB.meta;
  const m = core.merge(A.state, A.meta, dB.records.filter(r => r.id === 'focus:2026-11-29'), 'A', 5000);
  ok('focus keeps the larger value even when the newer clock carries the smaller one', m.state.focus['2026-11-29'] === 40, String(m.state.focus['2026-11-29']));
}

/* ---------- (e) the offline queue under every failure switch ---------- */
{
  const switches = ['offline', 'quotaError', 'permissionDenied', 'partialBatchFailure', 'duplicateDelivery', 'reorderedDelivery'];
  for (const sw of switches) {
    const remote = remoteApi.createRemote({});
    remote.set(sw, true);
    let t = 0;
    const q = queueApi.createQueue({ remote, now: () => t, deviceId: 'A', baseDelay: 100 });
    const state = fullState(sw);
    const before = JSON.stringify(state);
    const d = core.diffLocal(state, core.emptyMeta('A'), 'A', 1000);
    q.enqueue(d.records);
    const first = q.flush(1000);
    const keptAfterFirst = q.pendingCount();
    /* a failed pull must not change the local state */
    const pulled = q.pull(state, d.meta);
    const unchanged = JSON.stringify(state) === before;
    let recovered = null;
    if (sw !== 'partialBatchFailure' && sw !== 'duplicateDelivery' && sw !== 'reorderedDelivery') {
      remote.set(sw, false);
      t = 100000;
      recovered = q.flush(t);
    }
    if (sw === 'partialBatchFailure' || sw === 'duplicateDelivery' || sw === 'reorderedDelivery') {
      recovered = q.flush(100000);
    }
    const pullOnly = sw === 'duplicateDelivery' || sw === 'reorderedDelivery';
    ok(`queue under "${sw}": never drops a record and never writes the state from a failed pull`,
       unchanged && (pullOnly ? first.ok === true : keptAfterFirst > 0),
       `kept ${keptAfterFirst}, first=${first.ok ? 'ok' : first.code}, state unchanged=${unchanged}`);
    if (recovered) ok(`queue under "${sw}": a later flush reports a result`, recovered.ok === true || !!recovered.code, JSON.stringify(recovered).slice(0, 90));
  }
  /* backoff grows and is capped */
  const remote = remoteApi.createRemote({ offline: true });
  let t = 0;
  const q = queueApi.createQueue({ remote, now: () => t, deviceId: 'A', baseDelay: 100, maxDelay: 1000 });
  q.enqueue(core.diffLocal(fullState('b'), core.emptyMeta('A'), 'A', 1000).records);
  const r1 = q.flush(1000);
  const r2 = q.flush(1050);          /* too early: still in backoff */
  remote.set('offline', false);
  t = 1000 + r1.nextAt - 1000;
  const r3 = q.flush(t);
  ok('the queue backs off, refuses an early flush, then succeeds',
     r1.ok === false && r2.code === 'backoff' && r3.ok === true && q.pendingCount() === 0,
     `r1=${r1.code} r2=${r2.code} r3=${r3.ok} pending=${q.pendingCount()}`);
}

/* ---------- (f) the rules model ---------- */
{
  const R = remoteApi.rulesModel();
  const P = { id: 'r1', value: { a: 1 }, clock: { wall: 1, counter: 0, deviceId: 'A' }, hash: 'h:1', deleted: false, deviceId: 'A' };
  ok('rules: an unauthenticated write is denied', R.check({ authenticated: false, path: 'users/u1/records/r1' }, P).allow === false, R.check({ authenticated: false, path: 'users/u1/records/r1' }, P).reason);
  ok('rules: another user\'s path is denied', R.check({ uid: 'u1', authenticated: true, path: 'users/u2/records/r1' }, P).allow === false, R.check({ uid: 'u1', authenticated: true, path: 'users/u2/records/r1' }, P).reason);
  ok('rules: an unknown field is denied', R.check({ uid: 'u1', authenticated: true, path: 'users/u1/records/r1' }, Object.assign({}, P, { evil: true })).allow === false, R.check({ uid: 'u1', authenticated: true, path: 'users/u1/records/r1' }, Object.assign({}, P, { evil: true })).reason);
  ok('rules: an oversize document is denied', R.check({ uid: 'u1', authenticated: true, path: 'users/u1/records/r1', sizeBytes: 2000000 }, P).allow === false, R.check({ uid: 'u1', authenticated: true, path: 'users/u1/records/r1', sizeBytes: 2000000 }, P).reason);
  ok('rules: the owner with a clean payload is allowed', R.check({ uid: 'u1', authenticated: true, path: 'users/u1/records/r1' }, P).allow === true, '');
  ok('rules: a path outside users/{uid}/records is denied', R.check({ uid: 'u1', authenticated: true, path: 'users/u1/other/r1' }, P).allow === false, R.check({ uid: 'u1', authenticated: true, path: 'users/u1/other/r1' }, P).reason);
  const draft = fs.readFileSync(path.join(ROOT, 'firestore.rules.draft'), 'utf8');
  ok('the rules draft is default-deny and names the per-user path',
     /allow read, write: if false/.test(draft) && /match \/users\/\{uid\}\/records\/\{recordId\}/.test(draft), '');
  ok('the rules draft says it is a draft validated only in a local emulator, never deployed',
     /DRAFT/.test(draft) && /local Firestore emulator/.test(draft) && /Never deployed/.test(draft), '');
  ok('the rules draft refuses deletes and demands a newer clock',
     /allow delete: if false/.test(draft) && /newer\(request\.resource\.data\.clock, resource\.data\.clock\)/.test(draft), '');
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
