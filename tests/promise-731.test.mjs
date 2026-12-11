/* Batch 731 — daily promise on Today + the plain-text week box on Progress. Local only. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { dk, today } from './_dates.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'pr731-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
if(process.env.FAKE_NOW){const __t=process.env.FAKE_NOW;await p.evaluateOnNewDocument((iso)=>{
  const fixed=new Date(iso).getTime(); const RealDate=Date;
  class FakeDate extends RealDate{ constructor(...a){ if(a.length===0) super(fixed); else super(...a); } static now(){ return fixed; } }
  window.Date=FakeDate;},__t);}
await p.evaluateOnNewDocument(()=>{window.__net=0; const f=window.fetch; window.fetch=function(){window.__net++; return f.apply(this,arguments);};
  try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
const open=async(r)=>{await p.goto(`http://127.0.0.1:${port}/${PAGE}#${r}`,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof state!=='undefined'&&!!document.querySelector('#content'),{timeout:25000,polling:150});};
const line=()=>p.evaluate(()=>(document.querySelector('[data-promise-line]')||{textContent:''}).textContent.trim());
await open('today');
// PROBE the Today route
check(await p.evaluate(()=>!!document.querySelector('[data-promise]')), 'the Daily promise row is on the Today timer card');
check(await p.evaluate(()=>document.querySelectorAll('[data-promise-set]').length===4), 'four promise chips are offered');
check(await p.evaluate(()=>{const c=document.querySelector('[data-promise-set]');return Math.round(c.getBoundingClientRect().height)>=44}), 'the chips are 44 px tall');
check((await line())==='No promise set.', 'with no promise the line says so');
// real tap
await p.evaluate(()=>document.querySelector('[data-promise-set="90"]').click());
await p.waitForFunction(()=>/Promise 90 min/.test((document.querySelector('[data-promise-line]')||{textContent:''}).textContent),{timeout:15000,polling:100});
check((await line()).indexOf('Promise 90 min. Done 0 min.')===0, `setting 90 shows the promise and today's minutes (${await line()})`);
check(await p.evaluate(()=>state.promises[today()]===90), 'the promise is stored under the local today');
// reload keeps it
await open('today');
check((await line()).indexOf('Promise 90 min')===0, 'the promise survives a reload');
// the real timer finisher moves the line
await p.waitForFunction(()=>!!document.querySelector('[data-act="timer-toggle"]'),{timeout:20000,polling:150});
await new Promise(r=>setTimeout(r,500));
await p.evaluate(()=>document.querySelector('[data-act="timer-toggle"]').click());
for(let i=0;i<40;i++){ if(await p.evaluate(()=>state.timer&&state.timer.running===true)) break; await new Promise(r=>setTimeout(r,150)); }
await p.evaluate(()=>{state.timer.end=Date.now()-1;});
await p.waitForFunction(()=>/Done 2[0-9] min|Done [3-9][0-9] min|Done [1-9][0-9] min/.test((document.querySelector('[data-promise-line]')||{textContent:''}).textContent),{timeout:25000,polling:150});
check(/Done 25 min/.test(await line()), `the finished block changes the line (${await line()})`);
// past day kept / not kept
await p.evaluate((a)=>{state.promises[a[0]]=60; state.focus[a[0]]=4200; state.promises[a[1]]=60; state.focus[a[1]]=1800; save(); renderContent();},[dk(-1),dk(-2)]);
await open('coverage');
await p.waitForFunction(()=>!!document.querySelector('[data-weekcopy-text]'),{timeout:25000,polling:150});
const txt=await p.evaluate(()=>document.querySelector('[data-weekcopy-text]').value);
const lines=txt.split('\n').filter(x=>x.trim());
check(lines.length===8, `the week box has 7 day lines plus a totals line (${lines.length})`);
check(/promise 60, studied 70, kept/.test(txt), 'a past day at or above its promise reads kept');
check(/promise 60, studied 30, not kept/.test(txt), 'a past day below its promise reads not kept');
check(/Kept \d+ of \d+ promises this week\./.test(txt), 'the totals line is present');
check(/no promise, studied/.test(txt), 'days with no promise say "no promise"');
check(/Copy my week \(you paste it yourself\)/.test(await p.evaluate(()=>document.body.innerText)), 'the button label is exact');
// weekday labels land on the right days
const wd=await p.evaluate(()=>new Date(today()+'T00:00:00').toLocaleDateString('en-GB',{weekday:'short'}));
check(lines[lines.length-2].indexOf(wd)===0, `today's line starts with its own weekday (${lines[lines.length-2].slice(0,24)})`);
// select all works and no network call is made
await p.evaluate(()=>document.querySelector('[data-weekcopy-select]').click());
await new Promise(r=>setTimeout(r,400));
check(await p.evaluate(()=>{const t=document.querySelector('[data-weekcopy-text]');return document.activeElement===t}), 'Select all focuses the box for a manual copy');
check(await p.evaluate(()=>window.__net===0), 'no network call was made');
// backup + validation rules
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.promises;const v=validate(o);return !!v.promises&&Object.keys(v.promises).length===0}), 'an old backup without promises loads with {}');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.promises={};
  for(let i=0;i<61;i++){const d=new Date(2026,0,1+i);const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');o.promises[k]=30;}
  const v=validate(o);return Object.keys(v.promises).length===60}), 'the 61st date is pruned to 60');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.promises[today()]=601;try{validate(o);return false}catch(e){return true}}), 'minutes over 600 are rejected');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.promises[today()]=-1;try{validate(o);return false}catch(e){return true}}), 'negative minutes are rejected');
check(!/NaN/.test(await p.evaluate(()=>document.body.innerText)), 'no NaN on the screen');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
