/* Batch 698 — "Due by interval" card on the Recall tab, counted from saved due dates. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { dk, today, monday, at, isoLocal } from './_dates.mjs';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'r698t-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
await p.goto(`http://127.0.0.1:${port}/${PAGE}#recall`,{waitUntil:'domcontentloaded'});
await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
await new Promise(r=>setTimeout(r,3400));
check(await p.evaluate(()=>location.hash==='#recall'), 'the Recall tab is the real route (#recall)');
check(await p.evaluate(()=>!!document.querySelector('[data-due-buckets]')), 'the Due by interval card is on Recall');
check(await p.evaluate(()=>/Counted from the reminder dates saved on this device\. Nothing is generated\./.test(document.body.innerText)), 'the card carries the honest line');
const labels=await p.evaluate(()=>[...document.querySelectorAll('[data-due-bucket]')].map(x=>x.getAttribute('data-due-bucket')));
check(labels.join('|')==='Due today|Within 3 days|Within 7 days|Within 14 days|Within 21 days|Within 30 days', `six buckets, in order (${labels.join(', ')})`);
// seed dated items through the app's own stores
const seeded=await p.evaluate(()=>{
  const day=(n)=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  state.cards=[{id:'c1',front:'A',back:'a',pack:'motion',due:day(0),interval:0},
               {id:'c2',front:'B',back:'b',pack:'motion',due:day(2),interval:0},
               {id:'c3',front:'C',back:'c',pack:'motion',due:day(10),interval:0},
               {id:'c4',front:'D',back:'d',pack:'motion',due:day(25),interval:0}];
  save(); renderContent(); return true;
});
await new Promise(r=>setTimeout(r,1000));
const counts=await p.evaluate(()=>{const o={};[...document.querySelectorAll('[data-due-bucket]')].forEach(li=>{const m=li.textContent.match(/(\d+) item/);o[li.getAttribute('data-due-bucket')]=m?Number(m[1]):-1});return o});
check(counts['Due today']===1, `due today counts the item saved for today (${counts['Due today']})`);
check(counts['Within 3 days']===2, `within 3 days counts today + 2 days (${counts['Within 3 days']})`);
check(counts['Within 7 days']===2, `within 7 days is still 2 (${counts['Within 7 days']})`);
check(counts['Within 14 days']===3, `within 14 days picks up the 10-day item (${counts['Within 14 days']})`);
check(counts['Within 21 days']===3, `within 21 days is still 3 (${counts['Within 21 days']})`);
check(counts['Within 30 days']===4, `within 30 days picks up the 25-day item (${counts['Within 30 days']})`);
check(await p.evaluate(()=>/4 saved item\(s\) carry a reminder date/.test(document.body.innerText)), 'the total line counts the four saved dates');
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3600));
const after=await p.evaluate(()=>{const o={};[...document.querySelectorAll('[data-due-bucket]')].forEach(li=>{const m=li.textContent.match(/(\d+) item/);o[li.getAttribute('data-due-bucket')]=m?Number(m[1]):-1});return o});
check(after['Within 30 days']===4, 'the counts survive a reload');
check(await p.evaluate(()=>{const t=(typeof REV_LADDER!=='undefined')?REV_LADDER.join(','):'';return t==='1,3,7,14,30'}), `the scheduler ladder is unchanged (1,3,7,14,30 — there is no 21-day step)`);
// batch 699: cumulative, non-decreasing, and "Due today" counts overdue items
const cum=await p.evaluate(()=>[...document.querySelectorAll('[data-due-bucket]')].map(li=>Number((li.textContent.match(/(\d+) item/)||[0,0])[1])));
check(cum.every((v,i)=>i===0||cum[i-1]<=v), `the buckets are cumulative and non-decreasing (${cum.join(', ')})`);
// one past-due, one today, one in 5 days, one in 40 days — a revision item AND a card
await p.evaluate(()=>{
  const day=(n)=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  state.cards=[{id:'c1',front:'A',back:'a',pack:'motion',due:day(-3),interval:0},
               {id:'c2',front:'B',back:'b',pack:'motion',due:day(0),interval:0},
               {id:'c3',front:'C',back:'c',pack:'motion',due:day(5),interval:0}];
  state.revision.items={'phy-11-01':{chapterId:'phy-11-01',stage:0,due:day(40),started:day(0),lastOutcome:null,lastAt:null,forgets:0,removed:false,history:[]}};
  save(); renderContent();});
await new Promise(r=>setTimeout(r,1000));
const ex=await p.evaluate(()=>{const o={};[...document.querySelectorAll('[data-due-bucket]')].forEach(li=>{const m=li.textContent.match(/(\d+) item/);o[li.getAttribute('data-due-bucket')]=m?Number(m[1]):-1});return o});
check(ex['Due today']===2, `"Due today" counts the overdue item too (${ex['Due today']})`);
check(ex['Within 3 days']===2, `within 3 days is still 2 (${ex['Within 3 days']})`);
check(ex['Within 7 days']===3, `within 7 days picks up the 5-day item (${ex['Within 7 days']})`);
check(ex['Within 14 days']===3, `within 14 days is still 3 (${ex['Within 14 days']})`);
check(ex['Within 21 days']===3, `within 21 days is still 3 (${ex['Within 21 days']})`);
check(ex['Within 30 days']===3, `within 30 days does NOT include the 40-day item (${ex['Within 30 days']})`);
check(await p.evaluate(()=>/4 saved item\(s\) carry a reminder date/.test(document.body.innerText)), 'the total line counts all four saved dates, including the 40-day one');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
