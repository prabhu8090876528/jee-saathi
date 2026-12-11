/* Pure scheduler tests. They execute the exact bytes shipped inside candidate.html:
   the REVISION424-PURE block is extracted and evaluated, not re-implemented. */
import fs from 'fs';
const HTML = process.argv[2] || new URL('../candidate.html', import.meta.url).pathname;
const src = fs.readFileSync(HTML, 'utf8');
const start = src.indexOf('/* REVISION424-PURE-START */');
const end = src.indexOf('/* REVISION424-PURE-END */');
if (start < 0 || end < 0) { console.error('FAIL: pure block markers missing from', HTML); process.exit(2); }
const body = src.slice(start, end);
const R = new Function(body + '\nreturn {revDateOk,revAddDays,revDiffDays,revFresh,revEnroll,revAction,revQueues,revValidate,REV_LADDER,REV_STAGES,REV_HISTORY_MAX};')();

let pass = 0; const fails = [];
function t(name, fn) { try { fn(); pass++; } catch (e) { fails.push(name + ' :: ' + e.message); console.log('FAIL  ' + name + ' :: ' + e.message); } }
function eq(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg || '') + ' expected ' + JSON.stringify(b) + ' got ' + JSON.stringify(a)); }
function throws(fn, re, msg) { let ok = false, got = ''; try { fn(); } catch (e) { ok = re.test(e.message); got = e.message; } if (!ok) throw new Error((msg || 'did not throw as expected') + ' :: ' + got); }
const D = d => d;

/* ---- date primitives (R04) ---- */
t('ladder constants are 1,3,7,14,30', () => eq(R.REV_LADDER, [1, 3, 7, 14, 30]));
t('valid ISO date accepted', () => eq(R.revDateOk('2026-11-27'), true));
t('single-digit month rejected', () => eq(R.revDateOk('2026-1-07'), false));
t('impossible day rejected', () => eq(R.revDateOk('2026-02-30'), false));
t('leap day 2024 accepted', () => eq(R.revDateOk('2024-02-29'), true));
t('non-leap 29 Feb rejected', () => eq(R.revDateOk('2025-02-29'), false));
t('empty / null / number rejected', () => { eq(R.revDateOk(''), false); eq(R.revDateOk(null), false); eq(R.revDateOk(20261127), false); });
t('month 13 rejected', () => eq(R.revDateOk('2026-13-01'), false));
t('addDays year rollover', () => eq(R.revAddDays('2026-12-31', 1), '2027-01-01'));
t('addDays into leap day', () => eq(R.revAddDays('2028-02-28', 1), '2028-02-29'));
t('addDays back across month', () => eq(R.revAddDays('2026-03-01', -1), '2026-02-28'));
t('addDays zero', () => eq(R.revAddDays('2026-11-27', 0), '2026-11-27'));
t('addDays 30 across month end', () => eq(R.revAddDays('2026-01-31', 30), '2026-03-02'));
t('addDays invalid input throws', () => throws(() => R.revAddDays('2026-02-30', 1), /real calendar date/));
t('addDays fractional offset throws', () => throws(() => R.revAddDays('2026-11-27', 1.5), /whole number/));
t('diffDays forward', () => eq(R.revDiffDays('2026-11-27', '2026-12-04'), 7));
t('diffDays backward', () => eq(R.revDiffDays('2026-12-04', '2026-11-27'), -7));
t('diffDays same day', () => eq(R.revDiffDays('2026-11-27', '2026-11-27'), 0));

/* ---- enrollment (R01) ---- */
t('fresh schedule is empty version 1', () => { const r = R.revFresh(); eq(r, { version: 1, items: {} }); });
t('enroll schedules first step tomorrow', () => {
  const r = R.revFresh(); const res = R.revEnroll(r, 'phy-11-01', '2026-11-27');
  eq(res.ok, true); const it = r.items['phy-11-01'];
  eq([it.stage, it.due, it.started, it.removed, it.forgets], [0, '2026-11-28', '2026-11-27', false, 0]);
  eq(it.history.length, 1); eq(it.history[0].kind, 'enroll');
});
t('enrolling the same chapter twice is refused', () => {
  const r = R.revFresh(); R.revEnroll(r, 'phy-11-01', '2026-11-27');
  const res = R.revEnroll(r, 'phy-11-01', '2026-11-28');
  eq(res.ok, false); eq(/already in revision/.test(res.reason), true);
});
t('enroll with a bad date throws', () => throws(() => R.revEnroll(R.revFresh(), 'phy-11-01', '2026-02-30'), /real calendar date/));
t('enroll with no chapter throws', () => throws(() => R.revEnroll(R.revFresh(), '', '2026-11-27'), /Choose a chapter/));

