/* Batch 728 — distraction chips inside the Today timer card. Real taps, local days. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { dk } from './_dates.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'d728-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
if(process.env.FAKE_NOW){const __t=process.env.FAKE_NOW;await p.evaluateOnNewDocument((iso)=>{
  const fixed=new Date(iso).getTime(); const RealDate=Date;
  class FakeDate extends RealDate{ constructor(...a){ if(a.length===0) super(fixed); else super(...a); } static now(){ return fixed; } }
  window.Date=FakeDate;},__t);}
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
const open=async()=>{await p.goto(`http://127.0.0.1:${port}/${PAGE}#today`,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>!!document.querySelector('[data-distract-tap]'),{timeout:25000,polling:150});};
const line=()=>p.evaluate(()=>(document.querySelector('[data-distract-line]')||{textContent:''}).textContent.trim());
await open();
// PROBE, not seeded: the chips must be reachable on the Today route itself
check(await p.evaluate(()=>document.querySelectorAll('[data-distract-tap]').length===5), 'five distraction chips are on the Today timer card');
check(await p.evaluate(()=>{const c=document.querySelector('[data-distract-tap]');return Math.round(c.getBoundingClientRect().height)>=44}), 'the chips are 44 px tall');
check((await line())==='No distractions logged today.', 'the empty line reads exactly');
// real taps
await p.evaluate(()=>document.querySelector('[data-distract-tap="phone"]').click());
await new Promise(r=>setTimeout(r,500));
await p.evaluate(()=>document.querySelector('[data-distract-tap="phone"]').click());
await new Promise(r=>setTimeout(r,500));
await p.evaluate(()=>document.querySelector('[data-distract-tap="noise"]').click());
await p.waitForFunction(()=>/Today: 3 distractions/.test((document.querySelector('[data-distract-line]')||{textContent:''}).textContent),{timeout:15000,polling:100});
check((await line())==='Today: 3 distractions (Phone 2, Noise 1)', `the line reads exactly (${await line()})`);
check(await p.evaluate(()=>state.distractLog[today()].phone===2 && state.distractLog[today()].noise===1), 'the counts are stored under the local today');
// taps do not touch focus
const focusBefore=await p.evaluate(()=>JSON.stringify(state.focus));
await p.evaluate(()=>document.querySelector('[data-distract-tap="thoughts"]').click());
await new Promise(r=>setTimeout(r,400));
check(await p.evaluate((f)=>JSON.stringify(state.focus)===f,focusBefore), 'taps never touch state.focus');
// undo removes the last tap only
await p.evaluate(()=>document.querySelector('[data-distract-undo]').click());
await new Promise(r=>setTimeout(r,500));
check(await p.evaluate(()=>!state.distractLog[today()].thoughts), 'Undo removes the last tap');
check((await line())==='Today: 3 distractions (Phone 2, Noise 1)', 'the line returns to the previous counts');
// reload keeps the counts
await open();
check((await line())==='Today: 3 distractions (Phone 2, Noise 1)', 'the counts survive a reload');
// a new local day starts at zero: yesterday's taps do not show today
await p.evaluate((k)=>{state.distractLog[k]={phone:4}; save(); renderContent();}, dk(-1));
await p.waitForFunction(()=>!!document.querySelector('[data-distract-line]'),{timeout:15000,polling:100});
check((await line())==='Today: 3 distractions (Phone 2, Noise 1)', `yesterday's counts do not appear on today's line (${await line()})`);
check(await p.evaluate((k)=>state.distractLog[k]&&state.distractLog[k].phone===4, dk(-1)), 'yesterday keeps its own counts');
// a new local day starts at zero
const day=await p.evaluate(()=>today());
check(await p.evaluate(()=>Object.keys(state.distractLog).length>=1 && !!state.distractLog[today()]), `the local today is stored (${day})`);
// old backup without the key
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.distractLog;const v=validate(o);return !!v.distractLog&&Object.keys(v.distractLog).length===0}), 'an old backup without the key loads with {}');
// pruning: 61 dates keeps the latest 60
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.distractLog={};
  for(let i=0;i<61;i++){const d=new Date(2026,0,1+i);const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    o.distractLog[k]={phone:1};}
  const v=validate(o); const ks=Object.keys(v.distractLog).sort();
  return ks.length===60 && ks[0]==='2026-01-02';}), 'the 61st date is pruned, keeping the latest 60');
// validate rejects junk
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.distractLog={'2026-12-08':{phone:-1}};try{validate(o);return false}catch(e){return true}}), 'validate rejects a negative count');
check(!/NaN/.test(await p.evaluate(()=>document.body.innerText)), 'no NaN on the screen');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
