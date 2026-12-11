/* Batch 699 step 1 — mistake rows 251-265, real actions on the mistake book. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]||'/scratch/work/k99'; const PAGE=process.argv[3]||'candidate.html';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'m699-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#mistakes`,{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,3400));
const info=await p.evaluate(()=>({
  route:location.hash,
  empty:/no mistakes|Nothing here yet|lists questions you have answered incorrectly/i.test(document.body.innerText),
  types:(typeof MISTAKE_TYPES!=='undefined')?MISTAKE_TYPES:(typeof MR_CATS!=='undefined'?MR_CATS:null),
  selects:[...document.querySelectorAll('select')].map(s=>s.id),
  keys:Object.keys(state).filter(k=>/mistake|reflect|attempt/i.test(k)),
  text:(document.querySelector('#content')||document.body).innerText.slice(0,180)
}));
console.log('ROUTE:',info.route);
console.log('TYPES:',JSON.stringify(info.types));
console.log('SELECTS:',JSON.stringify(info.selects));
console.log('KEYS:',JSON.stringify(info.keys));
// seed a wrong attempt through the app's own store and open its reflection
const seeded=await p.evaluate(()=>{
  const q=allQuestions()[0];
  state.attempts[q.id]={total:1,correct:0,lastCorrect:false,interval:0,due:'2026-12-07',choice:1};
  save(); renderContent(); return q.id;
});
await new Promise(r=>setTimeout(r,900));
const after=await p.evaluate(()=>({cards:document.querySelectorAll('.mistake-entry').length,
  selects:[...document.querySelectorAll('select')].map(s=>({id:s.id,opts:[...s.options].map(o=>o.value)})),
  text:(document.querySelector('#content')||document.body).innerText.slice(0,220)}));
console.log('AFTER SEED:',JSON.stringify(after).slice(0,600));
await b.close(); srv.close();
