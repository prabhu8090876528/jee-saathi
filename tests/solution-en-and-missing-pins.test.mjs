/* Batch V: pack-content solution.en is pinned, and a missing pin block refuses on every route.
 * node tests/solution-en-and-missing-pins.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.V_ROOT || path.join(here, '..');
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const base = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');

async function open(html) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'v-'));
  for (const f of fs.readdirSync(ROOT)) {
    if (f === 'candidate.html') continue;
    const src = path.join(ROOT, f);
    if (fs.statSync(src).isFile()) fs.copyFileSync(src, path.join(dir, f));
  }
  fs.writeFileSync(path.join(dir, 'candidate.html'), html);
  const { srv, port } = await serve(dir);
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'vb-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 900 });
  await page.goto(`http://127.0.0.1:${port}/candidate.html`, { waitUntil: 'domcontentloaded' }); await sleep(1600);
  return { page, srv, browser };
}
function editBlock(html, id, fn) {
  const re = new RegExp('(<script id="' + id + '" type="application/json">)([\\s\\S]*?)(</script>)');
  const m = html.match(re); const data = JSON.parse(m[2]); fn(data);
  return html.slice(0, m.index) + m[1] + JSON.stringify(data) + m[3] + html.slice(m.index + m[0].length);
}

/* ---------- 1. control opens ---------- */
{
  const { page, srv, browser } = await open(base);
  await page.evaluate(() => { location.hash = 'practice'; }); await sleep(500);
  await page.evaluate(() => { startQuiz(['seq-0'], 'Single retained question'); }); await sleep(800);
  const qid = await page.evaluate(() => (document.querySelector('[data-pilot-qid]') || {}).getAttribute
    ? document.querySelector('[data-pilot-qid]').getAttribute('data-pilot-qid') : null);
  ok('control: the untampered build opens the quiz', qid === 'seq-0', String(qid));
  await browser.close(); srv.close();
}

/* ---------- 2. pack-content solution.en is now pinned ---------- */
{
  const tampered = editBlock(base, 'pack-content', d => {
    d.questions['work-15'].solution.en = d.questions['work-15'].solution.en.replace('net work', 'net  work');
  });
  ok('the tampered build really differs from the original', tampered !== base, '');
  const { page, srv, browser } = await open(tampered);
  await page.evaluate(() => { location.hash = 'practice'; }); await sleep(500);
  await page.evaluate(() => { startQuiz(['seq-0'], 'Single retained question'); }); await sleep(800);
  const s = await page.evaluate(() => ({
    qid: (document.querySelector('[data-pilot-qid]') || {}).getAttribute ? document.querySelector('[data-pilot-qid]').getAttribute('data-pilot-qid') : null,
    msg: ((document.querySelector('.toast') || {}).innerText || '') + ' ' + ((document.querySelector('[data-pilot-blocked]') || {}).innerText || '')
  }));
  ok('a one-character edit to pack-content solution.en is refused, naming resource and field',
     !s.qid && /solutionEnPack/.test(s.msg) && /JEE SAATHI:work:question:15/.test(s.msg), s.msg.replace(/\s+/g, ' ').slice(0, 110));
  await browser.close(); srv.close();
}

/* ---------- 3. q[4] and pack-content solution.en agree for every pack-content question ---------- */
{
  const pc = JSON.parse(base.match(/<script id="pack-content" type="application\/json">([\s\S]*?)<\/script>/)[1]).questions;
  const pins = JSON.parse(base.match(/<script id="full-pins" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  const withPack = Object.keys(pins.pins).filter(id => pins.pins[id].solutionEnPack);
  const same = withPack.filter(id => pins.pins[id].solutionEn === pins.pins[id].solutionEnPack);
  ok('every pack-content question pins its English solution twice (question array and pack-content)',
     withPack.length === 1462, `${withPack.length} pinned`);   /* + the 25 kinext questions */   /* 252 + the 23 forcelaw questions */
  ok('the two English solutions are identical for all 1462 (no intentional differences)',
     same.length === withPack.length, `${same.length}/${withPack.length} equal`);
}

/* ---------- 4. a missing pin block refuses on every question route ---------- */
{
  const noPins = base.replace(/<script id="full-pins" type="application\/json">[\s\S]*?<\/script>\n?/, '');
  ok('the test copy really has no full-pins block', !/id="full-pins"/.test(noPins), '');
  const { page, srv, browser } = await open(noPins);
  for (const route of ['practice', 'practice/session', 'practice/results', 'review', 'mistakes']) {
    await page.evaluate(h => { location.hash = h; }, route); await sleep(650);
    const t = await page.evaluate(() => document.querySelector('#content').innerText.replace(/\n+/g, ' '));
    ok(`${route} refuses with "Blocked: full content pins are missing"`, /Blocked: full content pins are missing/.test(t), t.slice(0, 70));
  }
  const search = await page.evaluate(async () => {
    const i = document.querySelector('#global-search');
    i.value = 'power'; i.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(r => setTimeout(r, 400));
    return document.querySelector('#search-results').innerText.replace(/\n+/g, ' ');
  });
  ok('search refuses with the same message', /Blocked: full content pins are missing/.test(search), search.slice(0, 70));
  const start = await page.evaluate(() => {
    let err = null;
    try { startQuiz(['seq-0'], 'Single retained question'); } catch (e) { err = e.message; }
    return { err, toast: (document.querySelector('.toast') || {}).innerText || '' };
  });
  ok('starting a quiz is refused with a message, not a thrown error',
     !start.err && /Blocked: full content pins are missing/.test(start.toast), start.err || start.toast);
  await browser.close(); srv.close();
}

const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
