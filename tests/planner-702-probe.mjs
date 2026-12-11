/* Batch 702 Part C — planner rows 285-300, real actions. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]||'/scratch/work/n72'; const PAGE=process.argv[3]||'candidate.html';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'pl-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#today`,{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,3400));
const info=await p.evaluate(()=>({
  route:location.hash,
  keys:Object.keys(state).filter(k=>/task|plan|schedule|backlog/i.test(k)),
  taskInput:!!document.querySelector('#task-input'),
  text:(document.querySelector('#content')||document.body).innerText.slice(0,260)
}));
console.log('ROUTE:',info.route);
console.log('KEYS:',JSON.stringify(info.keys));
console.log('TASK INPUT:',info.taskInput);
console.log('TEXT:',JSON.stringify(info.text.slice(0,200)));
// add a task and tick it
const added=await p.evaluate(()=>{
  const i=document.querySelector('#task-input'); if(!i) return {ok:false};
  i.value='Revise units and errors'; i.dispatchEvent(new Event('input',{bubbles:true}));
  const f=i.closest('form'); if(f) f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
  return {ok:true};
});
await new Promise(r=>setTimeout(r,1000));
const after=await p.evaluate(()=>({tasks:(state.tasks||[]).length, first:(state.tasks||[])[0]||null, checkboxes:document.querySelectorAll('[data-task]').length}));
console.log('AFTER ADD:',JSON.stringify(after));
const ticked=await p.evaluate(()=>{const c=document.querySelector('[data-task]'); if(!c) return {ok:false}; c.click(); return {ok:true};});
await new Promise(r=>setTimeout(r,900));
console.log('AFTER TICK:',JSON.stringify(await p.evaluate(()=>({done:(state.tasks||[]).filter(t=>t.done).length, text:(document.querySelector('#content')||document.body).innerText.slice(0,140)}))));
await b.close(); srv.close();
