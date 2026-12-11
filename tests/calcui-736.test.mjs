/* Batch 736 — the Calculator card on More > Tools. Real taps only. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'cui736-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{window.__net=0; const f=window.fetch; window.fetch=function(){window.__net++; return f.apply(this,arguments);};
  try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
const open=async()=>{await p.goto(`http://127.0.0.1:${port}/${PAGE}#more`,{waitUntil:'domcontentloaded'});
  /* the split build paints the tools list in chunks: wait for the card AND its keypad, not just the route */
  await p.waitForFunction(()=>!!document.querySelector('[data-h583-tool="calc"]'),{timeout:30000,polling:200});
  await p.waitForFunction(()=>document.querySelectorAll('[data-calc-key]').length>=30,{timeout:30000,polling:200});};
const val=()=>p.evaluate(()=>(document.querySelector('[data-calc-input]')||{value:''}).value);
const out=()=>p.evaluate(()=>(document.querySelector('[data-calc-out]')||{textContent:''}).textContent.trim());
const tap=async(k)=>{await p.evaluate((x)=>document.querySelector('[data-calc-key="'+x+'"]').click(),k); await new Promise(r=>setTimeout(r,60));};
await open();
check(await p.evaluate(()=>!!document.querySelector('[data-h583-tool="calc"]')), 'the Calculator card is reachable on More > Tools');
check(await p.evaluate(()=>document.querySelector('[data-h583-tool="calc"]').previousElementSibling.getAttribute('data-h583-tool')==='unit'), 'it sits next to the unit converter');
/* batch 737: the check now covers =, DEG and RAD too, which it used to skip */
check(await p.evaluate(()=>{const ks=[...document.querySelectorAll('[data-calc-key],[data-calc-eq],[data-calc-mode]')];
  return ks.length>=32 && ks.every(k=>{const r=k.getBoundingClientRect();return r.height>=44&&r.width>=44;});}), 'every key, including = and DEG/RAD, is at least 44 px tall and wide');
// key taps build the expression
await tap('2'); await tap('^'); await tap('3'); await tap('^'); await tap('2');
check((await val())==='2^3^2', `tapping builds the expression (${await val()})`);
await p.evaluate(()=>document.querySelector('[data-calc-eq]').click());
await p.waitForFunction(()=>/512/.test((document.querySelector('[data-calc-out]')||{textContent:''}).textContent),{timeout:15000,polling:100});
check((await out())==='512', `= shows the result (${await out()})`);
// Enter does the same as =
await p.evaluate(()=>{const i=document.querySelector('[data-calc-input]'); i.value='sin(30)'; i.focus();});
await p.keyboard.press('Enter');
await p.waitForFunction(()=>/0\.5/.test((document.querySelector('[data-calc-out]')||{textContent:''}).textContent),{timeout:15000,polling:100});
check((await out())==='0.5', `Enter computes too (${await out()})`);
// backspace and clear
await tap('BACK');
check((await val())==='sin(30', `backspace removes one character (${await val()})`);
await tap('CLEAR');
check((await val())==='' && (await out())==='', 'Clear empties the input and the output');
// inline error, plain English
await p.evaluate(()=>{const i=document.querySelector('[data-calc-input]'); i.value='1/0';});
await p.evaluate(()=>document.querySelector('[data-calc-eq]').click());
await p.waitForFunction(()=>/Cannot divide by zero/.test((document.querySelector('[data-calc-out]')||{textContent:''}).textContent),{timeout:15000,polling:100});
check((await out())==='Cannot divide by zero', `an error shows inline in plain English (${await out()})`);
check(!/NaN|Infinity/.test(await out()), 'the error text never says NaN or Infinity');
// history capped at 5, and tapping one puts it back
for(const x of ['1+1','2+2','3+3','4+4','5+5','6+6']){
  await p.evaluate((v)=>{const i=document.querySelector('[data-calc-input]'); i.value=v;},x);
  await p.evaluate(()=>document.querySelector('[data-calc-eq]').click());
  await new Promise(r=>setTimeout(r,120));
}
const histCount=await p.evaluate(()=>{const el=document.querySelector('[data-calc-hist]'); if(!el) return 0;
  return document.querySelectorAll('[data-calc-hist]').length;});
check(histCount===5, `history is capped at 5 (${histCount})`);
await p.evaluate(()=>{const i=document.querySelector('[data-calc-input]'); i.value='';});
await p.evaluate(()=>document.querySelector('[data-calc-hist]').click());
check((await val()).length>0, `tapping a past result puts it back in the input (${await val()})`);
check(await p.evaluate(()=>!JSON.stringify(state).includes('calcHist')), 'history is not saved in the state');
// DEG/RAD persists
await p.evaluate(()=>document.querySelector('[data-calc-mode="RAD"]').click());
await p.waitForFunction(()=>state.calcAngle==='RAD',{timeout:15000,polling:100});
await p.reload({waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>!!document.querySelector('[data-h583-tool="calc"]'),{timeout:25000,polling:150});
check(await p.evaluate(()=>state.calcAngle==='RAD'), 'calcAngle persists after a reload');
check(await p.evaluate(()=>document.querySelector('[data-calc-mode="RAD"]').getAttribute('aria-pressed')==='true'), 'the RAD button shows as selected');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.calcAngle;const v=validate(o);return v.calcAngle==='DEG'}), 'an old backup without calcAngle still validates, as DEG');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.calcAngle='GRAD';try{validate(o);return false}catch(e){return true}}), 'validate rejects an unknown angle mode');
check(await p.evaluate(()=>window.__net===0), 'no network call was made');
const src=fs.readFileSync(path.join(ROOT,PAGE),'utf8');
check(!/\beval\s*\(/.test(src), 'the source contains no eval(');
check(!/new\s+Function\s*\(/.test(src), 'the source contains no new Function(');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