/* ---- the ladder (R03, R05, R06) ---- */
t('five passes walk 1,3,7,14,30 and finish', () => {
  const r = R.revFresh(); R.revEnroll(r, 'phy-11-01', '2026-11-27');
  const it = r.items['phy-11-01'];
  const seq = [['2026-11-28', 1, '2026-12-01'], ['2026-12-01', 2, '2026-12-08'], ['2026-12-08', 3, '2026-12-22'], ['2026-12-22', 4, '2027-01-21'], ['2027-01-21', 5, null]];
  for (const [date, stage, due] of seq) {
    const res = R.revAction(r, 'phy-11-01', 'pass', { date });
    eq(res.ok, true); eq(it.stage, stage, 'stage after pass on ' + date); eq(it.due, due, 'due after pass on ' + date);
  }
  eq(it.lastOutcome, 'pass');
});
t('passing at the final step throws', () => {
  const r = R.revFresh(); R.revEnroll(r, 'phy-11-01', '2026-11-01');
  let d = '2026-11-02';
  for (let i = 0; i < 5; i++) { R.revAction(r, 'phy-11-01', 'pass', { date: d }); const it = r.items['phy-11-01']; if (it.due) d = it.due; }
  throws(() => R.revAction(r, 'phy-11-01', 'pass', { date: '2027-03-01' }), /already finished its final step/);
});
t('failed recall returns to step one and counts', () => {
  const r = R.revFresh(); R.revEnroll(r, 'phy-11-01', '2026-11-27');
  R.revAction(r, 'phy-11-01', 'pass', { date: '2026-11-28' });
  const res = R.revAction(r, 'phy-11-01', 'fail', { date: '2026-12-01' });
  const it = r.items['phy-11-01'];
  eq([it.stage, it.due, it.forgets, it.lastOutcome], [0, '2026-12-02', 1, 'fail']);
  eq(res.recommend, 'revisit');
  eq(it.history.slice(-1)[0].fromStage, 1);
});
t('second failure on a later date increments again', () => {
  const r = R.revFresh(); R.revEnroll(r, 'phy-11-01', '2026-11-27');
  R.revAction(r, 'phy-11-01', 'fail', { date: '2026-11-28' });
  R.revAction(r, 'phy-11-01', 'fail', { date: '2026-11-29' });
  eq(r.items['phy-11-01'].forgets, 2);
});
t('same-day duplicate recall is refused (R07)', () => {
  const r = R.revFresh(); R.revEnroll(r, 'phy-11-01', '2026-11-27');
  eq(R.revAction(r, 'phy-11-01', 'pass', { date: '2026-11-28' }).ok, true);
  const dup = R.revAction(r, 'phy-11-01', 'fail', { date: '2026-11-28' });
  eq(dup.ok, false); eq(/already recorded/.test(dup.reason), true);
  eq(r.items['phy-11-01'].history.filter(h => h.kind === 'pass' || h.kind === 'fail').length, 1);
});
t('a different date is accepted again', () => {
  const r = R.revFresh(); R.revEnroll(r, 'phy-11-01', '2026-11-27');
  R.revAction(r, 'phy-11-01', 'pass', { date: '2026-11-28' });
  eq(R.revAction(r, 'phy-11-01', 'pass', { date: '2026-12-01' }).ok, true);
});

/* ---- reschedule (R08) ---- */
t('reschedule moves the date and keeps the step', () => {
  const r = R.revFresh(); R.revEnroll(r, 'phy-11-01', '2026-11-27');
  const res = R.revAction(r, 'phy-11-01', 'reschedule', { date: '2026-11-27', to: '2026-12-05', reason: 'school test' });
  const it = r.items['phy-11-01'];
  eq(res.ok, true); eq(it.due, '2026-12-05'); eq(it.stage, 0);
  const h = it.history.slice(-1)[0];
  eq([h.kind, h.fromDue, h.toDue, h.reason], ['reschedule', '2026-11-28', '2026-12-05', 'school test']);
});
t('reschedule without a reason is refused', () => throws(() => R.revAction(r0(), 'phy-11-01', 'reschedule', { date: '2026-11-27', to: '2026-12-05', reason: '  ' }), /short reason/));
t('reschedule to the same date is refused', () => { const r = r0(); const res = R.revAction(r, 'phy-11-01', 'reschedule', { date: '2026-11-27', to: '2026-11-28', reason: 'x' }); eq(res.ok, false); });
t('reschedule to an impossible date throws', () => throws(() => R.revAction(r0(), 'phy-11-01', 'reschedule', { date: '2026-11-27', to: '2026-02-30', reason: 'x' }), /real calendar date/));
t('reschedule reason over 200 chars throws', () => throws(() => R.revAction(r0(), 'phy-11-01', 'reschedule', { date: '2026-11-27', to: '2026-12-05', reason: 'x'.repeat(201) }), /200 characters/));
function r0() { const r = R.revFresh(); R.revEnroll(r, 'phy-11-01', '2026-11-27'); return r; }

