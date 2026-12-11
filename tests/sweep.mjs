import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = new URL('..',import.meta.url).pathname;
const TMP = new URL('./.tmp',import.meta.url).pathname;
fs.mkdirSync(TMP,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const {srv,port}=await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'p5-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await b.newPage();
const errs=[]; page.on('pageerror',e=>errs.push('pageerror '+e.message.slice(0,140))); page.on('console',m=>{if(m.type()==='error')errs.push('console '+m.text().slice(0,140))});
const routes=['today','library','learn','cards','mistakes','formulas','practice','review','notebook','ai','lectures','tracker','catchup','settings','books','book-reader'];
const out=[];
for(const w of [390,1280]){
  await page.setViewport({width:w,height:900});
  await page.goto(`http://127.0.0.1:${port}/candidate.html`,{waitUntil:'domcontentloaded'});
  await sleep(1000);
  for(const r of routes){
    await page.evaluate(x=>{location.hash=x},r); await sleep(350);
    const info=await page.evaluate(()=>({len:(document.querySelector('#content')?.innerText||'').length,of:document.documentElement.scrollWidth-document.documentElement.clientWidth}));
    out.push({w,route:r,...info});
  }
}
const bad=out.filter(o=>o.len<40||o.of>0);
console.log('routes checked:',out.length,'with problems:',bad.length);
console.log(JSON.stringify(bad));
console.log('errors:',errs.length?errs.slice(0,8):'(none)');
// screenshots of the lecture companion on the patched build
await page.setViewport({width:390,height:844});
await page.goto(`http://127.0.0.1:${port}/candidate.html`,{waitUntil:'domcontentloaded'}); await sleep(900);
await page.evaluate(()=>{location.hash='lectures'}); await sleep(400);
await page.click('[data-act="lecture-new"]'); await sleep(300);
await page.type('#lecture-title','Own physics lecture');
await page.type('#lecture-url','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
await page.evaluate(()=>document.querySelector('[data-form="lecture"] button[type=submit]').click()); await sleep(600);
await page.click('[data-act="lecture-transcript"]'); await sleep(300);
await (await page.$('#transcript-file')).uploadFile(TMP+'/fx/good.srt'); await sleep(400);
await page.evaluate(()=>document.querySelector('[data-form="lecture-transcript"] button[type=submit]').click()); await sleep(600);
await page.click('#lecture-note-time',{clickCount:3}); await page.type('#lecture-note-time','1:30');
await page.click('#lecture-note-text',{clickCount:3}); await page.type('#lecture-note-text','Eigenvector direction stays fixed under rotation.');
await page.evaluate(()=>document.querySelector('[data-form="lecture-note"] button[type=submit]').click()); await sleep(600);
const noteState=await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('aaroh-integrated-coach-reader-private-v1'));return {notes:s.lectures[0].notes.map(n=>[n.time,n.text.slice(0,20)]),err:document.querySelector('#lecture-note-status')?.innerText||''}});
console.log('note state:',JSON.stringify(noteState));
await page.evaluate(()=>window.scrollTo(0,0)); await sleep(200);
await page.screenshot({path:TMP+'/lecture390-patched.png'});
await page.setViewport({width:1280,height:900}); await sleep(500);
await page.evaluate(()=>window.scrollTo(0,0)); await sleep(300);
await page.screenshot({path:TMP+'/lecture1280-patched.png'});
console.log('screenshots written');
await b.close(); srv.close();
