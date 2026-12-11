/* Batch 696 — subject-wise table in the mock results + the corrected PYQ intro copy. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { dk, today, monday, at, isoLocal } from './_dates.mjs';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'t696t-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
// 1) the corrected PYQ intro copy
await p.goto(`http://127.0.0.1:${port}/${PAGE}#practice`,{waitUntil:'domcontentloaded'});
await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
await new Promise(r=>setTimeout(r,3300));
await p.evaluate(()=>{const m=document.querySelector('[data-pyq-mode="pyq"]');if(m)m.click()});
await new Promise(r=>setTimeout(r,2200));
const intro=await p.evaluate(()=>document.body.innerText);
check(/JEE Main 2025 and 2026/.test(intro), 'the PYQ intro now says 2025 and 2026');
check(/754 \+ 668 = 1422/.test(intro), 'the intro carries the real counts from the data');
check(!/JEE Main 2026 B\.E\.\/B\.Tech question papers, shipped/.test(intro), 'the old 2026-only wording is gone');
// 2) the mock results subject table
await p.goto(`http://127.0.0.1:${port}/${PAGE}#mocktest`,{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,3300));
check(await p.evaluate(()=>!!document.querySelector('[data-mock-start]')), 'the mock screen offers Start (route #mocktest)');
await p.evaluate(()=>document.querySelector('[data-mock-start]').click());
await new Promise(r=>setTimeout(r,1500));
const run=await p.evaluate(()=>({ids:window.__mock636Running?window.__mock636Running.ids.length:0}));
check(run.ids>0, `a timed test starts (${run.ids} questions)`);
await p.evaluate(async()=>{
  const n=window.__mock636Running?window.__mock636Running.ids.length:0;
  for(let i=0;i<n;i++){
    const opts=[...document.querySelectorAll('[data-exam-pick]')];
    if(opts.length)opts[i===1?1:0].click();
    const nx=document.querySelector('[data-exam-next]');if(nx)nx.click();
    await new Promise(r=>setTimeout(r,140));
  }
  const sub=document.querySelector('[data-exam-submit]');
  if(sub) sub.click();
  await new Promise(r=>setTimeout(r,1500));
  return {hasSub:!!sub, hasResults:!!document.querySelector('[data-exam-results]')};
});
const afterSubmit=await p.evaluate(()=>({res:!!document.querySelector('[data-exam-results]'), txt:(document.querySelector('#content')||document.body).innerText.slice(0,120)}));
check(afterSubmit.res, `the results screen appears (${afterSubmit.txt.replace(/\n/g,' ').slice(0,60)})`);
check(await p.evaluate(()=>!!document.querySelector('[data-exam-subject-table]')), 'the subject-wise table is in the results');
const tbl=await p.evaluate(()=>{
  const rows=[...document.querySelectorAll('[data-exam-subject-row]')].map(r=>[...r.children].map(c=>c.textContent.trim()));
  const marks=document.querySelector('[data-exam-marks]');
  return {rows, marks:marks?marks.textContent.trim():'', note:!!document.querySelector('[data-exam-subject-note]')};
});
check(tbl.rows.length>0, `it lists each subject of this attempt (${tbl.rows.map(r=>r[0]).join(', ')})`);
check(tbl.rows.every(r=>/^\d+ of \d+$/.test(r[1]) && /^\d+%$/.test(r[3]) && /^[+-]?\d+$/.test(r[4])), `each row has attempted, accuracy and score (${tbl.rows[0]&&tbl.rows[0].join(' | ')})`);
const sum=await p.evaluate(()=>{
  const rows=[...document.querySelectorAll('[data-exam-subject-row]')];
  let att=0, cor=0;
  rows.forEach(r=>{const c=[...r.children].map(x=>x.textContent.trim()); att+=Number(c[1].split(' ')[0]); cor+=Number(c[2]);});
  return {att, cor};
});
const res=await p.evaluate(()=>({correct:window.__aiExamResult.correct, wrong:window.__aiExamResult.wrong}));
check(sum.att===res.correct+res.wrong, `the table's attempts equal the attempt's answered count (${sum.att} vs ${res.correct+res.wrong})`);
check(sum.cor===res.correct, `the table's correct count equals the result's (${sum.cor} vs ${res.correct})`);
check(tbl.note, 'the table says it is counted from this attempt');
const noteTxt=await p.evaluate(()=>{const el=document.querySelector('[data-exam-subject-note]');return el?el.textContent:''});
check(/Counted from the answers in this attempt\. Nothing is generated\./.test(noteTxt), `the honest line is on screen (${noteTxt.slice(0,50)})`);
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
