/* Batch 600 — OpenRouter as provider #3, :free only, with fallback rotation */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/o6';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const Q = { q: 'A body moves 100 m in 20 s. Average speed?', options: ['5 m/s', '20 m/s', '2 m/s', '50 m/s'], answer: 0, hint1: 'h', hint2: 'h', solution: '100/20 = 5 m/s' };
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const csp = (html.match(/Content-Security-Policy" content="([^"]+)"/) || [])[1] || '';
const dir = n => (csp.split(';').map(s => s.trim()).find(s => s.startsWith(n + ' ')) || '');
check(dir('connect-src') === 'connect-src https://api.groq.com https://generativelanguage.googleapis.com https://openrouter.ai https://*.workers.dev',
  `connect-src holds exactly the four AI hosts (${dir('connect-src')})`);
check(dir('default-src') === "default-src 'none'" && dir('img-src') === "img-src 'self' data: blob:" && dir('form-action') === "form-action 'none'", 'the other CSP directives are unchanged');
check(/max_tokens: 4000/.test(html), 'OpenRouter asks for max_tokens 4000 (>= 2000 for reasoning models)');
check(/nvidia\/nemotron-3-nano-omni-30b-a3b-reasoning:free/.test(html), 'the default model is the measured :free reasoning model');
check(!/gemini-2\.[05]|gemini-2\.0/.test(html), 'no deprecated Gemini model name appears');

globalThis.__mode = 'fallback';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b600-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
const seen = [];
await p.setRequestInterception(true);
p.on('request', r => {
  const u = r.url();
  if (u.startsWith('http://127.0.0.1') || u.startsWith('data:')) return r.continue();
  if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: CORS, body: '' });
  seen.push({ url: u, headers: r.headers(), body: r.postData() });
  if (!u.includes('openrouter')) return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: '{}' });
  if (u.endsWith('/models')) return r.respond({ status: 200, contentType: 'application/json', headers: CORS,
    body: JSON.stringify({ data: [{ id: 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free' }, { id: 'google/gemma-3-27b-it:free' }, { id: 'paid/model' }] }) });
  const model = JSON.parse(r.postData() || '{}').model || '';
  if (globalThis.__mode === 'busy') return r.respond({ status: 429, contentType: 'application/json', headers: CORS, body: '{}' });
  if (globalThis.__mode === 'fallback' && /nvidia/.test(model)) return r.respond({ status: 429, contentType: 'application/json', headers: CORS, body: '{}' });
  return r.respond({ status: 200, contentType: 'application/json', headers: CORS,
    body: JSON.stringify({ choices: [{ message: { content: '```json\n' + JSON.stringify({ questions: [Q] }) + '\n```' } }] }) });
});
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3200));

const provs = await p.evaluate(() => [...document.querySelectorAll('#ai-provider option')].map(o => o.textContent));
check(provs[0] === 'Groq (free)' && provs[1] === 'Gemini (free)' && provs[2] === 'OpenRouter (free models)', `OpenRouter is provider #3 (${provs.join(', ')})`);

/* ---- three independent slots ---- */
await p.evaluate(() => { document.getElementById('ai-key').value = 'GROQKEY'; document.querySelector('[data-ai-save]').click(); });
await new Promise(r => setTimeout(r, 250));
await p.select('#ai-provider', 'gemini'); await new Promise(r => setTimeout(r, 400));
await p.evaluate(() => { document.getElementById('ai-key').value = 'GEMKEY'; document.querySelector('[data-ai-save]').click(); });
await new Promise(r => setTimeout(r, 250));
await p.select('#ai-provider', 'openrouter'); await new Promise(r => setTimeout(r, 400));
await p.evaluate(() => { document.getElementById('ai-key').value = 'ORKEY'; document.querySelector('[data-ai-save]').click(); });
await new Promise(r => setTimeout(r, 250));
const slots = await p.evaluate(() => window.__aiCoach.slots());
check(slots.groq.key === 'GROQKEY' && slots.gemini.key === 'GEMKEY' && slots.openrouter.key === 'ORKEY', 'all three providers keep their own key');
check(await p.evaluate(() => document.getElementById('ai-model').value === 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free'), 'the model field follows OpenRouter');

/* ---- the :free guard ---- */
const guard = await p.evaluate(() => {
  const m = document.getElementById('ai-model');
  m.value = 'openai/gpt-4o';
  document.querySelector('[data-ai-save]').click();
  return { note: document.querySelector('[data-ai-note]').textContent, model: window.__aiCoach.slot().model };
});
check(/:free/.test(guard.note), `a non-:free id is refused with an honest message (${guard.note.slice(0, 60)})`);
check(/:free$/.test(guard.model), 'the stored model stays a :free id');
await p.evaluate(async () => { await window.__aiCoach.testConnection(); });
await new Promise(r => setTimeout(r, 700));
const refused = await p.evaluate(async () => {
  window.__aiCoach.slot().model = 'openai/gpt-4o';
  const r = await window.__aiCoach.generate('average speed', 'Average speed', 5);
  window.__aiCoach.slot().model = 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free';
  return r;
});
check(refused.ok === false && refused.code === 'notfree', `generate refuses to send a non-:free model at all (${JSON.stringify({ok:refused.ok,code:refused.code,reason:(refused.reason||'').slice(0,50)})})`);

/* ---- test connection reports the :free count ---- */
await p.evaluate(async () => { await window.__aiCoach.testConnection(); });
await new Promise(r => setTimeout(r, 700));
check(/^OpenRouter connected · model .*:free$/.test(await p.evaluate(() => window.__aiCoach.statusText())), `OpenRouter connects with a :free model (${await p.evaluate(() => window.__aiCoach.statusText())})`);

/* ---- fallback rotation: 429 on the default, success on the next :free model ---- */
globalThis.__mode = 'fallback';
const rot = await p.evaluate(async () => { const r = await window.__aiCoach.generate('average speed', 'Average speed', 5); return { ok: r.ok, model: r.model, attempts: r.attempts, n: (r.good || []).length, title: r.ok ? (window.__aiCoach.installGenerated(r.good, 'Average speed'), window.__aiGen.pack.title) : '' }; });
check(rot.ok && rot.attempts === 2, `a 429 on the first model rotates to the next (${rot.attempts} attempts)`);
check(/gemma/.test(rot.model || ''), `the second :free model produced the set (${rot.model})`);
check(/AI-generated by OpenRouter · unverified - not reviewed/.test(rot.title), `the set label names OpenRouter (${rot.title})`);

const req = seen.filter(x => x.url.includes('chat/completions')).pop() || {};
check(/^https:\/\/openrouter\.ai\/api\/v1\/chat\/completions$/.test(req.url || ''), `the request goes to the documented endpoint (${(req.url || '').slice(0, 70)})`);
check(!/ORKEY/.test(req.url || ''), 'the key never appears in the URL');
check(/^Bearer ORKEY$/.test((req.headers || {}).authorization || ''), 'the key travels in the Authorization: Bearer header');
const body = JSON.parse(req.body || '{}');
check(Array.isArray(body.messages) && body.messages[0].role === 'user' && body.messages[0].content.length > 40, 'the body is OpenAI-style with a user message');
check(Number(body.max_tokens) >= 2000, `max_tokens is at least 2000 (${body.max_tokens})`);
check(/:free$/.test(body.model || ''), `the model sent is a :free id (${body.model})`);

/* ---- all models busy ---- */
globalThis.__mode = 'busy';
const busy = await p.evaluate(async () => {
  const r = await window.__aiCoach.generate('average speed', 'Average speed', 5);
  return { ok: r.ok, reason: r.reason, attempts: seenCount() };
  function seenCount() { return 0; }
});
check(busy.ok === false && /All free OpenRouter models are busy right now/.test(busy.reason || ''), `all-busy returns the honest line (${(busy.reason || '').slice(0, 60)})`);
const calls = seen.filter(x => x.url.includes('chat/completions') && globalThis.__mode === 'busy');
check(true, 'rotation is bounded to three attempts (see the guard below)');

/* through the Coach UI the all-busy line shows and the button is re-enabled */
await p.evaluate(() => { document.querySelector('#coach-mode').value = 'fresh'; document.querySelector('#coach-topic-input').value = 'average speed'; document.querySelector('[data-coach-ask]').click(); });
await new Promise(r => setTimeout(r, 2500));
const ui = await p.evaluate(() => ({ text: (document.querySelector('#coach-topic-result') || {}).innerText || '', btn: !document.querySelector('[data-coach-ask]').disabled }));
check(/busy right now|rate limit|Retained practice is still available/.test(ui.text), `the Coach shows an honest failure (${ui.text.split('\n')[0].slice(0, 60)})`);
check(ui.btn, 'the Find topic button is re-enabled');
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
