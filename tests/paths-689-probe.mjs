/* Batch 689 step 1 — syllabus mapping + learning paths, rows 9-18, real actions. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]||'/scratch/work/a89'; const PAGE=process.argv[3]||'candidate.html';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'p689-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
async function go(r){await p.goto(`http://127.0.0.1:${port}/${PAGE}${r}`,{waitUntil:'domcontentloaded'});await new Promise(x=>setTimeout(x,3200));}
const chk=(n,route,l,ok,note)=>console.log(`${ok?'PASS':'FAIL'}  ${n} [${route}] ${l} — ${note}`);
await go('#coverage');
const cov=await p.evaluate(()=>({cards:document.querySelectorAll('.coverage-entry').length,
  hasStatus:!!document.querySelector('[data-chapter-status]'),
  canTick:!!document.querySelector('[data-chapter-mark]'),
  percent:/%/.test(document.body.innerText)}));
chk(9,'#coverage','NCERT/syllabus chapter mapping',cov.cards>10,`${cov.cards} chapter entries listed`);
chk(10,'#coverage','JEE/NTA syllabus mapping',await p.evaluate(()=>/NTA|JEE/.test(document.body.innerText)),'JEE/NTA wording present');
chk(11,'#coverage','CBSE mapping',await p.evaluate(()=>/CBSE/.test(document.body.innerText)),'CBSE wording');
chk(19,'#coverage','chapter completion tracking',cov.hasStatus||cov.canTick,'a per-chapter status control');
chk(20,'#coverage','percent per subject',cov.percent,'a percent is shown');
await go('#chapter/phy-11-01');
const chap=await p.evaluate(()=>({topics:document.querySelectorAll('[data-topic],.topic').length,
  packs:document.querySelectorAll('a[href^="#library"],a[href^="#bank-practice"]').length,
  text:document.querySelector('#content').innerText.length}));
chk(5,'#chapter/phy-11-01','chapter view',chap.text>500,`${chap.text} chars`);
chk(6,'#chapter/phy-11-01','topics listed inside a chapter',chap.topics>0,`${chap.topics} topic elements`);
chk(7,'#chapter/phy-11-01','subtopics',await p.evaluate(()=>!!document.querySelector('[data-subtopic]')),'no subtopic element');
await go('#library');
const lib=await p.evaluate(()=>({packs:document.querySelectorAll('a[href^="#bank-practice"],article').length,
  path:!!document.querySelector('[data-path]'), klass:!!document.querySelector('[data-path-class]')}));
chk(12,'#library','foundation path',lib.path,'no path control');
chk(13,'#library','beginner path',lib.path,'no path control');
chk(14,'#library','intermediate path',lib.path,'no path control');
chk(15,'#library','advanced path',lib.path,'no path control');
chk(16,'#library','Main-level path',lib.path,'no path control');
chk(17,'#library','Advanced-level path',lib.path,'no path control');
await go('#today');
chk(18,'#today','personalised sequence',await p.evaluate(()=>!!document.querySelector('[data-next-step],[data-what-next]')),'no next-step control');
console.log('\nprobe done');
await b.close(); srv.close();
