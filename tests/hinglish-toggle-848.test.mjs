/* BATCH 848 — the Hinglish toggle changes the wording, never the answer.

   What the app does today (measured on the live DOM):
     - a practice round carries a button whose text is exactly "Hinglish"
     - clicking it changes the stem: "The dimensional formula of force is:" ->
       "Force ka dimensional formula kya hai?"
     - all four .option buttons stay exactly as they were, in the same order
     - the button's own label becomes "English", and clicking that brings the English stem back

   node tests/hinglish-toggle-848.test.mjs <ROOT> [PAGE] [TAG] */
import {
  makeChecker, openBrowser, loadPacks, resetTo, startRound, stemOf, optionsOf,
  clickOption, pressCheck, profile
} from './progress-lib.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
const { check, finish } = makeChecker();

/* ---- the rules, on data, so the bite-tests do not need a browser ---- */
const stemChanged = (a, b) => String(a || '').trim() !== String(b || '').trim();
const sameOptions = (a, b) => Array.isArray(a) && Array.isArray(b) &&
  a.length === b.length && a.every((x, i) => String(x).trim() === String(b[i]).trim());

check(!stemChanged('The dimensional formula of force is:', 'The dimensional formula of force is:'),
  'the check bites: two identical stems do not count as a change');
check(stemChanged('The dimensional formula of force is:', 'Force ka dimensional formula kya hai?'),
  'the check passes a stem that really changed');
check(!sameOptions(['8 m', '10 m', '12 m', '16 m'], ['8 m', '10 m', '12 m', '16 m']) === false,
  'the check passes four options in the same order');
check(!sameOptions(['8 m', '10 m', '12 m', '16 m'], ['8 m', '10 m', '12 m', '17 m']),
  'the check bites: one changed option text fails');
check(!sameOptions(['8 m', '10 m', '12 m', '16 m'], ['10 m', '8 m', '12 m', '16 m']),
  'the check bites: a reordered option list fails');

let env = null;
try {
  env = await openBrowser(ROOT, PAGE, check);
  const { keyForStem } = loadPacks(ROOT, PAGE);
  await resetTo(env.page, env.wait, env.url, '#today');

  const started = await startRound(env.page, env.wait, env.url);
  check(started, 'the round started (#practice/session appeared)');

  /* (a) the English stem and its key */
  const stemEn = await stemOf(env.page);
  const optsEn = await optionsOf(env.page);
  const found = keyForStem(stemEn);
  console.log('      (a) stem "' + stemEn.slice(0, 55) + '" -> ' +
    (found ? found.pack + ' key ' + found.key : 'NO MATCH'));
  console.log('      (a) options ' + JSON.stringify(optsEn.map(o => o.slice(0, 18))));
  check(!!found, 'the English stem matches a PACKS question',
    'stem "' + stemEn.slice(0, 70) + '" did not match any PACKS question');
  check(optsEn.length === 4, 'four options are on screen', optsEn.length + '');

  /* the toggle must be there before anything else can be checked */
  const toggleFound = await env.page.evaluate(() => {
    const b = [...document.querySelectorAll('button,a')].find(x => (x.textContent || '').trim() === 'Hinglish');
    if (b) { b.click(); return true; }
    return false;
  });
  await env.wait(600);
  check(toggleFound, 'the round carries a button labelled exactly "Hinglish"');

  if (toggleFound && found && optsEn.length === 4) {
    /* (b) the stem changed, the options did not */
    const stemHi = await stemOf(env.page);
    const optsHi = await optionsOf(env.page);
    console.log('      (b) hinglish stem "' + stemHi.slice(0, 55) + '"');
    console.log('      (b) options ' + JSON.stringify(optsHi.map(o => o.slice(0, 18))));
    check(stemChanged(stemEn, stemHi), 'clicking Hinglish changes the stem',
      'stem stayed "' + stemHi.slice(0, 60) + '"');
    check(sameOptions(optsEn, optsHi), 'the four options stay the same, in the same order',
      JSON.stringify(optsEn) + ' -> ' + JSON.stringify(optsHi));

    /* (c) the toggle now offers English */
    const labelNow = await env.page.evaluate(() => {
      const b = [...document.querySelectorAll('button,a')].find(x => /^(English|Hinglish)$/.test((x.textContent || '').trim()));
      return b ? b.textContent.trim() : '';
    });
    console.log('      (c) toggle label now: ' + labelNow);
    check(labelNow === 'English', 'the toggle label becomes "English"', labelNow);

    /* (d) answering in Hinglish still lands on the same key */
    await clickOption(env.page, env.wait, found.key);
    await pressCheck(env.page, env.wait);
    const p = await profile(env.page);
    const ks = Object.keys(p.attempts || {});
    const rec = ks.length ? p.attempts[ks[0]] : {};
    console.log('      (d) record after answering in Hinglish: ' + JSON.stringify(rec));
    check(rec.choice === found.key, 'the recorded choice is the key index, so the answer did not shift',
      'choice ' + rec.choice + ' vs key ' + found.key);
    check(rec.lastCorrect === true, 'answering in Hinglish is still marked correct', 'lastCorrect ' + rec.lastCorrect);

    /* (e) back to English: the original stem returns */
    const back = await env.page.evaluate(() => {
      const b = [...document.querySelectorAll('button,a')].find(x => (x.textContent || '').trim() === 'English');
      if (b) { b.click(); return true; }
      return false;
    });
    await env.wait(600);
    const stemBack = await stemOf(env.page);
    console.log('      (e) stem after switching back "' + stemBack.slice(0, 55) + '"');
    check(back, 'the toggle can be clicked back to English');
    check(String(stemBack).trim() === String(stemEn).trim(), 'switching back restores the original stem',
      '"' + stemBack.slice(0, 50) + '" vs "' + stemEn.slice(0, 50) + '"');
  }
} catch (e) {
  console.log('      RUN STOPPED: ' + String(e).slice(0, 120));
  check(false, 'the run finished without an exception', String(e).slice(0, 100));
} finally {
  if (env) { env.checkDeath(); await env.close(); }
}
finish(TAG);
