import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]||'/scratch/work/r76'; const PAGE=process.argv[3]||'candidate.html';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'p706-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#practice`,{waitUntil:'domcontentloaded'});
await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
await new Promise(r=>setTimeout(r,3600));
console.log('PACKS:', JSON.stringify(await p.evaluate(()=>PACKS.slice(0,3).map(pk=>({id:pk.id,q:pk.questions.length})))));
console.log('OPTS:', JSON.stringify(await p.evaluate(()=>({sel:['[data-opt]','[data-option]','.opt','button[data-choice]','.choice'].map(s=>s+':'+document.querySelectorAll(s).length),
  submit:document.querySelectorAll('[data-submit],#submit,button[type=submit]').length}))));
console.log('ATTEMPTS:', JSON.stringify(await p.evaluate(()=>{
  const k=Object.keys(state.attempts||{})[0]; return k?{key:k,rec:state.attempts[k]}:{none:true};
})));
await b.close(); srv.close();
