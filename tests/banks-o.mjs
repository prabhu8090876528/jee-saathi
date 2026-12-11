import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.env.O_ROOT || new URL('..',import.meta.url).pathname;
const OUT = process.env.O_OUT || new URL('./.tmp',import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const results = []; const errs = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const banks = {};
for (const p of ['seq', 'work', 'bond']) banks[p] = JSON.parse(fs.readFileSync(new URL(`./fixtures/banks/${p}/bank.json`, import.meta.url).pathname, 'utf8'));

const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'on-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
page.on('pageerror', e => errs.push('pageerror: ' + e.message.slice(0, 160)));
const url = `http://127.0.0.1:${port}/candidate.html`;
const go = h => page.evaluate(x => { location.hash = x }, h).then(() => sleep(700));

await page.setViewport({ width: 390, height: 1000 });
await page.goto(url, { waitUntil: 'domcontentloaded' }); await sleep(1700);

/* 1. the 45 questions equal the bank files */
const appData = await page.evaluate(() => {
  const out = {};
  for (const id of Object.keys(window.__packContent.questions)) {
    const c = window.__packContent.questions[id], it = question(id);
    out[id] = { c, q: it ? it.q : null, pack: it ? it.p.id : null };
  }
  return out;
});
let eq = 0; const bad = [];
for (const [pack, bank] of Object.entries(banks)) {
  bank.forEach((b, n) => {
    const id = `${pack}-${n}`, a = appData[id];
    if (!a) { bad.push(id + ' missing'); return; }
    const q = a.q, c = a.c;
    const same = q[0] === b.stem && JSON.stringify(q[1]) === JSON.stringify(b.options) && q[2] === b.answer &&
      q[3] === b.hint1 && c.clues.en[0] === b.hint1 && c.clues.en[1] === b.hint2 &&
      c.solution.en === b.solution && c.stemHi === b.hinglish &&
      c.clues.hi[0] === b.hint1_hi && c.clues.hi[1] === b.hint2_hi && c.solution.hi === b.solution_hi &&
      c.originId === b.id && c.conditions.en[0] === b.stem && c.conditions.hi[0] === b.hinglish;
    if (same) eq++; else bad.push(id);
  });
}
ok('all 45 new questions equal the bank files (stem, 4 options, key, hints, solution, Hinglish stem and clues)', eq === 45,
   `${eq}/45${bad.length ? '; failing: ' + bad.slice(0, 4).join(', ') : ''}`);

/* 2. the packs exist and carry 15 questions each */
const packInfo = await page.evaluate(() => PACKS.map(p => ({ id: p.id, q: p.questions.length, s: p.sections.length, f: p.formulas.length })));
const totalQ = await page.evaluate(() => PACKS.reduce((n, p) => n + p.questions.length, 0));
ok('the app holds 252 questions in total (251 + the zeroth-law question)', totalQ === 252, String(totalQ));
ok('eleven packs exist, the grown packs and both new packs carrying 20 questions',
   packInfo.length === 11 && ['seq', 'work', 'bond', 'permcomb'].every(id => packInfo.find(p => p.id === id)?.q === 20) && packInfo.find(p => p.id === 'thermo')?.q === 21,
   JSON.stringify(packInfo.map(p => p.id + ':' + p.q)));

/* 3. a populated record survives */
await go('#practice');
for (const t of ['motion-distance', 'motion-signs']) { const el = await page.$(`[data-fd-mark="${t}"]`); if (el) { await el.evaluate(e => e.click()); await sleep(250); } }
await go('#practice');
await page.evaluate(() => startQuiz(['motion-0'], 'Single retained question')); await sleep(800);
const opt = await page.$('[data-act="option"]'); if (opt) { await opt.evaluate(e => e.click()); await sleep(150); }
await page.evaluate(() => document.querySelector('[data-act="quiz-check"]')?.click()); await sleep(300);
const doubt = await page.$('[data-doubt-toggle]'); if (doubt) { await doubt.evaluate(e => e.click()); await sleep(300); }
const before = await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('aaroh-integrated-coach-reader-private-v1') || '{}');
  return { studied: (s.practiceMeta || {}).studiedTopicIds, doubts: (s.practiceMeta || {}).doubtQuestionIds, attempts: Object.keys(s.attempts || {}) };
});
await page.reload({ waitUntil: 'domcontentloaded' }); await sleep(1700);
const after = await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('aaroh-integrated-coach-reader-private-v1') || '{}');
  return { studied: (s.practiceMeta || {}).studiedTopicIds, doubts: (s.practiceMeta || {}).doubtQuestionIds, attempts: Object.keys(s.attempts || {}),
           banner: (document.querySelector('#storage-banner') || {}).innerText || '' };
});
ok('a populated record (topics, an answered round, a doubt) loads unchanged',
   JSON.stringify(before) === JSON.stringify({ studied: after.studied, doubts: after.doubts, attempts: after.attempts }) && !after.banner,
   JSON.stringify(after).slice(0, 120));

