/* Batch 524 — a revert is a real edit. Named regressions for the revert class, plus the
 * delete / edit / restore concurrency case. MOCK only: in-memory log, no network. */
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const C = require(path.join(here, '..', 'sync-core.js'));

const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const base = () => ({ version: 4, practiceMeta: {}, revision: {}, lectures: [], notes: [], cards: [], reflections: {}, tasks: [], bookmarks: [], attempts: {}, recall: {}, edits: {}, mistakeReview: {}, lastPack: 'motion', timer: { remaining: 1500, duration: 1500, running: false, end: 0 }, focus: {} });

/* a tiny two-device world with one shared append-only log */
function world(n) {
  const ids = ['A', 'B', 'C'].slice(0, n);
  const D = ids.map(id => ({ id, state: base(), meta: C.emptyMeta(id) }));
  let t = 1000;
  const log = [];
  const push = d => { const r = C.push(d.state, d.meta, d.id, ++t); d.meta = r.meta; r.records.forEach(x => log.push(x)); };
  const pull = d => { const r = C.pull(d.state, d.meta, log.slice(), d.id); d.state = r.state; d.meta = r.meta; };
  const settle = (rounds = 8) => { for (let r = 0; r < rounds; r++) { D.forEach(push); D.forEach(pull); } };
  return { D, push, pull, settle, A: D[0], B: D[1], C: D[2] };
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---------- (b) the exact six-step case ---------- */
{
  const w = world(2);
  w.A.state.tasks.push({ id: 'u1', text: 'x', date: '2026-11-29', done: false }); w.push(w.A);
  w.pull(w.B);
  w.B.state.tasks[0].done = true; w.push(w.B);
  w.B.state.tasks[0].done = false;                 /* undo: equals the record A pushed in step 1 */
  w.pull(w.B);
  ok('REGRESSION 1: after the pull over an unpushed revert the record is pending and stamped fresh',
     w.B.meta.records['tasks:u1'].dirty === true, JSON.stringify(w.B.meta.records['tasks:u1']));
  w.settle();
  ok('REGRESSION 1: the revert reaches A and both devices hold done:false',
     same(w.A.state.tasks, w.B.state.tasks) && w.A.state.tasks[0].done === false, JSON.stringify(w.A.state.tasks));
}

/* ---------- (b) the same shape for the other fields ---------- */
{
  /* focus raised then restored to the earlier value */
  const w = world(2);
  w.A.state.focus['2026-11-29'] = 30; w.push(w.A);
  w.pull(w.B);
  w.B.state.focus['2026-11-29'] = 70; w.push(w.B);
  w.B.state.focus['2026-11-29'] = 30; w.pull(w.B);   /* revert, unpushed */
  w.settle();
  ok('REGRESSION 2 (focus): a raise-then-restore converges (max keeps 70)',
     same(w.A.state.focus, w.B.state.focus), JSON.stringify([w.A.state.focus, w.B.state.focus]));

  /* notes: edit then revert the text */
  const w2 = world(2);
  w2.A.state.notes = [{ id: 'n1', title: 'T', body: 'first', pack: 'motion', updated: '2026-11-29' }]; w2.push(w2.A);
  w2.pull(w2.B);
  w2.B.state.notes[0].body = 'second'; w2.push(w2.B);
  w2.B.state.notes[0].body = 'first'; w2.pull(w2.B);
  w2.settle();
  ok('REGRESSION 3 (notes): an edit reverted to the earlier text converges',
     same(w2.A.state.notes, w2.B.state.notes) && w2.A.state.notes[0].body === 'first', JSON.stringify([w2.A.state.notes, w2.B.state.notes]));

  /* bookmarks: add, remove, add back */
  const w3 = world(2);
  w3.A.state.bookmarks = ['m:1']; w3.push(w3.A);
  w3.pull(w3.B);
  w3.B.state.bookmarks = []; w3.push(w3.B);
  w3.B.state.bookmarks = ['m:1']; w3.pull(w3.B);
  w3.settle();
  ok('REGRESSION 4 (bookmarks): add, remove, add back converges',
     same(w3.A.state.bookmarks, w3.B.state.bookmarks) && w3.A.state.bookmarks.length === 1, JSON.stringify([w3.A.state.bookmarks, w3.B.state.bookmarks]));

  /* a task deleted then restored under the same id */
  const w4 = world(2);
  w4.A.state.tasks = [{ id: 'u1', text: 'x', date: '2026-11-29', done: false }]; w4.push(w4.A);
  w4.pull(w4.B);
  w4.B.state.tasks = []; w4.push(w4.B);
  w4.B.state.tasks = [{ id: 'u1', text: 'x', date: '2026-11-29', done: false }]; w4.pull(w4.B);
  w4.settle();
  ok('REGRESSION 5 (task delete then restore, same id): converges with the task back',
     same(w4.A.state.tasks, w4.B.state.tasks) && w4.A.state.tasks.length === 1, JSON.stringify([w4.A.state.tasks, w4.B.state.tasks]));

  /* the same task edited on both devices at once: done on one, text on the other */
  const w5 = world(2);
  w5.A.state.tasks = [{ id: 'u1', text: 'x', date: '2026-11-29', done: false }]; w5.push(w5.A); w5.pull(w5.B);
  w5.A.state.tasks[0].done = true; w5.push(w5.A);            /* A toggles done */
  w5.B.state.tasks[0].text = 'y'; w5.push(w5.B);             /* B changes text, same time */
  w5.settle();
  ok('REGRESSION 6 (task edited on both devices at once): both devices agree',
     same(w5.A.state.tasks, w5.B.state.tasks), JSON.stringify([w5.A.state.tasks, w5.B.state.tasks]));
}

/* ---------- (d) delete on A, edit on B, restore on A, all concurrent ---------- */
{
  const w = world(2);
  w.A.state.tasks = [{ id: 'u1', text: 'x', date: '2026-11-29', done: false }];
  w.push(w.A); w.pull(w.B);
  w.A.state.tasks = [];                                      /* A deletes (tombstone, unpushed) */
  w.B.state.tasks[0].text = 'edited';                        /* B edits (unpushed) */
  w.push(w.A); w.push(w.B);
  w.A.state.tasks = [{ id: 'u1', text: 'x', date: '2026-11-29', done: true }];  /* A restores under the same id */
  w.settle();
  ok('delete on A, edit on B, restore on A: both devices agree, and the restore survives',
     same(w.A.state.tasks, w.B.state.tasks) && w.A.state.tasks.length === 1, JSON.stringify([w.A.state.tasks, w.B.state.tasks]));
  ok('the later clock wins over the tombstone, and the record is a normal edit again',
     w.A.state.tasks[0].done === true, JSON.stringify(w.A.state.tasks[0]));
}

/* ---------- a plain revert on an already-pushed value, no remote involved ---------- */
{
  const d = { id: 'A', state: base(), meta: C.emptyMeta('A') };
  d.state.focus['2026-11-29'] = 5;
  const p1 = C.push(d.state, d.meta, d.id, 1000); d.meta = p1.meta;
  d.meta = C.confirm(d.meta, p1.records.map(r => r.id));
  d.state.focus['2026-11-29'] = 9;
  const p2 = C.push(d.state, d.meta, d.id, 1010); d.meta = p2.meta;
  d.meta = C.confirm(d.meta, p2.records.map(r => r.id));
  d.state.focus['2026-11-29'] = 5;                            /* back to the first value */
  const p3 = C.push(d.state, d.meta, d.id, 1020);
  ok('a revert to an already-pushed value is pushed again with a new clock',
     p3.records.length === 1 && p3.records[0].clock.wall === 1020, JSON.stringify(p3.records));
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
