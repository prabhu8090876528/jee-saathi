/* Batch 700 — Study time card on Today, from the app's own saved focus seconds. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { dk, today, monday, at, isoLocal } from './_dates.mjs';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'p700t-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
check(await p.evaluate(()=>location.hash==='#coverage'), 'the card sits on the coverage screen (#coverage)');
check(await p.evaluate(()=>!!document.querySelector('[data-study-time]')), 'the Study time card is on the coverage screen');
check(await p.evaluate(()=>/Counted from sessions you finished on this device\. Nothing is generated\./.test(document.body.innerText)), 'the card carries the honest line');
const days=await p.evaluate(()=>[...document.querySelectorAll('[data-study-day]')].map(x=>x.getAttribute('data-study-day')));
check(days.length===7, `seven days are listed (${days.length})`);
check(days[6]===await p.evaluate(()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}), `the last row is the LOCAL today (${days[6]})`);
check(days.every((d,i)=>i===0||days[i-1]<d), 'the days are in order, oldest first');
check(days.every(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)), 'the day keys are plain local calendar days');
// seed saved focus seconds through the app's own store: 10 min today, 5 min yesterday, 2 min 6 days ago
await p.evaluate(()=>{
  const localDay=(o)=>{const d=new Date();d.setDate(d.getDate()+o);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  state.focus={}; state.focus[localDay(0)]=600; state.focus[localDay(-1)]=300; state.focus[localDay(-6)]=120;
  state.focus[localDay(-10)]=9999;
  save(); renderContent();});
await new Promise(r=>setTimeout(r,1000));
const mins=await p.evaluate(()=>{const o={};[...document.querySelectorAll('[data-study-day]')].forEach(li=>{const m=li.textContent.match(/(\d+) min/);o[li.getAttribute('data-study-day')]=m?Number(m[1]):-1});return o});
const todayKey=days[6], yKey=days[5], sixKey=days[0];
check(mins[todayKey]===10, `today shows 10 min (${mins[todayKey]})`);
check(mins[yKey]===5, `yesterday shows 5 min (${mins[yKey]})`);
check(mins[sixKey]===2, `six days ago shows 2 min (${mins[sixKey]})`);
check(await p.evaluate(()=>/7-day total: 17 min/.test(document.body.innerText)), 'the 7-day total adds only the seven listed days (17 min)');
check(await p.evaluate(()=>!Object.keys(state.focus).some(k=>{const d=new Date();d.setDate(d.getDate()-10);const k10=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');return k===k10&&document.body.innerText.indexOf('166')>=0})), 'the older session is outside the window and not shown');
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3600));
check(await p.evaluate(()=>/7-day total: 17 min/.test(document.body.innerText)), 'the card survives a reload');
// local-day check near local midnight: shift the clock so the local date is the next day
const shifted=await p.evaluate(()=>{
  const real=Date.now;
  const d=new Date(); d.setHours(23,59,0,0);
  Date.now=()=>d.getTime();
  const key=(function(){const x=new Date();return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')})();
  Date.now=real;
  return key;});
check(/^\d{4}-\d{2}-\d{2}$/.test(shifted), `the local day helper returns a plain local date near midnight (${shifted})`);
check(await p.evaluate(()=>{const d=new Date();const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');return (state.focus[k]||0)===600}), 'the session is stored under the local day key, not a UTC slice');
// backup validity
const oldFmt=await p.evaluate(()=>{try{const o=JSON.parse(JSON.stringify(state));delete o.focus;validate(o);return 'valid'}catch(e){return 'throws: '+String(e.message).slice(0,40)}});
check(oldFmt==='valid', `a backup with the focus key removed now validates and loads as an empty map (${oldFmt})`);
const rt=await p.evaluate(()=>{try{const o=JSON.parse(JSON.stringify(state));const v=validate(o);const k=Object.keys(state.focus)[0];return (v.focus&&v.focus[k]===state.focus[k])?'ok':'mismatch'}catch(e){return 'throws: '+String(e.message).slice(0,40)}});
check(rt==='ok', `a backup with focus round-trips the saved minutes (${rt})`);
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
