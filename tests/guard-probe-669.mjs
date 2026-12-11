import puppeteer from 'puppeteer-core';
import {serve} from '/scratch/work/g69/tests/server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const {srv,port}=await serve('/scratch/work/g69/probe-split');
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'g69f-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const SEED=()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}};
const f='/tmp/real-backup-669.json';
async function open(){const ctx=await b.createBrowserContext();const p=await ctx.newPage();await p.setViewport({width:390,height:900});await p.evaluateOnNewDocument(SEED);
  await p.goto(`http://127.0.0.1:${port}/probe.html#settings`,{waitUntil:'domcontentloaded'});
  await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}); await new Promise(r=>setTimeout(r,4500)); return {ctx,p};}
async function attempt(p, repaint){
  await p.evaluate(()=>{ window.__dbg=[]; });
  if (repaint) {
    await p.evaluate(()=>{ const t=document.querySelector('[data-act="toggle-theme"],input[type=checkbox],button'); if(t) t.click(); });
    await new Promise(r=>setTimeout(r,120));
  }
  await (await p.$('#import-file')).uploadFile(f);
  await new Promise(r=>setTimeout(r,1800));
  return p.evaluate(()=> (window.__dbg||[]).filter(x=>String(x).startsWith('GUARD')).length);
}
let idleGuard=0, busyGuard=0;
for (let i=0;i<10;i++){ const {ctx,p}=await open(); idleGuard+=await attempt(p,false); await ctx.close(); }
for (let i=0;i<10;i++){ const {ctx,p}=await open(); busyGuard+=await attempt(p,true);  await ctx.close(); }
console.log(`GUARD RUNS idle=${idleGuard}/10 repainting=${busyGuard}/10`);
console.log(`TOTAL 20  PASS ${20-(idleGuard+busyGuard)}  FAIL ${idleGuard+busyGuard}`);
await b.close(); srv.close();
