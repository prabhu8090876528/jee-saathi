/* BATCH 763 — the practice entry point, driven the way the owner drives it.

   Load the build, open a chapter, tap "Try questions", tap "Start this pack", and assert that a
   question renders with its options and can be answered and reviewed. It also drives the Practice
   tab: pack list, mock builder, and a question answered and reviewed.

   On the s762b build as shipped this fails with
     "Blocked: reviewed boundary refused: descriptor resource count does not match the catalog".

   node tests/practice-763.test.mjs <ROOT> [PAGE] [TAG] */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' :: ' + detail : ''}`); ok ? pass++ : fail++; };

const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 900 });
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 120)));
const wait = ms => new Promise(r => setTimeout(r, ms));
const bodyText = () => page.evaluate(() => (document.body.innerText || '').replace(/\s+/g, ' '));

/* ---------- 1. the chapter -> Try questions -> Start this pack path ---------- */
await page.goto(`http://127.0.0.1:${port}/${PAGE}#learn/units`, { waitUntil: 'domcontentloaded' });
await wait(1200);
const onPack = await bodyText();
check(/UNITS AND MEASUREMENTS/i.test(onPack), 'the chapter page opens', onPack.slice(0, 60));

/* the tab that carries the questions, whatever its label on this route */
const tabClicked = await page.evaluate(() => {
  const a = document.querySelector('a[href$="/practice"]:not([href="#practice"])') ||
            [...document.querySelectorAll('a,button')].find(x => /^(Try questions|Questions)$/i.test((x.textContent || '').trim()));
  if (!a) return null;
  const label = a.textContent.trim(); a.click(); return label;
});
await wait(800);
const afterTab = await page.evaluate(() => location.hash);
check(!!tabClicked && /\/practice$/.test(afterTab), 'the questions tab opens the practice route', String(tabClicked) + ' -> ' + afterTab);

const started = await page.evaluate(() => {
  const b = document.querySelector('button[data-pack], [data-act="start-quiz"]');
  if (!b) return null;
  const label = b.textContent.trim(); b.click(); return label;
});
await wait(1200);

const quiz = await page.evaluate(() => {
  const t = (document.body.innerText || '').replace(/\s+/g, ' ');
  const blocked = t.includes('Blocked:');
  const options = [...document.querySelectorAll('.option')].map(o => o.textContent.trim());
  return {
    hash: location.hash, blocked,
    blockedText: blocked ? t.slice(t.indexOf('Blocked:'), t.indexOf('Blocked:') + 140) : null,
    options, hasCheck: !!document.querySelector('[data-act="quiz-check"]'),
    hasSolution: !!document.querySelector('[data-pilot-solution]'),
    hasNext: !!document.querySelector('[data-act="quiz-next"]'),
    stem: (t.match(/\d+\s*\/\s*\d+[^A-Z]{0,40}/) || [''])[0]
  };
});
check(started === 'Start this pack', 'the "Start this pack" button is there and was clicked', String(started));
check(!quiz.blocked, 'no "Blocked:" message on the practice route', quiz.blockedText || 'none');
check(quiz.options.length === 4, 'a question renders with four options', quiz.options.join(' | ').slice(0, 80));
check(quiz.hasCheck, 'the answer can be checked');
check(quiz.hasSolution, 'the solution can be shown');

/* answer it and review it */
const answered = await page.evaluate(() => {
  const opt = document.querySelector('.option');
  if (!opt) return false;
  opt.click();
  return true;
});
await wait(300);
await page.evaluate(() => { const b = document.querySelector('[data-act="quiz-check"]'); if (b && !b.disabled) b.click(); });
await wait(500);
const checked = await bodyText();
check(answered && /(Correct|Not quite|correct answer|Right answer)/i.test(checked), 'the answer is accepted and marked', checked.slice(checked.search(/(Correct|Not quite|correct answer|Right answer)/i), 90));
await page.evaluate(() => { const b = document.querySelector('[data-pilot-solution]'); if (b) b.click(); });
await wait(500);
const solText = await page.evaluate(() => {
  const el = document.querySelector('[data-pilot-solution-text]');
  return el ? el.textContent.trim() : '';
});
check(solText.length > 20, 'the worked solution appears on request', solText.slice(0, 70));

/* ---------- 2. the Practice tab still works ---------- */
await page.goto(`http://127.0.0.1:${port}/${PAGE}#practice`, { waitUntil: 'domcontentloaded' });
await wait(1300);
const practice = await page.evaluate(() => {
  const t = (document.body.innerText || '').replace(/\s+/g, ' ');
  return { text: t.slice(0, 400), packs: (t.match(/questions/g) || []).length,
           hasMock: /mock test builder/i.test(t), blocked: t.includes('Blocked:') };
});
check(practice.packs >= 10 && /PRACTICE \/ ALL PACKS/i.test(practice.text), 'the Practice tab lists the packs', String(practice.packs) + ' pack rows');
check(practice.hasMock, 'the mock test builder is offered');
check(!practice.blocked, 'the Practice tab shows no blocked message');

await page.evaluate(() => {
  const a = [...document.querySelectorAll('a,button')].find(x => /mock test builder/i.test(x.textContent || ''));
  if (a) a.click();
});
await wait(900);
const builder = await bodyText();
check(/Exam year|Your target|Class/i.test(builder), 'the mock builder opens', builder.slice(0, 70));

/* ---------- 3. the build-time counts the boundary depends on ---------- */
const counts = await page.evaluate(() => {
  const S = window.__reviewSource || {};
  const c = S.catalog || {}, b = S.baseline || {}, m = S.manifest || {};
  return {
    catalog: (c.resources || []).length,
    baseline: (b.resources || []).length,
    baselineCount: b.resourceCount,
    manifest: (m.resources || []).length,
    packs: (c.packs || []).length,
    chapters: (c.chapters || []).length
  };
});
console.log(`      counts: catalog ${counts.catalog} / baseline ${counts.baseline} (declared ${counts.baselineCount}) / manifest ${counts.manifest} · ${counts.packs} packs · ${counts.chapters} chapters`);
check(counts.catalog === counts.baseline && counts.baseline === counts.baselineCount && counts.baseline === counts.manifest,
  'the catalog, baseline and manifest all describe the same resource set', `${counts.catalog}/${counts.baseline}/${counts.manifest}`);
/* batch 779 added the purif pack: 69 + 1 */
check(counts.packs === 70, 'the catalog pins the 70 shipped packs', String(counts.packs));

check(errors.length === 0, 'no page errors on either path', errors.slice(0, 2).join(' | '));

await browser.close();
srv.close();
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}  [${TAG}]`);
process.exit(fail ? 1 : 0);
