/* Batch 711 — Fixed schedule and Test schedule tabs, plus the Day fixed line. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { dk, today, monday, at, isoLocal } from './_dates.mjs';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'p711-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
  await new Promise(r=>setTimeout(r,3400));
  if(tab){ await p.evaluate((t)=>{const b=document.querySelector('[data-plan-tab="'+t+'"]'); if(b)b.click();},tab); await new Promise(r=>setTimeout(r,900)); }};
const addFixed=async(src,days,st,en)=>p.evaluate((a)=>{
  a.days.forEach(d=>{const b=document.querySelector('[data-plan-fixed-day="'+d+'"]'); if(b)b.click();});
  const f=document.querySelector('[data-plan-fixed-form]');
  f.querySelector('[name=source]').value=a.src; f.querySelector('[name=start]').value=a.st; f.querySelector('[name=end]').value=a.en;
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));},{src,days,st,en});
await open('fixed');
// tabs exist and are tappable
const tabs=await p.evaluate(()=>[...document.querySelectorAll('[data-plan-tab]')].map(b=>({t:b.getAttribute('data-plan-tab'),h:Math.round(b.getBoundingClientRect().height),pressed:b.getAttribute('aria-pressed')})));
check(tabs.length===7, `seven tabs are present (${tabs.map(t=>t.t).join(',')})`);
check(tabs.every(t=>t.h>=40), `every tab button is tappable height (${tabs.map(t=>t.h).join(',')})`);
check(tabs.filter(t=>t.pressed==='true').length===1 && tabs.filter(t=>t.pressed==='true')[0].t==='fixed', 'the selected tab is marked pressed');
check(await p.evaluate(()=>!!document.querySelector('[data-plan-fixed]')), 'the Fixed tab renders');
check(await p.evaluate(()=>/Fixed schedule/.test(document.body.innerText)), 'the heading reads "Fixed schedule"');
// (1) add School Mon-Sat and Coaching Tue/Thu/Sat
await addFixed('School',[1,2,3,4,5,6],'08:00','14:00');
await new Promise(r=>setTimeout(r,900));
await addFixed('Coaching',[2,4,6],'16:00','19:00');
await new Promise(r=>setTimeout(r,900));
const rows=await p.evaluate(()=>[...document.querySelectorAll('[data-plan-fixed-row]')].map(r=>[...r.children].map(c=>c.textContent.trim()).slice(0,4)));
check(rows.length===2, `two fixed entries are listed (${rows.length})`);
check(rows[0][1]==='Mon-Sat', `the first row's days read "Mon-Sat" (${rows[0][1]})`);
check(rows[1][1]==='Tue, Thu, Sat', `the second row's days read "Tue, Thu, Sat" (${rows[1][1]})`);
check(rows[0][3]==='6 h 0 m', `School shows 6 h per day (${rows[0][3]})`);
check(rows[1][3]==='3 h 0 m', `Coaching shows 3 h per day (${rows[1][3]})`);
check(await p.evaluate(()=>/Fixed hours in a normal week: 45 h 0 m/.test(document.body.innerText)), 'the weekly line reads 45 h 0 m (6x6 + 3x3)');
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,4600));
await p.evaluate(()=>{const b=document.querySelector('[data-plan-tab="fixed"]'); if(b)b.click();});
await new Promise(r=>setTimeout(r,1500));
check(await p.evaluate(()=>document.querySelectorAll('[data-plan-fixed-row]').length===2), 'both entries survive a reload');
// (2) end <= start rejected
await addFixed('Other',[1],'10:00','09:00');
await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>/end time must be after the start time/.test(document.body.innerText)), 'an end before the start is rejected');
check(await p.evaluate(()=>state.plan.fixed.length===2), 'and nothing is saved');
// (3) no day selected rejected
await p.evaluate(()=>{[...document.querySelectorAll('[data-plan-fixed-day]')].forEach(b=>{ if(b.getAttribute('aria-pressed')==='true') b.click(); });
  const f=document.querySelector('[data-plan-fixed-form]');
  f.querySelector('[name=start]').value='10:00'; f.querySelector('[name=end]').value='11:00';
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>/Pick at least one day/.test(document.body.innerText)), 'no day selected is rejected');
// (4) remove
await p.evaluate(()=>{document.querySelector('[data-plan-fixed-del]').click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>state.plan.fixed.length===1), 'Remove deletes an entry');
// (5) the 13th entry refused
await p.evaluate(()=>{state.plan.fixed=[]; for(let i=0;i<12;i++) state.plan.fixed.push({id:'f'+i,source:'Other',days:[1],start:'06:00',end:'07:00'}); save(); renderContent();});
await new Promise(r=>setTimeout(r,800));
await addFixed('Other',[2],'08:00','09:00');
await new Promise(r=>setTimeout(r,800));
check(await p.evaluate(()=>state.plan.fixed.length===12), 'the fixed schedule holds at most 12 entries');
check(await p.evaluate(()=>/holds 12 entries/.test(document.body.innerText)), 'the 13th entry is refused with a message');
// (6) Day tab: fixed-today line on a Tuesday and a Sunday, and the overlap-with-fixed warning
const tue=await p.evaluate(()=>{const d=new Date();const off=((2-((d.getDay()+6)%7+1))+7)%7;const x=new Date();x.setDate(x.getDate()+off);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');});
const sun=await p.evaluate(()=>{const d=new Date();const off=((7-((d.getDay()+6)%7+1))+7)%7;const x=new Date();x.setDate(x.getDate()+off);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');});
await p.evaluate((k)=>{state.plan={days:{},hours:{Physics:0,Chemistry:0,Maths:0,Other:0},fixed:[
    {id:'s1',source:'School',days:[1,2,3,4,5,6],start:'08:00',end:'14:00'},
    {id:'s2',source:'Coaching',days:[2,4,6],start:'16:00',end:'19:00'}],tests:[]};
  planView.date=k; planView.tab='day'; renderContent();},tue);
await new Promise(r=>setTimeout(r,900));
const tueText=await p.evaluate(()=>{const c=document.querySelector('[data-plan-fixed-today]');return c?c.textContent.trim():''});
check(/Fixed today: School 08:00-14:00, Coaching 16:00-19:00/.test(tueText), `(6) Tuesday shows both fixed blocks — ${tueText}`);
await p.evaluate((k)=>{planView.date=k; planView.tab='day'; renderContent();},sun);
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>!document.querySelector('[data-plan-fixed-today]')), '(6) Sunday shows no fixed line');
// overlap with fixed
await p.evaluate((k)=>{state.plan.days[k]=[{id:'bl',start:'07:00',end:'09:00',kind:'Practice',subject:'Physics',done:false}];
  planView.date=k; planView.tab='day'; renderContent();},tue);
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>/This block overlaps School 08:00-14:00\./.test(document.body.innerText)), '(6) a 07:00-09:00 block on a School day warns about the clash');
// (7) Tests tab
await open('tests');
check(await p.evaluate(()=>/Test schedule/.test(document.body.innerText)), 'the Tests tab renders with its heading');
check(await p.evaluate(()=>/No tests planned yet\./.test(document.body.innerText)), 'the empty state reads "No tests planned yet."');
const addTest=async(date,kind,subject,count)=>p.evaluate((a)=>{
  const f=document.querySelector('[data-plan-test-form]');
  f.querySelector('[name=date]').value=a.date; f.querySelector('[name=kind]').value=a.kind;
  f.querySelector('[name=subject]').value=a.subject; f.querySelector('[name=count]').value=String(a.count);
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));},{date,kind,subject,count});
await addTest(dk(9),'Mixed mock','Mixed',10);
await new Promise(r=>setTimeout(r,800));
await addTest(dk(-3),'Part test','Physics',5);
await new Promise(r=>setTimeout(r,900));
const trows=await p.evaluate(()=>[...document.querySelectorAll('[data-plan-test-row]')].map(r=>({status:r.getAttribute('data-plan-test-status'),text:r.innerText.replace(/\n/g,' | ')})));
check(trows.length===2, `(7) two tests are listed (${trows.length})`);
check(trows[0].status==='Missed' && trows[1].status==='Planned', `(7) sorted by date: the past one is Missed and the future one Planned (${trows.map(t=>t.status).join(',')})`);
check(/Mixed mock, 10 questions/.test(trows[1].text), `(7) the test label reads like "Mixed mock, 10 questions" — ${trows[1].text}`);
check(await p.evaluate(()=>!!document.querySelector('[data-plan-test-row] a[href="#mocktest"]')), '(7) a Planned row links to the Tests page');
check(await p.evaluate(()=>/1 planned, 0 done, 1 missed/.test(document.body.innerText)), '(7) the summary counts are right');
// Done after seeding a finished testHistory entry for that local date
await p.evaluate((d)=>{state.testHistory=[{id:'h1',at:new Date(d+'T10:00:00').toISOString(),kind:'Mixed',subject:'Mixed',total:10,correct:7,wrong:2,skipped:1,score:26,max:40,usedSec:600,limitSec:1440}];
  save(); renderContent();},dk(-3));
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>{const b=document.querySelector('[data-plan-tab="tests"]'); if(b)b.click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>[...document.querySelectorAll('[data-plan-test-row]')].some(r=>r.getAttribute('data-plan-test-status')==='Done')), '(7) a finished test on that local date turns the row to Done');
check(await p.evaluate(()=>/1 planned, 1 done, 0 missed/.test(document.body.innerText)), '(7) and the summary follows');
await p.evaluate(()=>{document.querySelector('[data-plan-test-del]').click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>state.plan.tests.length===1), '(7) Remove deletes a test');
// old backups
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.plan.tests;delete o.plan.fixed;const v=validate(o);
  return Array.isArray(v.plan.tests)&&v.plan.tests.length===0&&Array.isArray(v.plan.fixed)&&v.plan.fixed.length===0}), 'an old backup with plan but no fixed/tests loads both as empty lists');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.plan;const v=validate(o);return Array.isArray(v.plan.tests)&&Array.isArray(v.plan.fixed)}), 'an old backup with no plan at all still loads');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));const v=validate(o);return v.plan.tests.length===1}), 'a backup with tests round-trips');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