/* ---- removal and cycles (R06, R18 scope) ---- */
t('remove leaves the queue but keeps history', () => {
  const r = r0(); const it = r.items['phy-11-01'];
  eq(R.revAction(r, 'phy-11-01', 'remove', { date: '2026-11-27' }).ok, true);
  eq([it.removed, it.due, it.history.length], [true, null, 2]);
  const q = R.revQueues(r, '2026-11-28');
  eq([q.due.length, q.overdue.length, q.upcoming.length, q.removed], [0, 0, 0, 1]);
});
t('acting on a removed chapter throws', () => {
  const r = r0(); R.revAction(r, 'phy-11-01', 'remove', { date: '2026-11-27' });
  throws(() => R.revAction(r, 'phy-11-01', 'pass', { date: '2026-11-28' }), /was removed/);
});
t('re-enrolling a removed chapter keeps the earlier history', () => {
  const r = r0(); R.revAction(r, 'phy-11-01', 'remove', { date: '2026-11-27' });
  const res = R.revEnroll(r, 'phy-11-01', '2026-12-01');
  const it = r.items['phy-11-01'];
  eq(res.ok, true); eq([it.removed, it.stage, it.due, it.history.length], [false, 0, '2026-12-02', 3]);
  eq(it.history.map(h => h.kind), ['enroll', 'remove', 'enroll']);
});
t('a new cycle only starts after the final step', () => {
  const r = r0();
  throws(() => R.revAction(r, 'phy-11-01', 'cycle', { date: '2026-11-28' }), /only after the final step/);
});
t('new cycle restarts the ladder and keeps history', () => {
  const r = R.revFresh(); R.revEnroll(r, 'phy-11-01', '2026-11-01');
  let d = '2026-11-02';
  for (let i = 0; i < 5; i++) { R.revAction(r, 'phy-11-01', 'pass', { date: d }); const it = r.items['phy-11-01']; if (it.due) d = it.due; }
  const res = R.revAction(r, 'phy-11-01', 'cycle', { date: '2027-03-01' });
  const it = r.items['phy-11-01'];
  eq(res.ok, true); eq([it.stage, it.due, it.lastOutcome], [0, '2027-03-02', null]);
  eq(it.history.slice(-1)[0].kind, 'cycle');
});

/* ---- queues (R09, R10) ---- */
t('queues split overdue, today, next 7 days, later and final', () => {
  const r = R.revFresh();
  for (const [id, day] of [['phy-11-01', '2026-11-24'], ['phy-11-02', '2026-11-27'], ['phy-11-03', '2026-11-30'], ['phy-11-04', '2026-12-04'], ['phy-11-05', '2026-12-05']]) {
    R.revEnroll(r, id, '2026-11-20');
    r.items[id].due = day;
  }
  R.revEnroll(r, 'che-11-01', '2026-11-01');
  r.items['che-11-01'].stage = 5; r.items['che-11-01'].due = null;
  const q = R.revQueues(r, '2026-11-27');
  eq(q.overdue.map(i => i.chapterId), ['phy-11-01']);
  eq(q.overdue[0].daysLate, 3);
  eq(q.due.map(i => i.chapterId), ['phy-11-02']);
  eq(q.upcoming.map(i => i.chapterId), ['phy-11-03', 'phy-11-04']);
  eq(q.upcoming.map(i => i.inDays), [3, 7]);
  eq(q.final.map(i => i.chapterId), ['che-11-01']);
  eq(q.nextDue, '2026-11-24');
});
t('day 8 is outside the weekly view', () => {
  const r = R.revFresh(); R.revEnroll(r, 'phy-11-01', '2026-11-20'); r.items['phy-11-01'].due = '2026-12-05';
  const q = R.revQueues(r, '2026-11-27');
  eq([q.upcoming.length, q.due.length, q.overdue.length], [0, 0, 0]);
});
t('queues with an invalid today throw', () => throws(() => R.revQueues(R.revFresh(), '2026-02-30'), /real calendar date/));

