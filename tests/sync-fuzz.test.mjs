/* Batch 522 — MOCK sync convergence, the owner's fuzz shape plus the exact reported repro.
 * node tests/sync-fuzz.test.mjs
 * Still MOCK only: an in-memory append-only record log, no network, no account. */
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const core = require(path.join(ROOT, 'sync-core.js'));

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
/* what a device's records hold, with attempts left out (the documented aggregate limit) */
function contentOf(state) {
  const sp = core.split(state), out = {};
  Object.keys(sp).sort().forEach(id => { if (id.indexOf('attempts:') !== 0) out[id] = sp[id].value; });
  return JSON.stringify(out);
}
const effectiveMeta = meta => Object.keys(meta.records).sort()
  .filter(id => id.indexOf('attempts:') !== 0)
  .map(id => { const r = meta.records[id]; return id + '|' + (r.deleted ? 'D' : r.hash); }).join('\n');

/* ---------- the exact repro from the report ---------- */
{
  const A = { id: 'A', state: blank(), meta: core.emptyMeta('A'), clock: 1000 };
  const B = { id: 'B', state: blank(), meta: core.emptyMeta('B'), clock: 1000 };
  const log = {};
  const pushAll = d => {
    d.clock += 10;
    const dd = core.diffLocal(d.state, d.meta, d.id, d.clock); d.meta = dd.meta;
    dd.records.forEach(r => { const p = log[r.id]; if (!p || core.clockCmp(r.clock, p.clock) > 0) log[r.id] = r; });
    d.meta = core.confirm(d.meta, dd.records.map(r => r.id));
  };
  const pullAll = d => {
    d.clock += 10;
    const all = Object.keys(log).map(k => log[k]);
    const m = core.merge(d.state, d.meta, all, d.id, d.clock);
    d.state = m.state; d.meta = m.meta;
  };
  B.state.edits.n = [{ text: 't1', at: '2026-11-21' }];
  pushAll(B);
  A.state.edits.n = [{ text: 't2', at: '2026-11-22' }];   /* local, unpushed */
  pullAll(A); pullAll(A);
  ok('REPRO (522): the merged value is marked for pushing after a pull over an unpushed edit',
     A.meta.records['edits:n'].dirty === true, JSON.stringify(A.meta.records['edits:n']));
  for (let r = 0; r < 8; r++) { pushAll(A); pushAll(B); pullAll(A); pullAll(B); }
  ok('REPRO (522): A holds both texts', JSON.stringify(A.state.edits.n) === JSON.stringify([{ text: 't1', at: '2026-11-21' }, { text: 't2', at: '2026-11-22' }]), JSON.stringify(A.state.edits.n));
  ok('REPRO (522): B receives them and both devices agree', JSON.stringify(A.state.edits.n) === JSON.stringify(B.state.edits.n), JSON.stringify(B.state.edits.n));
}

