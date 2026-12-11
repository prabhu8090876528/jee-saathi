/* Batch 716b — the PDF tab (row 55) as a thin entry to the existing reader. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'pdf716-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
const URL=`http://127.0.0.1:${port}/${PAGE}`;
const open=async(tab)=>{await p.goto(`${URL}#notebook`,{waitUntil:'domcontentloaded'});
  await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
  await new Promise(r=>setTimeout(r,3400));
  if(tab){await p.evaluate((t)=>{const x=document.querySelector('[data-notes-tab="'+t+'"]'); if(x)x.click();},tab); await new Promise(r=>setTimeout(r,900));}};
await open();
const tabs=await p.evaluate(()=>[...document.querySelectorAll('[data-notes-tab]')].map(x=>x.getAttribute('data-notes-tab')));
check(tabs.length===13 && tabs[12]==='pdf', `thirteen tabs, the last is PDF (${tabs.join(',')})`);
await open('pdf');
check(await p.evaluate(()=>/PDF reader/.test(document.body.innerText)), 'the heading reads "PDF reader"');
check(await p.evaluate(()=>/Open a PDF you picked from your device\./.test(document.body.innerText)), 'the sub line is exact');
check(await p.evaluate(()=>/The PDF stays on your device\. Only the page you reached is saved\./.test(document.body.innerText)), 'the device line is exact');
check(await p.evaluate(()=>!!document.querySelector('[data-pdf-empty]')), 'the empty state is shown with no saved places');
check(await p.evaluate(()=>{const a=document.querySelector('[data-pdf-open]');return !!a && a.getAttribute('href')==='reader/index.html'}), 'the Open reader button points at the existing reader');
// the reader itself opens (proving the entry is real, not decorative)
const href=await p.evaluate(()=>document.querySelector('[data-pdf-open]').getAttribute('href'));
const rp=await b.newPage(); await rp.setViewport({width:390,height:900});
await rp.goto(`${URL.replace(/[^/]*$/,'')}${href}`,{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,2500));
const reader=await rp.evaluate(()=>({title:document.title, hasLib:typeof window.pdfjsLib!=='undefined', text:(document.body.innerText||'').replace(/\n+/g,' | ').slice(0,120)}));
check(reader.hasLib, `the existing reader loads pdf.js at that path (${reader.text.slice(0,60)})`);
await rp.close();
// seed a place through the app's own store, as the reader records it
await p.evaluate(()=>new Promise(res=>{const q=indexedDB.open('aaroh-private-reader-proof-v2',1);
  q.onupgradeneeded=()=>{const d=q.result;if(!d.objectStoreNames.contains('books'))d.createObjectStore('books',{keyPath:'id'});};
  q.onsuccess=()=>{const d=q.result;try{const t=d.transaction('books','readwrite');
    t.objectStore('books').put({id:'p1',title:'NCERT Physics chapter 1',bytes:new ArrayBuffer(8),type:'application/pdf',savedAt:Date.now(),page:2});
    t.oncomplete=()=>{d.close();window.__pdfBooks=null;renderContent();res(1);};}catch(e){res(0)}};
  q.onerror=()=>res(0);}));
await p.waitForFunction(()=>{const t=document.querySelector('[data-pdf-tab]');return t&&t.getAttribute('data-pdf-ready')==='1'&&!!document.querySelector('[data-pdf-place]');},{timeout:20000,polling:100});
const card=await p.evaluate(()=>{const c=document.querySelector('[data-pdf-place]'); return c?c.innerText.replace(/\n/g,' | '):''});
check(/Page 2/.test(card), `the card shows "Page 2" — ${card.slice(0,80)}`);
check(/NCERT Physics chapter 1/.test(card), 'the card shows the file name');
check(await p.evaluate(()=>{const c=document.querySelector('[data-pdf-place]');return !!c && !!c.querySelector('[data-pdf-open]')}), 'the card carries its own Open reader button');
await p.reload({waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>typeof state!=='undefined',{timeout:20000});
await new Promise(r=>setTimeout(r,800));

const backup=await p.evaluate(()=>JSON.stringify({app:'jee-saathi',version:4,state:JSON.parse(JSON.stringify(state)),hubTools:{}}));
check(backup.indexOf('ArrayBuffer')<0 && backup.indexOf('aaroh-private-reader')<0, 'the app backup carries no PDF bytes');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.pdfPlaces;const v=validate(o);return Array.isArray(v.pdfPlaces)&&v.pdfPlaces.length===0}), 'an old backup without pdfPlaces loads it empty');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.pdfPlaces=[{id:'x',name:'X',page:99,pages:12,at:today()}];try{validate(o);return false}catch(e){return true}}), 'validate still refuses a bad pdfPlaces record in an old backup');
await p.evaluate(()=>{const x=document.querySelector('[data-notes-tab="pdf"]'); if(x)x.click();});
await new Promise(r=>setTimeout(r,800));
await p.evaluate(()=>{document.querySelector('[data-pdf-del]').click();});
await new Promise(r=>setTimeout(r,300));
await p.evaluate(()=>{document.querySelector('[data-pdf-del]').click();});
await new Promise(r=>setTimeout(r,800));
await p.waitForFunction(()=>!!document.querySelector('[data-pdf-empty]'),{timeout:20000,polling:100});
check(await p.evaluate(()=>!!document.querySelector('[data-pdf-empty]')), 'two-tap delete removes the saved place');
await open('notes');
check(await p.evaluate(()=>/YOUR OWN WORDS/.test(document.body.innerText)), 'the Notes tab still works');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
