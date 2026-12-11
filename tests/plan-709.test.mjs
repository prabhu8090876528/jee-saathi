/* Batch 709 — the Planner: Day / Week / Month, saved in state.plan. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { dk, today, monday, at, isoLocal } from './_dates.mjs';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'pl709-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
const todayKey=()=>dk(0);   /* batch 723: follows FAKE_NOW */
const openPlanner=async()=>{await p.goto(`${URL}#planner`,{waitUntil:'domcontentloaded'});
  await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
  await new Promise(r=>setTimeout(r,3400));};
const day=()=>p.evaluate(()=>{const c=document.querySelector('[data-plan-day]');return c?c.innerText.replace(/\n/g,' | '):'';});
const rows=()=>p.evaluate(()=>[...document.querySelectorAll('[data-plan-block]')].map(r=>r.children[0].textContent.trim()));
const addBlock=async(st,en,kind,subject)=>p.evaluate((a)=>{
  const f=document.querySelector('[data-plan-form]');
  f.querySelector('[name=start]').value=a.st; f.querySelector('[name=end]').value=a.en;
  f.querySelector('[name=kind]').value=a.kind; f.querySelector('[name=subject]').value=a.subj;
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));},{st,en,kind,subj:subject});
// (1) open from the More menu
await p.goto(`${URL}#settings`,{waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3400));
check(await p.evaluate(()=>!!document.querySelector('[data-more-planner]')), '(1) the More (Settings) screen links to the Planner');
await p.evaluate(()=>{const a=document.querySelector('[data-more-planner] a'); if(a) a.click();});
await new Promise(r=>setTimeout(r,1500));
check(await p.evaluate(()=>location.hash==='#planner'), '(1) the link opens #planner');
check(await p.evaluate(()=>!!document.querySelector('[data-plan-day]')), '(1) the Day tab renders');
check(await p.evaluate(()=>/No blocks planned for this day\./.test(document.body.innerText)), 'the empty state is shown');
// (2) three blocks, order by start time
await openPlanner();
await addBlock('14:00','15:00','Practice','Maths');
await new Promise(r=>setTimeout(r,700));
await addBlock('06:30','07:30','Revision','Physics');
await new Promise(r=>setTimeout(r,700));
await addBlock('09:00','10:00','New topic','Chemistry');
await new Promise(r=>setTimeout(r,800));
const order=await rows();
check(order.length===3, `(2) three blocks are listed (${order.length})`);
check(order[0].indexOf('06:30')===0 && order[2].indexOf('14:00')===0, `(2) sorted by start time (${order.join(' , ')})`);
check(/3 blocks planned, 0 done/.test(await day()), '(2) the count reads "3 blocks planned, 0 done"');
// (3) tick one, reload, still ticked
await p.evaluate(()=>{document.querySelector('[data-plan-done]').click();});
await new Promise(r=>setTimeout(r,900));
check(/3 blocks planned, 1 done/.test(await day()), '(3) ticking Done updates the count at once');
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3600));
check(await p.evaluate(()=>{const c=document.querySelector('[data-plan-done]');return !!c && c.checked}), '(3) the tick survives a reload');
check(/3 blocks planned, 1 done/.test(await day()), '(3) and the count still reads "3 blocks planned, 1 done"');
// (4) end <= start rejected
await addBlock('12:00','11:00','Practice','Physics');
await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>/end time must be after the start time/.test(document.body.innerText)), '(4) an end before the start is rejected with a message');
check((await rows()).length===3, '(4) and nothing is saved');
// (5) overlap line
await addBlock('07:00','08:00','Other','Other');
await new Promise(r=>setTimeout(r,800));
check(await p.evaluate(()=>!!document.querySelector('[data-plan-overlap]')), '(5) the overlap line appears for an overlapping pair');
check(/These blocks overlap: 06:30-07:30 and 07:00-08:00/.test(await day()), `(5) with the plain wording (${(await day()).match(/These blocks overlap[^|]*/)?.[0]})`);
await p.evaluate(()=>{const r=[...document.querySelectorAll('[data-plan-block]')].filter(x=>x.children[0].textContent.indexOf('07:00')===0)[0]; if(r) r.querySelector('[data-plan-del]').click();});
await new Promise(r=>setTimeout(r,900));
check(!(await p.evaluate(()=>!!document.querySelector('[data-plan-overlap]'))), '(5) removing the overlapping block removes the line');
// (6) delete a block
const before=(await rows()).length;
await p.evaluate(()=>{const r=[...document.querySelectorAll('[data-plan-block]')].filter(x=>x.children[0].textContent.indexOf('14:00')===0)[0]; if(r) r.querySelector('[data-plan-del]').click();});
await new Promise(r=>setTimeout(r,900));
check((await rows()).length===before-1, `(6) the delete button removes a block (${before} -> ${(await rows()).length})`);
// (7) Week tab
await p.evaluate(()=>{document.querySelector('[data-plan-tab="week"]').click();});
await new Promise(r=>setTimeout(r,900));
const week=await p.evaluate(()=>{const c=document.querySelector('[data-plan-week]');return c?c.innerText.replace(/\n/g,' | '):'';});
/* batch 723: the Week tab totals the whole Monday-based week, so the expectation must sum all 7 days */
const expect=await p.evaluate(()=>{const d=new Date();const off=((d.getDay()+6)%7);d.setDate(d.getDate()-off);
  let n=0,done=0;
  for(let i=0;i<7;i++){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate()+i);
    const k=x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');
    const b=planBlocks(k); n+=b.length; done+=b.filter(y=>y.done).length;}
  return {n:n,done:done};});
