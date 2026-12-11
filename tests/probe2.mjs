import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs';
import os from 'os';
import path from 'path';

const ROOT = new URL('..',import.meta.url).pathname;
const TMP = new URL('./.tmp',import.meta.url).pathname;
fs.mkdirSync(TMP,{recursive:true});
const FX=new URL('./fixtures',import.meta.url).pathname, DL=TMP+'/dl3';
const results=[]; const errs=[];
const ok=(n,p,d)=>{results.push({name:n,pass:p,detail:d});console.log(`${p?'PASS':'FAIL'}  ${n}${d?' :: '+d:''}`)};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
fs.rmSync(DL,{recursive:true,force:true}); fs.mkdirSync(DL,{recursive:true});

// fixtures
fs.writeFileSync(path.join(FX,'plain.txt'),'Vectors have magnitude and direction.\n\nThe eigenvector rotation keeps direction fixed.\n\nScalars have only magnitude.\n');
let cues=[]; for(let i=1;i<=1001;i++){const s=i*2;cues.push(`${i}\n00:${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')},000 --> 00:${String(Math.floor((s+1)/60)).padStart(2,'0')}:${String((s+1)%60).padStart(2,'0')},000\nCue ${i} text.`)}
fs.writeFileSync(path.join(FX,'toomany.srt'),cues.join('\n\n'));
console.log('toomany.srt bytes',fs.statSync(path.join(FX,'toomany.srt')).size,'chars',cues.join('\n\n').length);

const {srv,port}=await serve(ROOT);
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'p2-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage();
page.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,180))});
page.on('pageerror',e=>errs.push('pageerror: '+e.message.slice(0,180)));
const cdp=await page.createCDPSession();
await cdp.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:DL,eventsEnabled:true});
const url=`http://127.0.0.1:${port}/candidate.html`;
const txt=s=>page.evaluate(x=>document.querySelector(x)?.innerText??null,s);
const val=s=>page.evaluate(x=>document.querySelector(x)?.value??null,s);
async function click(s){await page.waitForSelector(s,{visible:true});await page.click(s);await sleep(220)}
async function type(s,t){await page.waitForSelector(s);await page.click(s,{clickCount:3});await page.type(s,t)}
async function submit(f){await page.evaluate(x=>document.querySelector(x).querySelector('button[type=submit]').click(),f);await sleep(320)}
const store=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aaroh-integrated-coach-reader-private-v1')||'null'));
async function grab(){const d=Date.now()+8000;while(Date.now()<d){const f=fs.readdirSync(DL).filter(n=>n.startsWith('aaroh-backup-'));if(f.length){const b=fs.readFileSync(path.join(DL,f[0]),'utf8');if(b.trim().endsWith('}')){await sleep(120);return b}}await sleep(120)}return null}

await page.setViewport({width:390,height:844});
await page.goto(url,{waitUntil:'domcontentloaded'}); await sleep(1200);

/* create lecture */
await page.evaluate(()=>{location.hash='lectures'}); await sleep(400);
await click('[data-act="lecture-new"]');
await type('#lecture-title','Plain text lecture');
await type('#lecture-url','https://youtu.be/dQw4w9WgXcQ');
await submit('[data-form="lecture"]'); await sleep(500);
const id=(await store()).lectures[0].id;

/* A. plain text transcript */
await click('[data-act="lecture-transcript"]');
await (await page.$('#transcript-file')).uploadFile(path.join(FX,'plain.txt'));
await sleep(350);
await submit('[data-form="lecture-transcript"]'); await sleep(450);
const panel=await txt('#lecture-transcript-panel');
ok('plain-text transcript accepted as untimed sections', /3 text sections/.test(panel||''), (panel||'').split('\n')[1]);
await type('#lecture-search','eigenvector');
await submit('[data-form="lecture-search"]'); await sleep(300);
const resTxt=await txt('#lecture-search-results');
const jumps=await page.$$eval('#lecture-search-results [data-act="lecture-jump"]',e=>e.length);
ok('untimed search shows match with no timestamp button', /1 matching sections/.test(resTxt||'')&&jumps===0, `jumps=${jumps} first="${(resTxt||'').split('\n').slice(0,3).join(' / ')}"`);

/* B. 1001 cue cap */
await click('[data-act="lecture-transcript"]');
await (await page.$('#transcript-file')).uploadFile(path.join(FX,'toomany.srt'));
await sleep(600);
const capStatus=await txt('#transcript-status');
ok('over-1000 cue transcript refused', /1000 caption cues/.test(capStatus||''), `status="${capStatus}"`);
await click('[data-act="modal-close"]'); await sleep(250);

