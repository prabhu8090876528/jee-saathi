/* Batch 708 — "Personal bests" card on #coverage, counted from saved study minutes only. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { dk, today, monday, at, isoLocal } from './_dates.mjs';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'b708t-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
const open=async()=>{await p.goto(`${URL}#coverage`,{waitUntil:'domcontentloaded'});
  await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
  await new Promise(r=>setTimeout(r,3400));};
const card=()=>p.evaluate(()=>{const c=document.querySelector('[data-personal-bests]');return c?c.innerText.replace(/\n/g,' | '):'';});
await open();
check((await card()).length===0, 'with no study minutes saved the card shows nothing at all');
// seed a known history: a 3-day run, then a gap, then 2 days; the biggest day is 90 minutes
const seed=await p.evaluate(()=>{
  const day=(n)=>{const d=new Date();d.setDate(d.getDate()-n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
  state.focus={};
  state.focus[day(0)]=1200; state.focus[day(1)]=1800; state.focus[day(2)]=600;   // 3 in a row
  state.focus[day(6)]=900;  state.focus[day(7)]=5400;                             // 2 in a row, big day 90 min
  save(); renderContent();
  return {d0:day(0),d1:day(1),d2:day(2),d7:day(7)};
});
await new Promise(r=>setTimeout(r,1200));
let t=await card();
check(t.length>0, `the Personal bests card renders on #coverage — ${t.slice(0,140)}`);
check(/Counted from the study minutes saved on this device\. Nothing is generated\./.test(t), 'the card carries the honest line');
check(await p.evaluate(()=>!!document.querySelector('[data-best-line="run"]')), 'the run line is shown when the data exists');
check(/Longest run of study days in a row — 3/.test(t), `the longest run is 3 days — ${t.slice(0,140)}`);
check(/Most study minutes in one day — 90 min/.test(t), 'the biggest day is 90 minutes');
const dm=seed.d7.split('-'); const shown=dm[2]+'/'+dm[1]+'/'+dm[0];
check(t.indexOf(shown)>0, `the biggest day is labelled with the LOCAL date (${shown})`);
check(/Questions answered in one day is not shown/.test(t), 'the card says honestly why questions-per-day is missing');
// a single day gives a run of 1 and still shows
await p.evaluate(()=>{const day=(n)=>{const d=new Date();d.setDate(d.getDate()-n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
  state.focus={}; state.focus[day(0)]=300; save(); renderContent();});
await new Promise(r=>setTimeout(r,1000));
t=await card();
check(/Longest run of study days in a row — 1/.test(t), 'one studied day gives a run of 1');
check(/Most study minutes in one day — 5 min/.test(t), 'one day of 300 s shows 5 min');
// days with zero minutes do not break or extend a run
await p.evaluate(()=>{const day=(n)=>{const d=new Date();d.setDate(d.getDate()-n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
  state.focus={}; state.focus[day(0)]=60; state.focus[day(1)]=0; state.focus[day(2)]=60; state.focus[day(3)]=60;
  save(); renderContent();});
await new Promise(r=>setTimeout(r,1000));
t=await card();
check(/Longest run of study days in a row — 2/.test(t), `a zero-minute day breaks the run (${t.match(/Longest run[^—]*— (\d+)/)?.[1]})`);
// persistence and backups
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3600));
check((await card()).length>0, 'the card survives a reload');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.focus;return !!validate(o)}), 'an old backup without focus still validates (batch 702 default)');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));return Object.keys(validate(o).focus).length>0}), 'a backup with focus round-trips');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
