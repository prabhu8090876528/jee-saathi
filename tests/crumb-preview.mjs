import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = new URL('..',import.meta.url).pathname;
const TMP = new URL('./.tmp',import.meta.url).pathname;
fs.mkdirSync(TMP,{recursive:true});
const results=[]; const errs=[];
const ok=(n,p,d)=>{results.push({name:n,pass:p,detail:d});console.log(`${p?'PASS':'FAIL'}  ${n}${d?' :: '+d:''}`)};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const {srv,port}=await serve(ROOT);
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'crumb-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage();
page.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,160))});
page.on('pageerror',e=>errs.push('pageerror: '+e.message.slice(0,160)));
const url=`http://127.0.0.1:${port}/candidate.html`;
const crumb=()=>page.evaluate(()=>document.querySelector('#fd-screen')?.textContent??null);
const activeNav=()=>page.evaluate(()=>[...document.querySelectorAll('.navlink.active')].map(a=>a.textContent.trim()).join(',')||'(none)');

await page.setViewport({width:390,height:844});
await page.goto(url,{waitUntil:'domcontentloaded'}); await sleep(1300);

/* create one lecture so #lecture/<id> exists */
await page.evaluate(()=>{location.hash='lectures'}); await sleep(500);
await page.click('[data-act="lecture-new"]'); await sleep(300);
await page.type('#lecture-title','Crumb check lecture');
await page.type('#lecture-url','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
await page.evaluate(()=>document.querySelector('[data-form="lecture"] button[type=submit]').click());
await sleep(700);
const lectureId=await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('aaroh-integrated-coach-reader-private-v1'));return s.lectures[0].id});
ok('a lecture record exists for the #lecture crumb check',!!lectureId,lectureId);

/* expected values recorded from this build: descriptive labels that were already in place are
   asserted as they are, so a future regression still fails. 'cards' and 'revision' fall through to
   ' More' and are recorded, not asserted, because this batch only asked for lectures/lecture. */
const routes=[
  ['today','/ Today'],['library','/ Library'],['learn','/ Learn'],['lectures','/ Learn'],
  ['lecture/'+lectureId,'/ Learn'],['practice','/ Practice'],['review','/ Recall'],
  ['notebook','/ Notebook'],['formulas','/ Formula desk'],['books','/ PDFs'],['settings','/ Settings'],
  ['mistakes','/ Mistake book'],['cards','/ Notes'],['revision','/ Recall']
];
for(const w of [390,1280]){
  await page.setViewport({width:w,height:900}); await sleep(350);
  const table=[];
  for(const [r,expect] of routes){
    await page.evaluate(x=>{location.hash=x},r); await sleep(420);
    const c=await crumb(); const nav=await activeNav();
    table.push({route:r,crumb:c,nav});
    if(expect!=='?') ok(`${w}px ${r} crumb is "${expect}"`,c===expect,`got "${c}" · nav active: ${nav}`);
  }
  if(w===390){
    console.log('\n  route                crumb        nav');
    for(const t of table)console.log('  '+t.route.padEnd(22)+String(t.crumb).padEnd(13)+t.nav);
    console.log('');
    const lect=table.find(t=>t.route==='lectures'),lec1=table.find(t=>t.route.startsWith('lecture/'));
    ok('390px: lectures crumb no longer reads More',!/More/.test(lect.crumb||''),`"${lect.crumb}"`);
    ok('390px: single lecture crumb no longer reads More',!/More/.test(lec1.crumb||''),`"${lec1.crumb}"`);
    ok('390px: Learn stays highlighted on both lecture routes',lect.nav==='Learn'&&lec1.nav==='Learn',`${lect.nav} / ${lec1.nav}`);
    fs.writeFileSync(TMP+'/crumb-table-390.json',JSON.stringify(table,null,2));
  } else {
    const lect=table.find(t=>t.route==='lectures'),lec1=table.find(t=>t.route.startsWith('lecture/'));
    ok('1280px: lectures crumb reads Learn',lect.crumb==='/ Learn',`"${lect.crumb}"`);
    ok('1280px: single lecture crumb reads Learn',lec1.crumb==='/ Learn',`"${lec1.crumb}"`);
    ok('1280px: Learn stays highlighted on both lecture routes',lect.nav==='Learn'&&lec1.nav==='Learn',`${lect.nav} / ${lec1.nav}`);
    fs.writeFileSync(TMP+'/crumb-table-1280.json',JSON.stringify(table,null,2));
  }
}

/* the labelled two-schedules preview */
await page.setViewport({width:390,height:844}); await sleep(300);
await page.evaluate(()=>{location.hash='revision'}); await sleep(600);
const previewCount=await page.evaluate(()=>document.querySelectorAll('[data-rev-preview]').length);
const revTxt=await page.evaluate(()=>document.querySelector('#content')?.innerText||'');
ok('the removed preview card is absent from #revision',previewCount===0,`[data-rev-preview] nodes=${previewCount}`);
ok('no two-schedules comparison text remains in the app',!/Two schedules/.test(revTxt)&&!/Preview · not applied/.test(revTxt),(revTxt.split('\n').find(l=>/Preview|schedules/.test(l))||'(none)'));
ok('the queue itself is intact after the removal',/REVISION · SPACED RECALL/.test(revTxt)&&/Enroll a chapter/.test(revTxt)&&/Your own chapter schedule/.test(revTxt),(revTxt.split('\n').slice(0,3).join(' / ')));
const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
ok('no horizontal overflow on #revision at 390',overflow<=0,`overflow=${overflow}px`);
await page.screenshot({path:TMP+'/preview-390.png'});
await page.setViewport({width:1280,height:900}); await sleep(400);
await page.evaluate(()=>{location.hash='revision'}); await sleep(500);
await page.screenshot({path:TMP+'/preview-1280.png'});

console.log('\nerrors:',errs.length?errs.slice(0,8).join('\n'):'(none)');
const fails=results.filter(r=>!r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length-fails.length}  FAIL ${fails.length}`);
fs.writeFileSync(TMP+'/results-crumb.json',JSON.stringify({results,errs},null,2));
await browser.close(); srv.close(); process.exit(fails.length?1:0);
