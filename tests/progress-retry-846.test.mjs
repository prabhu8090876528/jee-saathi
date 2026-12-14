/* BATCH 846 — a wrong answer schedules a recall, the missed pool finds it again, and answering it right
   moves the interval from 0 to 1.

   node tests/progress-retry-846.test.mjs <ROOT> [PAGE] [TAG] */
import {
  makeChecker, openBrowser, loadPacks, wrongStrict, pageLocalDate, profile,
  resetTo, startRound, retryMissed, stemOf, optionsOf, clickOption, pressCheck
} from './progress-lib.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
const { check, finish } = makeChecker();

/* bite-tests: the wrong-answer rule, and the progression rule */
check(wrongStrict({ attempts: { x: { total: 1, correct: 1, lastCorrect: true, interval: 1, due: '2999-01-01' } } }, '2026-01-01') !== null,
  'the check bites: a correct record fails the wrong-answer rule');
const progressed = r => r && r.interval === 1 && r.total === 2 && r.correct === 1 && r.streak === 1;
check(!progressed({ interval: 0, total: 2, correct: 1, streak: 1 }),
  'the check bites: an interval that never moved from 0 fails the progression rule');
check(progressed({ interval: 1, total: 2, correct: 1, streak: 1 }),
  'the progression rule passes interval 1 with total 2 and correct 1');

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
    await clickOption(env.page, env.wait, found.key === 0 ? 1 : 0);
    await pressCheck(env.page, env.wait);
    const p = await profile(env.page);
    const ks = Object.keys(p.attempts || {});
    for (const k of ks) console.log('      wrong attempt ' + k + ': ' + JSON.stringify(p.attempts[k]));
    const bad = wrongStrict(p, today);
    check(bad === null, 'a wrong answer records lastCorrect false, correct 0, interval 0 and a due from today', bad || '');
    check(ks.length && String(p.attempts[ks[0]].due) === tomorrow,
      'the wrong answer is due the page local today + 1', ks.length ? p.attempts[ks[0]].due : 'none');
    const recallLine = await env.page.evaluate(() => /recall queue/i.test(document.body.innerText));
    check(recallLine, 'the screen says the answer went to the recall queue');

    await retryMissed(env.page, env.wait, env.url);
    const retryText = await env.page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
    const retryStem = await stemOf(env.page);
    const hasHeader = /RETRY MISSED/i.test(retryText);
    const hasCount = /\b1 \/ 1\b/.test(retryText);
    const hasOrigin = /Origin: Physics · units-0/i.test(retryText);
    const sameStem = retryStem && stem && retryStem.slice(0, 40) === stem.slice(0, 40);
    console.log('      retry: header ' + hasHeader + ', count ' + hasCount + ', origin ' + hasOrigin + ', same stem ' + !!sameStem);
    check(hasHeader, 'retry missed opens a RETRY MISSED round');
    check(hasCount, 'the retry round holds exactly the one missed question', retryText.slice(0, 120));
    check(hasOrigin, 'the retry round keeps the same pack origin');
    check(!!sameStem, 'the retry round shows the same question that was answered wrong',
      '"' + retryStem.slice(0, 40) + '" vs "' + stem.slice(0, 40) + '"');

    if (sameStem) {
      const k2 = keyForStem(retryStem);
      const optsB = await optionsOf(env.page);
      if (k2 && optsB.length === 4) {
        await clickOption(env.page, env.wait, k2.key);
        await pressCheck(env.page, env.wait);
        const pb = await profile(env.page);
        const kb = Object.keys(pb.attempts || {});
        const rb = kb.length ? pb.attempts[kb[0]] : {};
        console.log('      progression record ' + JSON.stringify(rb));
        check(progressed(rb), 'answering the same question right moves interval 0 -> 1, total 2, correct 1, streak 1',
          JSON.stringify(rb));
      }
    }
  }
} catch (e) {
  console.log('      RUN STOPPED: ' + String(e).slice(0, 120));
  check(false, 'the run finished without an exception', String(e).slice(0, 100));
} finally {
  if (env) { env.checkDeath(); await env.close(); }
}
finish(TAG);
