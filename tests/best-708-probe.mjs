import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]||'/scratch/work/t78'; const PAGE=process.argv[3]||'candidate.html';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'b708-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
const URL=`http://127.0.0.1:${port}/${PAGE}`;
const show=async(route)=>{await p.goto(`${URL}${route}`,{waitUntil:'domcontentloaded'});await new Promise(r=>setTimeout(r,3500));
  return p.evaluate(()=>({route:location.hash,text:(document.querySelector('#content')||document.body).innerText.replace(/\n+/g,' | ')}));};
const hub=await show('#ai-hub');
console.log('HUB:',JSON.stringify(hub.text.slice(0,600)));
const store=await p.evaluate(()=>({keys:Object.keys(state).filter(k=>/studyDays|focus|streak|goal|attempts|bookmark|formula/i.test(k)),
  studyDays:(state.studyDays||null), focusKeys:Object.keys(state.focus||{}).length,
  goal:(typeof state.goal!=='undefined')?state.goal:null}));
console.log('STORE:',JSON.stringify(store).slice(0,500));
const cov=await show('#coverage');
console.log('COVERAGE studyTime:',cov.text.indexOf('Study time')>=0);
const form=await show('#formulas');
console.log('FORMULAS:',JSON.stringify(form.text.slice(0,150)));
await b.close(); srv.close();
