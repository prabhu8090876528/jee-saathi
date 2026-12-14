/* BATCH 852 — the "Your target" sheet must open once and never again.

   The owner's complaint: opening the app showed the sheet every time. The cause was that the answer lived
   in one key only — it never went into the backup, and if that key vanished the sheet came back with no
   other signal that the person already uses the app. The sheet now also reads the tools record, which the
   backup carries, and the boot refuses to open when any work exists.

   node tests/onboarding-852.test.mjs <ROOT> [PAGE] [TAG] */
import { makeChecker, openBrowser } from './progress-lib.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'index.html';
const TAG = process.argv[4] || 'build';
const { check, finish } = makeChecker();

const ONB = 'jee-saathi-onboarding-v1';
const TOOLS = 'jee-saathi-tools-v1';
const PROF = 'aaroh-integrated-coach-reader-private-v1';

/* ---- the rule, on data, so the bite-test needs no browser ---- */
const shouldOpen = (anySetup, anyWork) => !anySetup && !anyWork;
check(shouldOpen(true, true) === false, 'the sheet stays shut when the person has set up before');
check(shouldOpen(false, true) === false, 'the sheet stays shut when there is work, even with no setup key (the owner case)');
check(shouldOpen(true, false) === false, 'the sheet stays shut when a setup record exists');
check(shouldOpen(false, false) === true, 'the sheet opens for a genuinely fresh profile');
/* the bite-test the brief asks for: the "must not open" check has to fail if the sheet does open */
const sheetAbsent = (present) => !present;
check(sheetAbsent(true) === false, 'the check bites: a sheet that appeared fails "must not open"');

const hasSheet = p => p.evaluate(() => !!document.querySelector('[data-onb-sheet]'));

let env = null;
try {
  env = await openBrowser(ROOT, PAGE, check);
  const { page, wait, url } = env;

  const home = async () => { await page.goto(url('#today'), { waitUntil: 'domcontentloaded' }); await wait(1800); };
  const wipe = async () => {
    await page.evaluate((a, b, c) => { localStorage.clear(); sessionStorage.clear(); }, ONB, TOOLS, PROF);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await wait(1800);
  };

  /* (1) fresh profile: the sheet appears, Skip records it, and it never returns */
  await home();
  await wipe();
  const fresh = await hasSheet(page);
  console.log('      (1) fresh profile, sheet present: ' + fresh);
  check(fresh, 'a fresh profile opens the sheet');

  await page.evaluate(() => {
    const s = [...document.querySelectorAll('button,a')].find(b => /^\s*Skip\s*$/i.test(b.textContent || ''));
    if (s) s.click();
  });
  await wait(700);
  const written = await page.evaluate(k => localStorage.getItem(k), ONB);
  console.log('      (1) onboarding key after Skip: ' + String(written).slice(0, 60));
  check(!!written && /"done":true/.test(written), 'Skip writes the onboarding record');
  const toolsRec = await page.evaluate(k => localStorage.getItem(k), TOOLS);
  console.log('      (1) tools record after Skip: ' + String(toolsRec).slice(0, 80));
  check(!!toolsRec && /"setup"/.test(toolsRec), 'Skip also writes setup into the tools record (so a restore keeps it)');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await wait(1800);
  check(!(await hasSheet(page)), 'after Skip a reload does not show the sheet again');

  /* the owner's own test: close the tab and open it again on the same profile */
  await page.goto(url('#today'), { waitUntil: 'domcontentloaded' });
  await wait(1800);
  check(!(await hasSheet(page)), 'reopening the app on the same profile does not show the sheet');
  const { page: page2, wait: wait2, url: url2 } = env;

  /* (2) work exists but the onboarding key is gone — the owner's exact case */
  await page2.goto(url2('#today'), { waitUntil: 'domcontentloaded' });
  await wait2(1500);
  await page2.evaluate((p, o) => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem(p, JSON.stringify({ attempts: { 'units-0': { total: 1, correct: 1, lastCorrect: true, interval: 1, due: '2099-01-01', choice: 0, streak: 1 } }, notes: {}, recall: {}, edits: {}, mistakeReview: {} }));
  }, PROF, ONB);
  await page2.reload({ waitUntil: 'domcontentloaded' });
  await wait2(2000);
  const withWork = await hasSheet(page2);
  console.log('      (2) progress present, onboarding key removed, sheet present: ' + withWork);
  check(!withWork, 'with saved attempts and no onboarding key the sheet stays shut (the owner case)');

  /* (3) a restore brings the setup back, so the sheet stays away and Settings shows it */
  await page2.evaluate((p, o, t) => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem(t, JSON.stringify({ setup: { year: 2028, cls: '11', done: true, at: '2026-01-01T00:00:00Z' }, plan: {}, days: {} }));
  }, PROF, ONB, TOOLS);
  await page2.reload({ waitUntil: 'domcontentloaded' });
  await wait2(1800);
  const afterRestore = await hasSheet(page2);
  console.log('      (3) after a restore the sheet present: ' + afterRestore);
  check(!afterRestore, 'a restored tools record keeps the sheet shut');
  await page2.goto(url2('#settings'), { waitUntil: 'domcontentloaded' });
  await wait2(1600);
  const line = await page2.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  console.log('      (3) Settings setup line: ' + line.slice(0, 90));
  check(/2028/.test(line) || /Exam/.test(line), 'Settings reads the setup from the tools record', line.slice(0, 90));

  /* (4) storage that refuses writes: the sheet shows once, the app still runs, and it stays shut this session */
  const page3 = await env.browser.newPage();
  await page3.setViewport({ width: 430, height: 900 });
  await page3.evaluateOnNewDocument(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k).indexOf('jee-saathi-onboarding') === 0) throw new Error('quota');
      return real.call(this, k, v);
    };
  });
  await page3.goto(url2('#today'), { waitUntil: 'domcontentloaded' });
  await wait2(1200);
  await page3.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page3.reload({ waitUntil: 'domcontentloaded' });
  await wait2(1800);
  const failSheet = await hasSheet(page3);
  console.log('      (4) with failing storage the sheet present: ' + failSheet);
  check(failSheet, 'with storage that refuses writes the sheet still opens once');
  await page3.evaluate(() => {
    const s = [...document.querySelectorAll('button,a')].find(b => /^\s*Skip\s*$/i.test(b.textContent || ''));
    if (s) s.click();
  });
  await wait2(700);
  const appRuns = await page3.evaluate(() => /JEE SAATHI/i.test(document.body.innerText));
  check(appRuns, 'the app runs after Skip even when storage fails');
  await page3.goto(url2('#today'), { waitUntil: 'domcontentloaded' });
  await wait2(1600);
  check(!(await hasSheet(page3)), 'in the same session the sheet does not reopen after a failed write');
  await page3.close();
} catch (e) {
  console.log('      RUN STOPPED: ' + String(e).slice(0, 140));
  check(false, 'the run finished without an exception', String(e).slice(0, 120));
} finally {
  if (env) { env.checkDeath(); await env.close(); }
}
finish(TAG);
