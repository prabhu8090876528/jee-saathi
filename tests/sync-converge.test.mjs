/* Batch 521 — MOCK sync convergence. node tests/sync-converge.test.mjs
   Replaces the weak convergence test with a seeded multi-device simulation, and adds the two
   named regression cases. Still MOCK only: the remote is in memory and nothing is networked. */
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const core = require(path.join(ROOT, 'sync-core.js'));
const remoteApi = require(path.join(ROOT, 'sync-mock-remote.js'));
const queueApi = require(path.join(ROOT, 'sync-queue.js'));

const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const clone = v => JSON.parse(JSON.stringify(v));

function blank() {
  return {
    version: 4,
    practiceMeta: { schemaVersion: 1, catalogSHA256: 'CAT', studiedTopicIds: [], doubtQuestionIds: [] },
    revision: { version: 1, items: {} },
    lectures: [], notes: [], cards: [], reflections: {}, tasks: [], bookmarks: [],
    attempts: {}, recall: {}, edits: {}, mistakeReview: {},
    lastPack: 'motion', timer: { remaining: 1500, duration: 1500, running: false, end: 0 }, focus: {}
  };
}
function rich(tag) {
  const s = blank();
  s.notes = [{ id: 'n1', title: 'Note ' + tag, body: 'Body ' + tag, pack: 'motion', updated: '2026-11-29' }];
  s.cards = [{ id: 'c1', front: 'F', back: 'B', pack: 'motion', due: '2026-12-01', interval: 1 }];
  s.tasks = [{ id: 't1', text: 'Revise ' + tag, date: '2026-11-29', done: false }];
  s.bookmarks = ['motion:0'];
  s.attempts = { 'motion-26': { total: 2, correct: 1, lastCorrect: false, due: '2026-12-01', interval: 1, choice: 1 } };
  s.recall = { 'motion:0': { due: '2026-12-01', interval: 1 } };
  s.edits = { 'motion:0': [{ text: 'draft ' + tag, at: '2026-11-29' }] };
  s.focus = { '2026-11-29': 10 };
  return s;
}
/* the effective content of a meta: what each record id holds, independent of who merged last */
/* what the metadata says a record holds: the value in effect, not the bookkeeping clock */
const effective = meta => Object.keys(meta.records).sort().map(id => {
  const r = meta.records[id];
  return id + '|' + (r.deleted ? 'D' : r.hash);
}).join('\n');

