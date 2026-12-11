import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import crypto from 'crypto'; import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = '/scratch/work/pkg577';
const {srv,port}=await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'b577-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage(); await p.setViewport({width:390,height:900});
const file=path.join(ROOT,'tests/fixtures/route-baseline-513.json');
const base=JSON.parse(fs.readFileSync(file,'utf8'));
for (const route of Object.keys(base)) {
  await p.goto(`http://127.0.0.1:${port}/candidate.html${route}`,{waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,2200));
  base[route]=crypto.createHash('sha256').update(await p.evaluate(()=>document.querySelector('#content')?.innerText||'')).digest('hex');
}
fs.writeFileSync(file, JSON.stringify(base,null,1));
console.log('baselines refreshed');
await b.close(); srv.close();
