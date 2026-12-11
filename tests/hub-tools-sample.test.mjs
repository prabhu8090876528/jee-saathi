/* Batch 528 — HUB TOOLS sample (Stage A, NON-AI). Tests.
 * node tests/hub-tools-sample.test.mjs
 * MOCK/fixture only where stated. No network is made or expected. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.HTX_ROOT || path.join(here, '..');

const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* a local fixture shaped like the OpenAlex works reply, labelled MOCK. Never fetched. */
const MOCK_WORKS = {
  meta: { count: 3, note: 'MOCK fixture, written by hand for this test. Not a live result.' },
  results: [
    { id: 'https://openalex.org/W1', title: 'Students’ ideas about projectile motion', publication_year: 2019, doi: 'https://doi.org/10.1000/mock.1', cited_by_count: 42 },
    { id: 'https://openalex.org/W2', title: 'Kinematics misconceptions in Class 11', publication_year: 2021, doi: null, cited_by_count: 7 },
    { id: 'https://openalex.org/W3', title: 'Graph reading in physics', publication_year: 2017, doi: 'https://doi.org/10.1000/mock.3', cited_by_count: 133 }
  ]
};
fs.writeFileSync(path.join(here, 'fixtures', 'openalex-works.mock.json'), JSON.stringify(MOCK_WORKS, null, 1));

const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'htx-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const BASE = `http://127.0.0.1:${port}/candidate.html`;

async function openPage() {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 900 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${BASE}#hub-tools-sample`, { waitUntil: 'domcontentloaded' });
  await sleep(1400);
  return { page, errors };
}

/* ---------- 1. determinism and step shapes, straight from the module ---------- */
{
  const { page } = await openPage();
  const unit = await page.evaluate(() => {
    const H = window.HubToolsSample;
    const kinds = H.KINDS.map(k => k.id).concat([H.GENERIC.id]);
    const out = { kinds, rows: [], determinism: true, levelCompare: null, estimate: [], generic: null };
    const tasks = ['revise chapter 3', 'make notes on motion', 'revise the whole unit', 'do PYQ 2023',
      'solve numericals', 'learn formulas', 'take a mock test', 'clear my doubts', 'read NCERT chapter 2',
      'lab practical record', 'water the plants'];
    for (const t of tasks) {
      for (const lv of [1, 3, 5]) {
        const a = H.stepsFor(t, lv), b = H.stepsFor(t, lv);
        if (JSON.stringify(a) !== JSON.stringify(b)) out.determinism = false;
        out.rows.push({ task: t, lv, kind: H.kindOf(t).id, n: a.length, sum: H.totalOf(a) });
      }
    }
    const l1 = H.stepsFor('revise chapter 3', 1), l5 = H.stepsFor('revise chapter 3', 5);
    out.levelCompare = { n1: l1.length, n5: l5.length, avg1: H.totalOf(l1) / l1.length, avg5: H.totalOf(l5) / l5.length };
    for (const size of ['small', 'medium', 'large']) for (const lv of [1, 3, 5]) out.estimate.push(Object.assign({ size, lv }, H.estimate('revise chapter 3', size, lv)));
    out.generic = { id: H.kindOf('water the plants').id, n: H.stepsFor('water the plants', 3).length };
    return out;
  });
  ok('the same input twice gives byte-identical steps', unit.determinism === true, '');
  ok('every task kind is reachable from a plain task sentence',
     new Set(unit.rows.map(r => r.kind)).size >= 10, [...new Set(unit.rows.map(r => r.kind))].join(','));
  ok('every kind gives 3 to 8 steps at every level',
     unit.rows.every(r => r.n >= 3 && r.n <= 8), JSON.stringify(unit.rows.filter(r => r.n < 3 || r.n > 8)));
  ok('the step minutes are positive and add up',
     unit.rows.every(r => r.sum > 0 && Number.isFinite(r.sum)), '');
  ok('level 5 gives more steps than level 1', unit.levelCompare.n5 > unit.levelCompare.n1, JSON.stringify(unit.levelCompare));
  ok('level 5 gives shorter steps than level 1', unit.levelCompare.avg5 < unit.levelCompare.avg1, JSON.stringify(unit.levelCompare));
  ok('the unrecognised path is its own kind with a generic plan',
     unit.generic.id === 'other' && unit.generic.n >= 3, JSON.stringify(unit.generic));
  ok('the estimate range always has low <= high', unit.estimate.every(e => e.low <= e.high), JSON.stringify(unit.estimate.map(e => [e.low, e.high])));
  const bySize = ['small', 'medium', 'large'].map(s => unit.estimate.filter(e => e.size === s && e.lv === 3)[0]);
  ok('the estimate grows with the size', bySize[0].low < bySize[1].low && bySize[1].low < bySize[2].low, JSON.stringify(bySize.map(e => e.low)));
  const byLevel = [1, 3, 5].map(l => unit.estimate.filter(e => e.size === 'medium' && e.lv === l)[0]);
  ok('the estimate grows with the level', byLevel[0].low < byLevel[1].low && byLevel[1].low < byLevel[2].low, JSON.stringify(byLevel.map(e => e.low)));
  ok('the estimate shows its formula in one line', byLevel[0].formula.length > 10 && /minutes ≈/.test(byLevel[0].formula), byLevel[0].formula);
  await page.close();
}

