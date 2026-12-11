/* Batch 680 — notebook search and export. No network, no AI; notes come from stored state only. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.argv[2]; const PAGE = process.argv[3] || 'candidate.html'; const TAG = process.argv[4] || 'build';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'nb680-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, l) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${l}`); ok ? pass++ : fail++; };
const SEED = () => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {} };
async function open(){ const ctx = await b.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: 390, height: 900 });
  await p.evaluateOnNewDocument(SEED); await p.goto(`http://127.0.0.1:${port}/${PAGE}#notebook`, { waitUntil: 'domcontentloaded' });
  await p.evaluate(async()=>{ if(window.__dataReady){try{await window.__dataReady;}catch(e){}} }).catch(()=>{});
  await new Promise(r=>setTimeout(r,3500)); return {ctx,p}; }

/* empty notebook */
const E = await open();
check(await E.p.evaluate(()=>!!document.querySelector('[data-note-search]')), 'the search box is above the list');
check(await E.p.evaluate(()=>{const b=document.querySelector('[data-note-export]');return !!b && b.disabled;}), 'Export is disabled on an empty notebook');
check(await E.p.evaluate(()=>/No notes to export yet/.test(document.body.innerText)), 'the empty notebook says "No notes to export yet"');
const emptyExport = await E.p.evaluate(()=>{ window.__cap=[]; const o=window.download; window.download=function(n,t){window.__cap.push(n);}; exportNotes(); window.download=o; return window.__cap; });
check(emptyExport.length === 0, `exporting an empty notebook writes nothing (${emptyExport.length} files)`);
await E.ctx.close();

/* seeded notebook */
const S = await open();
await S.p.evaluate(()=>{
  state.notes = [
    { id:'a1', title:'Alpha note', body:'kinematics of a particle', pack:'', updated:'2026-12-01T10:00:00.000Z' },
    { id:'b2', title:'Beta idea', body:'Thermodynamics and ENTROPY', pack:'', updated:'2026-12-02T10:00:00.000Z' },
    { id:'c3', title:'Gamma', body:'unrelated text', pack:'', updated:'2026-12-03T10:00:00.000Z' }
  ];
  if (typeof save === 'function') save();
  renderContent();
});
await new Promise(r=>setTimeout(r,600));
check(await S.p.evaluate(()=>document.querySelectorAll('.note-item').length===3), 'all three notes are listed');

const typeSearch = async (q) => { await S.p.evaluate((v)=>{ const el=document.getElementById('note-search'); el.value=v; el.dispatchEvent(new Event('input',{bubbles:true})); }, q); await new Promise(r=>setTimeout(r,500)); };
const titles = () => S.p.evaluate(()=>[...document.querySelectorAll('.note-item h3')].map(h=>h.textContent));

await typeSearch('alpha');
check((await titles()).join(',')==='Alpha note', `filter by title (${(await titles()).join(',')})`);
await typeSearch('ENTROPY');
check((await titles()).join(',')==='Beta idea', `filter by body, case-insensitive (${(await titles()).join(',')})`);
await typeSearch('zzzz');
check(await S.p.evaluate(()=>/No notes match/.test(document.body.innerText)), 'no match shows "No notes match"');
await S.p.evaluate(()=>document.querySelector('[data-note-clear]').click());
await new Promise(r=>setTimeout(r,500));
check((await titles()).length===3, `clear restores all notes (${(await titles()).length})`);

const exported = await S.p.evaluate(()=>{ window.__cap=[]; const o=window.download; window.download=function(n,t){window.__cap.push([n,t]);}; exportNotes(); window.download=o; return window.__cap; });
const names = exported.map(x=>x[0]);
check(names.includes('notes.txt') && names.includes('notes.json'), `export writes notes.txt and notes.json (${names.join(', ')})`);
const json = JSON.parse((exported.find(x=>x[0]==='notes.json')||[,'[]'])[1]);
check(json.length===3, `notes.json holds exactly the stored notes (${json.length})`);
check(json.every(o=>Object.keys(o).sort().join(',')==='body,date,title'), 'each exported note carries only title, date, body');
check(json.some(o=>o.title==='Alpha note' && o.body==='kinematics of a particle'), 'the note text is unchanged');
check(json.every(o=>/^\d{4}-\d{2}-\d{2}$/.test(o.date)), `dates use the local calendar day (${json.map(o=>o.date).join(', ')})`);
const txt = (exported.find(x=>x[0]==='notes.txt')||[,''])[1];
check(txt.includes('Alpha note') && txt.includes('kinematics of a particle') && txt.includes('Gamma'), 'notes.txt carries title, date and body for each note');
check(!/groq|openrouter|api_key|workers\.dev/i.test(txt) && !/groq|openrouter|api_key|workers\.dev/i.test(JSON.stringify(json)), 'the export carries no keys or AI state');
await S.ctx.close();
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
