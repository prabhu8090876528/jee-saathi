/* Batch 693 — Advanced chapter accuracy, from the user's own checked Advanced answers. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'a693t-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
const openAdv=async()=>{
  await p.goto(`http://127.0.0.1:${port}/${PAGE}#practice`,{waitUntil:'domcontentloaded'});
  await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
  await new Promise(r=>setTimeout(r,3200));
  await p.evaluate(()=>{const m=document.querySelector('[data-pyq-mode="pyq"]');if(m)m.click()});
  await new Promise(r=>setTimeout(r,2200));
  await p.evaluate(()=>{const btn=[...document.querySelectorAll('button,a')].find(x=>/^Advanced$/i.test(x.textContent.trim()));if(btn)btn.click()});
  await new Promise(r=>setTimeout(r,2400));};
await openAdv();
check(await p.evaluate(()=>!!document.querySelector('[data-pyq-adv-browser]')), 'the Advanced browser opens');
check(await p.evaluate(()=>!!document.querySelector('[data-pyq-adv-chapter-report]')), 'the "Advanced chapter accuracy" card is shown');
check(await p.evaluate(()=>/Advanced chapter accuracy/.test(document.body.innerText)), 'the card is labelled "Advanced chapter accuracy"');
check(await p.evaluate(()=>/No checked Advanced answers yet/.test(document.body.innerText)), 'before answering it says there are no checked Advanced answers');
const n=await p.evaluate(async()=>{
  let n=0;
  for(let i=0;i<3;i++){
    const c=document.querySelectorAll('[data-pyq-card]')[i]; if(!c)break;
    const picks=[...c.querySelectorAll('[data-pyq-pick]')]; if(!picks.length) continue;
    picks[n===0?0:1].click(); await new Promise(r=>setTimeout(r,250));
    const c2=document.querySelectorAll('[data-pyq-card]')[i]; const chk=c2&&c2.querySelector('[data-pyq-check]');
    if(chk)chk.click(); n++; await new Promise(r=>setTimeout(r,350));
  }
  return n;});
check(n>=2, `Advanced questions were answered through the real buttons (${n})`);
await p.evaluate(()=>{const btn=[...document.querySelectorAll('button,a')].find(x=>/^Advanced$/i.test(x.textContent.trim()));if(btn)btn.click()});
await new Promise(r=>setTimeout(r,2000));
const rows=await p.evaluate(()=>[...document.querySelectorAll('[data-pyq-adv-chapter-row]')].map(li=>li.textContent.trim()));
check(rows.length>0, `the Advanced report lists chapters (${rows.length})`);
check(rows.every(r=>/\d+ of \d+ correct \(\d+%\)/.test(r)), `each row shows answered, correct and percent (${rows[0]||'—'})`);
const pcts=rows.map(r=>Number((r.match(/\((\d+)%\)/)||[0,0])[1]));
check(pcts.every((v,i)=>i===0||pcts[i-1]<=v), `sorted weakest first (${pcts.join(', ')})`);
check(await p.evaluate(()=>/Nothing is generated/.test(document.body.innerText)), 'the card says nothing is generated');
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3800));
await p.evaluate(()=>{const m=document.querySelector('[data-pyq-mode="pyq"]');if(m)m.click()});
await new Promise(r=>setTimeout(r,2000));
await p.evaluate(()=>{const btn=[...document.querySelectorAll('button,a')].find(x=>/^Advanced$/i.test(x.textContent.trim()));if(btn)btn.click()});
await new Promise(r=>setTimeout(r,2400));
const after=await p.evaluate(()=>[...document.querySelectorAll('[data-pyq-adv-chapter-row]')].map(li=>li.textContent.trim()));
check(after.length===rows.length && after[0]===rows[0], 'the Advanced report survives a reload with the same rows');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
