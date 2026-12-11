/* Batch 599 — Gemini as provider #2: request shape, separate slots, labels, cleanup */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/g9';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const Q = { q: 'A body moves 100 m in 20 s. Average speed?', options: ['5 m/s', '20 m/s', '2 m/s', '50 m/s'], answer: 0, hint1: 'h', hint2: 'h', solution: '100/20 = 5 m/s' };

/* ---- static proofs ---- */
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const csp = (html.match(/Content-Security-Policy" content="([^"]+)"/) || [])[1] || '';
const dir = n => (csp.split(';').map(s => s.trim()).find(s => s.startsWith(n + ' ')) || '');
check(dir('connect-src') === 'connect-src https://api.groq.com https://generativelanguage.googleapis.com https://openrouter.ai https://*.workers.dev',
  `connect-src holds the AI hosts (${dir('connect-src')}) — Cloudflare added in 601`);
check(dir('default-src') === "default-src 'none'" && dir('img-src') === "img-src 'self' data: blob:" && dir('form-action') === "form-action 'none'",
  'the other CSP directives are unchanged');
check(!fs.existsSync(path.join(ROOT, 'ai-coach.js')), 'the stale ai-coach.js is gone from the package');
check(!/ai-coach\.js/.test(html), 'candidate.html does not reference ai-coach.js');
check(/gemini-3\.5-flash-lite/.test(html), 'the default Gemini model is gemini-3.5-flash-lite');
check(!/gemini-2\.[05]|gemini-2\.0/.test(html), 'no deprecated 2.5 / 2.0 Gemini model name appears');
check(/x-goog-api-key/.test(html), 'the Gemini request uses the x-goog-api-key header');

globalThis.__sc = 'ok';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b599-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
const seen = [];
await p.setRequestInterception(true);
p.on('request', r => {
  const u = r.url();
  if (u.startsWith('http://127.0.0.1') || u.startsWith('data:')) return r.continue();
  if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: CORS, body: '' });
  seen.push({ url: u, method: r.method(), headers: r.headers(), body: r.postData() });
  const isGem = u.includes('generativelanguage.googleapis.com');
  if (globalThis.__sc === '429') return r.respond({ status: 429, contentType: 'application/json', headers: CORS, body: '{}' });
  if (u.endsWith('/models')) {
    return r.respond({ status: 200, contentType: 'application/json', headers: CORS,
      body: isGem ? JSON.stringify({ models: [{ name: 'models/gemini-3.5-flash-lite' }] }) : JSON.stringify({ data: [{ id: 'openai/gpt-oss-120b' }] }) });
  }
  if (isGem) return r.respond({ status: 200, contentType: 'application/json', headers: CORS,
    body: JSON.stringify({ candidates: [{ content: { parts: [{ text: '```json\n' + JSON.stringify({ questions: [Q] }) + '\n```' }] } }] }) });
  return r.respond({ status: 200, contentType: 'application/json', headers: CORS,
    body: JSON.stringify({ choices: [{ message: { content: JSON.stringify({ questions: [Q] }) } }] }) });
});
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3200));

/* ---- the dropdown ---- */
const provs = await p.evaluate(() => [...document.querySelectorAll('#ai-provider option')].map(o => o.textContent));
check(provs[0] === 'Groq (free)' && provs[1] === 'Gemini (free)', `Gemini is provider #2 (${provs.join(', ')})`);

/* ---- separate slots ---- */
await p.evaluate(() => { document.getElementById('ai-key').value = 'GROQKEY'; document.querySelector('[data-ai-save]').click(); });
await new Promise(r => setTimeout(r, 300));
await p.select('#ai-provider', 'gemini');
await new Promise(r => setTimeout(r, 500));
await p.evaluate(() => { document.querySelector('[data-ai-save]').click(); });
await new Promise(r => setTimeout(r, 300));
const slotState = await p.evaluate(() => ({ groq: window.__aiCoach.slots().groq.key, gem: window.__aiCoach.slots().gemini.key }));
check(slotState.groq === 'GROQKEY' && slotState.gem === '', `switching provider does not copy a key across slots (groq=${slotState.groq}, gemini=${slotState.gem})`);
check(await p.evaluate(() => document.getElementById('ai-model').value === 'gemini-3.5-flash-lite'), 'the model field follows the active provider');
await p.evaluate(() => { document.getElementById('ai-key').value = 'GEMKEY'; document.querySelector('[data-ai-save]').click(); });
await new Promise(r => setTimeout(r, 300));
const both = await p.evaluate(() => window.__aiCoach.slots());
check(both.groq.key === 'GROQKEY' && both.gemini.key === 'GEMKEY', 'each provider keeps its own saved key');

