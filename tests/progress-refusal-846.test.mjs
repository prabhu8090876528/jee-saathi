/* BATCH 846, fixed in BATCH 847 — the retry button refuses when there is nothing missed.

   The 846 run read the screen once, 1.2 s after the click, and by then the toast was gone: the app shows
   "Blocked: no questions were selected" within ~250 ms and removes it after about a second. So this suite
   polls instead of reading once.

   node tests/progress-refusal-846.test.mjs <ROOT> [PAGE] [TAG] */
import {
  makeChecker, openBrowser, resetTo, retryMissed, startRound, stemOf, clickOption, pressCheck, profile
} from './progress-lib.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
const { check, finish } = makeChecker();

const refused = t => /no questions were selected/i.test(String(t || ''));

/* ---- the rule, on text, so the bite-test cannot depend on the browser ---- */
check(!refused('Retry missed questions 1 / 1 Origin: Physics · units-0'),
  'the check bites: a screen without the refusal line fails');
check(refused('Blocked: no questions were selected'),
  'the check passes a screen carrying the refusal line');

/* the discriminating rule: a refusal means no round started AND the line appeared */
function refusalVerdict(sawLine, hash) {
  const started = hash === '#practice/session';
  if (started) return 'a round started, so the refusal check must fail';
  if (!sawLine) return 'the refusal line never appeared';
  return null;
}
check(refusalVerdict(true, '#learn/units/practice') === null,
  'a refusal with no round started passes');
check(refusalVerdict(true, '#practice/session') !== null,
  'the check bites: a round that started cannot count as a refusal');
check(refusalVerdict(false, '#learn/units/practice') !== null,
  'the check bites: no refusal line fails');

/* ---- poll for the toast: every 250 ms, up to 3 s ---- */
async function pollRefusal(page, wait) {
  const t0 = Date.now();
  while (Date.now() - t0 < 3000) {
    const seen = await page.evaluate(() => {
      const toast = [...document.querySelectorAll('.toast, [role="alert"], [role="status"]')]
        .map(e => (e.textContent || '')).join(' ');
      return toast + ' ' + (document.body.innerText || '');
    });
    if (refused(seen)) return { ms: Date.now() - t0, text: seen.replace(/\s+/g, ' ').slice(0, 160) };
    await wait(250);
  }
  return { ms: -1, text: await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 120)) };
}

/* batch 847: a refusal never changes the route, so waiting for #practice/session would outlive the toast.
   Click and come back immediately; the caller polls. */
async function clickRetry(page, wait, url) {
  await page.goto(url('#learn/units/practice'), { waitUntil: 'domcontentloaded' });
  await wait(1000);
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button,a')].find(x => /retry missed/i.test(x.textContent || ''));
    if (b) b.click();
  });
}

let env = null;
try {
  env = await openBrowser(ROOT, PAGE, check);

  /* (1) a fresh profile: the button refuses and no round starts */
  await resetTo(env.page, env.wait, env.url, '#today');
  await clickRetry(env.page, env.wait, env.url);
  const poll = await pollRefusal(env.page, env.wait);
  console.log('      refusal toast seen at ' + poll.ms + ' ms');
  check(poll.ms >= 0, 'the refusal toast appears within 3 s',
    'screen had: ' + poll.text);
  const hash1 = await env.page.evaluate(() => location.hash);
  console.log('      hash after the refused click: ' + hash1);
  check(refusalVerdict(poll.ms >= 0, hash1) === null,
    'a fresh profile refuses and no round starts', refusalVerdict(poll.ms >= 0, hash1) || '');

  /* (2) the discriminating bite-test: with a real missed attempt, the same click DOES start a round,
         so the refusal check must fail on it */
  await resetTo(env.page, env.wait, env.url, '#today');
  const started = await startRound(env.page, env.wait, env.url);
  check(started, 'the seed round started (#practice/session appeared)');
  const stem = await stemOf(env.page);
  /* answer wrong so the profile carries a missed attempt; the key is not needed, any non-first option */
  await clickOption(env.page, env.wait, 1);
  await pressCheck(env.page, env.wait);
  const p = await profile(env.page);
  const seeded = Object.keys(p.attempts || {}).length > 0;
  console.log('      seeded a missed attempt: ' + seeded);
  check(seeded, 'a wrong answer was seeded into the profile');

  await clickRetry(env.page, env.wait, env.url);
  await env.wait(1200);
  const hash2 = await env.page.evaluate(() => location.hash);
  const poll2 = await pollRefusal(env.page, env.wait);
  console.log('      with a missed attempt: hash ' + hash2 + ', refusal toast at ' + poll2.ms + ' ms');
  check(refusalVerdict(poll2.ms >= 0, hash2) !== null,
    'the check bites: with a real missed attempt the same click starts a round, so it is not a refusal',
    'hash ' + hash2 + ', toast ' + poll2.ms + ' ms');

} catch (e) {
  console.log('      RUN STOPPED: ' + String(e).slice(0, 120));
  check(false, 'the run finished without an exception', String(e).slice(0, 100));
} finally {
  if (env) { env.checkDeath(); await env.close(); }
}
finish(TAG);
