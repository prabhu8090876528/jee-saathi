/* Batch 695 — "Chapter frequency by year". Main = filtered() (1422 with All), Advanced = ADV (268). */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { dk, today, monday, at, isoLocal } from './_dates.mjs';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'t695-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
const total=()=>p.evaluate(()=>{const el=document.querySelector('[data-pyq-freq-total]');const m=el?el.textContent.match(/(\d+)/):null;return m?Number(m[1]):-1});
const rows=()=>p.evaluate(()=>[...document.querySelectorAll('[data-pyq-freq-row]')].map(r=>({id:r.getAttribute('data-pyq-freq-row'),cells:[...r.children].map(c=>c.textContent.trim())})));
await p.goto(`http://127.0.0.1:${port}/${PAGE}#practice`,{waitUntil:'domcontentloaded'});
await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
await new Promise(r=>setTimeout(r,3300));
await p.evaluate(()=>{const m=document.querySelector('[data-pyq-mode="pyq"]');if(m)m.click()});
await new Promise(r=>setTimeout(r,2500));
check(await p.evaluate(()=>!!document.querySelector('[data-pyq-freq]')), 'the Main frequency card is shown');
check(await p.evaluate(()=>/Counted from the shipped papers\. Past frequency, not a prediction\. Nothing is generated\./.test(document.body.innerText)), 'the card carries the exact honest line');
const t0=await total();
check(t0===1422, `the Main total equals filtered().length with All filters (${t0})`);
const r0=await rows();
check(r0.length>0 && r0.length<=10, `top chapters listed (${r0.length})`);
check(r0.every(r=>Number(r.cells[1])>0), 'every row carries a real total');
const sorted=r0.filter(r=>r.id!=='__none').map(r=>Number(r.cells[1]));
check(sorted.every((v,i)=>i===0||sorted[i-1]>=v), `most frequent chapters first (${sorted.slice(0,5).join(', ')})`);
check(await p.evaluate(()=>document.querySelector('[data-pyq-freq-table]').textContent.indexOf('2026')>=0 && document.querySelector('[data-pyq-freq-table]').textContent.indexOf('2025')>=0), 'the table has one column per year (2025 and 2026)');
// year filter
await p.evaluate(()=>{const s=document.getElementById('pyq-year');s.value='2025';s.dispatchEvent(new Event('change',{bubbles:true}))});
await new Promise(r=>setTimeout(r,1800));
const t2025=await total();
check(t2025===754, `choosing 2025 gives 754 counted (${t2025})`);
await p.evaluate(()=>{const s=document.getElementById('pyq-year');s.value='2026';s.dispatchEvent(new Event('change',{bubbles:true}))});
await new Promise(r=>setTimeout(r,1800));
const t2026=await total();
check(t2026===668, `choosing 2026 gives 668 counted (${t2026})`);
check(t2025!==t2026, `the counts change with the filter (${t2025} vs ${t2026})`);
await p.evaluate(()=>{const s=document.getElementById('pyq-year');s.value='all';s.dispatchEvent(new Event('change',{bubbles:true}))});
await new Promise(r=>setTimeout(r,1600));
// advanced
await p.evaluate(()=>{const btn=[...document.querySelectorAll('button,a')].find(x=>/^Advanced$/i.test(x.textContent.trim()));if(btn)btn.click()});
await new Promise(r=>setTimeout(r,2400));
const ta=await total();
check(ta===268, `the Advanced card counts ADV (${ta})`);
const ra=await rows();
check(ra.length>0, `the Advanced card lists chapters (${ra.length})`);
check(await p.evaluate(()=>{const t=document.querySelector('[data-pyq-freq-table]').textContent;return /202[2-5]/.test(t)}), 'the Advanced table has its own year columns');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