/* ---- strict import validation (R17) ---- */
const good = () => { const r = R.revFresh(); R.revEnroll(r, 'phy-11-01', '2026-11-27'); R.revAction(r, 'phy-11-01', 'pass', { date: '2026-11-28' }); return JSON.parse(JSON.stringify(r)); };
t('a valid schedule round-trips', () => { const r = good(); const v = R.revValidate(JSON.parse(JSON.stringify(r))); eq(JSON.stringify(v), JSON.stringify(r)); });
t('version 2 is refused', () => { const r = good(); r.version = 2; throws(() => R.revValidate(r), /newer version/); });
t('missing items refused', () => throws(() => R.revValidate({ version: 1 }), /no chapter list/));
t('stage 6 refused', () => { const r = good(); r.items['phy-11-01'].stage = 6; throws(() => R.revValidate(r), /Invalid revision step/); });
t('finished chapter with a due date refused', () => { const r = good(); r.items['phy-11-01'].stage = 5; throws(() => R.revValidate(r), /no due date/); });
t('unknown item field refused', () => { const r = good(); r.items['phy-11-01'].extra = 1; throws(() => R.revValidate(r), /unsupported fields/); });
t('unknown history kind refused', () => { const r = good(); r.items['phy-11-01'].history[0].kind = 'guessed'; throws(() => R.revValidate(r), /Invalid revision history kind/); });
t('negative forgetting count refused', () => { const r = good(); r.items['phy-11-01'].forgets = -1; throws(() => R.revValidate(r), /Invalid forgetting count/); });
t('removed chapter with a due date refused', () => { const r = good(); r.items['phy-11-01'].removed = true; throws(() => R.revValidate(r), /must have no due date/); });
t('chapter id mismatch refused', () => { const r = good(); r.items['phy-11-01'].chapterId = 'phy-11-02'; throws(() => R.revValidate(r), /id mismatch/); });
t('bad chapter id refused', () => { const r = good(); r.items['nonsense'] = r.items['phy-11-01']; delete r.items['phy-11-01']; throws(() => R.revValidate(r), /Invalid revision chapter id/); });
t('history over the cap refused', () => { const r = good(); const h = r.items['phy-11-01'].history[0]; r.items['phy-11-01'].history = Array.from({ length: R.REV_HISTORY_MAX + 1 }, () => JSON.parse(JSON.stringify(h))); throws(() => R.revValidate(r), /Invalid revision history/); });

/* ---- invariants over random action sequences ---- */
t('history is capped at 60 entries and still validates', () => {
  const r = R.revFresh(); R.revEnroll(r, 'phy-11-01', '2026-01-01');
  let d = '2026-01-02';
  for (let i = 0; i < 70; i++) {
    const it = r.items['phy-11-01'];
    if (it.stage >= R.REV_STAGES) R.revAction(r, 'phy-11-01', 'cycle', { date: d });
    else R.revAction(r, 'phy-11-01', i % 3 === 0 ? 'fail' : 'pass', { date: d });
    d = R.revAddDays(d, 1);
  }
  eq(r.items['phy-11-01'].history.length, R.REV_HISTORY_MAX);
  R.revValidate(JSON.parse(JSON.stringify(r)));
});
t('200 random actions never produce an invalid record', () => {
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const r = R.revFresh(); const ids = ['phy-11-01', 'phy-11-02', 'che-11-03', 'mat-12-04'];
  let d = '2026-01-01';
  for (let i = 0; i < 200; i++) {
    const id = ids[Math.floor(rnd() * ids.length)];
    const kind = ['pass', 'fail', 'reschedule', 'remove', 'cycle', 'enroll'][Math.floor(rnd() * 6)];
    try {
      if (kind === 'enroll') R.revEnroll(r, id, d);
      else if (kind === 'reschedule') R.revAction(r, id, 'reschedule', { date: d, to: R.revAddDays(d, 2 + Math.floor(rnd() * 9)), reason: 'random' });
      else R.revAction(r, id, kind, { date: d });
    } catch (e) { if (!/not in revision|removed|final step|already|reason|scheduled date|Unknown/.test(e.message)) throw e; }
    d = R.revAddDays(d, 1);
    R.revValidate(JSON.parse(JSON.stringify(r)));
  }
  eq(true, true);
});

console.log(`\nTOTAL ${pass + fails.length}  PASS ${pass}  FAIL ${fails.length}`);
if (fails.length) { console.log(fails.join('\n')); process.exit(1); }
