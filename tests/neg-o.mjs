import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for (const [label,root,id] of [['changed character',process.env.NEG1,'seq-0'],['dropped baseline entry',process.env.NEG2,'work-0']]){
  const {srv,port}=await serve(root);
  const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'no-')),args:['--no-sandbox','--disable-dev-shm-usage']});
  const p=await b.newPage(); await p.setViewport({width:390,height:900});
  await p.goto(`http://127.0.0.1:${port}/candidate.html`,{waitUntil:'domcontentloaded'}); await sleep(1700);
  await p.evaluate(()=>{location.hash='practice'}); await sleep(600);
  await p.evaluate(x=>{startQuiz([x],'Single retained question')},id); await sleep(900);
  console.log(label,'=>',JSON.stringify(await p.evaluate(()=>({hash:location.hash,toast:document.querySelector('.toast')?.innerText||'',
    blocked:document.querySelector('[data-pilot-blocked]')?.innerText.replace(/\n+/g,' / ').slice(0,90)||''}))));
  await b.close(); srv.close();
}
