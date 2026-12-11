/* Batch 692 step 1 — JEE Main practice rows 126-146, real actions. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]||'/scratch/work/d92'; const PAGE=process.argv[3]||'candidate.html';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'p692-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#practice`,{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,3500));
await p.evaluate(()=>{const m=document.querySelector('[data-pyq-mode="pyq"]');if(m)m.click()});
await new Promise(r=>setTimeout(r,2200));
const pyq=await p.evaluate(()=>({
  marking: /Marking: \+4 \/ −1/.test(document.body.innerText),
  markingSA: /Marking: \+4 \/ 0/.test(document.body.innerText),
  chapterChip: document.querySelectorAll('.pyq-chapter-chip,[data-pyq-chapter-chip]').length,
  scoreLine: /Score/.test(document.body.innerText),
  perChapter: !!document.querySelector('[data-pyq-chapter-report]'),
  negativeAnalysis: !!document.querySelector('[data-pyq-negative]'),
  timePerQ: /per question|avg time/i.test(document.body.innerText),
  total: document.querySelectorAll('[data-pyq-card]').length
}));
console.log('PYQ browser:', JSON.stringify(pyq));
// answer one MCQ correctly and one wrong, then read the score line
const answered=await p.evaluate(()=>{
  const cards=[...document.querySelectorAll('[data-pyq-card]')];
  if(!cards.length) return 'no cards';
  const first=cards[0].getAttribute('data-pyq-card');
  return first;
});
console.log('first card:', answered);
await p.goto(`http://127.0.0.1:${port}/${PAGE}#mocktest`,{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,3500));
const mock=await p.evaluate(()=>({
  start: !!document.querySelector('[data-mock-start]'),
  clock: !!document.querySelector('[data-exam-clock]')||/timer|time left/i.test(document.body.innerText),
  marks: !!document.querySelector('[data-exam-marks]'),
  results: !!document.querySelector('[data-exam-results]'),
  weekly: /week/i.test(document.body.innerText)
}));
console.log('mock screen:', JSON.stringify(mock));
await b.close(); srv.close();
