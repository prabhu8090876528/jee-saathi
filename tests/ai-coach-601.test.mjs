/* Batch 601 — Cloudflare Workers AI as provider #4, through the owner's relay Worker */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/c1';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const Q = { q: 'A body moves 100 m in 20 s. Average speed?', options: ['5 m/s', '20 m/s', '2 m/s', '50 m/s'], answer: 0, hint1: 'h', hint2: 'h', solution: '100/20 = 5 m/s' };
const TOKEN = 'CFTOKEN123', ACCT = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const csp = (html.match(/Content-Security-Policy" content="([^"]+)"/) || [])[1] || '';
const dir = n => (csp.split(';').map(s => s.trim()).find(s => s.startsWith(n + ' ')) || '');
check(dir('connect-src') === 'connect-src https://api.groq.com https://generativelanguage.googleapis.com https://openrouter.ai https://*.workers.dev',
  `connect-src holds exactly the four hosts (${dir('connect-src')})`);
check(dir('default-src') === "default-src 'none'" && dir('img-src') === "img-src 'self' data: blob:" && dir('form-action') === "form-action 'none'", 'the other CSP directives are unchanged');
/* batch 672: on the split build the provider code is in app/NN.js, not in the page */
const splitApp = path.join(ROOT, 'app');
const appSources = fs.existsSync(splitApp)
  ? fs.readdirSync(splitApp).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(splitApp, f), 'utf8')).join('\n')
  : '';
check(/@cf\/meta\/llama-3\.3-70b-instruct-fp8-fast/.test(html + '\n' + appSources), 'the measured default Cloudflare model is present');

globalThis.__mode = 'ok';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b601-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
autoWait(p);
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', goalMin: 60, at: '2026-01-01T00:00:00Z' })); } catch (e) {} });
const seen = [];
await p.setRequestInterception(true);
p.on('request', r => {
  const u = r.url();
  if (u.startsWith('http://127.0.0.1') || u.startsWith('data:')) return r.continue();
  if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: CORS, body: '' });
  seen.push({ url: u, headers: r.headers(), body: r.postData(), method: r.method() });
  if (!u.includes('workers.dev')) return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: '{}' });
  if (u.endsWith('/verify')) {
    if (globalThis.__mode === '401') return r.respond({ status: 401, contentType: 'application/json', headers: CORS, body: '{}' });
    if (globalThis.__mode === 'inactive') return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ result: { status: 'disabled' } }) });
    return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ result: { status: 'active' } }) });
  }
  if (globalThis.__mode === '429') return r.respond({ status: 429, contentType: 'application/json', headers: CORS, body: '{}' });
  return r.respond({ status: 200, contentType: 'application/json', headers: CORS,
    body: JSON.stringify({ choices: [{ message: { content: '```json\n' + JSON.stringify({ questions: [Q] }) + '\n```' } }] }) });
});
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3200));

await p.waitForSelector('#ai-provider', { timeout: 15000 }).catch(() => {});
const provs = await p.evaluate(() => [...document.querySelectorAll('#ai-provider option')].map(o => o.textContent));
check(provs[3] === 'Cloudflare Workers AI (free)' && provs.length === 4, `Cloudflare is provider #4 (${provs.join(', ')})`);

/* ---- the extra fields appear only for Cloudflare ---- */
check(await p.evaluate(() => !document.getElementById('ai-worker')), 'the relay fields are hidden for other providers');
await p.waitForSelector('#ai-provider', { timeout: 15000 }).catch(() => {});
await p.select('#ai-provider', 'cloudflare'); await new Promise(r => setTimeout(r, 600));
const fields = await p.evaluate(() => ({ worker: !!document.getElementById('ai-worker'), acct: !!document.getElementById('ai-account'),
  status: document.querySelector('[data-ai-status]').textContent, helper: /Needs your own free Cloudflare Worker/.test(document.querySelector('[data-ai-panel]').innerText) }));
check(fields.worker && fields.acct, 'the two extra inputs appear for Cloudflare');
check(fields.status === 'Needs relay Worker URL and account ID', `with empty fields the status says so (${fields.status})`);
check(fields.helper, 'the helper line is shown');

