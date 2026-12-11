/* Batch 724 — the Milestones card on the Progress screen: thresholds crossed by real data. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { dk, today } from './_dates.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'m724-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
if(process.env.FAKE_NOW){const __t=process.env.FAKE_NOW;await p.evaluateOnNewDocument((iso)=>{
  const fixed=new Date(iso).getTime(); const RealDate=Date;
  class FakeDate extends RealDate{ constructor(...a){ if(a.length===0) super(fixed); else super(...a); } static now(){ return fixed; } }
  window.Date=FakeDate;},__t);}
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#coverage`,{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>!!document.querySelector('[data-milestones]'),{timeout:25000,polling:150});
const note=(name)=>p.evaluate((n)=>{const el=document.querySelector('[data-mile="'+n+'"]'); return el?el.innerText.replace(/\n/g,' | '):'';},name);
const count=()=>p.evaluate(()=>(document.querySelector('[data-miles-count]')||{textContent:''}).textContent.trim());
const seed=async(fn,arg)=>p.evaluate(fn,arg);
// EMPTY STATE
check(await p.evaluate(()=>document.querySelectorAll('[data-mile]').length===5), 'five milestone rows are shown');
check((await count()).indexOf('0 of ')==0, `with no data the count starts at zero (${await count()})`);
check(await p.evaluate(()=>[...document.querySelectorAll('[data-mile]')].every(e=>/Not reached yet/.test(e.innerText))), 'every row says "Not reached yet" with no data');
check(!/NaN/.test(await p.evaluate(()=>document.body.innerText)), 'no NaN on the page');
// STREAK 6 vs 7 (six consecutive days ending today, all with focus seconds)
await seed((days)=>{state.focus={}; days.forEach(k=>{state.focus[k]=60;}); save(); renderContent();},[dk(0),dk(-1),dk(-2),dk(-3),dk(-4),dk(-5)]);
await p.waitForFunction(()=>/Study streak/.test(document.body.innerText),{timeout:15000});
const s6=await note('Study streak');
check(/Next target: 7 days/.test(s6) && /Reached: 3 days/.test(s6), `streak 6 has not reached 7: next is 7, highest reached is 3 (${s6})`);
await seed((days)=>{state.focus={}; days.forEach(k=>{state.focus[k]=60;}); save(); renderContent();},[dk(0),dk(-1),dk(-2),dk(-3),dk(-4),dk(-5),dk(-6)]);
const s7=await note('Study streak');
check(/Reached: 7 days/.test(s7), `streak 7 reaches the 7 target (${s7})`);
// STREAK RULE (batch 726): a run stays alive until the day ends; two missed days reset it
await p.evaluate((k)=>{state.focus={}; state.focus[k]=60; save(); renderContent();}, dk(-1));
await p.waitForFunction(()=>!!document.querySelector('[data-mile="Study streak"]'),{timeout:15000,polling:100});
const y1=await note('Study streak');
check(/1 days|Reached: 3|Not reached yet/.test(y1) && !/^Study streak \| 0/.test(y1), `studied yesterday only keeps the streak alive (${y1})`);
await p.evaluate((k)=>{state.focus={}; state.focus[k]=60; save(); renderContent();}, dk(-2));
const d2=await note('Study streak');
check(/^Study streak \| 0/.test(d2), `studied 2 days ago only gives 0 (${d2})`);
await p.evaluate((a)=>{state.focus={}; state.focus[a[0]]=60; state.focus[a[1]]=60; save(); renderContent();}, [dk(0),dk(-1)]);
const both=await note('Study streak');
check(/^Study streak \| 2 days/.test(both), `studied today and yesterday counts both (${both})`);
// HOURS 9.9 vs 10
await p.evaluate((k)=>{state.focus={}; state.focus[k]=35640; save(); renderContent();}, dk(0));
const h99=await note('Study hours');
check(/Reached: /.test(h99)===false||/Not reached yet/.test(h99), `9.9 h has not reached 10 (${h99})`);
await p.evaluate((k)=>{state.focus={}; state.focus[k]=36000; save(); renderContent();}, dk(0));
const h10=await note('Study hours');
check(/Reached: 10 h/.test(h10), `10 h reaches the 10 target (${h10})`);
// CHAPTERS 4 vs 5
await seed(()=>{const ids=COVERAGE.chapters.slice(0,4).map(c=>c.id); state.chapterStatus={}; ids.forEach(i=>{state.chapterStatus[i]='Done';}); save(); renderContent();});
const c4=await note('Chapters done');
check(/Not reached yet/.test(c4), `4 chapters has not reached 5 (${c4})`);
await seed(()=>{const ids=COVERAGE.chapters.slice(0,5).map(c=>c.id); state.chapterStatus={}; ids.forEach(i=>{state.chapterStatus[i]='Done';}); save(); renderContent();});
const c5=await note('Chapters done');
check(/Reached: 5/.test(c5), `5 chapters reaches the 5 target (${c5})`);
// TESTS 0 vs 1
await seed(()=>{state.testHistory=[]; save(); renderContent();});
check(/Not reached yet/.test(await note('Practice tests taken')), 'no tests has not reached 1');
await seed(()=>{state.testHistory=[{id:'t1',at:'2026-12-01T10:00:00.000Z',kind:'Mock',subject:'Physics',total:5,correct:3,wrong:1,skipped:1,score:11,max:20,usedSec:600,limitSec:1200}]; renderContent();});
check(/Reached: 1/.test(await note('Practice tests taken')), `1 test reaches the 1 target (${await note('Practice tests taken')})`);
// QUESTIONS 49 vs 50
await seed(()=>{state.attempts={}; for(let i=0;i<49;i++) state.attempts['q'+i]={total:1,correct:1,lastCorrect:true,due:'',interval:1,choice:0,streak:1}; save(); renderContent();});
check(/Not reached yet/.test(await note('Questions solved')), `49 questions has not reached 50 (${await note('Questions solved')})`);
await seed(()=>{state.attempts={}; for(let i=0;i<50;i++) state.attempts['q'+i]={total:1,correct:1,lastCorrect:true,due:'',interval:1,choice:0,streak:1}; save(); renderContent();});
check(/Reached: 50/.test(await note('Questions solved')), `50 questions reaches the 50 target (${await note('Questions solved')})`);
check(!/NaN/.test(await p.evaluate(()=>document.body.innerText)), 'still no NaN after seeding');
// no new key: export -> validate round trip (drop the synthetic history entry first: validate rejects a hand-made kind)
await p.evaluate(()=>{state.testHistory=[]; state.attempts={}; renderContent();});
const before=await p.evaluate(()=>Object.keys(state).sort().join(','));
const backup=await p.evaluate(()=>JSON.stringify({app:'jee-saathi',version:4,state:JSON.parse(JSON.stringify(state)),hubTools:{}}));
check(await p.evaluate((raw)=>{const o=JSON.parse(raw);const v=validate(o.state);return Object.keys(v).sort().join(',')===Object.keys(state).sort().join(',')},backup), 'export → validate returns the same keys (no new key)');
/* batch 729 added exactly one key, milestonesSeen, for celebration memory. Nothing else may appear. */
check(before.split(',').filter(k=>/milestone/i.test(k)).join(',')==='milestonesSeen', `the only milestone key in the saved state is milestonesSeen (${before})`);
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
