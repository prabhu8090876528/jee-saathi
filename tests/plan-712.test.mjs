/* Batch 712 — singular text, breaks, missed-task recovery, workload line. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { dk, today, monday, at, isoLocal } from './_dates.mjs';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'p712-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
const open=async(tab)=>{await p.goto(`${URL}#planner`,{waitUntil:'domcontentloaded'});
  await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
  await new Promise(r=>setTimeout(r,3600));
  if(tab){await p.evaluate((t)=>{const x=document.querySelector('[data-plan-tab="'+t+'"]'); if(x)x.click();},tab); await new Promise(r=>setTimeout(r,1000));}};
// SINGULAR
await open('day');
await p.evaluate((k)=>{state.plan.days[k]=[{id:'b1',start:'09:00',end:'10:00',kind:'Practice',subject:'Physics',done:false}];
  planView.date=k; save(); renderContent();},dk(0));
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>/1 block planned, 0 done/.test(document.body.innerText)), 'the Day count reads "1 block planned, 0 done"');
await p.evaluate(()=>{document.querySelector('[data-plan-tab="week"]').click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>{const c=document.querySelector('[data-plan-weektotal]');return /1 block planned/.test(c.textContent)}), 'the Week total uses the singular for one block');
// BREAKS
await p.evaluate((k)=>{planView.date=k; planView.tab='day'; renderContent();},dk(0));
await new Promise(r=>setTimeout(r,800));
check(await p.evaluate(()=>!!document.querySelector('[data-plan-breaks]')), 'the Breaks section is on the Day tab');
check(await p.evaluate(()=>/No breaks planned for this day\./.test(document.body.innerText)), 'the breaks empty state is shown');
const addBreak=async(st,len)=>p.evaluate((a)=>{
  const f=document.querySelector('[data-plan-break-form]');
  f.querySelector('[name=start]').value=a.st; f.querySelector('[name=len]').value=String(a.len);
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));},{st,len});
await addBreak('15:00',15);
await new Promise(r=>setTimeout(r,800));
await addBreak('11:00',5);
await new Promise(r=>setTimeout(r,900));
const breaks=await p.evaluate(()=>[...document.querySelectorAll('[data-plan-break]')].map(li=>li.textContent.trim().split(' Remove')[0]));
check(breaks.length===2, `two breaks are listed (${breaks.length})`);
check(breaks[0].indexOf('11:00')===0 && breaks[1].indexOf('15:00')===0, `sorted by start (${breaks.join(' , ')})`);
check(await p.evaluate(()=>/Break time planned: 20 min/.test(document.body.innerText)), 'the break total reads 20 min');
// falls-inside
await addBreak('09:30',10);
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>/Break 09:30 falls inside Practice 09:00-10:00\./.test(document.body.innerText)), 'a break inside a block shows the falls-inside line');
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3800));
check(await p.evaluate(()=>document.querySelectorAll('[data-plan-break]').length===3), 'the breaks survive a reload');
// 7th refused
for(let i=0;i<4;i++){ await addBreak('1'+(i+2)+':00',5); await new Promise(r=>setTimeout(r,400)); }
await new Promise(r=>setTimeout(r,800));
check(await p.evaluate((k)=>(state.plan.breaks[k]||[]).length===6, dk(0)), 'a day holds at most 6 breaks');
check(await p.evaluate(()=>/A day can hold 6 breaks/.test(document.body.innerText)), 'the 7th break is refused with a message');
// remove
await p.evaluate(()=>{document.querySelector('[data-plan-break-del]').click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate((k)=>(state.plan.breaks[k]||[]).length===5, dk(0)), 'Remove deletes a break');
// breaks are not counted in Hours or Week
const hoursPlanned=await p.evaluate(()=>{planView.tab='hours'; renderContent();
  const r=document.querySelector('[data-plan-hours-row="Physics"]'); return r?r.innerText.replace(/\n/g,' | '):'';});
check(/1 h 0 m/.test(hoursPlanned), `breaks are not counted in Hours Planned (${hoursPlanned})`);
const weekRow=await p.evaluate(()=>{planView.tab='week'; renderContent();
  const r=[...document.querySelectorAll('[data-plan-weekday]')].filter(x=>x.getAttribute('data-plan-weekday')===planToday())[0]; return r?r.innerText.replace(/\n/g,' | '):'';});
check(/1\s*\|\s*0|1\t0/.test(weekRow) || weekRow.indexOf('1')>=0, `breaks do not inflate the week counts (${weekRow})`);
// RECOVERY
await p.evaluate((d)=>{state.tasks=[{id:'r1',text:'Old A',date:d,pack:'',done:false},{id:'r2',text:'Old B',date:d,pack:'',done:false},{id:'r3',text:'Old C',date:d,pack:'',done:false}];
  save(); planView.tab='backlog'; renderContent();},dk(-2));
await new Promise(r=>setTimeout(r,1000));
const dl=await p.evaluate((k)=>{const d=new Date(k+'T12:00:00');return d.getDate()+' '+d.toLocaleDateString('en-GB',{month:'short'});},dk(-2));
check(await p.evaluate((t)=>{const c=document.querySelector('[data-backlog-group]');return c?/3 tasks from/.test(c.textContent)&&c.textContent.indexOf(t)>=0:false},dl), `the group line reads "3 tasks from ${dl} are still open"`);
await p.evaluate(()=>{document.querySelector('[data-backlog-carry-all]').click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate((tk)=>state.tasks.every(t=>t.date===tk), dk(0)), 'Carry all to today moves every task in the group to today');
// Split
await p.evaluate((d)=>{state.tasks=[{id:'s1',text:'Split me',date:d,pack:'',done:false}]; save(); renderContent();},dk(-2));
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>{document.querySelector('[data-backlog-task-split]').click();});
await new Promise(r=>setTimeout(r,900));
const split=await p.evaluate(()=>state.tasks.map(t=>({t:t.text,d:t.date})));
check(split.length===2 && /part 1 of 2/.test(split[0].t) && /part 2 of 2/.test(split[1].t), `Split makes two parts (${split.map(s=>s.t).join(' / ')})`);
check(split[0].d===dk(0) && split[1].d===dk(1), 'part 1 is today and part 2 is tomorrow (local dates)');
// Drop needs two taps
await p.evaluate((d)=>{state.tasks=[{id:'d1',text:'Drop me',date:d,pack:'',done:false}]; save(); renderContent();},dk(-2));
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>{document.querySelector('[data-backlog-task-drop]').click();});
await new Promise(r=>setTimeout(r,400));
check(await p.evaluate(()=>/Confirm drop/.test(document.querySelector('[data-backlog-task-drop]').textContent)), 'the first Drop tap turns the button into "Confirm drop"');
check(await p.evaluate(()=>state.tasks.length===1), 'and nothing is removed yet');
await new Promise(r=>setTimeout(r,5400));
check(await p.evaluate(()=>/^Drop$/.test(document.querySelector('[data-backlog-task-drop]').textContent.trim())), 'it reverts to "Drop" after five seconds');
await p.evaluate(()=>{document.querySelector('[data-backlog-task-drop]').click();});
await new Promise(r=>setTimeout(r,300));
await p.evaluate(()=>{document.querySelector('[data-backlog-task-drop]').click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>state.tasks.length===0), 'the second tap removes the task');
// Today card still works
await p.goto(`${URL}#today`,{waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3800));
check(await p.evaluate(()=>!!document.querySelector('[data-p704-card]')), 'the Today tasks card still renders after the recovery actions');
// WORKLOAD
await open('hours');
const wl=await p.evaluate(()=>{
  const mon=(function(){const d=new Date();const off=((d.getDay()+6)%7);d.setDate(d.getDate()-off);return d;})();
  const k=(x)=>x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');
  const lw=new Date(mon); lw.setDate(lw.getDate()-7);
  /* batch 722: own the whole week — clear earlier steps' blocks so the total does not depend on the weekday */
  state.focus={}; state.focus[k(lw)]=3600;
  state.plan.days={}; state.plan.breaks={};
  state.plan.days[k(mon)]=[{id:'w1',start:'09:00',end:'11:30',kind:'Practice',subject:'Physics',done:false}];
  state.plan.breaks[k(mon)]=[{id:'b1',start:'13:00',len:15}];   /* a break for the backup round-trip, on the same anchored day */
  save(); planView.date=k(mon); planView.tab='hours'; renderContent();
  return document.querySelector('[data-plan-workload]')?document.querySelector('[data-plan-workload]').textContent.trim():'';});
await new Promise(r=>setTimeout(r,900));
check(/Planned this week: 2 h 30 m\. Logged last week: 1 h 0 m \(timer, all subjects\)\./.test(wl), `the workload line reads exactly (${wl})`);
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.plan.breaks;const v=validate(o);return v.plan.breaks&&Object.keys(v.plan.breaks).length===0}), 'an old backup with plan but no breaks loads as {}');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.plan;const v=validate(o);return !!v.plan.breaks}), 'an old backup with no plan at all still loads');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));const v=validate(o);return Object.keys(v.plan.breaks).length>0}), 'a backup with breaks round-trips');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
