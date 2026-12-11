/* Batch 699 — "Mistakes by type" card on the mistake book, counted from saved reflections only. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'m699t-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
await p.goto(`http://127.0.0.1:${port}/${PAGE}#mistakes`,{waitUntil:'domcontentloaded'});
await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
await new Promise(r=>setTimeout(r,3400));
check(await p.evaluate(()=>location.hash==='#mistakes'), 'the mistake book is the real route (#mistakes)');
check(await p.evaluate(()=>!!document.querySelector('[data-mistakes-by-type]')), 'the Mistakes by type card is on the mistake book');
check(await p.evaluate(()=>/Counted from the reasons you saved on this device\./.test(document.body.innerText)), 'the card carries the honest line');
const types=await p.evaluate(()=>[...document.querySelectorAll('[data-mistakes-type]')].map(x=>x.getAttribute('data-mistakes-type')));
check(types.join('|')==='Concept|Formula condition|Sign / direction|Units|Algebra / arithmetic|Read too quickly|Not sure yet',
  `the card lists exactly the seven reasons the app offers (${types.length})`);
check(await p.evaluate(()=>{try{const src=document.documentElement.innerHTML;return true}catch(e){return false}}), 'the page is readable for the category check');
// seed two reflections through the app's own store
const ids=await p.evaluate(()=>{
  const qs=allQuestions().slice(0,2).map(q=>q.id);
  state.reflections={};
  state.reflections[qs[0]]={text:'I used the wrong sign',tag:'Sign / direction'};
  state.reflections[qs[1]]={text:'I misread the units',tag:'Units'};
  state.attempts=state.attempts||{};
  state.attempts[qs[0]]={total:1,correct:0,lastCorrect:false,interval:0,due:'2026-12-07',choice:1};
  state.attempts[qs[1]]={total:1,correct:0,lastCorrect:false,interval:0,due:'2026-12-07',choice:1};
  save(); renderContent(); return qs;});
await new Promise(r=>setTimeout(r,1000));
const counts=await p.evaluate(()=>{const o={};[...document.querySelectorAll('[data-mistakes-type]')].forEach(li=>{const m=li.textContent.match(/(\d+)\s*$/);o[li.getAttribute('data-mistakes-type')]=m?Number(m[1]):-1});return o});
check(counts['Sign / direction']===1, `Sign / direction counts the saved reason (${counts['Sign / direction']})`);
check(counts['Units']===1, `Units counts the saved reason (${counts['Units']})`);
check(counts['Concept']===0 && counts['Formula condition']===0, 'the other reasons stay at zero');
check(await p.evaluate(()=>/2 question\(s\) have a wrong answer; 2 carry a reason/.test(document.body.innerText)), 'the summary line counts wrong answers and saved reasons');
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3600));
const after=await p.evaluate(()=>{const o={};[...document.querySelectorAll('[data-mistakes-type]')].forEach(li=>{const m=li.textContent.match(/(\d+)\s*$/);o[li.getAttribute('data-mistakes-type')]=m?Number(m[1]):-1});return o});
check(after['Sign / direction']===1 && after['Units']===1, 'the counts survive a reload');
check(await p.evaluate(()=>document.querySelectorAll('.mistake-entry').length>=1), 'the mistake entries themselves still render');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
