/* BATCH 846 — the retry button refuses when there is nothing missed.

   Smallest of the three progress suites (~20 s). One browser, one page, one path.

   node tests/progress-refusal-846.test.mjs <ROOT> [PAGE] [TAG] */
import { makeChecker, openBrowser, resetTo, retryMissed } from './progress-lib.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
const { check, finish } = makeChecker();

/* the rule, on text, so the bite-test cannot depend on the browser */
const refused = t => /no questions were selected/i.test(String(t || ''));
check(!refused('Retry missed questions 1 / 1 Origin: Physics · units-0'),
  'the check bites: a screen without the refusal line fails');
check(refused('Blocked: no questions were selected'), 'the check passes a screen carrying the refusal line');

let env = null;
try {
  env = await openBrowser(ROOT, PAGE, check);
  await resetTo(env.page, env.wait, env.url, '#today');
  await retryMissed(env.page, env.wait, env.url);
  const text = await env.page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  console.log('      fresh profile retry: ' + text.slice(0, 110));
  check(refused(text), 'with a fresh profile the retry button refuses with "no questions were selected"');
  check((await env.page.evaluate(() => location.hash)) !== '#practice/session',
    'no round starts on a fresh profile', await env.page.evaluate(() => location.hash));
} catch (e) {
  console.log('      RUN STOPPED: ' + String(e).slice(0, 120));
  check(false, 'the run finished without an exception', String(e).slice(0, 100));
} finally {
  if (env) { env.checkDeath(); await env.close(); }
}
finish(TAG);
