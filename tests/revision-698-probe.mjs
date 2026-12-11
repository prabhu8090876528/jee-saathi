/* Batch 698 step 1 — revision rows 231-244, real actions on the Recall tab. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]||'/scratch/work/j98'; const PAGE=process.argv[3]||'candidate.html';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'r698-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#recall`,{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,3500));
const route=await p.evaluate(()=>location.hash);
const state=await p.evaluate(()=>({
  route:location.hash,
  ladder:(typeof REV_LADDER!=='undefined')?REV_LADDER.slice():null,
  cards:document.querySelectorAll('[data-card],[data-recall-card]').length,
  reviewBtns:document.querySelectorAll('[data-recall-rate],[data-rate]').length,
  headings:(document.querySelector('#content')||document.body).innerText.slice(0,160),
  keys:Object.keys(state).filter(k=>/recall|revision|card/i.test(k)),
  dueCount:(state.recall&&state.recall.cards)?Object.keys(state.recall.cards).length:0
}));
console.log('ROUTE:',route);
console.log('RECALL STATE:',JSON.stringify(state));
// seed a card through the app's own store and rate it
const rated=await p.evaluate(()=>{
  try{
    state.cards=[{id:'c1',front:'Define velocity',back:'Rate of change of displacement',pack:'motion',due:'2026-12-07',interval:0}];
    save(); renderContent();
    return {seeded:true, buttons:document.querySelectorAll('[data-recall-rate],[data-rate],[data-card-rate]').length};
  }catch(e){return {err:String(e).slice(0,80)}}
});
console.log('SEED:',JSON.stringify(rated));
await new Promise(r=>setTimeout(r,1200));
const after=await p.evaluate(()=>{
  const b=document.querySelector('[data-recall-rate],[data-rate],[data-card-rate]');
  if(b){b.click(); return {clicked:true}}
  return {clicked:false, text:(document.querySelector('#content')||document.body).innerText.slice(0,200)};
});
await new Promise(r=>setTimeout(r,1000));
console.log('RATE:',JSON.stringify(after));
console.log('AFTER RATE:',JSON.stringify(await p.evaluate(()=>({cards:state.cards.map(c=>({id:c.id,due:c.due,interval:c.interval})),text:(document.querySelector('#content')||document.body).innerText.slice(0,160)}))));
await b.close(); srv.close();