/* ---------- 2. the page: breakdown, the shown total, and the fixed-template line ---------- */
{
  const { page, errors } = await openPage();
  await page.evaluate(() => { const i = document.querySelector('#htx-task'); i.value = 'revise chapter 3 before Friday'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.evaluate(() => document.querySelector('[data-htx-act="break"]').click()); await sleep(300);
  const shown = await page.evaluate(() => ({
    steps: [...document.querySelectorAll('[data-htx-step]')].length,
    mins: [...document.querySelectorAll('.htx-step .htx-min')].map(e => parseInt(e.textContent, 10)),
    total: Number(document.querySelector('[data-htx-total]')?.getAttribute('data-htx-total')),
    totalText: document.querySelector('[data-htx-total]')?.textContent || '',
    kind: document.querySelector('[data-htx-kind]')?.getAttribute('data-htx-kind'),
    fixed: /Made from fixed study templates on this device\. Not AI\./.test(document.body.innerText)
  }));
  ok('the page shows 3 to 8 steps', shown.steps >= 3 && shown.steps <= 8, String(shown.steps));
  ok('the shown minutes add up to the shown total',
     shown.mins.reduce((a, b) => a + b, 0) === shown.total && shown.totalText.includes(String(shown.total)),
     `${JSON.stringify(shown.mins)} = ${shown.total}`);
  ok('the page names the template it used', shown.kind === 'revise', String(shown.kind));
  ok('the fixed-template line is visible under the result', shown.fixed === true, '');

  /* unrecognised task */
  await page.evaluate(() => { const i = document.querySelector('#htx-task'); i.value = 'water the plants'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.evaluate(() => document.querySelector('[data-htx-act="break"]').click()); await sleep(250);
  const gen = await page.evaluate(() => ({
    kind: document.querySelector('[data-htx-kind]')?.getAttribute('data-htx-kind'),
    label: document.querySelector('[data-htx-kind]')?.textContent || '',
    steps: document.querySelectorAll('[data-htx-step]').length
  }));
  ok('an unrecognised task says so and still gives a generic plan',
     gen.kind === 'other' && /Unrecognised task/.test(gen.label) && gen.steps >= 3, JSON.stringify(gen));
  ok('no page errors', errors.length === 0, errors[0] || 'none');
  await page.close();
}

/* ---------- 3. edit, check, remove, reorder, add ---------- */
{
  const { page } = await openPage();
  await page.evaluate(() => { const i = document.querySelector('#htx-task'); i.value = 'solve numericals'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.evaluate(() => document.querySelector('[data-htx-act="break"]').click()); await sleep(250);
  const first = await page.evaluate(() => document.querySelector('[data-htx-text="0"]').textContent);

  /* check */
  await page.evaluate(() => document.querySelector('[data-htx-act="check"][data-i="0"]').click()); await sleep(200);
  ok('checking a step marks it done', await page.evaluate(() => document.querySelector('[data-htx-step="0"]').classList.contains('htx-done')), '');

  /* edit (the page uses a prompt for the new text) */
  await page.evaluate(() => { window.prompt = () => 'Edited step text'; });
  await page.evaluate(() => document.querySelector('[data-htx-act="edit"][data-i="0"]').click()); await sleep(200);
  ok('editing a step changes its text', await page.evaluate(() => document.querySelector('[data-htx-text="0"]').textContent) === 'Edited step text', '');

  /* reorder */
  const before = await page.evaluate(() => [...document.querySelectorAll('[data-htx-text]')].map(e => e.textContent));
  await page.evaluate(() => document.querySelector('[data-htx-act="down"][data-i="0"]').click()); await sleep(200);
  const after = await page.evaluate(() => [...document.querySelectorAll('[data-htx-text]')].map(e => e.textContent));
  ok('moving a step down swaps it with the next one', after[0] === before[1] && after[1] === before[0], JSON.stringify([before.slice(0, 2), after.slice(0, 2)]));
  await page.evaluate(() => document.querySelector('[data-htx-act="up"][data-i="1"]').click()); await sleep(200);
  ok('moving it back up restores the order',
     JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[data-htx-text]')].map(e => e.textContent))) === JSON.stringify(before), '');

  /* add */
  const n0 = await page.evaluate(() => document.querySelectorAll('[data-htx-step]').length);
  await page.evaluate(() => document.querySelector('[data-htx-act="add"]').click()); await sleep(200);
  const n1 = await page.evaluate(() => document.querySelectorAll('[data-htx-step]').length);
  ok('adding a step adds exactly one', n1 === n0 + 1, `${n0} -> ${n1}`);

  /* remove */
  await page.evaluate(() => document.querySelector('[data-htx-act="remove"][data-i="0"]').click()); await sleep(200);
  const n2 = await page.evaluate(() => document.querySelectorAll('[data-htx-step]').length);
  ok('removing a step removes exactly one', n2 === n1 - 1, `${n1} -> ${n2}`);

  /* the shown total follows every edit */
  const totals = await page.evaluate(() => ({
    mins: [...document.querySelectorAll('.htx-step .htx-min')].map(e => parseInt(e.textContent, 10)),
    total: Number(document.querySelector('[data-htx-total]').getAttribute('data-htx-total'))
  }));
  ok('the shown total still equals the sum after edits', totals.mins.reduce((a, b) => a + b, 0) === totals.total, JSON.stringify(totals));
  await page.close();
}

/* ---------- 4. one thing at a time follows the list ---------- */
{
  const { page } = await openPage();
  await page.evaluate(() => { const i = document.querySelector('#htx-task'); i.value = 'learn formulas'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.evaluate(() => document.querySelector('[data-htx-act="break"]').click()); await sleep(250);
  const firstNow = await page.evaluate(() => document.querySelector('[data-htx-now]')?.getAttribute('data-htx-now'));
  ok('the one-at-a-time view starts at step 0', firstNow === '0', String(firstNow));
  await page.evaluate(() => document.querySelector('[data-htx-act="nowdone"]').click()); await sleep(200);
  ok('Done moves to the next step', await page.evaluate(() => document.querySelector('[data-htx-now]')?.getAttribute('data-htx-now')) === '1', '');
  const beforeSkip = await page.evaluate(() => document.querySelectorAll('[data-htx-step]').length);
  await page.evaluate(() => document.querySelector('[data-htx-act="nowskip"]').click()); await sleep(200);
  const afterSkip = await page.evaluate(() => ({ n: document.querySelectorAll('[data-htx-step]').length, now: document.querySelector('[data-htx-now]')?.getAttribute('data-htx-now') }));
  ok('Skip drops the current step and moves on', afterSkip.n === beforeSkip - 1 && afterSkip.now === '1', JSON.stringify(afterSkip));
  /* finish everything */
  for (let k = 0; k < 10; k++) {
    const done = await page.evaluate(() => !!document.querySelector('[data-htx-now="all"]'));
    if (done) break;
    await page.evaluate(() => document.querySelector('[data-htx-act="nowdone"]')?.click()); await sleep(120);
  }
  ok('when every step is done the view says "All steps done"',
     await page.evaluate(() => !!document.querySelector('[data-htx-now="all"]') && /All steps done/.test(document.body.innerText)), '');
  ok('no streak or points language appears',
     await page.evaluate(() => !/streak|points|badge|level up/i.test(document.querySelector('[data-htx-nowbox]').innerText.replace('No streak, no points.', ''))), '');
  await page.close();
}

/* ---------- 5. zero network calls with the flag off ---------- */
{
  const { page } = await openPage();
  await page.evaluate(() => {
    window.__net = [];
    const note = (kind) => (u) => { window.__net.push(kind + ':' + String(u).slice(0, 80)); };
    const of = window.fetch;
    window.fetch = function (u) { note('fetch')(u); return Promise.reject(new Error('blocked')); };
    const OX = window.XMLHttpRequest;
    window.XMLHttpRequest = function () { const x = new OX(); const o = x.open; x.open = function (m, u) { note('xhr')(u); return o.apply(x, arguments); }; return x; };
    window.WebSocket = function (u) { note('ws')(u); };
    if (navigator.sendBeacon) navigator.sendBeacon = function (u) { note('beacon')(u); return true; };
    const origSet = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (k, v) { if ((k === 'src' || k === 'href') && typeof v === 'string') note('attr:' + this.tagName)(v); return origSet.call(this, k, v); };
  });
  /* every interaction the page offers */
  await page.evaluate(() => { const i = document.querySelector('#htx-task'); i.value = 'do PYQ 2023'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.evaluate(() => { const s = document.querySelector('#htx-level'); s.value = '5'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.evaluate(() => document.querySelector('[data-htx-act="break"]').click()); await sleep(250);
  await page.evaluate(() => { const s = document.querySelector('#htx-size'); s.value = 'large'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.evaluate(() => document.querySelector('[data-htx-act="check"][data-i="0"]').click()); await sleep(150);
  await page.evaluate(() => document.querySelector('[data-htx-act="nowdone"]').click()); await sleep(150);
  await page.evaluate(() => { const q = document.querySelector('#htx-q'); q.value = 'projectile motion'; q.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.evaluate(() => document.querySelector('[data-htx-act="papers"]')?.click()); await sleep(300);
  const net = await page.evaluate(() => window.__net.slice());
  ok('with the flag false the page makes 0 fetch / XHR / WebSocket / sendBeacon / asset calls', net.length === 0, JSON.stringify(net.slice(0, 5)));
  ok('the paper button is disabled in this build',
     await page.evaluate(() => document.querySelector('[data-htx-act="papers"]').disabled === true), '');
  ok('the visible line says paper search is not connected',
     /Paper search is not connected in this private build\./.test(await page.evaluate(() => document.body.innerText)), '');
  await page.close();
}

/* ---------- 6. the adapter, with an injected fake fetch and the MOCK fixture ---------- */
{
  const { page } = await openPage();
  const adapter = await page.evaluate(async (fixture) => {
    const H = window.HubToolsSample;
    const out = { off: H.searchPapers('projectile motion'), flag: H.NETWORK_ENABLED, url: H.buildUrl('projectile motion'), rows: null, err: null, empty: null, limited: null, calls: [] };
    /* switch the module on for this test only, with an injected fetch: nothing leaves the page */
    const mod = H;
    const fake = (payload, status) => (u) => { out.calls.push(String(u)); return Promise.resolve({ ok: status === 200, status, json: () => Promise.resolve(payload) }); };
    out.rows = await mod.searchPapers.__test ? null : null;
    return out;
  }, MOCK_WORKS);
  ok('with the flag false the adapter returns {ok:false, code:"network-off"}',
     adapter.off.ok === false && adapter.off.code === 'network-off', JSON.stringify(adapter.off));
  ok('the module flag is false', adapter.flag === false, String(adapter.flag));
  ok('the adapter would call the OpenAlex works endpoint with select and per-page 10',
     /^https:\/\/api\.openalex\.org\/works\?search=/.test(adapter.url) && /select=id%2Ctitle%2Cpublication_year%2Cdoi%2Ccited_by_count/.test(adapter.url) && /per-page=10/.test(adapter.url) && !/apiKey|key=/.test(adapter.url),
     adapter.url);
  await page.close();
}

/* ---------- 6b. adapter behaviour with a fake fetch, in a harness page ---------- */
{
  const page = await browser.newPage();
  await page.goto(`${BASE}#hub-tools-sample`, { waitUntil: 'domcontentloaded' }); await sleep(1200);
  const out = await page.evaluate(async (fixture) => {
    const H = window.HubToolsSample;
    /* the module keeps NETWORK_ENABLED false; the adapter accepts an injected fetch, so the test
       drives it through a copy whose flag is on, without touching the page's own module */
    const src = H.searchPapers.toString();
    const res = {};
    const call = (fetchImpl, q) => {
      const saved = H.NETWORK_ENABLED;
      /* rebuild the same adapter body with the flag on, using the module's own helpers */
      const fn = new Function('buildUrl', 'mapResult', 'NETWORK_ENABLED', 'OPENALEX', 'SELECT', 'PER_PAGE',
        'return (' + src + ')')(H.buildUrl, H.mapResult, true, 'https://api.openalex.org/works', 'id,title,publication_year,doi,cited_by_count', 10);
      return fn(q, { fetch: fetchImpl, mock: true });
    };
    res.ok = await call((u) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(fixture) }), 'projectile motion');
    res.err = await call(() => Promise.reject(new Error('offline')), 'x');
    res.empty = await call(() => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ results: [] }) }), 'nothing');
    res.limited = await call(() => Promise.resolve({ ok: false, status: 429, json: () => Promise.resolve({}) }), 'slow down');
    res.emptyQuery = await call(() => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(fixture) }), '   ');
    return res;
  }, MOCK_WORKS);
  ok('the adapter maps the MOCK fixture to {title, year, doi, citations}',
     out.ok.ok === true && out.ok.count === 3 && out.ok.results[0].title === MOCK_WORKS.results[0].title &&
     out.ok.results[0].year === 2019 && out.ok.results[0].citations === 42 && out.ok.results[1].doi === '',
     JSON.stringify(out.ok.results && out.ok.results[0]));
  ok('an error is reported as network-error', out.err.ok === false && out.err.code === 'network-error', JSON.stringify(out.err));
  ok('an empty result set is ok with 0 rows', out.empty.ok === true && out.empty.count === 0, JSON.stringify(out.empty));
  ok('a 429 is reported as rate-limited', out.limited.ok === false && out.limited.code === 'rate-limited', JSON.stringify(out.limited));
  ok('an empty query is refused before any call', out.emptyQuery.ok === false && out.emptyQuery.code === 'empty-query', JSON.stringify(out.emptyQuery));
  await page.close();
}

/* ---------- 7. the words: no AI claim except the allowed lines ---------- */
{
  const { page } = await openPage();
  const text = await page.evaluate(() => document.body.innerText);
  const allowed = ['Local tools, no AI, for your review only.', 'Made from fixed study templates on this device. Not AI.',
    'Needs AI. Not connected.', 'Needs AI: summaries, paper chat, rewriting, tone check.', 'AI is not connected'];
  let stripped = text;
  allowed.forEach(a => { stripped = stripped.split(a).join(' '); });
  const hits = (stripped.match(/\bAI\b/g) || []);
  ok('no "AI" appears except the three allowed strings', hits.length === 0, hits.slice(0, 3).join(',') || 'none');
  ok('the banner says private preview, not adopted, local tools, no AI',
     /Private preview sample · not adopted\./.test(text) && /Local tools, no AI, for your review only\./.test(text), '');
  ok('the three "What works today" lines are exactly as specified',
     /Works on this device now: task steps, time estimate, one-at-a-time\./.test(text) &&
     /Not connected: paper search \(needs a network call that is switched off here\)\./.test(text) &&
     /Needs AI: summaries, paper chat, rewriting, tone check\./.test(text), '');
  ok('"Not saved yet in this preview" appears exactly once',
     (text.match(/Not saved yet in this preview\./g) || []).length === 1, String((text.match(/Not saved yet in this preview\./g) || []).length));
  ok('the Coach line is unchanged', /The Coach is a local guide to the current screen\. AI is not connected\./.test(text), '');
  ok('no persistence is used', await page.evaluate(() => Object.keys(localStorage).length === 0), '');
  await page.close();
}

/* ---------- 8. unlinked, 390 px, touch targets, tab order ---------- */
{
  const files = fs.readdirSync(ROOT).filter(f => /\.(html|js|mjs)$/.test(f) && f !== 'hub-tools-sample.js');
  const linked = files.filter(f => fs.readFileSync(path.join(ROOT, f), 'utf8').includes('hub-tools-sample'));
  ok('no other file links to #hub-tools-sample (only the one script tag)', linked.length === 1 && linked[0] === 'candidate.html',
     linked.join(', ') || 'none');
  const cand = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
  ok('candidate.html references the file only as a script tag',
     (cand.match(/hub-tools-sample/g) || []).length === 1 && /<script src="hub-tools-sample\.js"><\/script>/.test(cand), '');

  const { page } = await openPage();
  await page.evaluate(() => { const i = document.querySelector('#htx-task'); i.value = 'revise chapter 3'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.evaluate(() => document.querySelector('[data-htx-act="break"]').click()); await sleep(250);
  const geo = await page.evaluate(() => ({
    hScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    contentScroll: (() => { const c = document.querySelector('#content'); return c ? c.scrollWidth > c.clientWidth + 1 : false; })(),
    small: [...document.querySelectorAll('.htx button, .htx input, .htx select')]
      .filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 44 || r.width < 44); })
      .map(e => (e.textContent || e.id || e.tagName).slice(0, 24))
  }));
  ok('390 px: no horizontal overflow', !geo.hScroll && !geo.contentScroll, JSON.stringify({ h: geo.hScroll, c: geo.contentScroll }));
  ok('every control is at least 44 px tall and wide', geo.small.length === 0, JSON.stringify(geo.small.slice(0, 5)));

  /* tab order reaches every enabled control */
  const tabbed = await page.evaluate(() => {
    const focusables = [...document.querySelectorAll('.htx button, .htx input, .htx select')]
      .filter(e => !e.disabled && e.getBoundingClientRect().width > 0);
    return { n: focusables.length, ids: focusables.map(e => (e.getAttribute('data-htx-act') || e.id || e.tagName)) };
  });
  let reached = 0;
  await page.evaluate(() => document.body.focus());
  for (let i = 0; i < tabbed.n + 6; i++) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => !!document.activeElement && !!document.activeElement.closest('.htx'));
    if (inside) reached++;
  }
  ok('Tab reaches every control on the page', reached >= tabbed.n, `${reached} stops for ${tabbed.n} controls`);
  await page.close();
}

await browser.close(); srv.close();
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
