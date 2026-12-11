/* Batch 598b — the Coach's Fresh mode runs end to end, with every fetch mocked */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/b8';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const REPLY = JSON.stringify({ questions: [
  { q: 'A body moves 100 m in 20 s. Average speed?', options: ['5 m/s', '20 m/s', '2 m/s', '50 m/s'], answer: 0, hint1: 'speed = distance/time', hint2: 'divide 100 by 20', solution: '100/20 = 5 m/s' },
  { q: 'A car covers 60 m in 6 s. Speed?', options: ['10 m/s', '6 m/s', '60 m/s', '3 m/s'], answer: 0, hint1: 'v = s/t', hint2: 'divide 60 by 6', solution: '60/6 = 10 m/s' }
] });
globalThis.__scenario = 'ok';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b598b-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
await p.setRequestInterception(true);
p.on('request', r => {
  const u = r.url();
  if (u.startsWith('http://127.0.0.1') || u.startsWith('data:')) return r.continue();
  if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: CORS, body: '' });
  if (globalThis.__scenario === '401') return r.respond({ status: 401, contentType: 'application/json', headers: CORS, body: '{}' });
  if (globalThis.__scenario === '429') return r.respond({ status: 429, contentType: 'application/json', headers: CORS, body: '{}' });
  if (u.endsWith('/models')) return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ data: [{ id: 'openai/gpt-oss-120b' }] }) });
  return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ choices: [{ message: { content: globalThis.__reply || REPLY } }] }) });
});
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3200));

/* ---- the resolver rules, exercised through the Coach UI ---- */
await p.evaluate(() => { document.querySelector('#coach-mode').value = 'pyq'; document.querySelector('#coach-topic-input').value = 'average speed'; document.querySelector('[data-coach-ask]').click(); });
await new Promise(r => setTimeout(r, 500));
const pyqMsg = await p.evaluate(() => (document.querySelector('#coach-topic-result') || {}).innerText || '');
check(/unavailable/.test(pyqMsg), `mode=pyq is refused with the honest reason (${pyqMsg.trim().slice(0, 60)})`);
await p.evaluate(() => { document.querySelector('#coach-mode').value = 'retained'; document.querySelector('#coach-topic-input').value = 'average speed'; document.querySelector('[data-coach-ask]').click(); });
await new Promise(r => setTimeout(r, 700));
const retMsg = await p.evaluate(() => (document.querySelector('#coach-topic-result') || {}).innerText || '');
check(/Resolved:/.test(retMsg), `retained practice still resolves (${retMsg.trim().slice(0, 50)})`);

/* ---- not connected: the ask button refuses without generating ---- */
await p.evaluate(() => { document.querySelector('#coach-mode').value = 'fresh'; document.querySelector('#coach-topic-input').value = 'average speed'; document.querySelector('[data-coach-ask]').click(); });
await new Promise(r => setTimeout(r, 600));
const noConn = await p.evaluate(() => (document.querySelector('#coach-topic-result') || {}).innerText || '');
check(/Connect Groq below first/.test(noConn), `with no key the Coach says to connect first (${noConn.trim().slice(0, 50)})`);

/* ---- connect through the panel ---- */
await p.evaluate(() => { document.getElementById('ai-key').value = 'gsk_test_only'; document.querySelector('[data-ai-save]').click(); });
await new Promise(r => setTimeout(r, 300));
await p.evaluate(async () => { await window.__aiCoach.testConnection(); });
await new Promise(r => setTimeout(r, 700));
check(/^Groq connected/.test(await p.evaluate(() => window.__aiCoach.statusText())), 'the panel reaches the connected state against a mocked 200');


/* ---- the ask button really generates ---- */
await p.evaluate(() => { document.querySelector('#coach-mode').value = 'fresh'; document.querySelector('#coach-topic-input').value = 'average speed'; document.querySelector('#coach-count').value = '5'; document.querySelector('[data-coach-ask]').click(); });
await new Promise(r => setTimeout(r, 1800));
const out = await p.evaluate(() => ({
  text: (document.querySelector('#coach-topic-result') || {}).innerText || '',
  start: !!document.querySelector('[data-coach-aistart]'),
  installed: (function () { try { return window.__aiGen.pack.questions.length; } catch (e) { return -1; } })(),
  resolves: (function () { try { return !!question('aigen-0'); } catch (e) { return false; } })(),
  btn: !document.querySelector('[data-coach-ask]').disabled
}));
check(/2 of 2 generated questions passed checks · AI-generated by Groq · unverified - not reviewed/.test(out.text), `the honest count and label are shown (${out.text.split('\n')[0]})`);
check(out.start, 'a start button is offered');
check(out.installed === 2 && out.resolves, `the generated set installs and resolves through question() (${out.installed})`);
check(out.btn, 'the ask button is re-enabled after the call settles');

/* ---- the start button drives the app's own start path ---- */
await p.evaluate(() => document.querySelector('[data-coach-aistart]').click());
await new Promise(r => setTimeout(r, 1600));
const player = await p.evaluate(() => ({ hash: location.hash, shell: !!document.querySelector('.quiz-shell'),
  body: (document.querySelector('#content') || {}).innerText || '' }));
const rendered = /Average speed|A body moves 100 m/.test(player.body) && player.shell;
check(rendered, `a generated question renders in the session player (hash=${player.hash}, shell=${player.shell})`);

/* ---- failure paths ---- */
globalThis.__scenario = '429';
/* the player is open from the step above: go back to Practice so the Coach card is on screen */
await p.evaluate(() => { location.hash = '#practice'; });
await new Promise(r => setTimeout(r, 1400));
await p.evaluate(() => { document.querySelector('#coach-mode').value = 'fresh'; document.querySelector('#coach-topic-input').value = 'average speed'; document.querySelector('[data-coach-ask]').click(); });
await new Promise(r => setTimeout(r, 1500));
const f429 = await p.evaluate(() => ({ text: (document.querySelector('#coach-topic-result') || {}).innerText || '', btn: !document.querySelector('[data-coach-ask]').disabled }));
check(/rate limit|Retained practice is still available/.test(f429.text), `a 429 shows a plain-English reason (${f429.text.split('\n')[0].slice(0, 70)})`);
check(f429.btn, 'the ask button is re-enabled after a failure');
globalThis.__scenario = 'ok';
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
