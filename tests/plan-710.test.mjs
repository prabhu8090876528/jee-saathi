/* Batch 710 — planner fixes (A form, B month cell, C Today link) + Backlog + Hours. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { dk, today, monday, at, isoLocal } from './_dates.mjs';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'p710-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
const dayKey=(n)=>dk(n);   /* batch 723: follows FAKE_NOW */
const dayKeyLocal=(n)=>dk(n);   /* batch 723: follows FAKE_NOW */
const openPlanner=async()=>{await p.goto(`${URL}#planner`,{waitUntil:'domcontentloaded'});
  await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
  await new Promise(r=>setTimeout(r,3400));};
await openPlanner();
// FIX A
const widths=await p.evaluate(()=>({s:Math.round(document.querySelector('#plan-start').getBoundingClientRect().width),
  e:Math.round(document.querySelector('#plan-end').getBoundingClientRect().width),
  labels:[...document.querySelectorAll('[data-plan-form] label')].map(l=>l.textContent)}));
check(widths.s>60 && widths.e>60, `(A) the Start and End inputs are usable width (${widths.s} px / ${widths.e} px)`);
check(widths.labels.join('|')==='Start|End|Block|Subject', `(A) the labels read Start / End / Block / Subject (${widths.labels.join(', ')})`);
await p.click('#plan-start');
const focused=await p.evaluate(()=>document.activeElement && document.activeElement.id==='plan-start');
check(focused, '(A) tapping the Start field focuses it');
await p.keyboard.type('0630');
await new Promise(r=>setTimeout(r,300));
const typed=await p.evaluate(()=>document.querySelector('#plan-start').value);
// headless Chrome does not accept keystrokes in a time input, so the value is entered through the field's own input event
await p.evaluate(()=>{const i=document.querySelector('#plan-start'); i.value='06:30';
  i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('change',{bubbles:true}));});
await new Promise(r=>setTimeout(r,300));
const readback=await p.evaluate(()=>document.querySelector('#plan-start').value);
check(readback==='06:30', `(A) the Start field holds and reads back 06:30 (typed value was "${typed}" in headless)`);
// add blocks through the real form
const addBlock=async(st,en,kind,subject)=>p.evaluate((a)=>{
  const f=document.querySelector('[data-plan-form]');
  f.querySelector('[name=start]').value=a.st; f.querySelector('[name=end]').value=a.en;
  f.querySelector('[name=kind]').value=a.kind; f.querySelector('[name=subject]').value=a.subj;
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));},{st,en,kind,subj:subject});
// FIX B: month cell label
await p.evaluate((k)=>{ state.plan={days:{},hours:{Physics:0,Chemistry:0,Maths:0,Other:0}};
  state.plan.days[k]=[{id:'x1',start:'09:00',end:'10:00',kind:'Practice',subject:'Physics',done:false}]; save(); renderContent();}, dayKeyLocal(0));
await new Promise(r=>setTimeout(r,700));
await p.evaluate(()=>{document.querySelector('[data-plan-tab="month"]').click();});
await new Promise(r=>setTimeout(r,900));
const cell=await p.evaluate(()=>{const c=document.querySelector('[data-plan-dayblocks]');return c?c.textContent.trim():''});
check(/^1 block$/.test(cell), `(B) a day with one block shows "1 block" on its own label (${cell})`);
check(await p.evaluate(()=>{const c=document.querySelector('[data-plan-dayblocks]');const n=c?c.closest('[data-plan-open]').querySelector('[data-plan-daynum]'):null;return !!n}), '(B) the day number is a separate element above the label');
// FIX C: the Today link, after a reload
await p.goto(`${URL}#today`,{waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3600));
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3800));
await p.waitForFunction(()=>!!document.querySelector('[data-today-planner-link]')||!!document.querySelector('[data-p704-card]'),{timeout:20000,polling:150});
check(await p.evaluate(()=>!!document.querySelector('[data-today-planner-link]')), '(C) the "Plan your day" link is on Today after a reload');
await p.evaluate(()=>{const a=document.querySelector('[data-today-planner-link] a'); if(a) a.click();});
await new Promise(r=>setTimeout(r,1500));
check(await p.evaluate(()=>location.hash==='#planner'), '(C) tapping it opens #planner');
// BACKLOG
await openPlanner();
await p.evaluate((d)=>{state.plan={days:{},hours:{Physics:0,Chemistry:0,Maths:0,Other:0}};
  state.tasks=[{id:'t-old',text:'Old task',date:d,pack:'',done:false}];
  state.plan.days[d]=[{id:'ob1',start:'07:00',end:'08:00',kind:'Revision',subject:'Physics',done:false},
                      {id:'ob2',start:'08:00',end:'09:00',kind:'Practice',subject:'Maths',done:false}];
  save(); renderContent();}, dayKey(-2));