/* ---------- the two named regressions from the report ---------- */
{
  /* 1. focus: B writes 30 at an older clock, A writes 25 at a newer clock */
  const base = rich('x');
  const A = { state: clone(base), meta: core.emptyMeta('A'), id: 'A' };
  const B = { state: clone(base), meta: core.emptyMeta('B'), id: 'B' };
  A.state.focus['2026-11-29'] = 25;
  B.state.focus['2026-11-29'] = 30;
  const dA = core.diffLocal(A.state, A.meta, 'A', 2000); A.meta = dA.meta;
  const dB = core.diffLocal(B.state, B.meta, 'B', 1000); B.meta = dB.meta;
  /* three rounds of exchange, each device pushing then pulling */
  let round = 0;
  const remote = {};
  const pushAll = (dev) => { const d = core.diffLocal(dev.state, dev.meta, dev.id, 3000 + (round * 10)); dev.meta = d.meta; d.records.forEach(r => { const prev = remote[r.id]; if (!prev || core.clockCmp(r.clock, prev.clock) > 0) remote[r.id] = r; }); };
  const pullAll = (dev) => { const m = core.merge(dev.state, dev.meta, Object.keys(remote).map(k => remote[k]), dev.id, 3500 + (round * 10)); dev.state = m.state; dev.meta = m.meta; };
  for (round = 0; round < 3; round++) { pushAll(A); pushAll(B); pullAll(A); pullAll(B); }
  ok('REGRESSION 1 (focus): after three rounds both devices hold the same value',
     A.state.focus['2026-11-29'] === B.state.focus['2026-11-29'], `A=${A.state.focus['2026-11-29']} B=${B.state.focus['2026-11-29']}`);
  ok('REGRESSION 1 (focus): the converged value is the larger one (30)',
     A.state.focus['2026-11-29'] === 30, String(A.state.focus['2026-11-29']));
  ok('REGRESSION 1 (focus): the metadata in effect agrees', effective(A.meta) === effective(B.meta), '');

  /* 2. edits: two different texts on the two devices */
  const A2 = { state: rich('a'), meta: core.emptyMeta('A'), id: 'A' };
  const B2 = { state: rich('b'), meta: core.emptyMeta('B'), id: 'B' };
  A2.state.edits['motion:0'] = [{ text: 'a text', at: '2026-11-29' }];
  B2.state.edits['motion:0'] = [{ text: 'b text', at: '2026-11-29' }];
  const r2 = {};
  let rd = 0;
  const push2 = (dev) => { const d = core.diffLocal(dev.state, dev.meta, dev.id, 2000 + rd * 10); dev.meta = d.meta; d.records.forEach(r => { const p = r2[r.id]; if (!p || core.clockCmp(r.clock, p.clock) > 0) r2[r.id] = r; }); };
  const pull2 = (dev) => { const m = core.merge(dev.state, dev.meta, Object.keys(r2).map(k => r2[k]), dev.id, 2500 + rd * 10); dev.state = m.state; dev.meta = m.meta; };
  for (rd = 0; rd < 3; rd++) { push2(A2); push2(B2); pull2(A2); pull2(B2); }
  ok('REGRESSION 2 (edits): both devices hold byte-identical edit histories',
     JSON.stringify(A2.state.edits['motion:0']) === JSON.stringify(B2.state.edits['motion:0']),
     JSON.stringify(A2.state.edits['motion:0']));
  const texts = A2.state.edits['motion:0'].map(e => e.text);
  ok('REGRESSION 2 (edits): both texts survive, with no duplicate',
     texts.includes('a text') && texts.includes('b text') && texts.length === new Set(texts).size, JSON.stringify(texts));
  ok('REGRESSION 2 (edits): no "from another device" label is left behind',
     A2.state.edits['motion:0'].every(e => e.at !== 'from another device'), JSON.stringify(A2.state.edits['motion:0'].map(e => e.at)));
  ok('REGRESSION 2 (edits): the metadata in effect agrees', effective(A2.meta) === effective(B2.meta), '');
}

/* ---------- mergeValue is commutative, associative and idempotent ---------- */
{
  const cases = [
    ['focus', 25, 30], ['focus', 0, 0], ['focus', 7, 3],
    ['edits', [{ text: 'a text', at: '2026-11-29' }], [{ text: 'b text', at: '2026-11-28' }]],
    ['edits', [{ text: 'x', at: '1' }, { text: 'y', at: '2' }], [{ text: 'y', at: '2' }, { text: 'z', at: '3' }]],
    ['edits', [{ text: 'same', at: '1' }], [{ text: 'same', at: '1' }]]
  ];
  let bad = [];
  for (const [f, a, b] of cases) {
    const ab = core.mergeValue(f, a, b), ba = core.mergeValue(f, b, a), aa = core.mergeValue(f, a, a);
    if (JSON.stringify(ab) !== JSON.stringify(ba)) bad.push(f + ' not commutative');
    if (JSON.stringify(aa) !== JSON.stringify(a)) bad.push(f + ' not idempotent');
  }
  const tri = core.mergeValue('edits',
    core.mergeValue('edits', [{ text: 'a', at: '1' }], [{ text: 'b', at: '2' }]),
    [{ text: 'c', at: '3' }]);
  const tri2 = core.mergeValue('edits', [{ text: 'a', at: '1' }],
    core.mergeValue('edits', [{ text: 'b', at: '2' }], [{ text: 'c', at: '3' }]));
  if (JSON.stringify(tri) !== JSON.stringify(tri2)) bad.push('edits not associative');
  ok('mergeValue is commutative, associative and idempotent', bad.length === 0, bad.join(' | ') || 'all cases pass');
  const long = Array.from({ length: 8 }, (_, i) => ({ text: 't' + i, at: '2026-11-2' + i }));
  const cut = core.mergeValue('edits', long, [{ text: 'zz', at: '2026-11-29' }]);
  ok('mergeValue keeps the newest 5 entries and the text limit', cut.length === 5 && cut.every(e => e.text.length <= core.EDIT_TEXT_MAX), String(cut.length));
}

