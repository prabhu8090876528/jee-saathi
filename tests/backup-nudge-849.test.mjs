/* BATCH 849 — the backup nudge must appear for the person who has never backed up.

   What the app does today (measured on the live DOM at 430 px, TZ Asia/Kolkata):
     - Home shows a "Back up now" card with an "Open Settings" button once there are saved
       attempts and the last backup is more than 7 days old
     - the card is absent when the last backup is 7 days old or newer
     - the defect this suite pins: with saved attempts and NO backup date at all the card
       returned '' (age === null was treated like "nothing to do"), so the one person the
       card exists for never saw it. It must now show, with the app's existing wording
       "No backup yet." and no day count.

   The date key holds JSON (the shell's get/set are JSON helpers): seed it with
   JSON.stringify('YYYY-MM-DD') or the app ignores it.

   node tests/backup-nudge-849.test.mjs <ROOT> [PAGE] [TAG] */
import { makeChecker, openBrowser, resetTo, startRound, clickOption, pressCheck } from './progress-lib.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
const { check, finish } = makeChecker();

const BKEY = 'saathi-last-backup-v1';
const RKEY = 'aaroh-integrated-coach-reader-private-v1';

/* ---- the rule itself, on data, so the bite-tests need no browser ---- */
const shows = (hasData, age) => hasData && (age === null || age > 7);
const oldShows = (hasData, age) => hasData && age !== null && age > 7;
check(oldShows(true, null) === false, 'the old rule really did hide the never-backed-up case (this is the defect)');
check(shows(true, null) === true, 'the new rule shows the card when there is no backup date');
check(shows(true, 9) === true, 'the new rule still shows a 9-day-old backup');
check(shows(true, 7) === false, 'the new rule stays quiet at exactly 7 days');
check(shows(false, null) === false, 'the new rule stays quiet when there is nothing to lose yet');

let env = null;
try {
  env = await openBrowser(ROOT, PAGE, check);
  const { page, wait, url } = env;
  await resetTo(page, wait, url, '#today');
  await page.evaluate(() => { const s = [...document.querySelectorAll('button,a')].find(x => /^\s*Skip\s*$/i.test(x.textContent || '')); if (s) s.click(); });
  await wait(600);

  /* one real attempt, so there is something to lose */
  const started = await startRound(page, wait, url);
  check(started, 'a practice round started so there is saved progress');
  await clickOption(page, wait, 0);
  await pressCheck(page, wait);
  const attempts = await page.evaluate(k => Object.keys((JSON.parse(localStorage.getItem(k) || '{}').attempts) || {}).length, RKEY);
  check(attempts > 0, 'one attempt is recorded', 'attempts=' + attempts);

  const iso = (offsetDays) => page.evaluate(d => {
    const t = new Date(Date.now() + d * 86400000);
    return new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }, offsetDays);

  /* the attempt leaves the app on #practice/session, so every card check starts by loading Home */
  const home = async () => {
    await page.goto(url('#today'), { waitUntil: 'domcontentloaded' });
    await wait(1200);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await wait(2800);
  };

  const readCard = () => page.evaluate(() => {
    const el = document.querySelector('[data-backup-card]');
    if (!el) return { present: false, text: '', href: null };
    const link = el.querySelector('a,button');
    return { present: true, text: (el.innerText || '').replace(/\s+/g, ' ').trim(), href: link ? link.getAttribute('href') : null };
  });

  /* (a) never backed up */
  await page.evaluate(k => localStorage.removeItem(k), BKEY);
  await home();
  const a = await readCard();
  console.log('      (a) never backed up -> ' + (a.present ? JSON.stringify(a.text) : 'NO CARD'));
  check(a.present, 'a) with saved attempts and no backup date the card is shown');
  check(/Back up now/i.test(a.text), 'a) the card keeps its existing heading');
  check(/No backup yet\./i.test(a.text), 'a) the card uses the app\'s existing "No backup yet." wording');
  check(!/\b\d+ days\b/i.test(a.text), 'a) no day count is invented when there is no previous backup', a.text);
  check(a.href === '#settings', 'a) the button still opens Settings', String(a.href));

  /* (b) nine days old */
  const nine = await iso(-9);
  await page.evaluate((k, v) => localStorage.setItem(k, JSON.stringify(v)), BKEY, nine);
  await home();
  const b = await readCard();
  console.log('      (b) ' + nine + ' -> ' + (b.present ? JSON.stringify(b.text) : 'NO CARD'));
  check(b.present, 'b) a 9-day-old backup still shows the card');
  check(/9 days/i.test(b.text), 'b) the card still counts the days', b.text);
  check(/Your last backup was 9 days ago\./i.test(b.text), 'b) the aged wording is unchanged', b.text);

  /* (c) today */
  const today = await iso(0);
  await page.evaluate((k, v) => localStorage.setItem(k, JSON.stringify(v)), BKEY, today);
  await home();
  const c = await readCard();
  console.log('      (c) ' + today + ' -> ' + (c.present ? JSON.stringify(c.text) : 'no card (expected)'));
  check(!c.present, 'c) a backup from today keeps the card hidden', c.text);

  /* (d) the button really lands on Settings, and Settings agrees */
  await page.evaluate(k => localStorage.removeItem(k), BKEY);
  await home();
  await page.evaluate(() => { const el = document.querySelector('[data-backup-card] a, [data-backup-card] button'); if (el) el.click(); });
  await wait(1500);
  const settings = await page.evaluate(() => {
    const slot = document.querySelector('[data-data-slot]');
    return { hash: location.hash, text: slot ? (slot.innerText || '').replace(/\s+/g, ' ').trim() : 'NO SLOT' };
  });
  console.log('      (d) after clicking the card -> ' + JSON.stringify(settings));
  check(settings.hash === '#settings', 'd) the card button lands on Settings', settings.hash);
  check(/No backup yet\./i.test(settings.text), 'd) Settings agrees there is no backup yet', settings.text);

  env.checkDeath();
  await env.close();
} catch (e) {
  check(false, 'the run finished without an exception', String(e).slice(0, 200));
  if (env) { try { await env.close(); } catch (x) {} }
}
finish(TAG);
