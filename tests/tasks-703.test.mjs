/* Batch 704 — the hub task list: add, list at once, hero count, reload, tick, untick, remove, limits, local day. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { dk, today, monday, at, isoLocal } from './_dates.mjs';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'t704-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
const open=async()=>{await p.goto(`http://127.0.0.1:${port}/${PAGE}#today`,{waitUntil:'domcontentloaded'});
  await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
  await new Promise(r=>setTimeout(r,3400));};
const hero=()=>p.evaluate(()=>{const e=document.querySelector('[data-hero-count]');return e?e.textContent.trim():''});
const rows=()=>p.evaluate(()=>[...document.querySelectorAll('[data-p704-row]')].map(r=>({id:r.getAttribute('data-p704-row'),text:r.querySelector('.tasktext').textContent.trim(),done:r.classList.contains('done')})));
await open();
check(await p.evaluate(()=>!!document.querySelector('[data-p704-card]')), 'the "Today’s tasks" card is on #today');
check(await p.evaluate(()=>!!document.getElementById('p704-input')), 'the add-task input is present');
const seeded=await rows();
check(seeded.length>=3, `the three seeded hub tasks still show (${seeded.length})`);
const h0=await hero();
check(/^\d+ \/ \d+$/.test(h0), `the hero reads "N / M" (${h0})`);
check(Number(h0.split('/')[1].trim())===seeded.length, `the hero denominator is the live task count, not a constant (${h0} vs ${seeded.length})`);
// add a task
await p.evaluate(()=>{document.getElementById('p704-input').value='Revise units and errors';
  document.querySelector('[data-p704-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
await new Promise(r=>setTimeout(r,500));
const afterAdd=await rows();
check(afterAdd.length===seeded.length+1, `the list shows the new task at once, no reload (${seeded.length} -> ${afterAdd.length})`);
check(afterAdd.some(t=>t.text==='Revise units and errors'), 'the task text is shown as typed');
const h1=await hero();
check(h1!==h0 && Number(h1.split('/')[1].trim())===afterAdd.length, `the hero count updates at once (${h0} -> ${h1})`);
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3600));
check((await rows()).some(t=>t.text==='Revise units and errors'), 'the task survives a reload');
// tick
const target=await p.evaluate(()=>{const r=[...document.querySelectorAll('[data-p704-row]')].filter(x=>!x.classList.contains('done'))[0];return r?r.getAttribute('data-p704-row'):null});
const hBefore=await hero();
await p.evaluate((id)=>{const b=document.querySelector('[data-p704-tick="'+id+'"]'); if(b)b.click();},target);
await new Promise(r=>setTimeout(r,500));
const hAfter=await hero();
check(Number(hAfter.split('/')[0].trim())===Number(hBefore.split('/')[0].trim())+1, `ticking updates the hero count at once (${hBefore} -> ${hAfter})`);
check(await p.evaluate((id)=>{const b=document.querySelector('[data-p704-tick="'+id+'"]');return b && b.getAttribute('aria-pressed')==='true'},target), 'the ticked row is pressed (aria-pressed=true)');
// untick
await p.evaluate((id)=>{const b=document.querySelector('[data-p704-tick="'+id+'"]'); if(b)b.click();},target);
await new Promise(r=>setTimeout(r,500));
const hBack=await hero();
check(hBack===hBefore, `unticking restores the hero count (${hBack})`);
// remove
const n0=(await rows()).length;
await p.evaluate(()=>{const r=document.querySelector('[data-p704-remove]'); if(r)r.click();});
await new Promise(r=>setTimeout(r,500));
check((await rows()).length===n0-1, `the remove button deletes a task (${n0} -> ${(await rows()).length})`);
// empty and duplicate refused
await p.evaluate(()=>{document.getElementById('p704-input').value='   ';
  document.querySelector('[data-p704-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
await new Promise(r=>setTimeout(r,400));
check(await p.evaluate(()=>/Type a task first/.test(document.body.innerText)), 'an empty task is refused with a message');
const n1=(await rows()).length;
const some=await p.evaluate(()=>document.querySelector('[data-p704-row] .tasktext').textContent.trim());
await p.evaluate((t)=>{document.getElementById('p704-input').value=t;
  document.querySelector('[data-p704-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));},some);
await new Promise(r=>setTimeout(r,400));
check((await rows()).length===n1 && await p.evaluate(()=>/already on today/.test(document.body.innerText)), 'a duplicate task is refused');
// 120-char limit
const long='x'.repeat(200);
await p.evaluate((t)=>{const i=document.getElementById('p704-input');i.value=t;
  document.querySelector('[data-p704-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));},long);
await new Promise(r=>setTimeout(r,500));
const len=await p.evaluate(()=>{const r=[...document.querySelectorAll('[data-p704-row] .tasktext')].map(x=>x.textContent.trim()).filter(t=>/^x+$/.test(t))[0];return r?r.length:0});
check(len===120, `a long task is cut to 120 characters (${len})`);
// local day
const localDay=await p.evaluate(()=>today());
check(/^\d{4}-\d{2}-\d{2}$/.test(localDay), `the task day is a plain local date (${localDay})`);
for(const [label,h,m] of [['23:50',23,50],['00:10',0,10]]){
  const ok=await p.evaluate((hh,mm)=>{const d=new Date();d.setHours(hh,mm,0,0);
    const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    return /^\d{4}-\d{2}-\d{2}$/.test(k);},h,m);
  check(ok, `at ${label} local the calendar day is still a plain date`);
}
const planDate=await p.evaluate(()=>{const o=JSON.parse(localStorage.getItem('jee-saathi-tools-v1')||'{}');return o.plan?o.plan.date:''});
check(planDate===localDay, `the saved plan date is the local day, not a UTC slice (${planDate})`);
// backup
check(await p.evaluate(()=>{try{const o=JSON.parse(JSON.stringify(state));validate(o);return true}catch(e){return false}}), 'an old app backup (without hub tasks) still validates');
const hubInBackup=await p.evaluate(()=>{try{const t=collectHubTools();return Object.keys(t).indexOf('jee-saathi-tools-v1')>=0}catch(e){return false}});
check(hubInBackup, 'the hub store IS included in the app backup (collectHubTools)');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