check(week.indexOf('Week total: '+expect.n+' block'+(expect.n===1?'':'s')+' planned, '+expect.done+' done')>=0, `(7) the week total matches the saved data: ${expect.n} planned, ${expect.done} done — ${week.slice(-50)}`);
check(await p.evaluate(()=>{const c=document.querySelector('[data-plan-week]');return /Planned \| Done|Day/.test(c.innerText)}), '(7) the week table has Day / Planned / Done columns');
await p.evaluate((tk)=>{const today=[...document.querySelectorAll('[data-plan-weekday]')].filter(r=>r.getAttribute('data-plan-weekday')===tk)[0]; if(today) today.querySelector('[data-plan-open]').click();},todayKey());
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>!!document.querySelector('[data-plan-day]')), '(7) clicking a week row opens that day in the Day tab');
// (8) Month tab
await p.evaluate(()=>{document.querySelector('[data-plan-tab="month"]').click();});
await new Promise(r=>setTimeout(r,900));
const month=await p.evaluate(()=>{const c=document.querySelector('[data-plan-month]');return c?c.innerText.replace(/\n/g,' | '):'';});
check(/with a plan/.test(month) && /with a finished session/.test(month), `(8) the month heading carries both counts — ${month.slice(0,120)}`);
check(await p.evaluate(()=>{const m=document.querySelector('[data-plan-month]').innerText.match(/(\d+) with a plan/);return m?Number(m[1]):-1})===1, '(8) one day has a plan');
check(await p.evaluate(()=>{const m=document.querySelector('[data-plan-month]').innerText.match(/(\d+) with a finished session/);return m?Number(m[1]):-1})===0, '(8) no day has a finished session yet');
// seed a focus day in the same month -> B becomes 1
await p.evaluate((k)=>{ state.focus[k]=600; save(); renderContent();
  document.querySelector('[data-plan-tab="month"]').click();},todayKey());
await new Promise(r=>setTimeout(r,1200));
check(await p.evaluate(()=>{const m=document.querySelector('[data-plan-month]').innerText.match(/(\d+) with a finished session/);return m?Number(m[1]):-1})===1, '(8) a seeded focus day raises B to 1');
// month lengths: a 28-day February and a 31-day month
for(const [key,expect] of [['2027-02-15',28],['2026-12-15',31],['2028-02-15',29]]){
  const n=await p.evaluate((k)=>{
    const parts=k.split('-'); planView.date=k; planView.tab='month'; renderContent();
    const cells=document.querySelectorAll('[data-plan-open]').length;
    return {cells, days:document.querySelector('[data-plan-month]').innerText.match(/(\d+) days/)[1]};},key);
  check(Number(n.days)===expect, `(8) ${key.slice(0,7)} renders ${expect} days (got ${n.days}, ${n.cells} cells)`);
}
// (9) old backup without plan
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.plan;const v=validate(o);return v.plan&&Object.keys(v.plan.days).length===0}), '(9) an old backup without plan validates and loads as {days:{}}');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));const v=validate(o);return Object.keys(v.plan.days).length>0}), '(9) a backup with plan round-trips');
// (10) the 13th block is refused
await p.evaluate((k)=>{state.plan.days[k]=[]; save(); planView.date=k; planView.tab='day'; renderContent();},todayKey());
await new Promise(r=>setTimeout(r,700));
for(let i=0;i<12;i++){
  const hh=String(10+i).padStart(2,'0');
  await addBlock(hh+':00', hh+':20','Other','Other');
  await new Promise(r=>setTimeout(r,300));
}
await new Promise(r=>setTimeout(r,700));
const count=await p.evaluate(()=>planBlocks(planView.date).length);
check(count===12, `(10) the day holds at most 12 blocks (${count})`);
await addBlock('22:00','22:20','Other','Other');   /* batch 723: actually attempt the 13th now that the day starts empty */
await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>planBlocks(planView.date).length===12), '(10) the 13th block is not added');
check(await p.evaluate(()=>/A day can hold 12 blocks/.test(document.body.innerText)), '(10) the 13th block is refused with a plain message');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
