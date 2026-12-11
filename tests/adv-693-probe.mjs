/* Batch 693 step 1 — Advanced practice rows 147-164, real actions. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]||'/scratch/work/e93'; const PAGE=process.argv[3]||'candidate.html';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'a693-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#practice`,{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,3500));
await p.evaluate(()=>{const m=document.querySelector('[data-pyq-mode="pyq"]');if(m)m.click()});
await new Promise(r=>setTimeout(r,2200));
const adv=await p.evaluate(()=>{
  const btn=[...document.querySelectorAll('button,a')].find(x=>/^Advanced$/i.test(x.textContent.trim()));
  if(btn)btn.click(); return !!btn;
});
await new Promise(r=>setTimeout(r,2200));
const state=await p.evaluate(()=>{
  const el=document.getElementById('pyq2025'); const a=el?JSON.parse(el.textContent):((window.__DATA&&window.__DATA['pyq2025'])||[]);
  const cnt=(k)=>{const o={};a.forEach(q=>{const v=q[k];o[v==null?'(missing)':v]=(o[v==null?'(missing)':v]||0)+1});return o};
  return {advBrowser:!!document.querySelector('[data-pyq-adv-browser]'), total:a.length,
    type:cnt('type'), advKind:cnt('advKind'), ansBase:cnt('ansBase'),
    marking:/Marking: \+3|Marking: \+4/.test(document.body.innerText),
    papers:(document.body.innerText.match(/Advanced Paper/g)||[]).length,
    chapterReport:!!document.querySelector('[data-pyq-chapter-report]'),
    partial:/partial/i.test(document.body.innerText)};
});
console.log('ADVANCED SCREEN', JSON.stringify(state));
console.log('Advanced button found:', adv);
await b.close(); srv.close();