/* ---------- the other paths the brief names ---------- */
{
  /* a remote record arriving twice must not clear the pending push */
  const A = { id: 'A', state: blank(), meta: core.emptyMeta('A'), clock: 1000 };
  A.state.edits.n = [{ text: 'x', at: '2026-11-20' }];
  const remote = [{ id: 'edits:n', value: [{ text: 'y', at: '2026-11-21' }], clock: core.clock(900, 0, 'B'), hash: core.hash([{ text: 'y', at: '2026-11-21' }]), deleted: false }];
  const m1 = core.merge(A.state, A.meta, remote, 'A', 1200);
  const m2 = core.merge(m1.state, m1.meta, remote, 'A', 1300);
  ok('a remote record delivered twice keeps the record pending for a push',
     m2.meta.records['edits:n'].dirty === true && JSON.stringify(m2.state.edits.n) === JSON.stringify([{ text: 'x', at: '2026-11-20' }, { text: 'y', at: '2026-11-21' }]),
     JSON.stringify(m2.meta.records['edits:n']));

  /* a remote record older than the local value still combines, and the result is pending */
  const B = { id: 'B', state: blank(), meta: core.emptyMeta('B'), clock: 1000 };
  B.state.focus['2026-11-29'] = 40;
  const dB = core.diffLocal(B.state, B.meta, 'B', 1500); B.meta = dB.meta;
  B.meta = core.confirm(B.meta, dB.records.map(r => r.id));
  const smaller = [{ id: 'focus:2026-11-29', value: 5, clock: core.clock(400, 0, 'C'), hash: core.hash(5), deleted: false }];
  const m3 = core.merge(B.state, B.meta, smaller, 'B', 1600);
  ok('an older, smaller remote value leaves the local value and nothing to publish',
     m3.state.focus['2026-11-29'] === 40 && m3.meta.records['focus:2026-11-29'].dirty === false, JSON.stringify(m3.meta.records['focus:2026-11-29']));
  const bigger = [{ id: 'focus:2026-11-29', value: 90, clock: core.clock(400, 0, 'C'), hash: core.hash(90), deleted: false }];
  const m4 = core.merge(B.state, B.meta, bigger, 'B', 1700);
  ok('an older but larger remote value combines to 90 and leaves the record pending',
     m4.state.focus['2026-11-29'] === 90 && m4.meta.records['focus:2026-11-29'].dirty === true, JSON.stringify(m4.meta.records['focus:2026-11-29']));

  /* a retry after a failed push must still carry the record */
  const C = { id: 'C', state: blank(), meta: core.emptyMeta('C'), clock: 1000 };
  C.state.edits.n = [{ text: 'z', at: '2026-11-22' }];
  const dC = core.diffLocal(C.state, C.meta, 'C', 1700);
  const first = dC.records.slice();          /* "pushed" but the push failed: never confirmed */
  const dC2 = core.diffLocal(C.state, dC.meta, 'C', 1800);
  ok('a record whose push failed is offered again on the next diff',
     dC2.records.some(r => r.id === 'edits:n') && first.length > 0, `${first.length} first, ${dC2.records.length} retried`);
  const confirmed = core.confirm(dC.meta, dC2.records.map(r => r.id));
  ok('after a confirmed push the record is no longer offered', core.diffLocal(C.state, confirmed, 'C', 1900).records.length === 0, '');
}

