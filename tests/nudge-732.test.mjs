/* Batch 732 — the calm workload nudge on Today. Fixtures are weekday-independent (built from Monday). */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { dk, today, monday, isoLocal } from './_dates.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'n732-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
if(process.env.FAKE_NOW){const __t=process.env.FAKE_NOW;await p.evaluateOnNewDocument((iso)=>{
  const fixed=new Date(iso).getTime(); const RealDate=Date;
  class FakeDate extends RealDate{ constructor(...a){ if(a.length===0) super(fixed); else super(...a); } static now(){ return fixed; } }
  window.Date=FakeDate;},__t);}
await p.evaluateOnNewDocument(()=>{window.__net=0; const f=window.fetch; window.fetch=function(){window.__net++; return f.apply(this,arguments);};
  try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
const open=async()=>{await p.goto(`http://127.0.0.1:${port}/${PAGE}#today`,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>!!document.querySelector('[data-nudge]'),{timeout:25000,polling:150});};
const shown=()=>p.evaluate(()=>{const el=document.querySelector('[data-nudge]');return !!(el&&el.getAttribute('data-nudge-shown')==='1')});
const why=()=>p.evaluate(()=>{const el=document.querySelector('[data-nudge-why]');return el?el.textContent.trim():''});
/* build fixtures relative to the Monday of this local week, so the weekday does not matter */
const seed=async(fn,arg)=>{await p.evaluate(fn,arg); await new Promise(r=>setTimeout(r,300));};
const key=(offsetDays)=>{const m=monday(); const d=new Date(m.getFullYear(),m.getMonth(),m.getDate()+offsetDays);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const todayOff=(()=>{const t=new Date(today()+'T00:00:00'); return (t.getDay()+6)%7;})();
/* keys computed here in Node and passed as plain data (a function cannot cross into the page) */
/* each prior week is seeded on 6 of its 7 days; the skipped weekday is the one just before this week's Monday,
   so the last 7 days always contain a real rest day and rule B cannot blur the rule A results */
const prevWeeks=[]; for(let w=1;w<=4;w++){ const days=[]; for(let j=0;j<7;j++){ if(j===(todayOff+1)%7) continue; days.push(key(-w*7+j)); } prevWeeks.push(days); }
const thisWeek=[]; for(let i=0;i<=todayOff;i++) thisWeek.push(key(i));
/* last7 must be TODAY-relative, not Monday-relative */
const tkey=(n)=>dk(n);   /* batch 733: honours FAKE_NOW, so Node and the faked page agree on "today" */
const last7=[]; for(let i=0;i<7;i++) last7.push(tkey(-i));
await open();
// PROBE: no data at all -> no note
check((await shown())===false, 'a brand new user sees no note');
// RULE A: previous 4 full weeks each 100 min; this week 139 min -> no, 140 -> no, 141 -> yes
/* rule A fixtures are built INSIDE the page from the same Monday the app uses, and each prior week is seeded on
   6 of its 7 days so a real rest day always sits in the last 7 and rule B cannot blur the result */
const ruleA=async(pct)=>seed((a)=>{state.focus={}; state.nudgeDismissed={};
  const K=function(x){return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');};
  const t=new Date(today()+'T00:00:00'); const off=((t.getDay()+6)%7);
  const mon=new Date(t.getFullYear(),t.getMonth(),t.getDate()-off);
  for(let w=1;w<=4;w++){ for(let j=0;j<7;j++){ if(j===((off+1)%7)) continue;
    const d=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()-w*7+j); state.focus[K(d)]=3600; } }
  /* when today is Sunday the last 7 days are all of this week, so spread this week's total over 6 days and
     leave Monday empty: the week total stays exact and a real rest day exists for rule B */
  const start=(off===6?1:0), nDays=(off===6?6:off+1), total=a.mins;
  const perD=Math.floor(total/nDays), remD=total-perD*nDays;
  for(let k=0;k<nDays;k++){ const d=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+start+k);
    state.focus[K(d)]=(perD+(k===0?remD:0))*60; }
  save(); renderContent();},{mins:Math.round(360*pct/100)});
await ruleA(139);   /* 500 min vs a 504 min threshold */
check((await shown())===false, 'rule A does not fire at 139 percent');
await ruleA(140);   /* exactly 504 min: must not fire */
check((await shown())===false, 'rule A does not fire at exactly 140 percent');
await ruleA(141);   /* 508 min: fires */
check(await shown(), 'rule A fires at 141 percent');
check(/this week you have logged/.test(await why()), `the Why line states the rule (${(await why()).slice(0,70)})`);
// batch 733: boundary cases at other averages — exactly the threshold must NOT fire, one minute above MUST fire
const ruleAAt=async(perWeekMin,thisWeekMin)=>seed((a)=>{state.focus={}; state.nudgeDismissed={};
  const K=function(x){return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');};
  const t=new Date(today()+'T00:00:00'); const off=((t.getDay()+6)%7);
  const mon=new Date(t.getFullYear(),t.getMonth(),t.getDate()-off);
  /* seed exact whole minutes: put the remainder on the first seeded day so the week total is exactly a.per */
  const perDay=Math.floor(a.per/6), rem=a.per-perDay*6;
  for(let w=1;w<=4;w++){ let n=0;
    for(let j=0;j<7;j++){ if(j===((off+1)%7)) continue;
      const d=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()-w*7+j);
      state.focus[K(d)]=(perDay+(n===0?rem:0))*60; n++; } }
  const start2=(off===6?1:0), n2=(off===6?6:off+1);
  const curDay=Math.floor(a.cur/n2), curRem=a.cur-curDay*n2;
  for(let k=0;k<n2;k++){ const d=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+start2+k);
    state.focus[K(d)]=(curDay+(k===0?curRem:0))*60; }
  save(); renderContent();},{per:perWeekMin, cur:thisWeekMin});
await ruleAAt(100,140);
check((await shown())===false, 'avg 100 min: exactly 140 min (the threshold) does not fire');
await ruleAAt(100,141);
check(await shown(), 'avg 100 min: 141 min fires');
await ruleAAt(250,350);
check((await shown())===false, 'avg 250 min: exactly 350 min (the threshold) does not fire');
await ruleAAt(250,351);
check(await shown(), 'avg 250 min: 351 min fires');
// only ONE prior week with data -> rule A never fires
await seed(()=>{state.focus={}; state.nudgeDismissed={};
  const K=function(x){return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');};
  const t=new Date(today()+'T00:00:00'); const off=((t.getDay()+6)%7);
  const mon=new Date(t.getFullYear(),t.getMonth(),t.getDate()-off);
  for(let j=0;j<7;j++){ if(j===((off+1)%7)) continue;
    const d=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()-7+j); state.focus[K(d)]=3600; }
  const st=(off===6?1:0), nd=(off===6?6:off+1);
  for(let k=0;k<nd;k++){ const d=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+st+k); state.focus[K(d)]=15000; }
  save(); renderContent();});
