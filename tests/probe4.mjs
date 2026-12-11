import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = new URL('..',import.meta.url).pathname;
const TMP = new URL('./.tmp',import.meta.url).pathname;
fs.mkdirSync(TMP,{recursive:true});
const FX=new URL('./fixtures',import.meta.url).pathname;
const results=[]; const errs=[];
const ok=(n,p,d)=>{results.push({name:n,pass:p,detail:d});console.log(`${p?'PASS':'FAIL'}  ${n}${d?' :: '+d:''}`)};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const {srv,port}=await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'p4-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await b.newPage();
page.on('pageerror',e=>errs.push(e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await page.setViewport({width:1280,height:900});
await page.goto(`http://127.0.0.1:${port}/candidate.html`,{waitUntil:'domcontentloaded'}); await sleep(1200);
async function type(s,t){await page.waitForSelector(s);await page.click(s,{clickCount:3});await page.type(s,t)}
async function click(s){await page.waitForSelector(s,{visible:true});await page.click(s);await sleep(220)}
async function submit(f){await page.evaluate(x=>document.querySelector(x).querySelector('button[type=submit]').click(),f);await sleep(320)}
for(const t of ['Lecture A','Lecture B']){
  await page.evaluate(()=>{location.hash='lectures'}); await sleep(400);
  await click('[data-act="lecture-new"]');
  await type('#lecture-title',t); await type('#lecture-url','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await submit('[data-form="lecture"]'); await sleep(450);
}
const st=await page.evaluate(()=>JSON.parse(localStorage.getItem('aaroh-integrated-coach-reader-private-v1')));
const [a,bb]=st.lectures.map(l=>l.id);
const imp=async(id,fx)=>{await page.evaluate(i=>{location.hash='lecture/'+i},id);await sleep(400);await click('[data-act="lecture-transcript"]');await (await page.$('#transcript-file')).uploadFile(path.join(FX,fx));await sleep(350);await submit('[data-form="lecture-transcript"]');await sleep(450)};
await imp(a,'good.srt'); await imp(bb,'good.vtt');

await page.evaluate(i=>{location.hash='lecture/'+i},a); await sleep(400);
await type('#lecture-search','eigenvector'); await submit('[data-form="lecture-search"]'); await sleep(300);
const aRes=await page.evaluate(()=>document.querySelector('#lecture-search-results').innerText.split('\n')[0]);
ok('search in lecture A filters A', /2 matching sections/.test(aRes), aRes);

// same-lecture re-render must keep the query (regression guard)
await page.evaluate(()=>document.querySelector('[data-act="lecture-play"]').click()); await sleep(900);
const keepQ=await page.evaluate(()=>document.querySelector('#lecture-search')?.value);
const keepRes=await page.evaluate(()=>document.querySelector('#lecture-search-results')?.innerText.split('\n')[0]);
ok('loading the player in the same lecture keeps the search', keepQ==='eigenvector' && /2 matching sections/.test(keepRes), `q="${keepQ}" res="${keepRes}"`);

await page.evaluate(i=>{location.hash='lecture/'+i},bb); await sleep(600);
const bState=await page.evaluate(()=>({q:document.querySelector('#lecture-search')?.value,cues:document.querySelector('#lecture-transcript-panel')?.innerText.match(/\d+ (?:timestamped cues|text sections)/)?.[0],res:document.querySelector('#lecture-search-results')?.innerText.split('\n')[0]}));
ok('opening lecture B clears the carried search and shows B cues', bState.q==='' && /2 timestamped cues/.test(bState.cues||'') && /2 matching sections/.test(bState.res||''), JSON.stringify(bState));

await page.evaluate(i=>{location.hash='lecture/'+i},a); await sleep(600);
const back=await page.evaluate(()=>({q:document.querySelector('#lecture-search')?.value,cues:document.querySelector('#lecture-transcript-panel')?.innerText.match(/\d+ (?:timestamped cues|text sections)/)?.[0]}));
ok('returning to lecture A starts from its full cue list', back.q==='' && /4 timestamped cues/.test(back.cues||''), JSON.stringify(back));

// reload keeps everything, search empty
await page.reload({waitUntil:'domcontentloaded'}); await sleep(1200);
await page.evaluate(i=>{location.hash='lecture/'+i},a); await sleep(600);
const afterReload=await page.evaluate(()=>({q:document.querySelector('#lecture-search')?.value,cues:document.querySelector('#lecture-transcript-panel')?.innerText.match(/\d+ (?:timestamped cues|text sections)/)?.[0]}));
ok('after reload: search empty, 4 cues present', afterReload.q==='' && /4 timestamped cues/.test(afterReload.cues||''), JSON.stringify(afterReload));
console.log('errors:',errs.length?errs.slice(0,5):'(none)');
const f=results.filter(r=>!r.pass);
console.log(`\nTOTAL ${results.length} PASS ${results.length-f.length} FAIL ${f.length}`);
fs.writeFileSync(TMP+'/results-probe4.json',JSON.stringify({results,errs},null,2));
await b.close(); srv.close(); process.exit(f.length?1:0);
