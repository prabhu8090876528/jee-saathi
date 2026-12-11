/* Batch 729 — one calm toast when a Milestones rung is newly crossed. Real actions on the Today timer. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { dk, today } from './_dates.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'c729-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
if(process.env.FAKE_NOW){const __t=process.env.FAKE_NOW;await p.evaluateOnNewDocument((iso)=>{
  const fixed=new Date(iso).getTime(); const RealDate=Date;
  class FakeDate extends RealDate{ constructor(...a){ if(a.length===0) super(fixed); else super(...a); } static now(){ return fixed; } }
  window.Date=FakeDate;},__t);}
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
const open=async(route='today')=>{await p.goto(`http://127.0.0.1:${port}/${PAGE}#${route}`,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof state!=='undefined'&&!!document.querySelector('#content'),{timeout:25000,polling:150});};
const toastText=()=>p.evaluate(()=>{const r=document.querySelector('#toast-root');return r?r.textContent.trim():''});
const clearToast=()=>p.evaluate(()=>{const r=document.querySelector('#toast-root'); if(r) r.innerHTML='';});
await open('today');
// FIRST LOAD with existing progress must NOT toast, and must seed silently
await p.evaluate((days)=>{state.focus={}; days.forEach(k=>{state.focus[k]=10800;}); state.milestonesSeen={}; save(); renderContent();},[dk(0),dk(-1),dk(-2)]);   /* 3 h a day: 9 h total, streak 3 */
await clearToast();
await open('coverage');
await p.waitForFunction(()=>!!document.querySelector('[data-milestones]'),{timeout:20000,polling:150});
await new Promise(r=>setTimeout(r,600));
check((await toastText())==='', 'first load with existing progress shows no toast');
check(await p.evaluate(()=>{const s=state.milestonesSeen||{};return s.streak===3&&!s.hours}), `and it seeds milestonesSeen silently (${await p.evaluate(()=>JSON.stringify(state.milestonesSeen))})`);
// a focus block that crosses a rung: 9.5 h -> 10 h needs one more finished block
await open('today');
await p.evaluate((days)=>{state.focus={}; days.forEach(k=>{state.focus[k]=34560;}); state.milestonesSeen={hours:0,streak:0}; save(); renderContent();},[dk(0)]);   /* 9.6 h + a 25 min block = 10.02 h */
await clearToast();
await p.waitForFunction(()=>!!document.querySelector('[data-act="timer-toggle"]'),{timeout:20000,polling:150});
await new Promise(r=>setTimeout(r,500));
await p.evaluate(()=>document.querySelector('[data-act="timer-toggle"]').click());
for(let i=0;i<40;i++){ if(await p.evaluate(()=>state.timer&&state.timer.running===true)) break; await new Promise(r=>setTimeout(r,150)); }
/* with a faked clock Date.now() is frozen, so the block is ended by putting its end time in the past */
await p.evaluate(()=>{state.timer.end=Date.now()-1;});
await p.waitForFunction(()=>{const r=document.querySelector('#toast-root');return r&&/Milestone reached/.test(r.textContent);},{timeout:25000,polling:150});
const t1=await toastText();
check(/^Milestone reached: /.test(t1), `finishing a block that crosses a rung shows a toast (${t1})`);
check(/10 h/.test(t1), `the toast names the rung (${t1})`);
check(await p.evaluate(()=>state.milestonesSeen.hours===10), 'the rung is recorded as seen');
// reload does not repeat it
await clearToast();
await open('coverage');
await new Promise(r=>setTimeout(r,900));
check((await toastText())==='', 'a reload does not repeat the toast');
// two rungs at once -> one toast, the highest
await p.evaluate(()=>{state.milestonesSeen={hours:0,streak:0}; save();});
await clearToast();
await p.evaluate(()=>{ const r=milesCelebrate(); window.__lastRung=r; });
check((await toastText()).split('Milestone reached').length===2, `one toast only when several rungs are crossed (${await toastText()})`);
check(await p.evaluate(()=>window.__lastRung && window.__lastRung.id==='hours' && window.__lastRung.rung===10), 'and it names the highest rung');
// a streak that restarts and re-crosses a lower rung does not re-celebrate
await p.evaluate(()=>{state.milestonesSeen={streak:7}; state.focus={}; save(); renderContent();});
await clearToast();
await p.evaluate(()=>{ milesCelebrate(); });
check((await toastText())==='', 're-crossing a lower rung does not re-celebrate');
// old backup without the key
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.milestonesSeen;const v=validate(o);return !!v.milestonesSeen&&Object.keys(v.milestonesSeen).length===0}), 'an old backup without milestonesSeen loads with {}');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.milestonesSeen={hours:'x'};try{validate(o);return false}catch(e){return true}}), 'validate rejects a non-numeric rung');
check(!/NaN/.test(await p.evaluate(()=>document.body.innerText)), 'no NaN on the screen');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