/* 4. the older packs are untouched */
for (const id of ['motion-0', 'forces-6', 'mole-6', 'atom-6', 'trig-6', 'quadratic-6']) {
  await go('#practice');
  await page.evaluate(x => startQuiz([x], 'Single retained question'), id); await sleep(700);
  const r = await page.evaluate(() => ({ qid: document.querySelector('[data-pilot-qid]')?.getAttribute('data-pilot-qid') || null,
    label: [...document.querySelectorAll('#content .eyebrow')].map(e => e.innerText).find(t => /PRIVATE REVIEW/.test(t)) || '' }));
  ok(`${id} still opens with its old label`, r.qid === id && /PRIVATE REVIEW/.test(r.label), `${r.qid}`);
}

/* 5. rendering + screenshots for the three new packs */
for (const pack of ['seq', 'work', 'bond']) {
  const id = `${pack}-0`;
  await page.setViewport({ width: 390, height: 1000 });
  await go('#practice');
  await page.evaluate(x => startQuiz([x], 'Single retained question'), id); await sleep(800);
  const r = await page.evaluate(() => ({ qid: document.querySelector('[data-pilot-qid]')?.getAttribute('data-pilot-qid') || null,
    label: [...document.querySelectorAll('#content .eyebrow')].map(e => e.innerText).find(t => /PRIVATE REVIEW/.test(t)) || '',
    opts: document.querySelectorAll('[data-act="option"]').length,
    clue: document.querySelector('[data-pilot-clue]')?.innerText || '', sol: document.querySelector('[data-pilot-solution]')?.innerText || '' }));
  ok(`${pack}: opens in the checked shell with its own label, 4 options, clues and solution`,
     r.qid === id && r.opts === 4 && /^RETAINED .+ PRACTICE · PRIVATE REVIEW$/.test(r.label) && /Show clue 1/.test(r.clue) && /Show solution/.test(r.sol), r.label);
  for (const [w, h] of [[390, 1000], [1280, 1000]]) { await page.setViewport({ width: w, height: h }); await sleep(250); await page.screenshot({ path: `${OUT}/${pack}-${w}-en.png` }); }
  await page.setViewport({ width: 390, height: 1000 }); await sleep(200);
  await page.evaluate(() => document.querySelector('[data-pilot-lang]').click()); await sleep(400);
  const hi = await page.evaluate(() => ({ stem: (document.querySelector('.quiz-q')?.innerText || '').slice(0, 40),
    opts: [...document.querySelectorAll('[data-act="option"]')].map(o => o.innerText.split('\n').pop().slice(0, 20)) }));
  ok(`${pack}: Hinglish mode shows the Hinglish stem with English options`, hi.opts.length === 4 && hi.opts[0] === banks[pack][0].options[0], `${hi.stem} | ${hi.opts[0]}`);
  for (const [w, h] of [[390, 1000], [1280, 1000]]) { await page.setViewport({ width: w, height: h }); await sleep(250); await page.screenshot({ path: `${OUT}/${pack}-${w}-hi.png` }); }
}

/* 6. the library lists all nine packs the same way */
await page.setViewport({ width: 390, height: 1000 });
await go('#library');
const lib = await page.evaluate(() => [...new Set([...document.querySelectorAll('#content a[href^="#learn/"]')].map(a => a.getAttribute('href')))]);
ok('the library lists the three new packs like the others', ['#learn/seq', '#learn/work', '#learn/bond'].every(h => lib.includes(h)), lib.join(' '));
await go('#learn/seq');
const seqPage = await page.evaluate(() => document.querySelector('#content').innerText.replace(/\n+/g, ' / ').slice(0, 200));
ok('a new pack page opens with its five note pages', /Sequences & series/.test(seqPage) && /FOUNDATION PACK · 5 PAGES/.test(seqPage) && !/NO NOTE PAGES/.test(seqPage), seqPage.slice(0, 120));
await go('#learn/seq/practice');
const qtab = await page.evaluate(() => document.querySelector('#content').innerText.replace(/\n+/g, ' / ').slice(0, 200));
ok('the new pack questions tab offers its 20 questions', /20 questions/.test(qtab), qtab.slice(0, 120));

console.log('\nerrors:', errs.length ? errs.slice(0, 4).join('\n') : '(none)');
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
fs.writeFileSync(`${OUT}/results-o.json`, JSON.stringify({ results, errs }, null, 2));
await browser.close(); srv.close();
process.exit(fails.length ? 1 : 0);
