/* Batch 691 — the PYQ question-type filter. Real action + assertion. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'b691t-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
if(process.env.FAKE_NOW){const __t=process.env.FAKE_NOW;await p.evaluateOnNewDocument((iso)=>{
  const fixed=new Date(iso).getTime();
  const RealDate=Date;
  class FakeDate extends RealDate{ constructor(...a){ if(a.length===0) super(fixed); else super(...a); }
    static now(){ return fixed; } }
  window.Date=FakeDate;
},__t);}
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
const open=async()=>{await p.goto(`http://127.0.0.1:${port}/${PAGE}#practice`,{waitUntil:'domcontentloaded'});
  await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
  await new Promise(r=>setTimeout(r,3200));
  await p.evaluate(()=>{const m=document.querySelector('[data-pyq-mode="pyq"]');if(m)m.click()});
  await new Promise(r=>setTimeout(r,2200));};
const count=()=>p.evaluate(()=>document.querySelectorAll('[data-pyq-card]').length);
await open();
check(await p.evaluate(()=>!!document.getElementById('pyq-type')), 'the Question type select is in the PYQ browser');
const c0=await count();
check(c0>0, `the browser lists questions before filtering (${c0})`);
await p.evaluate(()=>{const s=document.getElementById('pyq-type');s.value='SA';s.dispatchEvent(new Event('change',{bubbles:true}))});
await new Promise(r=>setTimeout(r,1500));
const c1=await count();
const saOnly=await p.evaluate(()=>{
  const el=document.getElementById('pyq2026'); const py=el?JSON.parse(el.textContent):((window.__DATA&&window.__DATA['pyq2026'])||[]);
  const byKey={}; py.forEach(q=>{byKey[q.shift+'#'+q.n]=q});
  const ids=[...document.querySelectorAll('[data-pyq-card]')].map(c=>c.getAttribute('data-pyq-card'));
  return {shown:ids.length, sa:ids.filter(k=>byKey[k]&&byKey[k].type==='SA').length};
});
check(saOnly.shown>0 && saOnly.sa===saOnly.shown, `after choosing "Numerical answer" every listed question is an SA record (${saOnly.sa}/${saOnly.shown})`);
check(c1===c0, `the page size is unchanged, the CONTENT is filtered (${c0} -> ${c1})`);
check(await p.evaluate(()=>{const s=document.getElementById('pyq-type');return s && s.value==='SA'}), 'the select keeps the chosen value');
const ids=await p.evaluate(()=>[...document.querySelectorAll('[data-pyq-card]')].slice(0,4).map(c=>c.getAttribute('data-pyq-card')));
check(ids.length>0, `questions are listed under the filter (${ids.join(', ')})`);
const types=await p.evaluate(()=>{const el=document.getElementById('pyq2026');const py=el?JSON.parse(el.textContent):((window.__DATA&&window.__DATA['pyq2026'])||[]);
  return py.filter(q=>q.type==='SA').length});
check(types>0 && c1<=types, `the filtered count is consistent with the SA records in the data (${c1} shown, ${types} SA exist)`);
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,4000));
await p.evaluate(()=>{const m=document.querySelector('[data-pyq-mode="pyq"]');if(m)m.click()});
await new Promise(r=>setTimeout(r,3000));
check(await p.evaluate(()=>{const s=document.getElementById('pyq-type');return s && s.value==='SA'}), 'the chosen type persists after a reload (like the other filters)');
await p.evaluate(()=>{const s=document.getElementById('pyq-type');s.value='all';s.dispatchEvent(new Event('change',{bubbles:true}))});
await new Promise(r=>setTimeout(r,1500));
check((await count())===c0, `"All types" restores the full list (${await count()})`);
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