/* ---------- the owner's fuzz shape ---------- */
function fuzz(seed, deviceCount, opts) {
  let rnd = seed;
  const next = () => (rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = arr => arr[Math.floor(next() * arr.length)];
  const log = {};                       /* append-only shared record log */
  const devs = [];
  for (let i = 0; i < deviceCount; i++) devs.push({ id: String.fromCharCode(65 + i), state: rich(String.fromCharCode(65 + i)), meta: core.emptyMeta(String.fromCharCode(65 + i)), clock: 1000 });

  const pushAll = d => {
    d.clock += 1 + Math.floor(next() * 40);
    const dd = core.diffLocal(d.state, d.meta, d.id, d.clock);
    d.meta = dd.meta;
    dd.records.forEach(r => { const p = log[r.id]; if (!p || core.clockCmp(r.clock, p.clock) > 0) log[r.id] = clone(r); });
    d.meta = core.confirm(d.meta, dd.records.map(r => r.id));
  };
  const pullAll = d => {
    d.clock += 1 + Math.floor(next() * 40);
    let all = Object.keys(log).map(k => clone(log[k]));
    if (opts.reorder) all = all.sort(() => next() - 0.5);
    if (opts.duplicate) all = all.concat(all.filter(() => next() < 0.5).map(r => clone(r)));
    const m = core.merge(d.state, d.meta, all, d.id, d.clock);
    d.state = m.state; d.meta = m.meta;
  };

  const ops = ['edits', 'edits-unpushed', 'focus', 'tasks', 'cards', 'bookmarks', 'notes', 'recall', 'delete', 'undelete'];
  for (let op = 0; op < 40; op++) {
    const d = pick(devs);
    const kind = pick(ops);
    if (kind === 'edits') d.state.edits['motion:0'] = [{ text: 't-' + d.id + '-' + op, at: '2026-11-' + (10 + (op % 19)) }];
    else if (kind === 'edits-unpushed') {           /* edit and DO NOT push, then pull */
      d.state.edits['motion:0'] = [{ text: 'u-' + d.id + '-' + op, at: '2026-11-' + (10 + (op % 19)) }];
      pullAll(d);
      continue;
    }
    else if (kind === 'focus') d.state.focus['2026-11-29'] = Math.floor(next() * 100);
    else if (kind === 'tasks') d.state.tasks = [{ id: 't1', text: 'Task ' + d.id + op, date: '2026-11-29', done: next() < 0.5 }];
    else if (kind === 'cards') d.state.cards = [{ id: 'c1', front: 'F' + op, back: 'B' + d.id, pack: 'motion', due: '2026-12-01', interval: 1 + (op % 3) }];
    else if (kind === 'bookmarks') d.state.bookmarks = next() < 0.5 ? ['motion:0'] : ['motion:1'];
    else if (kind === 'notes') d.state.notes = [{ id: 'n1', title: 'N' + op, body: 'B' + d.id, pack: 'motion', updated: '2026-11-29' }];
    else if (kind === 'recall') d.state.recall['motion:0'] = { due: '2026-12-0' + (1 + (op % 9)), interval: op % 5 };
    else if (kind === 'delete') d.state.tasks = [];
    else if (kind === 'undelete') d.state.tasks = [{ id: 't1', text: 'Back ' + op, date: '2026-11-29', done: true }];
    if (next() < 0.5) { pushAll(d); pullAll(d); }
  }
  /* up to 8 rounds of push-all then pull-all */
  for (let r = 0; r < 8; r++) { devs.forEach(pushAll); devs.forEach(pullAll); }
  return devs;
}

function runShape(name, deviceCount, opts) {
  let stateDiff = 0, metaDiff = 0, idemFail = 0, orderFail = 0;
  let firstBad = '';
  for (let seed = 1; seed <= 300; seed++) {
    const devs = fuzz(seed * 7919 + deviceCount + (opts.duplicate ? 3 : 0), deviceCount, opts);
    const contents = devs.map(d => contentOf(d.state));
    if (new Set(contents).size !== 1) {
      stateDiff++;
      if (!firstBad) {
        const sp = devs.map(d => core.split(d.state));
        const ids = new Set(sp.flatMap(o => Object.keys(o)));
        for (const id of ids) {
          const vals = sp.map(o => JSON.stringify(o[id] ? o[id].value : null));
          if (new Set(vals).size > 1) { firstBad = `seed ${seed}: ${id} = ${vals.join(' vs ')}`; break; }
        }
      }
    }
    const metas = devs.map(d => effectiveMeta(d.meta));
    if (new Set(metas).size !== 1) { metaDiff++; if (!firstBad) firstBad = `seed ${seed}: metadata in effect differs`; }
    /* idempotence: merging the same remote set again changes nothing */
    const d0 = devs[0];
    const all = Object.keys(d0.meta.records).map(id => Object.assign({ id }, d0.meta.records[id], { value: core.split(d0.state)[id] ? core.split(d0.state)[id].value : null }));
    const before = contentOf(d0.state);
    const again = core.merge(d0.state, d0.meta, all, d0.id, 999999);
    if (contentOf(again.state) !== before) { idemFail++; if (!firstBad) firstBad = `seed ${seed}: re-merge changed the state`; }
    /* order independence */
    const rev = core.merge(d0.state, d0.meta, all.slice().reverse(), d0.id, 999999);
    if (contentOf(rev.state) !== contentOf(again.state)) { orderFail++; if (!firstBad) firstBad = `seed ${seed}: order changed the result`; }
  }
  ok(`${name}: 300 seeded runs end byte-identical on every device`, stateDiff === 0, `${stateDiff} diverged${firstBad ? ' (' + firstBad + ')' : ''}`);
  ok(`${name}: the metadata in effect agrees on every device`, metaDiff === 0, `${metaDiff} diverged`);
  ok(`${name}: merging again changes nothing (idempotent)`, idemFail === 0, `${idemFail} failures`);
  ok(`${name}: a reversed delivery order gives the same result`, orderFail === 0, `${orderFail} failures`);
}

runShape('2 devices, 40 ops, 8 rounds', 2, {});
runShape('3 devices, 40 ops, 8 rounds', 3, {});
runShape('3 devices, duplicate + reordered delivery', 3, { duplicate: true, reorder: true });

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
