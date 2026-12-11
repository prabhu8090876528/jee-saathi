/* Batch 696 step 1 — tests and analysis rows 207-230, real actions on the mock screen. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]||'/scratch/work/h96'; const PAGE=process.argv[3]||'candidate.html';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'t696-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#mocktest`,{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,3600));
const route=await p.evaluate(()=>location.hash);
const setup=await p.evaluate(()=>({
  route:location.hash,
  start:!!document.querySelector('[data-mock-start]'),
  clock:!!document.querySelector('[data-exam-clock]')||/time left|timer/i.test(document.body.innerText),
  lengthPicker:!!document.querySelector('[data-mock-length],[data-exam-length]'),
  subjectPicker:!!document.querySelector('[data-mock-subject]'),
  history:(state.attempts?Object.keys(state.attempts).length:0),
  historyKeys:Object.keys(state).filter(k=>/test|exam|mock|attempt/i.test(k)),
  prevTests:!!document.querySelector('[data-prev-tests],[data-test-history]'),
  text:document.body.innerText.slice(0,180)
}));
console.log('ROUTE:', route);
console.log('MOCK SETUP:', JSON.stringify(setup));
// start a short mock and answer
const started=await p.evaluate(()=>{const s=document.querySelector('[data-mock-start]');if(s){s.click();return true}return false});
await new Promise(r=>setTimeout(r,1500));
const run=await p.evaluate(()=>({running:!!window.__mock636Running, ids:window.__mock636Running?window.__mock636Running.ids.length:0,
  picks:document.querySelectorAll('[data-exam-pick]').length, clock:!!document.querySelector('[data-exam-clock]')}));
console.log('AFTER START:', JSON.stringify(run));
const done=await p.evaluate(async()=>{
  const n=window.__mock636Running?window.__mock636Running.ids.length:0;
  for(let i=0;i<n;i++){
    const opts=[...document.querySelectorAll('[data-exam-pick]')];
    if(opts.length)opts[0].click();
    const nx=document.querySelector('[data-exam-next]');if(nx)nx.click();
    await new Promise(r=>setTimeout(r,120));
  }
  const sub=document.querySelector('[data-exam-submit]');if(sub)sub.click();
  await new Promise(r=>setTimeout(r,1200));
  return {result:!!window.__aiExamResult, results:!!document.querySelector('[data-exam-results]'),
    review:!!document.querySelector('[data-exam-review]'),
    text:(document.querySelector('#content')||document.body).innerText.slice(0,300)};
});
console.log('AFTER SUBMIT:', JSON.stringify(done).slice(0,700));
await b.close(); srv.close();
