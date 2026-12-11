/* Batch 670 — backup restore, both builds, using only fields the app itself writes. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.argv[2]; const PAGE = process.argv[3] || 'candidate.html'; const TAG = process.argv[4] || 'build';
const { srv, port } = await serve(ROOT);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b670-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, l) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${l}`); ok ? pass++ : fail++; };
const SEED = () => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {} };
async function open(route){ const ctx = await b.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: 390, height: 900 });
  await p.evaluateOnNewDocument(SEED); await p.goto(`http://127.0.0.1:${port}/${PAGE}${route}`, { waitUntil: 'domcontentloaded' });
  await p.evaluate(async()=>{ if(window.__dataReady){try{await window.__dataReady;}catch(e){}} }); await new Promise(r=>setTimeout(r,4500)); return {ctx,p}; }
async function doImport(p, text){ const f = path.join(os.tmpdir(), `imp-${Math.random().toString(36).slice(2)}.json`); fs.writeFileSync(f, text);
  await (await p.$('#import-file')).uploadFile(f); await new Promise(r=>setTimeout(r,2500));
  return p.evaluate(()=>({ modal: document.querySelector('.modal-head h2') ? document.querySelector('.modal-head h2').textContent : '',
    toast: (document.querySelector('.toast')||{textContent:''}).textContent, replace: /replaces, not merges/.test(document.body.innerText) })); }
async function confirm(p){ await p.evaluate(()=>{ const x=document.querySelector('[data-act="import-confirm"]'); if(x)x.click(); }); await new Promise(r=>setTimeout(r,3500)); }

/* seed with real app fields only */
const A = await open('#today');
const exp = await A.p.evaluate(()=>{
  const q = allQuestions()[0].id;
  state.attempts[q] = { total: 3, correct: 2, lastCorrect: false, interval: 1, due: today(), choice: 1 };
  state.notes.push({ id:'n670', title:'Seed note 670', body:'b', pack:'motion', updated:new Date().toISOString() });
  state.focus[today()] = 600;
  revEnroll(state.revision, 'phy-11-01', today());
  if (typeof save === 'function') save();
  const o = window.download; window.__cap = null; window.download = function(n,t){ window.__cap = t; }; exportData(); window.download = o;
  return { json: window.__cap, snap: { attempts: Object.keys(state.attempts).length, notes: state.notes.length,
    noteTitle: state.notes[0].title, rev: Object.keys(state.revision.items).length, focus: state.focus[today()] } };
});
const snap = exp.snap; const backup = exp.json;
check(typeof backup === 'string' && backup.length > 100, `export produced a backup (${backup.length} bytes)`);
await A.ctx.close();

/* 1: restore into a clean profile */
const B1 = await open('#settings');
const m1 = await doImport(B1.p, backup);
check(m1.modal === 'Restore this backup?', `the confirm dialog appears (${JSON.stringify(m1.modal)})`);
check(m1.replace, 'the dialog says it replaces, not merges');
await confirm(B1.p);
const got = await B1.p.evaluate(()=>({ attempts: Object.keys(state.attempts).length, notes: state.notes.length,
  noteTitle: state.notes[0] && state.notes[0].title, rev: Object.keys(state.revision.items).length, focus: state.focus[today()] }));
check(got.attempts === snap.attempts, `attempts restored (${got.attempts}/${snap.attempts})`);
check(got.notes === snap.notes && got.noteTitle === snap.noteTitle, `notes restored with title (${got.noteTitle})`);
check(got.rev === snap.rev, `revision record restored (${got.rev}/${snap.rev})`);
check(got.focus === snap.focus, `focus minutes restored (${got.focus}/${snap.focus})`);

/* 4: export again and compare, ignoring exportedAt */
const again = await B1.p.evaluate(()=>{ const o=window.download; window.__cap=null; window.download=function(n,t){window.__cap=t;}; exportData(); window.download=o; return window.__cap; });
const norm = (s) => { const o = JSON.parse(s); delete o.exportedAt; return JSON.stringify(o); };
check(norm(again) === norm(backup), 'the second export equals the first apart from exportedAt');
await B1.ctx.close();

/* 2: restore over newer data */
const C = await open('#settings');
await C.p.evaluate(()=>{ state.notes.push({ id:'newer670', title:'NEWER note', body:'x', pack:'motion', updated:new Date().toISOString() }); if(typeof save==='function')save(); });
const m2 = await doImport(C.p, backup);
check(m2.replace, 'the user is warned before replacing newer data');
await confirm(C.p);
const after2 = await C.p.evaluate(()=>({ notes: state.notes.length, hasNewer: state.notes.some(n=>n.title==='NEWER note') }));
check(after2.notes === snap.notes && !after2.hasNewer, `newer data is REPLACED, not merged (notes ${after2.notes}, newer kept: ${after2.hasNewer})`);
await C.ctx.close();

/* 3: damaged files */
const D = await open('#settings');
const keep = await D.p.evaluate(()=>({ notes: state.notes.length }));
const cases = [
  ['empty', ''],
  ['random text', 'not json at all'],
  ['wrong shape', JSON.stringify({ hello: 'world' })],
  ['one field removed', (()=>{ const o=JSON.parse(backup); delete o.state.notes; return JSON.stringify(o); })()],
  ['newer version', (()=>{ const o=JSON.parse(backup); o.version=5; return JSON.stringify(o); })()]
];
for (const [name, body] of cases) {
  const r = await doImport(D.p, body);
  const still = await D.p.evaluate(()=>({ notes: state.notes.length }));
  check(!r.modal && r.toast.length > 0, `${name}: refused with a message (${JSON.stringify(r.toast.slice(0,60))})`);
  check(still.notes === keep.notes, `${name}: existing data untouched`);
}
await D.ctx.close();
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail ? 1 : 0);
