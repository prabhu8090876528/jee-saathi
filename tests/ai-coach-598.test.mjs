/* Batch 598 — the Coach's Groq panel, key handling and fresh generation, with a MOCKED fetch.
   No real network is used anywhere in this test. */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/ai';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };

/* ---- static proofs ---- */
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const csp = (html.match(/Content-Security-Policy" content="([^"]+)"/) || [])[1] || '';
const dir = (n) => (csp.split(';').map(s => s.trim()).find(s => s.startsWith(n + ' ')) || '');
/* batch 599 added Gemini as provider #2: the policy must allow exactly the two AI hosts */
check(dir('connect-src') === 'connect-src https://api.groq.com https://generativelanguage.googleapis.com https://openrouter.ai https://*.workers.dev', `connect-src holds exactly the four AI hosts (${dir('connect-src')})`);
const others = ['default-src', 'script-src', 'style-src', 'img-src', 'media-src', 'font-src', 'frame-src', 'base-uri', 'form-action'];
check(others.every(n => dir(n).length > 0), 'every other CSP directive is still present');
check(dir('default-src') === "default-src 'none'" && dir('img-src') === "img-src 'self' data: blob:" && dir('media-src') === "media-src 'self'" && dir('base-uri') === "base-uri 'none'" && dir('form-action') === "form-action 'none'", 'the other directives are unchanged');

/* no key anywhere in the delivered files */
const files = [];
(function walk(d) { fs.readdirSync(d).forEach(f => { const p = path.join(d, f); const st = fs.statSync(p);
  if (st.isDirectory()) { if (f !== 'img' && f !== 'node_modules') walk(p); } else if (/\.(js|mjs|html|json|txt|md)$/.test(f)) files.push(p); }); })(ROOT);
const withKey = files.filter(f => /gsk_[A-Za-z0-9]{20,}/.test(fs.readFileSync(f, 'utf8')));
check(withKey.length === 0, `no delivered file contains a Groq key (${files.length} files scanned)`);

/* the key is excluded from the backup */
check(/never included in a backup/.test(html), 'the backup section says a saved key is never included');
check(/HUB_KEY_EXACT=\['jee-saathi-tools-v1'/.test(html) && !/HUB_KEY_EXACT=\[[^\]]*jee-saathi-ai-v1/.test(html),
  'the AI key is not in the keys the backup collects');

const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b598-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });

/* every request is intercepted: nothing leaves the page */
await p.setRequestInterception(true);
const seen = [];
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
p.on('request', r => {
  const u = r.url();
  if (u.startsWith('http://127.0.0.1') || u.startsWith('data:')) { r.continue(); return; }
  seen.push(u);
  if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: CORS, body: '' });
  const scenario = globalThis.__scenario || 'ok';
  if (scenario === '401') return r.respond({ status: 401, contentType: 'application/json', headers: CORS, body: '{}' });
  if (scenario === '429') return r.respond({ status: 429, contentType: 'application/json', headers: CORS, body: '{}' });
  if (u.endsWith('/models')) return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ data: [{ id: 'openai/gpt-oss-120b' }, { id: 'openai/gpt-oss-20b' }] }) });
  const body = { choices: [{ message: { content: globalThis.__reply || '' } }] };
  return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify(body) });
});
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3000));

/* ---- the panel ---- */
check(await p.evaluate(() => !!document.querySelector('[data-ai-panel]')), 'the connect panel is in the Coach card');
check(await p.evaluate(() => document.querySelector('[data-ai-status]').textContent === 'AI not connected'), 'the status starts as "AI not connected"');
check(await p.evaluate(() => [...document.querySelectorAll('#ai-provider option')][0].textContent === 'Groq (free)'), 'the first provider is Groq (free)');
check(await p.evaluate(() => document.getElementById('ai-model').value === 'openai/gpt-oss-120b'), 'the model defaults to openai/gpt-oss-120b');
check(await p.evaluate(() => [...document.querySelectorAll('#ai-model-list option')].map(o => o.value).join(',') === 'openai/gpt-oss-120b,openai/gpt-oss-20b,qwen/qwen3.8-27b,allam-2-7b'), 'the datalist holds the four chat models');
check(await p.evaluate(() => document.getElementById('ai-key').type === 'password'), 'the key field is a password input');
check(await p.evaluate(() => !/llama-3\.3-70b-versatile/.test(document.documentElement.innerHTML)), 'the Groq llama-3.3-70b-versatile id is referenced nowhere');

