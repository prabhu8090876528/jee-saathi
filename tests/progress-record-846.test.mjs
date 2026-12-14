/* BATCH 846 — a correct answer is saved, carries its seven fields and survives a reload.

   node tests/progress-record-846.test.mjs <ROOT> [PAGE] [TAG] */
import {
  makeChecker, openBrowser, loadPacks, correctStrict, pageLocalDate, profile,
  resetTo, startRound, stemOf, optionsOf, clickOption, pressCheck, KEY
} from './progress-lib.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
const { check, finish } = makeChecker();

/* bite-test: a record without lastCorrect must fail */
check(correctStrict({ attempts: { x: { total: 1, correct: 1, streak: 1, interval: 1, due: '2999-01-01' } } }, '2026-01-01') !== null,
  'the check bites: a record without lastCorrect fails');
check(correctStrict({ attempts: { x: { total: 1, correct: 1, lastCorrect: true, streak: 1, interval: 1, due: '2999-01-01' } } }, '2026-01-01') === null,
  'the check passes a well-formed correct record');

let env = null;
try {
  env = await openBrowser(ROOT, PAGE, check);
  const { keyForStem } = loadPacks(ROOT, PAGE);
  await resetTo(env.page, env.wait, env.url, '#today');
  const today = await pageLocalDate(env.page, 0);
  const tomorrow = await pageLocalDate(env.page, 1);
  console.log('      local today ' + today + ', local tomorrow ' + tomorrow);

  const started = await startRound(env.page, env.wait, env.url);
  check(started, 'the round started (#practice/session appeared)');
  const stem = await stemOf(env.page);
  const found = keyForStem(stem);
  const opts = await optionsOf(env.page);
  console.log('      stem "' + stem.slice(0, 55) + '" -> ' + (found ? found.pack + ' key ' + found.key : 'NO MATCH'));
  check(!!found, 'the on-screen stem matches a PACKS question',
    'stem "' + stem.slice(0, 70) + '" did not match any PACKS question');
  check(opts.length === 4, 'four options are on screen', opts.length + '');

  if (found && opts.length === 4) {
    await clickOption(env.page, env.wait, found.key);
    await pressCheck(env.page, env.wait);
    const p = await profile(env.page);
    const ks = Object.keys(p.attempts || {});
    for (const k of ks) console.log('      attempt ' + k + ': ' + JSON.stringify(p.attempts[k]));
    const bad = correctStrict(p, today);
    check(bad === null, 'a correct answer records lastCorrect true, correct, streak, interval and a future due', bad || '');
    check(ks.length && String(p.attempts[ks[0]].due) === tomorrow,
      'the due date is the page local today + 1', ks.length ? p.attempts[ks[0]].due : 'none');

    /* the round note, on this session screen */
    const note = await env.page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
    check(/answers you have already checked stay saved/i.test(note) || /stay saved/i.test(note),
      'the round note still says checked answers stay saved', note.slice(0, 120));

    await env.page.reload({ waitUntil: 'domcontentloaded' });
    await env.wait(1200);
    const p2 = await profile(env.page);
    const k2 = Object.keys(p2.attempts || {});
    check(k2.length > 0 && k2.every(k => ks.includes(k)), 'the attempt survives a reload',
      'before [' + ks.join(',') + '] after [' + k2.join(',') + ']');

    const rec = ks.length ? p.attempts[ks[0]] : {};
    const shape = ['total', 'correct', 'lastCorrect', 'interval', 'due', 'choice', 'streak'];
    const missing = shape.filter(f => rec[f] === undefined);
    check(missing.length === 0, 'the attempt carries total, correct, lastCorrect, interval, due, choice and streak', missing.join(', '));
  }
} catch (e) {
  console.log('      RUN STOPPED: ' + String(e).slice(0, 120));
  check(false, 'the run finished without an exception', String(e).slice(0, 100));
} finally {
  if (env) { env.checkDeath(); await env.close(); }
}
finish(TAG);
