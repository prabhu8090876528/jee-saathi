/* Batch 690 — question bank filters and custom sets. Action + assertion per built row. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'b690-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
await p.goto(`http://127.0.0.1:${port}/${PAGE}#practice`,{waitUntil:'domcontentloaded'});
await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
await new Promise(r=>setTimeout(r,3500));
await p.evaluate(()=>{const m=document.querySelector('[data-pyq-mode="pyq"]');if(m)m.click()});
await new Promise(r=>setTimeout(r,2500));
check(await p.evaluate(()=>!!document.querySelector('[data-pyq-browser]')), 'the PYQ browser opens');
const chips=await p.evaluate(()=>[...document.querySelectorAll('[data-pyq-type]')].map(x=>x.getAttribute('data-pyq-type')));
check(chips.join(',')==='all,MCQ,SA', `question-type chips exist (${chips.join(', ')})`);
const before=await p.evaluate(()=>{const el=document.querySelector('[data-pyq-type-count]');return el?el.textContent.trim():''});
await p.evaluate(()=>{const t=[...document.querySelectorAll('[data-pyq-type]')].find(x=>x.getAttribute('data-pyq-type')==='SA');t.click()});
await new Promise(r=>setTimeout(r,1800));
const after=await p.evaluate(()=>{const el=document.querySelector('[data-pyq-type-count]');return el?el.textContent.trim():''});
check(before!==after, `filtering by type changes the question count (${before} -> ${after})`);
check(await p.evaluate(()=>{const t=[...document.querySelectorAll('[data-pyq-type]')].find(x=>x.getAttribute('data-pyq-type')==='SA');return t && t.getAttribute('aria-pressed')==='true'}), 'the selected type chip is pressed (aria-pressed=true)');
const ids=await p.evaluate(()=>[...document.querySelectorAll('[data-pyq-card]')].slice(0,3).map(c=>c.getAttribute('data-pyq-card')));
check(ids.length>0, `questions are listed under the filter (${ids.join(', ')})`);
// custom set
await p.evaluate(()=>{document.querySelector('[data-pyq-save-set]').click()});
await new Promise(r=>setTimeout(r,1200));
const sets=await p.evaluate(()=>state.pyqSets||[]);
check(sets.length===1 && sets[0].type==='SA', `a custom set is saved with the chosen filter (${sets.length} set, type ${sets[0]&&sets[0].type})`);
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3500));
check(await p.evaluate(()=>(state.pyqSets||[]).length===1), 'the saved set survives a reload');
await p.evaluate(()=>{const m=document.querySelector('[data-pyq-mode="pyq"]');if(m)m.click()});
await new Promise(r=>setTimeout(r,2000));
check(await p.evaluate(()=>!!document.querySelector('[data-pyq-use-set]')), 'the saved set is offered as a chip');
await p.evaluate(()=>{document.querySelector('[data-pyq-use-set]').click()});
await new Promise(r=>setTimeout(r,1500));
check(await p.evaluate(()=>{const t=[...document.querySelectorAll('[data-pyq-type]')].find(x=>x.getAttribute('data-pyq-type')==='SA');return t && t.getAttribute('aria-pressed')==='true'}), 'using the saved set re-applies its filter');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