/* ---- mode select without a connection ---- */
const before = await p.evaluate(() => ({ fresh: document.querySelector('#coach-mode option[value="fresh"]').disabled,
  label: document.querySelector('#coach-mode option[value="fresh"]').textContent,
  pyq: document.querySelector('#coach-mode option[value="pyq"]').disabled }));
check(before.fresh === true && /unavailable/.test(before.label), `fresh stays unavailable with no key (${before.label})`);
check(before.pyq === true, 'Verified real PYQ stays unavailable');

/* ---- save a key, then a real (mocked) test connection ---- */
globalThis.__scenario = 'ok';
await p.evaluate(() => { document.getElementById('ai-key').value = 'gsk_' + 'x'.repeat(40); document.querySelector('[data-ai-save]').click(); });
await new Promise(r => setTimeout(r, 300));
check(await p.evaluate(() => { var o = JSON.parse(localStorage.getItem('jee-saathi-ai-v1') || '{}'); return !!(o.slots && o.slots.groq && o.slots.groq.key); }), 'Save key stores the key on this device (per-provider slot since 599)');
check(await p.evaluate(() => document.getElementById('ai-key').value === ''), 'the key field is cleared after saving');
await p.evaluate(() => document.querySelector('[data-ai-test]').click());
await new Promise(r => setTimeout(r, 1500));
const after = await p.evaluate(() => ({ status: document.querySelector('[data-ai-status]').textContent,
  fresh: document.querySelector('#coach-mode option[value="fresh"]').disabled,
  label: document.querySelector('#coach-mode option[value="fresh"]').textContent }));
check(/^Groq connected · model /.test(after.status), `a successful test reports the model (${after.status})`);
check(after.fresh === false && /AI · unverified/.test(after.label), `fresh is enabled and relabelled when connected (${after.label})`);
check(seen.every(u => u.startsWith('https://api.groq.com')), `every outbound request went to api.groq.com only (${seen.length})`);

/* ---- error mapping ---- */
globalThis.__scenario = '401';
const r401 = await p.evaluate(async () => { await window.__aiCoach.testConnection(); return window.__aiCoach.statusText(); });
check(/re-check the key/.test(r401), `401 maps to a plain-English key message (${r401})`);
globalThis.__scenario = '429';
const r429 = await p.evaluate(async () => { await window.__aiCoach.testConnection(); return window.__aiCoach.statusText(); });
check(/rate limit/.test(r429), `429 maps to the rate-limit message (${r429})`);
const rNet = await p.evaluate(async () => {
  const orig = window.fetch;
  window.fetch = () => Promise.reject(Object.assign(new Error('x'), { name: 'AbortError' }));
  await window.__aiCoach.testConnection();
  const s = window.__aiCoach.statusText();
  window.fetch = orig;
  return s;
});
check(/did not answer in time/.test(rNet), `a timeout maps to a plain-English message (${rNet})`);

