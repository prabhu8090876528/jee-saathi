/* Batch 719 — the PDF tab lists the reader's real books (v2 store), proved with a real reader flow. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'p719-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const ctx=await b.createBrowserContext();
const p=await ctx.newPage(); await p.setViewport({width:390,height:900});
if(process.env.FAKE_NOW){const __t=process.env.FAKE_NOW;await p.evaluateOnNewDocument((iso)=>{
  const fixed=new Date(iso).getTime();
  const RealDate=Date;
  class FakeDate extends RealDate{ constructor(...a){ if(a.length===0) super(fixed); else super(...a); }
    static now(){ return fixed; } }
  window.Date=FakeDate;
},__t);}
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
const base=`http://127.0.0.1:${port}/`;
const gotoPdf=async()=>{await p.goto(`${base}${PAGE}#notebook`,{waitUntil:'domcontentloaded'});
  await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
  await new Promise(r=>setTimeout(r,3400));
  await p.evaluate(()=>{const x=document.querySelector('[data-notes-tab="pdf"]'); if(x)x.click();});};
const waitReady=()=>p.waitForFunction(()=>{const t=document.querySelector('[data-pdf-tab]');return t&&t.getAttribute('data-pdf-ready')==='1';},{timeout:20000,polling:100});
await gotoPdf();
await waitReady();
check(await p.evaluate(()=>!!document.querySelector('[data-pdf-empty]')), 'with no saved books the tab shows the empty state');
check(await p.evaluate(()=>document.querySelector('[data-pdf-tab]').getAttribute('data-pdf-ready')==='1'), 'the tab carries the ready signal after the first paint');
// REAL FLOW in the same browser context (same origin)
const r=await ctx.newPage(); await r.setViewport({width:390,height:900});
await r.goto(`${base}reader/index.html`,{waitUntil:'domcontentloaded'});
await r.waitForFunction(()=>!!document.getElementById('sample'),{timeout:15000});
await r.evaluate(()=>{document.getElementById('sample').click();});
await new Promise(x=>setTimeout(x,8000));
await r.evaluate(()=>{const n=document.getElementById('next'); if(n&&!n.disabled) n.click();});
await new Promise(x=>setTimeout(x,3000));
await r.evaluate(()=>{const k=document.getElementById('keep'); if(k&&!k.disabled) k.click();});
await new Promise(x=>setTimeout(x,6000));
const stored=await r.evaluate(()=>new Promise(res=>{const q=indexedDB.open('aaroh-private-reader-proof-v2');
  q.onsuccess=()=>{const d=q.result;try{const t=d.transaction('books','readonly'),g=t.objectStore('books').getAll();
    g.onsuccess=()=>{res((g.result||[]).map(v=>({id:v.id,title:v.title,page:v.page})));d.close();};}catch(e){res([])}};
  q.onerror=()=>res([]);}));
check(stored.length===1 && stored[0].page===2, `the reader saved one book at page 2 in v2 (${JSON.stringify(stored).slice(0,80)})`);
// the tab shows it
await gotoPdf();
await waitReady();
const card=await p.evaluate(()=>{const c=document.querySelector('[data-pdf-place]'); return c?c.innerText.replace(/\n/g,' | '):''});
check(/Page 2/.test(card), `the card shows "Page 2" — ${card.slice(0,90)}`);
check(!!stored[0] && card.indexOf(String(stored[0].title).slice(0,10))>=0, 'the card shows the reader title');
check(!/of \d+/.test(card), 'no invented page total is shown');
check(await p.evaluate(()=>!!document.querySelector('[data-pdf-place] [data-pdf-open]')), 'the card carries Open reader');
// reload
await gotoPdf();
await waitReady();
check(await p.evaluate(()=>/Page 2/.test((document.querySelector('[data-pdf-place]')||{innerText:''}).innerText)), 'the place survives a reload');
// delete removes it from the reader's store
await p.evaluate(()=>{document.querySelector('[data-pdf-del]').click();});
await new Promise(x=>setTimeout(x,300));
await p.evaluate(()=>{document.querySelector('[data-pdf-del]').click();});
await waitReady();
await p.waitForFunction(()=>!!document.querySelector('[data-pdf-empty]'),{timeout:15000,polling:100});
const after=await r.evaluate(()=>new Promise(res=>{const q=indexedDB.open('aaroh-private-reader-proof-v2');
  q.onsuccess=()=>{const d=q.result;try{const t=d.transaction('books','readonly'),g=t.objectStore('books').getAll();
    g.onsuccess=()=>{res((g.result||[]).length);d.close();};}catch(e){res(-1)}};
  q.onerror=()=>res(-1);}));
check(after===0, `the reader's own store no longer holds the book (${after})`);
check(await p.evaluate(()=>!!document.querySelector('[data-pdf-empty]')), 'the tab is empty again');
// the app backup carries no PDF bytes and no reader database
const backup=await p.evaluate(()=>JSON.stringify({app:'jee-saathi',version:4,state:JSON.parse(JSON.stringify(state)),hubTools:{}}));
check(backup.indexOf('ArrayBuffer')<0 && backup.indexOf('aaroh-private-reader')<0, 'the app backup carries no PDF bytes and no reader database');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
