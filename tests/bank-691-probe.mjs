/* Batch 691 step 1 — question bank audit with real actions. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]||'/scratch/work/c91'; const PAGE=process.argv[3]||'candidate.html';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'b691-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#practice`,{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,3500));
const route=await p.evaluate(()=>location.hash);
await p.evaluate(()=>{const m=document.querySelector('[data-pyq-mode="pyq"]');if(m)m.click()});
await new Promise(r=>setTimeout(r,2500));
const r2=await p.evaluate(()=>location.hash);
console.log(`real route: ${route} -> after choosing the PYQ branch: ${r2}`);
const data=await p.evaluate(()=>{
  const el=document.getElementById('pyq2026'); const py=el?JSON.parse(el.textContent):[];
  const adv=document.getElementById('pyq2025'); const a=adv?JSON.parse(adv.textContent):[];
  const cnt=(arr,k)=>{const o={};arr.forEach(q=>{const v=q[k];o[v==null?'(missing)':v]=(o[v==null?'(missing)':v]||0)+1});return o};
  return {pyq:py.length, pyqYear:cnt(py,'year'), pyqType:cnt(py,'type'), pyqShift:Object.keys(cnt(py,'shift')).length,
          adv:a.length, advYear:cnt(a,'year'), advType:cnt(a,'type'),
          diffKeys:['difficulty','level','diff','tier','band'].map(k=>[k, py.filter(q=>q[k]!=null).length])};
});
console.log('DATA', JSON.stringify(data));
const count=async()=>p.evaluate(()=>{const c=document.querySelector('[data-pyq-count]')||document.querySelector('.fd-page .small');return document.body.innerText.match(/(\d+) question/)?document.body.innerText.match(/(\d+) question/)[1]:'?'});
const before=await count();
const setSel=async(id,v)=>{await p.evaluate((i,val)=>{const s=document.getElementById(i);if(!s)return;s.value=val;s.dispatchEvent(new Event('change',{bubbles:true}))},id,v);await new Promise(r=>setTimeout(r,1200));return count();};
const has=async(id)=>p.evaluate(i=>!!document.getElementById(i),id);
console.log(`101 chapter filter select: ${await has('pyq-chap')} · count ${before}`);
const y=await setSel('pyq-year','2026'); console.log(`108 year filter: select ${await has('pyq-year')} -> count ${before} -> ${y} (${y!==before?'CHANGED':'same'})`);
const sh=await setSel('pyq-shift','all'); console.log(`109 shift filter: select ${await has('pyq-shift')} -> count ${sh}`);
const sj=await setSel('pyq-subj','all'); console.log(`subject filter: select ${await has('pyq-subj')} -> count ${sj}`);
const adv=await p.evaluate(()=>{const b=[...document.querySelectorAll('[data-pyq-section],[data-pyq-adv]')].find(x=>/adv/i.test(x.getAttribute('data-pyq-section')||x.textContent));if(b){b.click();return true}return false});
await new Promise(r=>setTimeout(r,1500));
console.log(`133-135 Advanced browser: control found=${adv}, adv browser shown=${await p.evaluate(()=>!!document.querySelector('[data-pyq-adv-browser]'))}, text has Advanced=${await p.evaluate(()=>/Advanced/.test(document.body.innerText))}`);
const chk=await p.evaluate(()=>{const c=document.querySelector('[data-pyq-check]');return !!c});
console.log(`answer + Check control present: ${chk}`);
await b.close(); srv.close();