/* C. export then cancel backup import */
await page.evaluate(()=>{location.hash='settings'}); await sleep(500);
for(const f of fs.readdirSync(DL))fs.rmSync(path.join(DL,f),{force:true});
await click('[data-act="export"]');
const body=await grab();
ok('export written for import tests', !!body, `bytes=${body?.length}`);
fs.writeFileSync(TMP+'/probe-export.json',body||'');
await (await page.$('#import-file')).uploadFile(TMP+'/probe-export.json');
await sleep(700);
const previewShown=await page.evaluate(()=>/Restore this backup\?/.test(document.querySelector('.modal')?.innerText||''));
ok('import preview opens for a v4 export', previewShown, 'modal present');
await click('[data-act="modal-close"]'); await sleep(350);
const afterCancel=await store();
ok('cancelled backup import leaves prior record intact', afterCancel.lectures.length===1&&afterCancel.lectures[0].transcript.includes('Vectors have magnitude'), `lectures=${afterCancel.lectures.length}`);

/* D. tampered lecture record must fail closed */
const bad=JSON.parse(body);
bad.state.lectures[0].notes=[{id:'n1',time:99999,text:'impossible time'}];
fs.writeFileSync(TMP+'/bad-note.json',JSON.stringify(bad));
await (await page.$('#import-file')).uploadFile(TMP+'/bad-note.json');
await sleep(800);
const errModal=await page.evaluate(()=>[...document.querySelectorAll('.toast')].map(t=>t.innerText).join(' | '));
const storeAfter=await store();
ok('out-of-range note time refused on import, store untouched', /Not restored: Invalid lecture note/.test(errModal)&&storeAfter.lectures[0].notes.length===0, `toast="${errModal.slice(0,120)}"`);

const bad2=JSON.parse(body);
bad2.state.lectures[0].videoId='not-a-valid-id';
fs.writeFileSync(TMP+'/bad-video.json',JSON.stringify(bad2));
await (await page.$('#import-file')).uploadFile(TMP+'/bad-video.json');
await sleep(800);
const errModal2=await page.evaluate(()=>[...document.querySelectorAll('.toast')].map(t=>t.innerText).join(' | '));
ok('invalid video id refused on import', /Not restored: Invalid lecture record/.test(errModal2), `toast="${errModal2.slice(0,120)}"`);

/* E. player + cue seek */
await page.evaluate(i=>{location.hash='lecture/'+i},id); await sleep(500);
await click('[data-act="lecture-play"]'); await sleep(1200);
const src0=await page.evaluate(()=>document.querySelector('#lecture-player-host iframe')?.src||null);
await type('#lecture-position','3:00'); await submit('[data-form="lecture-position"]'); await sleep(300);
// reload transcript as timed so a cue exists
await click('[data-act="lecture-transcript"]');
await (await page.$('#transcript-file')).uploadFile(path.join(FX,'good.srt'));
await sleep(350);
await submit('[data-form="lecture-transcript"]'); await sleep(450);
await page.evaluate(()=>document.querySelector('[data-act="lecture-play"]')?.click()); await sleep(1200);
const srcBefore=await page.evaluate(()=>document.querySelector('#lecture-player-host iframe')?.src||null);
const cueTime=await page.evaluate(()=>document.querySelectorAll('#lecture-search-results [data-act="lecture-jump"]')[0]?.dataset.time);
await page.evaluate(()=>document.querySelectorAll('#lecture-search-results [data-act="lecture-jump"]')[0]?.click());
await sleep(500);
const srcAfter=await page.evaluate(()=>document.querySelector('#lecture-player-host iframe')?.src||null);
ok('cue click rewrites loaded embed start time to the cue time (seek by re-embed)', !!srcBefore&&!!srcAfter&&srcAfter.includes('start='+cueTime)&&srcBefore!==srcAfter, `cue=${cueTime}s before="${srcBefore}" after="${srcAfter}"`);
ok('embed target is youtube-nocookie only', !!src0&&src0.startsWith('https://www.youtube-nocookie.com/embed/'), src0);

console.log('\nerrors:',errs.length?errs.slice(0,10).join('\n'):'(none)');
const fails=results.filter(r=>!r.pass);
console.log(`\nTOTAL ${results.length} PASS ${results.length-fails.length} FAIL ${fails.length}`);
fs.writeFileSync(TMP+'/results-probe2.json',JSON.stringify({results,errs},null,2));
await browser.close(); srv.close(); process.exit(fails.length?1:0);