/* ---- generation: parsing, validation, honest counting ---- */
globalThis.__scenario = 'ok';
/* the timeout test above deliberately broke the connection: restore it before generating */
await p.evaluate(async () => { await window.__aiCoach.testConnection(); });
await new Promise(r => setTimeout(r, 600));
const gen = await p.evaluate(async () => {
  const good = { q: 'A body moves 100 m in 20 s. Average speed?', options: ['5 m/s', '20 m/s', '2 m/s', '50 m/s'], answer: 0, hint1: 'speed is distance over time', hint2: 'divide 100 by 20', solution: '100/20 = 5 m/s' };
  const badOpts = { ...good, options: ['5 m/s', '5 m/s', '2 m/s', '50 m/s'] };
  const badAns = { ...good, answer: 7 };
  const noSol = { ...good, solution: '' };
  const fenced = '```json\n' + JSON.stringify({ questions: [good, badOpts, badAns, noSol] }) + '\n```';
  window.__aiCoach.parseLenientTest = fenced;
  return null;
});
const fenced = await p.evaluate(() => window.__aiCoach.parseLenientTest);
globalThis.__reply = fenced;
await p.evaluate(async () => { await window.__aiCoach.testConnection(); });
await new Promise(r => setTimeout(r, 600));
const g = await p.evaluate(async () => {
  const r = await window.__aiCoach.generate('average speed', 'Average speed', 5);
  return { ok: r.ok, good: (r.good || []).length, dropped: r.dropped, requested: r.requested, code: r.code, reason: r.reason, status: window.__aiCoach.statusText() };
});
check(g.ok === true && g.good === 1 && g.dropped === 3, `code fences are stripped and bad items are dropped (${g.good} of ${g.good + g.dropped}; ${JSON.stringify({c:g.code,r:g.reason,s:g.status})})`);
const v = await p.evaluate(() => {
  const val = window.__aiCoach.validate;
  const base = { q: 'q', options: ['a', 'b', 'c', 'd'], answer: 0, hint1: '', hint2: '', solution: 's' };
  return {
    emptyQ: val([{ ...base, q: '  ' }]).good.length,
    threeOpts: val([{ ...base, options: ['a', 'b', 'c'] }]).good.length,
    dupOpts: val([{ ...base, options: ['a', 'a', 'b', 'c'] }]).good.length,
    ansOut: val([{ ...base, answer: 4 }]).good.length,
    ansNeg: val([{ ...base, answer: -1 }]).good.length,
    noSol: val([{ ...base, solution: ' ' }]).good.length,
    ok: val([base]).good.length
  };
});
check(v.emptyQ === 0 && v.threeOpts === 0 && v.dupOpts === 0 && v.ansOut === 0 && v.ansNeg === 0 && v.noSol === 0 && v.ok === 1,
  `validation accepts only well-formed items (${JSON.stringify(v)})`);

/* ---- the generated set feeds the app's own player data path, labelled honestly ---- */
await p.evaluate(async () => { await window.__aiCoach.testConnection(); });
await new Promise(r => setTimeout(r, 600));
globalThis.__reply = JSON.stringify({ questions: [
  { q: 'A body moves 100 m in 20 s. Average speed?', options: ['5 m/s', '20 m/s', '2 m/s', '50 m/s'], answer: 0, hint1: 'speed = distance / time', hint2: 'divide 100 by 20', solution: '100/20 = 5 m/s' },
  { q: 'A car covers 60 m in 6 s. Speed?', options: ['10 m/s', '6 m/s', '60 m/s', '3 m/s'], answer: 0, hint1: 'use v = s/t', hint2: 'divide 60 by 6', solution: '60/6 = 10 m/s' }
] });
const wired = await p.evaluate(async () => {
  const r = await window.__aiCoach.generate('average speed', 'Average speed', 5);
  const ids = window.__aiCoach.installGenerated(r.good, 'Average speed');
  /* the app's own lookup must resolve the generated ids, which is what the player reads */
  const first = question(ids[0]);
  const pack = (window.__aiGen && window.__aiGen.pack) || {};
  return { ids, resolved: !!first, stem: first ? String(first.q[0]).slice(0, 40) : '',
    options: first ? first.q[1].length : 0, title: String(pack.title || ''), n: ids.length };
});
check(wired.n === 2 && wired.resolved, `the generated questions resolve through the app's own question() lookup (${wired.n} ids)`);
check(/AI-generated by Groq · unverified/.test(wired.title), `the generated set carries the unverified label (${wired.title})`);
check(/A body moves 100 m/.test(wired.stem) && wired.options === 4, `the generated item has its stem and 4 options (${wired.stem}, ${wired.options})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