/* ---- test connection + generate through the Gemini adapter ---- */
await p.evaluate(async () => { await window.__aiCoach.testConnection(); });
await new Promise(r => setTimeout(r, 700));
check(/^Gemini connected · model /.test(await p.evaluate(() => window.__aiCoach.statusText())), `Gemini reports connected with its model (${await p.evaluate(() => window.__aiCoach.statusText())})`);

const gen = await p.evaluate(async () => {
  const r = await window.__aiCoach.generate('average speed', 'Average speed', 5);
  const ids = window.__aiCoach.installGenerated(r.good, 'Average speed');
  return { ok: r.ok, n: (r.good || []).length, title: window.__aiGen.pack.title, ids, resolved: !!question(ids[0]) };
});
check(gen.ok && gen.n === 1, `a fenced Gemini reply parses through the existing pipeline (${gen.n} valid)`);
check(/AI-generated by Gemini · unverified - not reviewed/.test(gen.title), `the set label names Gemini (${gen.title})`);
check(gen.resolved, 'the generated ids resolve through question()');

const req = seen.filter(x => x.url.includes('generateContent')).pop() || {};
check(/^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-3\.5-flash-lite:generateContent$/.test(req.url || ''),
  `the request goes to the documented endpoint (${(req.url || '').slice(0, 90)})`);
check(!/GEMKEY/.test(req.url || ''), 'the key never appears in the URL');
check(req.headers && req.headers['x-goog-api-key'] === 'GEMKEY', 'the key travels in the x-goog-api-key header');
check(!(req.headers && req.headers.authorization), 'no Bearer header is sent to Gemini');
const body = JSON.parse(req.body || '{}');
check(Array.isArray(body.contents) && body.contents[0].parts[0].text.length > 40, 'the body carries contents[0].parts[0].text');
check(body.generationConfig && body.generationConfig.responseMimeType === 'application/json', 'the body asks for a JSON mime type');

/* ---- Groq keeps its own label and transport ---- */
await p.select('#ai-provider', 'groq');
await new Promise(r => setTimeout(r, 500));
await p.evaluate(() => { document.querySelector('[data-ai-save]').click(); });
await new Promise(r => setTimeout(r, 300));
await p.evaluate(async () => { await window.__aiCoach.testConnection(); });
await new Promise(r => setTimeout(r, 700));
const gq = await p.evaluate(async () => {
  const r = await window.__aiCoach.generate('average speed', 'Average speed', 5);
  const ids = window.__aiCoach.installGenerated(r.good, 'Average speed');
  return { title: window.__aiGen.pack.title };
});
check(/AI-generated by Groq/.test(gq.title), `a Groq set keeps the Groq label (${gq.title})`);
const greq = seen.filter(x => x.url.includes('chat/completions')).pop() || {};
check(greq.headers && /^Bearer GROQKEY$/.test(greq.headers.authorization || ''), 'Groq still uses its Bearer key');

/* ---- 429 through the Coach re-enables the button with the honest line ---- */
globalThis.__sc = '429';
await p.evaluate(() => { document.querySelector('#coach-mode').value = 'fresh'; document.querySelector('#coach-topic-input').value = 'average speed'; document.querySelector('[data-coach-ask]').click(); });
await new Promise(r => setTimeout(r, 1600));
const f = await p.evaluate(() => ({ text: (document.querySelector('#coach-topic-result') || {}).innerText || '', btn: !document.querySelector('[data-coach-ask]').disabled }));
check(/rate limit/.test(f.text) && /Retained practice is still available/.test(f.text), `a 429 shows the reason and the fallback (${f.text.split('\n')[0].slice(0, 55)})`);
check(f.btn, 'the Find topic button is re-enabled after the failure');
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