/* ---------- the seeded multi-device simulation ---------- */
function simulate(seed, deviceCount, ops) {
  let rnd = seed;
  const next = () => (rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = arr => arr[Math.floor(next() * arr.length)];
  const remote = remoteApi.createRemote({});
  const devs = [];
  for (let i = 0; i < deviceCount; i++) {
    const id = String.fromCharCode(65 + i);
    devs.push({ id, state: rich(id), meta: core.emptyMeta(id), queue: null, offline: false, clock: 1000 });
  }
  const now = () => ++simClock;
  let simClock = 1000;
  devs.forEach(d => { d.queue = queueApi.createQueue({ remote, now: () => d.clock, deviceId: d.id }); });
  const fields = ['focus', 'edits', 'tasks', 'cards', 'bookmarks', 'notes', 'attempts', 'recall'];
  for (let op = 0; op < ops; op++) {
    const d = pick(devs);
    d.clock += 1 + Math.floor(next() * 50);
    const kind = pick(fields.concat(['delete', 'undelete', 'offline']));
    if (kind === 'focus') d.state.focus['2026-11-29'] = Math.floor(next() * 100);
    else if (kind === 'edits') d.state.edits['motion:0'] = [{ text: 'text-' + d.id + '-' + op, at: '2026-11-' + (10 + (op % 19)) }];
    else if (kind === 'tasks') d.state.tasks = [{ id: 't1', text: 'Task ' + d.id + op, date: '2026-11-29', done: next() < 0.5 }];
    else if (kind === 'cards') d.state.cards = [{ id: 'c1', front: 'F' + op, back: 'B' + d.id, pack: 'motion', due: '2026-12-01', interval: 1 + (op % 3) }];
    else if (kind === 'bookmarks') d.state.bookmarks = next() < 0.5 ? ['motion:0'] : ['motion:1'];
    else if (kind === 'notes') d.state.notes = [{ id: 'n1', title: 'N' + op, body: 'B' + d.id, pack: 'motion', updated: '2026-11-29' }];
    else if (kind === 'attempts') d.state.attempts['motion-26'] = { total: 1 + (op % 5), correct: op % 3, lastCorrect: next() < 0.5, due: '2026-12-01', interval: 1, choice: op % 4 };
    else if (kind === 'recall') d.state.recall['motion:0'] = { due: '2026-12-0' + (1 + (op % 9)), interval: op % 5 };
    else if (kind === 'delete') d.state.tasks = [];
    else if (kind === 'undelete') d.state.tasks = [{ id: 't1', text: 'Back ' + op, date: '2026-11-29', done: true }];
    else if (kind === 'offline') { d.offline = !d.offline; remote.set('offline', devs.every(x => x.offline)); }
    /* a sync: push what is queued, then pull everything and push any combined value back */
    if (next() < 0.6) {
      const dd = core.diffLocal(d.state, d.meta, d.id, d.clock);
      d.meta = dd.meta;
      d.queue.enqueue(dd.records);
      var fr = d.queue.flush(d.clock);
      if (fr.ok) d.meta = core.confirm(d.meta, fr.acceptedIds || []);
      const res = d.queue.pull(d.state, d.meta, d.clock);
      if (res.ok) {
        d.state = res.state; d.meta = res.meta;
        const again = core.diffLocal(d.state, d.meta, d.id, d.clock + 1);
        d.meta = again.meta;
        if (again.records.length) { d.queue.enqueue(again.records); var fr2 = d.queue.flush(d.clock + 2); if (fr2.ok) d.meta = core.confirm(d.meta, fr2.acceptedIds || []); }
      }
    }
  }
  /* sync until quiet: a full resync round — every device publishes everything it holds, then merges
     everything the remote holds, repeated until nothing moves (at most 6 rounds). */
  remote.set('offline', false);
  remote.set('partialBatchFailure', false);
  devs.forEach(d => { d.offline = false; });
  for (let roundNo = 0; roundNo < 6; roundNo++) {
    let moved = false;
    devs.forEach(d => {
      /* a changed value gets a fresh clock first, then everything the device holds is published */
      const dd = core.diffLocal(d.state, d.meta, d.id, ++d.clock);
      d.meta = dd.meta;
      const sp = core.split(d.state);
      const out = dd.records.slice();
      const sent = new Set(out.map(r => r.id));
      Object.keys(d.meta.records).forEach(id => {
        if (sent.has(id)) return;
        const meta = d.meta.records[id];
        out.push({ id, value: sp[id] ? sp[id].value : null, clock: meta.clock, hash: meta.deleted ? null : meta.hash, deleted: !!meta.deleted });
      });
      const res = remote.push(out);
      if (res.ok) { d.meta = core.confirm(d.meta, (res.accepted || []).concat(res.ignored || [])); if ((res.accepted || []).length) moved = true; }
    });
    const all = Object.keys(remote._dump()).map(id => remote._dump()[id]);
    devs.forEach(d => {
      d.clock += 10;
      const before = JSON.stringify(core.split(d.state)) + JSON.stringify(d.meta);
      const m = core.merge(d.state, d.meta, all, d.id, d.clock);
      d.state = m.state; d.meta = m.meta;
      if (JSON.stringify(core.split(d.state)) + JSON.stringify(d.meta) !== before) moved = true;
    });
    if (!moved) break;
  }
  return devs;
}

if (process.env.DBG) {
  const devs = simulate(+process.env.DBG, 2, 40);
  const sp = devs.map(d => core.split(d.state));
  for (const id of new Set(sp.flatMap(o => Object.keys(o)))) {
    const a = JSON.stringify(sp[0][id] && sp[0][id].value), b = JSON.stringify(sp[1][id] && sp[1][id].value);
    if (a !== b) console.log('DIFF', id, '\n  A=', a, '\n  B=', b, '\n  metaA=', JSON.stringify(devs[0].meta.records[id]), '\n  metaB=', JSON.stringify(devs[1].meta.records[id]));
  }
  process.exit(0);
}
{
  let stateDiff = 0, metaDiff = 0, idemFail = 0, shuffleFail = 0, runs = 0;
  let firstFailure = '';
  for (const deviceCount of [2, 3]) {
    for (let seed = 1; seed <= 150; seed++) {
      runs++;
      const devs = simulate(seed * 7919 + deviceCount, deviceCount, 40);
      const states = devs.map(d => JSON.stringify(core.split(d.state)));
      if (new Set(states).size !== 1) { stateDiff++; if (!firstFailure) firstFailure = `seed ${seed} d${deviceCount}: states differ`; }
      const metas = devs.map(d => effective(d.meta));
      if (new Set(metas).size !== 1) { metaDiff++; if (!firstFailure) firstFailure = `seed ${seed} d${deviceCount}: metadata differs`; }
      /* merging the same batch again changes nothing */
      const d0 = devs[0];
      const before = JSON.stringify(d0.state);
      const all = devs.flatMap(d => Object.keys(d.meta.records).map(id => Object.assign({ id }, d.meta.records[id], { value: core.split(d.state)[id] ? core.split(d.state)[id].value : null })));
      const again = core.merge(d0.state, d0.meta, all, d0.id, 999999);
      if (JSON.stringify(again.state) !== before) { idemFail++; if (!firstFailure) firstFailure = `seed ${seed} d${deviceCount}: re-merge changed the state`; }
      /* a shuffled delivery gives the same result */
      const shuffled = all.slice().reverse();
      const m2 = core.merge(d0.state, d0.meta, shuffled, d0.id, 999999);
      if (JSON.stringify(core.split(m2.state)) !== JSON.stringify(core.split(again.state))) { shuffleFail++; if (!firstFailure) firstFailure = `seed ${seed} d${deviceCount}: order changed the result`; }
    }
  }
  ok(`300 seeded runs (150 with 2 devices, 150 with 3, 40 operations each): final states are byte-identical on every device`,
     stateDiff === 0, `${runs} runs, ${stateDiff} diverged${firstFailure ? ' (' + firstFailure + ')' : ''}`);
  ok('the same runs: the metadata in effect is identical on every device', metaDiff === 0, `${metaDiff} diverged`);
  ok('the same runs: merging the same batch again changes nothing (idempotent)', idemFail === 0, `${idemFail} failures`);
  ok('the same runs: a shuffled delivery order gives the same result', shuffleFail === 0, `${shuffleFail} failures`);
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
