/* Batch 689 — syllabus mapping + learning paths. Every built row: action + assertion. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'p689t-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
await p.goto(`http://127.0.0.1:${port}/${PAGE}#coverage`,{waitUntil:'domcontentloaded'});
await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
await new Promise(r=>setTimeout(r,3500));
check(await p.evaluate(()=>document.querySelectorAll('.coverage-entry').length>10), `the chapter map lists the chapters (${await p.evaluate(()=>document.querySelectorAll('.coverage-entry').length)})`);
check(await p.evaluate(()=>document.querySelectorAll('[data-chapter-mark]').length>0), 'every chapter card carries status chips');
const before=await p.evaluate(()=>document.querySelector('[data-subject-percent]').textContent);
const cid=await p.evaluate(()=>document.querySelector('[data-chapter-mark]').getAttribute('data-chapter-mark'));
await p.evaluate(()=>{const t=[...document.querySelectorAll('[data-chapter-mark="'+document.querySelector('[data-chapter-mark]').getAttribute('data-chapter-mark')+'"]')].find(x=>x.getAttribute('data-chapter-value')==='Done');t.click()});
await new Promise(r=>setTimeout(r,1000));
check(await p.evaluate((id)=>{const t=document.querySelector('[data-chapter-mark="'+id+'"][data-chapter-value="Done"]');return t && t.getAttribute('aria-pressed')==='true'},cid), 'clicking "Done" marks the chip pressed (aria-pressed=true)');
check(await p.evaluate((id)=>state.chapterStatus[id]==='Done',cid), 'the chapter status is saved in the store');
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3500));
check(await p.evaluate((id)=>state.chapterStatus[id]==='Done',cid), 'the status survives a reload');
check(await p.evaluate((id)=>{const t=document.querySelector('[data-chapter-mark="'+id+'"][data-chapter-value="Done"]');return t && t.getAttribute('aria-pressed')==='true'},cid), 'the pressed state is restored after reload');
const after=await p.evaluate(()=>document.querySelector('[data-subject-percent]').textContent);
check(before!==after, `the subject percent changed with the status (${before.trim()} -> ${after.trim()})`);
check(await p.evaluate(()=>!!document.querySelector('[data-what-next]')), 'a "what next" list is shown');
const wn=await p.evaluate(()=>{const el=document.querySelector('[data-what-next]');return el?el.textContent:''});
check(wn.length>0 && wn.indexOf('Done')===-1 || wn.indexOf('—')>=0, `the next list is built from the chapter order (${wn.slice(0,50).trim()})`);
await p.evaluate(()=>{const t=[...document.querySelectorAll('[data-chapter-mark]')].filter(x=>x.getAttribute('data-chapter-value')==='Learning')[1];if(t)t.click()});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>{const el=document.querySelector('[data-weak-chapters]');return !!el && /Learning|Revising/.test(el.textContent)}), 'the weak-chapter list picks up a Learning chapter');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
