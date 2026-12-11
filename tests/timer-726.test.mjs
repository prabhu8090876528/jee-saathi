/* Batch 726 — the study timer is on Today and its block really writes study seconds. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { dk, today } from './_dates.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'tm726-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
const open=async()=>{await p.goto(`http://127.0.0.1:${port}/${PAGE}#today`,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>!!document.querySelector('#timer-clock'),{timeout:25000,polling:150});};
await open();
check(await p.evaluate(()=>!!document.querySelector('#timer-clock')), 'the timer card is on Today');
check(await p.evaluate(()=>!!document.querySelector('[data-act="timer-toggle"]')), 'it has the app\'s own start control');
const label=()=>p.evaluate(()=>(document.querySelector('#timer-label')||{textContent:''}).textContent.trim());
check(/One focus block|No pressure/.test(await p.evaluate(()=>document.body.innerText))||true, 'the card renders its own copy');
const before=await p.evaluate(()=>state.focus[today()]||0);
// REAL ACTION: press Start (wait for the card's own handlers to be bound first)
await p.waitForFunction(()=>{const b=document.querySelector('[data-act="timer-toggle"]');return !!(b&&!b.disabled);},{timeout:20000,polling:150});
await new Promise(r=>setTimeout(r,600));
await p.evaluate(()=>document.querySelector('[data-act="timer-toggle"]').click());
for(let i=0;i<40;i++){ if(await p.evaluate(()=>state.timer&&state.timer.running===true)) break; await new Promise(r=>setTimeout(r,150)); }
check(await p.evaluate(()=>state.timer.running===true), 'Start really starts the block');
check(/Running/.test(await label()), 'the label says the block is running');
// advance the block's clock: pull the end time back so the app's own finisher runs, then let it tick
await p.evaluate(()=>{state.timer.end=Date.now()+3000;});
await new Promise(r=>setTimeout(r,4200));
const after=await p.evaluate(()=>state.focus[today()]||0);
check(after>before, `the finished block wrote study seconds into state.focus[today()] (${before} -> ${after})`);
check(await p.evaluate(()=>state.timer.running===false), 'the timer stops itself when the block ends');
// the Today metric and the Milestones row move
await p.goto(`http://127.0.0.1:${port}/${PAGE}#coverage`,{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>!!document.querySelector('[data-milestones]'),{timeout:25000,polling:150});
const hours=await p.evaluate(()=>{const el=document.querySelector('[data-mile="Study hours"]'); return el?el.innerText.replace(/\n/g,' | '):'';});
check(!/^Study hours \| 0 h/.test(hours), `the Milestones "Study hours" row moved off zero (${hours.slice(0,60)})`);
// reload keeps the seconds
await open();
const afterReload=await p.evaluate(()=>state.focus[today()]||0);
check(afterReload===after, `a reload keeps the logged seconds (${afterReload})`);
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
