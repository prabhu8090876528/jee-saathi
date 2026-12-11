/* Batch 598c — the generated-set start button is routed, and the chapter gate no longer
   refuses a session-generated pack. Every fetch is mocked. */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/c8';
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };

/* ---- static: the selector carries the new hook ---- */
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
check(/\[data-coach-ask\],\[data-coach-choice\],\[data-coach-aistart\]/.test(html), 'the pilot click selector includes [data-coach-aistart]');
check(/generated: true/.test(html), 'the generated pack is marked generated: true');
check(/if \(window\.__aiGen && window\.__aiGen\.byId\[qid\]\) continue;/.test(html), 'a session-generated id skips the pack and chapter lookups (598d registry design)');
check(/\/\^\[a-z\]\[a-z0-9-\]\*\-\\d\+\$\/\.test\(id\)/.test(html), 'the id-format regex is still enforced for every id');

const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b598c-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
await p.setRequestInterception(true);
p.on('request', r => { const u = r.url();
  if (u.startsWith('http://127.0.0.1') || u.startsWith('data:')) return r.continue();
  if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: CORS, body: '' });
  if (u.endsWith('/models')) return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ data: [{ id: 'openai/gpt-oss-120b' }] }) });
  return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify({ questions: [
    { q: 'A body moves 100 m in 20 s. Average speed?', options: ['5 m/s', '20 m/s', '2 m/s', '50 m/s'], answer: 0, hint1: 'speed = distance/time', hint2: 'divide 100 by 20', solution: '100/20 = 5 m/s' }
  ] }) } }] }) });
});
await p.goto(`http://127.0.0.1:${port}/candidate.html#practice`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 3200));

/* ---- the real flow: connect, generate through the Coach, then click the start button ---- */
await p.evaluate(() => { document.getElementById('ai-key').value = 'gsk_test_only'; document.querySelector('[data-ai-save]').click(); });
await new Promise(r => setTimeout(r, 300));
await p.evaluate(async () => { await window.__aiCoach.testConnection(); });
await new Promise(r => setTimeout(r, 700));
check(/^Groq connected/.test(await p.evaluate(() => window.__aiCoach.statusText())), 'the panel connects against a mocked 200');

await p.evaluate(() => { document.querySelector('#coach-mode').value = 'fresh'; document.querySelector('#coach-topic-input').value = 'average speed'; document.querySelector('[data-coach-ask]').click(); });
await new Promise(r => setTimeout(r, 1800));
const gen = await p.evaluate(() => ({ start: !!document.querySelector('[data-coach-aistart]'), text: (document.querySelector('#coach-topic-result') || {}).innerText || '' }));
check(gen.start, `the Coach offers the generated set (${gen.text.split('\n')[0].slice(0, 60)})`);

/* the click must reach the pilot's delegated handler (defect 1) */
await p.evaluate(() => document.querySelector('[data-coach-aistart]').click());
await new Promise(r => setTimeout(r, 1600));
const after = await p.evaluate(() => ({
  hash: location.hash,
  quizQ: !!document.querySelector('.quiz-q'),
  toast: [...document.querySelectorAll('[role="status"]')].map(x => x.textContent).filter(Boolean).join(' | ').slice(0, 220),
  body: (document.querySelector('#content') || {}).innerText || ''
}));
/* the old defect: no toast at all and no attempt. Now the click is routed and the boundary answers. */
check(after.toast.length > 0 || after.quizQ, `the click is routed to the start path (${after.toast ? 'boundary said: ' + after.toast.slice(0, 90) : 'no toast'})`);
check(!/does not belong to a retained pack/.test(after.toast), 'the pack-prefix lookup no longer refuses the generated ids');
check(!/not an eligible retained item for its chapter/.test(after.toast), 'the chapter-membership check no longer refuses the generated ids');

/* the honest render assertion the brief asks for */
check(after.quizQ && /Average speed|A body moves 100 m/.test(after.body),
  `a generated question renders in the session player (hash=${after.hash}, quiz-q=${after.quizQ})`);
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