/* ---- guards ---- */
const guards = await p.evaluate(() => ({
  http: window.__aiCoach.cfUrlGuard('http://x.workers.dev'),
  other: window.__aiCoach.cfUrlGuard('https://example.com'),
  ok: window.__aiCoach.cfUrlGuard('https://x.workers.dev'),
  acct: window.__aiCoach.cfAccountGuard('abc'),
  acctOk: window.__aiCoach.cfAccountGuard('a1b2c3d4e5f60718293a4b5c6d7e8f90'),
  model: window.__aiCoach.cfModelGuard('gpt-4'),
  modelOk: window.__aiCoach.cfModelGuard('@cf/meta/llama-3.3-70b-instruct-fp8-fast'),
  modelRetired: window.__aiCoach.cfModelGuard('@cf/meta/llama-3.1-8b-instruct')
}));
check(/workers\.dev/.test(guards.http || '') && /workers\.dev/.test(guards.other || '') && guards.http !== null && guards.other !== null, `a non-https or non-.workers.dev URL is refused (${guards.http})`);
check(guards.ok === null, 'a https://….workers.dev URL is accepted');
check(/32 hex/.test(guards.acct) && guards.acctOk === null, 'the account id must be 32 hex characters');
check(/@cf\//.test(guards.model) && guards.modelOk === null, 'only @cf/ models are accepted');
check(guards.modelRetired !== null, `the retired 3.1-8b model is now refused (${String(guards.modelRetired).slice(0, 50)})`);

/* ---- empty relay fields mean nothing is called ---- */
const before = seen.length;
const noCall = await p.evaluate(async () => { const r = await window.__aiCoach.testConnection(); return r; });
check(noCall.ok === false && noCall.code === 'norelay' && seen.length === before, 'with empty relay fields nothing is called');

/* ---- save + verify ---- */
await p.evaluate((tok, acct) => {
  document.getElementById('ai-worker').value = 'https://my-relay.workers.dev';
  document.getElementById('ai-account').value = acct;
  document.getElementById('ai-key').value = tok;
  document.querySelector('[data-ai-save]').click();
}, TOKEN, ACCT);
await new Promise(r => setTimeout(r, 400));
await p.evaluate(async () => { await window.__aiCoach.testConnection(); });
await new Promise(r => setTimeout(r, 700));
check(/^Cloudflare connected · model @cf\//.test(await p.evaluate(() => window.__aiCoach.statusText())), `verify reports connected (${await p.evaluate(() => window.__aiCoach.statusText())})`);
const vReq = seen.filter(x => x.url.endsWith('/verify')).pop() || {};
check(vReq.method === 'GET' && /^Bearer CFTOKEN123$/.test((vReq.headers || {}).authorization || ''), 'verify uses GET with the Bearer token');

/* ---- failure paths ---- */
globalThis.__mode = '401';
const r401 = await p.evaluate(async () => { await window.__aiCoach.testConnection(); return window.__aiCoach.statusText(); });
check(/re-check the key/.test(r401), `401 maps to a plain-English message (${r401})`);
globalThis.__mode = 'inactive';
const rin = await p.evaluate(async () => { await window.__aiCoach.testConnection(); return window.__aiCoach.statusText(); });
check(/not active/.test(rin), `a non-active token is refused (${rin})`);
globalThis.__mode = 'ok';
await p.evaluate(async () => { await window.__aiCoach.testConnection(); });
await new Promise(r => setTimeout(r, 700));

/* ---- generate through the relay ---- */
const gen = await p.evaluate(async () => {
  const r = await window.__aiCoach.generate('average speed', 'Average speed', 5);
  window.__aiCoach.installGenerated(r.good || [], 'Average speed');
  return { ok: r.ok, n: (r.good || []).length, title: window.__aiGen.pack.title };
});
check(gen.ok && gen.n === 1, `a fenced relay reply parses through the existing pipeline (${gen.n})`);
check(/AI-generated by Cloudflare · unverified - not reviewed/.test(gen.title), `the label names Cloudflare (${gen.title})`);
const cReq = seen.filter(x => x.url.endsWith('/chat')).pop() || {};
check(/^https:\/\/my-relay\.workers\.dev\/chat$/.test(cReq.url || ''), `the request goes to the relay's /chat (${(cReq.url || '').slice(0, 60)})`);
check(!/CFTOKEN123/.test(cReq.url || '') && !new RegExp(ACCT).test(cReq.url || ''), 'neither the token nor the account id appears in the URL');
check(!String(cReq.body || '').includes('CFTOKEN123') && !String(cReq.body || '').includes(ACCT), 'neither the token nor the account id appears in the body');
check(/^Bearer CFTOKEN123$/.test((cReq.headers || {}).authorization || '') && (cReq.headers || {})['x-account-id'] === ACCT, 'the token and account id travel in the headers');
const body = JSON.parse(cReq.body || '{}');
check(/^@cf\//.test(body.model || '') && Array.isArray(body.messages) && body.messages[0].role === 'user' && Number(body.max_tokens) >= 2000,
  `the body is the documented shape (${body.model}, max ${body.max_tokens})`);

/* ---- 429 through the Coach ---- */
globalThis.__mode = '429';
await p.evaluate(() => { document.querySelector('#coach-mode').value = 'fresh'; document.querySelector('#coach-topic-input').value = 'average speed'; document.querySelector('[data-coach-ask]').click(); });
await new Promise(r => setTimeout(r, 1800));
const ui = await p.evaluate(() => ({ text: (document.querySelector('#coach-topic-result') || {}).innerText || '', btn: !document.querySelector('[data-coach-ask]').disabled }));
check(/rate limit|Retained practice is still available/.test(ui.text), `a 429 shows the honest reason (${ui.text.split('\n')[0].slice(0, 55)})`);
check(ui.btn, 'the Find topic button is re-enabled');
globalThis.__mode = 'ok';

/* ---- four independent slots + the relay fields are not in the backup ---- */
const slots = await p.evaluate(() => { const s = window.__aiCoach.slots(); return Object.keys(s).map(k => k + ':' + (s[k].key || '-')); });
check(slots.length === 4, `all four providers keep their own slot (${slots.join(', ')})`);
/* batch 676: on the split build this code lives in app/NN.js, not in the page, so scan both. Same assertion. */
const allSources = html + '\n' + (fs.existsSync(path.join(ROOT, 'app'))
  ? fs.readdirSync(path.join(ROOT, 'app')).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(ROOT, 'app', f), 'utf8')).join('\n')
  : '');
check(/HUB_KEY_EXACT=\['jee-saathi-tools-v1'/.test(allSources) && !/HUB_KEY_EXACT=\[[^\]]*jee-saathi-ai-v1/.test(allSources), 'the AI state (keys, account id, relay URL) stays out of the backup');
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
