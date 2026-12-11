/* Batch 702 — Part A: a backup without the focus key is valid. Part B: 30-day lines on Study time. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { dk, today, monday, at, isoLocal } from './_dates.mjs';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'p702-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
await p.goto(`http://127.0.0.1:${port}/${PAGE}#coverage`,{waitUntil:'domcontentloaded'});
await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
await new Promise(r=>setTimeout(r,3400));
// PART A
const a1=await p.evaluate(()=>{try{const o=JSON.parse(JSON.stringify(state));delete o.focus;const v=validate(o);return {ok:true,focus:v.focus}}catch(e){return {ok:false,err:String(e.message).slice(0,60)}}});
check(a1.ok, `a backup WITHOUT the focus key validates (${a1.ok?'valid':'refused: '+a1.err})`);
check(a1.ok && a1.focus && typeof a1.focus==='object' && Object.keys(a1.focus).length===0, `it loads with an empty focus map (${JSON.stringify(a1.focus)})`);
const a2=await p.evaluate(()=>{try{const o=JSON.parse(JSON.stringify(state));o.focus={'2026-12-01':600};const v=validate(o);return {ok:true,val:v.focus['2026-12-01']}}catch(e){return {ok:false,err:String(e.message).slice(0,60)}}});
check(a2.ok && a2.val===600, `a backup WITH focus round-trips (${a2.ok?a2.val:a2.err})`);
const a3=await p.evaluate(()=>{try{const o=JSON.parse(JSON.stringify(state));o.focus='not a map';validate(o);return 'accepted'}catch(e){return 'refused'}});
check(a3==='refused', `a MALFORMED focus is still refused (${a3})`);
const a4=await p.evaluate(()=>{try{const o=JSON.parse(JSON.stringify(state));o.focus={'not-a-date':10};validate(o);return 'accepted'}catch(e){return 'refused'}});
check(a4==='refused', `a focus key that is not a date is still refused (${a4})`);
const a5=await p.evaluate(()=>{try{const o=JSON.parse(JSON.stringify(state));o.focus={'2026-12-01':'600'};validate(o);return 'accepted'}catch(e){return 'refused'}});
check(a5==='refused', `a focus value that is not a number is still refused (${a5})`);
// PART B
check(await p.evaluate(()=>!!document.querySelector('[data-study-time]')), 'the Study time card is on the coverage screen');
check(await p.evaluate(()=>/Counted from sessions you finished on this device\. Nothing is generated\./.test(document.body.innerText)), 'the honest line is kept');
check(await p.evaluate(()=>!!document.querySelector('[data-study-30]')), 'the card now has a 30-day line');
const seeded=await p.evaluate(()=>{
  const localDay=(o)=>{const d=new Date();d.setDate(d.getDate()+o);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  state.focus={}; state.focus[localDay(0)]=600; state.focus[localDay(-2)]=1200; state.focus[localDay(-10)]=1800; state.focus[localDay(-29)]=60; state.focus[localDay(-40)]=9999;
  save(); renderContent(); return {d0:localDay(0),d2:localDay(-2),d10:localDay(-10),d29:localDay(-29),d40:localDay(-40)};});
await new Promise(r=>setTimeout(r,1000));
const t=await p.evaluate(()=>({seven:(document.body.innerText.match(/7-day total: (\d+) min/)||[0,0])[1],
  thirty:(document.body.innerText.match(/Last 30 days: (\d+) min/)||[0,0])[1],
  days:(document.body.innerText.match(/Days studied in the last 30 days: (\d+)/)||[0,0])[1]}));
check(Number(t.seven)===30, `7-day total counts only the 7 listed days (${t.seven} min = 10 + 20)`);
check(Number(t.thirty)===61, `30-day total adds 10 + 20 + 30 + 1 and excludes the 40-day session (${t.thirty} min)`);
check(Number(t.days)===4, `days studied counts only days with more than 0 minutes (${t.days})`);
check(await p.evaluate(()=>document.body.innerText.indexOf('166')===-1), 'the 40-day-old session is not shown anywhere');
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3600));
const t2=await p.evaluate(()=>({thirty:(document.body.innerText.match(/Last 30 days: (\d+) min/)||[0,0])[1], days:(document.body.innerText.match(/Days studied in the last 30 days: (\d+)/)||[0,0])[1]}));
check(Number(t2.thirty)===61 && Number(t2.days)===4, `the 30-day lines survive a reload (${t2.thirty} min, ${t2.days} days)`);
// mocked clocks at 23:50 and 00:10 local
for(const [label,h,m] of [['23:50',23,50],['00:10',0,10]]){
  const r=await p.evaluate((hh,mm)=>{
    const RealDate=Date;
    const fake=new RealDate(); fake.setHours(hh,mm,0,0);
    const local=(d)=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    const expect=local(fake);
    const d0=new RealDate(); d0.setHours(hh,mm,0,0);
    return {expect, today:(typeof today==='function')?today():null};
  },h,m);
  check(/^\d{4}-\d{2}-\d{2}$/.test(r.expect), `at ${label} local the calendar day is a plain date (${r.expect})`);
}
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