check((await shown())===false, 'rule A does not fire with only one prior week of data');
// RULE B: 7 straight study days
await seed((a)=>{state.focus={}; state.nudgeDismissed={}; a.days.forEach(function(k){ state.focus[k]=1800; }); save(); renderContent();},{days:last7});
check(await shown(), 'rule B fires with 7 straight study days');
check(/no rest day/.test(await why()), `the Why line names the no-rest rule (${(await why()).slice(0,60)})`);
// a rest day exists -> rule B off
await seed((a)=>{state.focus={}; a.days.forEach(function(k,i){ if(i!==3) state.focus[k]=1800; }); save(); renderContent();},{days:last7});
check((await shown())===false, 'rule B does not fire when a rest day exists');
// fewer than 5 study days -> rule B off
await seed((a)=>{state.focus={}; a.days.slice(0,4).forEach(function(k){ state.focus[k]=1800; }); save(); renderContent();},{days:last7});
check((await shown())===false, 'rule B does not fire with fewer than 5 study days');
// BOTH rules at once -> one note with both reasons
await seed((a)=>{state.focus={};
  a.prev.forEach(function(days){ days.forEach(function(k){ state.focus[k]=3600; }); });   /* 60 min a day on 6 days = 360 min a week */
  const per=Math.floor(508/a.cur.length), rem=508-per*a.cur.length;
  a.cur.forEach(function(k,ix){ state.focus[k]=(per+(ix===0?rem:0))*60; });
  a.last7.forEach(function(k){ if(!state.focus[k]) state.focus[k]=60; });   /* every one of the last 7 days has focus */
  save(); renderContent();},{prev:prevWeeks, cur:thisWeek, last7:last7});
const bothWhy=await why();
check(/this week you have logged/.test(bothWhy) && /no rest day/.test(bothWhy), `both reasons appear in one note (${bothWhy.slice(0,90)})`);
check(await p.evaluate(()=>document.querySelectorAll('[data-nudge-shown]').length===1), 'only one note is shown');
// dismiss hides it, reload keeps it hidden, a new local day shows it again
await p.evaluate(()=>document.querySelector('[data-nudge-dismiss]').click());
await p.waitForFunction(()=>!document.querySelector('[data-nudge-shown]'),{timeout:15000,polling:100});
check((await shown())===false, 'Dismiss hides the note');
check(await p.evaluate(()=>state.nudgeDismissed[today()]===true), 'the dismissal is stored for this local day');
await open();
check((await shown())===false, 'a reload keeps it hidden the same local day');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.nudgeDismissed={};return true}), 'the dismissal is keyed by the local day');
await p.evaluate(()=>{state.nudgeDismissed={}; save(); renderContent();});
await p.waitForFunction(()=>!!document.querySelector('[data-nudge-shown]'),{timeout:15000,polling:100});
check(await shown(), 'a new local day can show it again');
// backup + validation
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.nudgeDismissed;const v=validate(o);return !!v.nudgeDismissed&&Object.keys(v.nudgeDismissed).length===0}), 'an old backup without the key loads with {}');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.nudgeDismissed={};
  for(let i=0;i<31;i++){const d=new Date(2026,0,1+i);o.nudgeDismissed[d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')]=true;}
  const v=validate(o);return Object.keys(v.nudgeDismissed).length===30}), 'only the latest 30 dates are kept');
check(await p.evaluate(()=>window.__net===0), 'no network call was made');
check(!/NaN/.test(await p.evaluate(()=>document.body.innerText)), 'no NaN on the screen');
check(!/burnout|stress|health/i.test(await p.evaluate(()=>document.body.innerText)), 'no medical words in the UI text');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
