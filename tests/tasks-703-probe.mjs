/* Batch 703 Part A — where can a user add or tick a task? */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]||'/scratch/work/o73'; const PAGE=process.argv[3]||'candidate.html';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'t703-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
const ROUTES=['#today','#review','#plan','#planner','#hub','#ai-hub','#coach','#settings','#learn','#coverage'];
for(const r of ROUTES){
  await p.goto(`http://127.0.0.1:${port}/${PAGE}${r}`,{waitUntil:'domcontentloaded'});
  await new Promise(x=>setTimeout(x,3000));
  const s=await p.evaluate(()=>({route:location.hash,
    taskInput:!!document.querySelector('#task-input'),
    taskForm:!!document.querySelector('[data-form="task"]'),
    anyText:document.querySelectorAll('input[type="text"]').length,
    boxes:document.querySelectorAll('[data-task]').length,
    planTasks:(function(){try{const o=JSON.parse(localStorage.getItem('jee-saathi-tools-v1')||'{}');return (o.plan&&o.plan.tasks)?o.plan.tasks.length:-1}catch(e){return -1}})(),
    mentions:/add a task|new task|one thing to finish/i.test(document.body.innerText),
    notFound:/That page is not here/.test(document.body.innerText)}));
  console.log(`${r.padEnd(10)} route=${s.route.padEnd(10)} input=${s.taskInput} form=${s.taskForm} boxes=${s.boxes} texts=${s.anyText} planTasks=${s.planTasks} mentions=${s.mentions} 404=${s.notFound}`);
}
await b.close(); srv.close();
