/* BATCH 769, PART B — the resume store, driven through the real app.
   Opens a chapter at section 3, goes Home, reopens the bare chapter route and expects section 3.
   Also: a stored page beyond the section count is not restored, corrupt storage neither throws nor
   breaks rendering, and Home shows the CONTINUE READING card after a visit.

   Every step is a fresh document load (a unique query string), because a same-document hash change
   would test the router rather than the store.

   node tests/resume-769.test.mjs <ROOT> [PAGE] [TAG] */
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
page.on('pageerror', e => errors.push(String(e).slice(0, 140)));
const wait = ms => new Promise(r => setTimeout(r, ms));
let step = 0;
const open = async (hash, ms = 1200) => {
  await page.goto(`http://127.0.0.1:${port}/${PAGE}?step=${++step}${hash}`, { waitUntil: 'load' });
  await wait(ms);
};

/* ---------- the store exists ---------- */
await open('#today', 900);
const api = await page.evaluate(() => ({
  chapter: typeof window.AarohChapterResume,
  reading: typeof window.AarohReadingResume,
  key: window.AarohChapterResume && window.AarohChapterResume.KEY,
  methods: window.AarohReadingResume ? ['collection', 'exportPayload', 'planLegacyCopy', 'legacyRaw', 'remember', 'resumeFor']
    .filter(m => typeof window.AarohReadingResume[m] === 'function') : []
}));
check(api.chapter === 'object' && api.reading === 'object', 'window.AarohChapterResume and window.AarohReadingResume are defined', api.chapter + '/' + api.reading);
check(api.key === 'aaroh-chapter-resume-v1', 'the store uses the key aaroh-chapter-resume-v1', String(api.key));
check(api.methods.length === 6, 'the store carries the methods the consumers call', api.methods.join(', '));

/* ---------- open a chapter at section 3, then reopen the bare route ---------- */
await open('#chapter/phy-11-01/3');
const onSection3 = await page.evaluate(() => ({
  hash: location.hash,
  sections: document.querySelectorAll('[id^="recovered-"]').length,
  stored: (() => { try { return localStorage.getItem('aaroh-chapter-resume-v1'); } catch (e) { return null; } })()
}));
check(/\/3$/.test(onSection3.hash), 'the chapter opens at section 3', onSection3.hash);
check(onSection3.sections > 3, 'the chapter has sections to move between', String(onSection3.sections));
check(!!onSection3.stored && /"page"\s*:\s*4/.test(onSection3.stored), 'the visit is written to storage as page 4', String(onSection3.stored).slice(0, 90));

await open('#today', 1000);
const home = await page.evaluate(() => {
  const card = document.querySelector('[data-reading-resume]');
  return { has: !!card, text: card ? card.innerText.replace(/\s+/g, ' ').slice(0, 140) : '' };
});
check(home.has && /CONTINUE READING/.test(home.text), 'Home shows the CONTINUE READING card after the visit', home.text);
check(/Page 4/.test(home.text), 'the card points at the page that was left', home.text);

await open('#chapter/phy-11-01', 1500);
const reopened = await page.evaluate(() => location.hash);
check(/\/3$/.test(reopened), 'reopening the bare chapter route lands on section 3', reopened);

/* ---------- a stored page beyond the section count is not restored ---------- */
await page.evaluate(() => {
  localStorage.setItem('aaroh-chapter-resume-v1', JSON.stringify({ v: 1, chapters: { 'physics:phy-11-01': { page: 9999, at: Date.now() } }, reading: {} }));
});
await open('#chapter/phy-11-01', 1500);
const far = await page.evaluate(() => ({
  hash: location.hash,
  resume: window.AarohChapterResume ? window.AarohChapterResume.resume('physics:phy-11-01', 10) : { missing: true }
}));
check(!/\/9998$/.test(far.hash) && !/\/9999$/.test(far.hash), 'a page beyond the section count is not restored', far.hash);
check(far.resume && far.resume.ok === false, 'resume() reports ok false for a page outside the chapter', JSON.stringify(far.resume).slice(0, 90));

/* ---------- corrupt storage does not throw and does not break rendering ---------- */
await page.evaluate(() => { localStorage.setItem('aaroh-chapter-resume-v1', '{not json at all'); });
await open('#today', 1100);
const corrupt = await page.evaluate(() => {
  const c = document.querySelector('#content');
  return {
    rendered: !!c && (c.innerText || '').length > 40,
    exportOk: (() => { try { return window.AarohReadingResume.exportPayload(); } catch (e) { return { threw: String(e) }; } })(),
    collection: (() => { try { return window.AarohReadingResume.collection().length; } catch (e) { return 'threw'; } })()
  };
});
check(corrupt.rendered, 'the app still renders with corrupt storage');
check(corrupt.exportOk && corrupt.exportOk.ok === false && typeof corrupt.exportOk.reason === 'string',
  'exportPayload reports ok false with a reason instead of throwing', JSON.stringify(corrupt.exportOk).slice(0, 90));
check(corrupt.collection === 0, 'collection() returns an empty list rather than throwing', String(corrupt.collection));

/* ---------- writes stay cheap: one per section change ---------- */
await page.evaluate(() => { try { localStorage.removeItem('aaroh-chapter-resume-v1'); } catch (e) {} });
await open('#chapter/phy-11-01/1', 1200);
const writes = await page.evaluate(() => {
  let n = 0;
  const orig = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) { if (k === 'aaroh-chapter-resume-v1') n++; return orig.call(this, k, v); };
  try { if (typeof window.renderContent === 'function') { window.renderContent(); window.renderContent(); } } catch (e) {}
  Storage.prototype.setItem = orig;
  return n;
});
check(writes === 0, 're-rendering the same section writes nothing', String(writes) + ' writes');

check(errors.length === 0, 'no page errors across the whole flow', errors.slice(0, 3).join(' | '));

await browser.close();
srv.close();
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}  [${TAG}]`);
process.exit(fail ? 1 : 0);