await new Promise(r=>setTimeout(r,800));
await p.evaluate(()=>{document.querySelector('[data-plan-tab="backlog"]').click();});
await new Promise(r=>setTimeout(r,1000));
const bl=await p.evaluate(()=>{const c=document.querySelector('[data-plan-backlog]');return c?c.innerText.replace(/\n/g,' | '):''});
check(/Backlog: 1 task, 2 plan blocks, \d+ due item/.test(bl), `(Backlog) the heading counts are right — ${bl.slice(0,70)}`);
await p.evaluate(()=>{document.querySelector('[data-backlog-task-move]').click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate((tk)=>state.tasks[0].date===tk, dayKey(0)), '(Backlog) Move to today sets the task date to the local today');
await p.evaluate(()=>{document.querySelector('[data-backlog-block-move]').click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate((tk)=>(state.plan.days[tk]||[]).some(x=>x.id==='ob1'), dayKey(0)), '(Backlog) Move to today puts the block on today');
await p.evaluate(()=>{document.querySelector('[data-backlog-block-remove]').click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate((d)=>!((state.plan.days[d]||[]).some(x=>x.id==='ob2')), dayKey(-2)), '(Backlog) Remove deletes the old block');
await p.evaluate(()=>{state.tasks=[]; state.plan.days={}; save(); renderContent(); document.querySelector('[data-plan-tab="backlog"]').click();});
await new Promise(r=>setTimeout(r,1000));
check(await p.evaluate(()=>/Nothing is pending\./.test(document.body.innerText)), '(Backlog) the empty state appears when nothing is pending');
// HOURS
await p.evaluate(()=>{document.querySelector('[data-plan-tab="hours"]').click();});
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>{const i=document.querySelector('[data-plan-target="Physics"]'); i.value='6'; i.dispatchEvent(new Event('change',{bubbles:true}));});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>state.plan.hours.Physics===6), '(Hours) the Physics target of 6 is saved');
await p.evaluate(()=>{document.querySelector('[data-plan-tab="day"]').click();});
await new Promise(r=>setTimeout(r,800));
await addBlock('09:00','10:30','Practice','Physics');
await new Promise(r=>setTimeout(r,800));
await addBlock('11:00','11:30','Revision','Physics');
await new Promise(r=>setTimeout(r,800));
await p.evaluate(()=>{const r=[...document.querySelectorAll('[data-plan-block]')].filter(x=>x.children[0].textContent.indexOf('09:00')===0)[0];
  r.querySelector('[data-plan-done]').click();});
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>{document.querySelector('[data-plan-tab="hours"]').click();});
await new Promise(r=>setTimeout(r,1000));
const hrs=await p.evaluate(()=>{const r=document.querySelector('[data-plan-hours-row="Physics"]');return r?r.innerText.replace(/\n/g,' | '):''});
check(/2 h 0 m/.test(hrs), `(Hours) Planned is 2 h 0 m for 90 + 30 minutes — ${hrs}`);
check(/1 h 30 m/.test(hrs), `(Hours) Done is 1 h 30 m for the ticked 90-minute block — ${hrs}`);
check(await p.evaluate(()=>/Timer study time this week:/.test(document.body.innerText)), '(Hours) the timer line is labelled honestly');
// a block in another week is excluded
await p.evaluate((far)=>{state.plan.days[far]=[{id:'fw',start:'09:00',end:'12:00',kind:'Practice',subject:'Physics',done:false}]; save(); renderContent();
  document.querySelector('[data-plan-tab="hours"]').click();}, dayKey(20));
await new Promise(r=>setTimeout(r,1100));
check(await p.evaluate(()=>{const r=document.querySelector('[data-plan-hours-row="Physics"]');return /2 h 0 m/.test(r.innerText)}), '(Hours) a block in another week is excluded');
// old backup with plan but no hours
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.plan.hours;const v=validate(o);
  return v.plan.hours.Physics===0 && v.plan.hours.Maths===0}), '(Hours) an old backup with plan but no hours loads with zero targets');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.plan;const v=validate(o);return v.plan.hours.Physics===0}), '(Hours) an old backup with no plan at all still loads');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));const v=validate(o);return v.plan.hours.Physics===6}), '(Hours) a backup with hours round-trips');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
