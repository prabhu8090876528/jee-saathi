import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';

const ROOT = new URL('..',import.meta.url).pathname;
const TMP = new URL('./.tmp',import.meta.url).pathname;
fs.mkdirSync(TMP,{recursive:true});
const DL=TMP+'/dl-rev';
const results=[]; const errs=[];
const ok=(n,p,d)=>{results.push({name:n,pass:p,detail:d});console.log(`${p?'PASS':'FAIL'}  ${n}${d?' :: '+d:''}`)};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
fs.rmSync(DL,{recursive:true,force:true}); fs.mkdirSync(DL,{recursive:true});

const {srv,port}=await serve(ROOT);
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'rev-')),args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
const page=await browser.newPage();
page.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,200))});
page.on('pageerror',e=>errs.push('pageerror: '+e.message.slice(0,200)));
const cdp=await page.createCDPSession();
await cdp.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:DL,eventsEnabled:true});
const url=`http://127.0.0.1:${port}/candidate.html`;

/* required-control helper: every step fails loudly if the control is absent (R20) */
async function must(sel,what){const el=await page.$(sel);if(!el)throw new Error('required control missing: '+(what||sel));return el}
async function click(sel,what){await must(sel,what);await page.click(sel);await sleep(260)}
async function txt(sel){return page.evaluate(s=>document.querySelector(s)?.innerText??null,sel)}
const store=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aaroh-integrated-coach-reader-private-v1')||'null'));
const rev=async()=>(await store()).revision;
const appToday=()=>page.evaluate(()=>{let d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`});
const shift=(d,n)=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
async function grab(){const dl=Date.now()+8000;while(Date.now()<dl){const f=fs.readdirSync(DL).filter(n=>n.startsWith('aaroh-backup-'));if(f.length){const b=fs.readFileSync(path.join(DL,f[0]),'utf8');if(b.trim().endsWith('}')){await sleep(120);return b}}await sleep(120)}return null}
function clearDl(){for(const f of fs.readdirSync(DL))fs.rmSync(path.join(DL,f),{force:true})}
async function reschedule(chapter,to,reason){
  await click(`[data-act="rev-resched"][data-chapter="${chapter}"]`,'reschedule button');
  await must('#rev-date','new date field');
  await page.evaluate((v)=>{document.querySelector('#rev-date').value=v},to);
  await page.evaluate((v)=>{document.querySelector('#rev-reason').value=v},reason);
  await page.evaluate(()=>document.querySelector('[data-form="rev-reschedule"] button[type=submit]').click());
  await sleep(450);
}

await page.setViewport({width:390,height:844});
await page.goto(url,{waitUntil:'domcontentloaded'}); await sleep(1300);
ok('app boots at 390 with no page errors',errs.length===0,errs.join(' | ')||'clean');

/* R20: the probe itself must really throw */
let probeThrew=false;
try{await must('[data-act="definitely-not-a-control"]','deliberate missing control')}catch(e){probeThrew=/required control missing/.test(e.message)}
ok('required-control probe throws when a control is absent',probeThrew,'deliberate missing selector');

/* R13 — Today card before any enrollment */
const todayCard=await txt('[data-rev-today="1"]');
ok('Today shows a revision card before enrollment',/Revision is clear/.test(todayCard||'')&&/No chapter enrolled yet/.test(todayCard||''),(todayCard||'').replace(/\n/g,' / ').slice(0,120));

/* R01 — enrollment through the real controls */
await page.evaluate(()=>{location.hash='revision'}); await sleep(600);
const emptyState=await txt('#content');
ok('revision route renders an honest empty state',/No chapter is in revision yet/.test(emptyState||''),(emptyState||'').split('\n').slice(0,3).join(' / '));
await click('[data-act="rev-enroll"]','enroll button');
await must('#rev-search','enrollment search');
const chapterCount=await page.$$eval('[data-act="rev-add"]',e=>e.length);
ok('enrollment dialog lists chapters with add controls',chapterCount>50,`add controls=${chapterCount}`);
await page.type('#rev-search','motion');
await sleep(250);
const filtered=await page.$$eval('[data-act="rev-add"]',e=>e.length);
ok('enrollment search narrows the list',filtered>0&&filtered<chapterCount,`filtered=${filtered} of ${chapterCount}`);
await page.evaluate(()=>{const i=document.querySelector('#rev-search');i.value='';i.dispatchEvent(new Event('input',{bubbles:true}))}); await sleep(350);
await click('[data-act="rev-add"][data-chapter="phy-11-01"]','add chapter phy-11-01');
const enrollStatus=await txt('#rev-enroll-status');
const s1=await rev();
ok('enrolling writes step 1 with tomorrow as the due date',/Enrolled/.test(enrollStatus||'')&&s1.items['phy-11-01'].stage===0&&s1.items['phy-11-01'].due===shift(await appToday(),1),`status="${enrollStatus}" due=${s1.items['phy-11-01']?.due}`);
await click('[data-act="modal-close"]','close enrollment');
await sleep(300);
const pageTxt=await txt('#content');
ok('enrolled chapter appears in the next-7-days list',/Next 7 days/.test(pageTxt||'')&&/Step 1 of 5/.test(pageTxt||''),(pageTxt||'').split('\n').filter(l=>/Step 1 of 5|Next 7 days/.test(l)).join(' / ').slice(0,140));

/* R09 — due today and overdue through reschedule */
const today=await appToday();
await reschedule('phy-11-01',today,'revise today');
let s2=await rev();
ok('reschedule to today moves the chapter into the due queue',s2.items['phy-11-01'].due===today,(await txt('#content')).includes('Due today')?'':'no due section');
await page.evaluate(()=>{location.hash='lectures'}); await sleep(300);
await page.evaluate(()=>{location.hash='revision'}); await sleep(500);
const dueSection=await txt('#content');
ok('due-today section lists the chapter',/Due today · 1/.test(dueSection||'')&&/Step 1 of 5/.test(dueSection||''),(dueSection||'').split('\n').filter(l=>/Due today|Step 1/.test(l)).join(' / ').slice(0,140));

/* second chapter, overdue */
await click('[data-act="rev-enroll"]','enroll button again');
await click('[data-act="rev-add"][data-chapter="phy-11-02"]','add second chapter');
await click('[data-act="modal-close"]','close enrollment');
await sleep(300);
await reschedule('phy-11-02',shift(today,-2),'missed two days');
const s3=await rev();
ok('reschedule to a past date is accepted and stored',s3.items['phy-11-02'].due===shift(today,-2),`due=${s3.items['phy-11-02'].due}`);
const overdueTxt=await txt('#content');
ok('overdue section reports the days late',/Overdue/.test(overdueTxt||'')&&/2 days overdue/.test(overdueTxt||''),(overdueTxt||'').split('\n').filter(l=>/overdue/i.test(l)).join(' / ').slice(0,140));

/* R05 — recall pass and fail */
await click('[data-act="rev-pass"][data-chapter="phy-11-01"]','remembered button');
let s4=await rev();
ok('a successful recall moves to step 2 with a +3 day date',s4.items['phy-11-01'].stage===1&&s4.items['phy-11-01'].due===shift(today,3),`stage=${s4.items['phy-11-01'].stage} due=${s4.items['phy-11-01'].due}`);
await click('[data-act="rev-fail"][data-chapter="phy-11-02"]','not-remembered button');
let s5=await rev();
ok('a failed recall returns to step 1, +1 day, and counts the failure',s5.items['phy-11-02'].stage===0&&s5.items['phy-11-02'].due===shift(today,1)&&s5.items['phy-11-02'].forgets===1,`stage=${s5.items['phy-11-02'].stage} due=${s5.items['phy-11-02'].due} forgets=${s5.items['phy-11-02'].forgets}`);
const afterFail=await txt('#content');
ok('the failed chapter shows its forgetting evidence',/Forgotten 1 time/.test(afterFail||'')&&/last on/.test(afterFail||''),(afterFail||'').split('\n').filter(l=>/Forgotten/.test(l)).join(' / ').slice(0,120));

/* R07 — same-day duplicate refused, no silent double count */
await reschedule('phy-11-02',today,'bring it back today');
await click('[data-act="rev-pass"][data-chapter="phy-11-02"]','remembered after reschedule');
let s6=await rev();
const histBefore=s6.items['phy-11-02'].history.filter(h=>h.kind==='pass'||h.kind==='fail').length;
await click('[data-act="rev-fail"][data-chapter="phy-11-02"]','duplicate action attempt');
let s7=await rev();
const histAfter=s7.items['phy-11-02'].history.filter(h=>h.kind==='pass'||h.kind==='fail').length;
ok('a second recall on the same day is refused and not recorded',histAfter===histBefore&&s7.items['phy-11-02'].forgets===1,`recall entries ${histBefore} -> ${histAfter}, forgets=${s7.items['phy-11-02'].forgets}`);

/* R08 + history view */
await click('[data-act="rev-history"][data-chapter="phy-11-02"]','history button');
const histTxt=await page.evaluate(()=>document.querySelector('.modal')?.innerText||'');
ok('history shows every recorded action with its reason',/Enrolled/.test(histTxt)&&/Not remembered/.test(histTxt)&&/Rescheduled/.test(histTxt)&&/missed two days/.test(histTxt),(histTxt||'').replace(/\n/g,' | ').slice(0,180));
await click('[data-act="modal-close"]','close history');

/* R12 — revisit route, no fake question retry */
await click('a[href^="#chapter/"]','revisit link');
await sleep(700);
const chapRoute=await page.evaluate(()=>location.hash);
const chapTxt=await txt('#content');
ok('revisit opens the real chapter page, not a question retry',/^#chapter\//.test(chapRoute)&&(chapTxt||'').length>300&&!/Start practice|Question 1 of/.test(chapTxt||''),`hash=${chapRoute} len=${(chapTxt||'').length}`);

/* R13 — Today card counts */
await page.evaluate(()=>{location.hash='today'}); await sleep(600);
const todayNow=await txt('[data-rev-today="1"]');
ok('Today card reports the live revision count and links through',/chapter/.test(todayNow||'')&&/Steps are 1, 3, 7, 14 and 30/.test(todayNow||'')&&!!(await page.$('[data-rev-today="1"] a[href="#revision"]')),(todayNow||'').replace(/\n/g,' / ').slice(0,140));

/* reload persistence */
await page.reload({waitUntil:'domcontentloaded'}); await sleep(1300);
await page.evaluate(()=>{location.hash='revision'}); await sleep(600);
const s8=await rev();
const reloadTxt=await txt('#content');
ok('after a real reload the schedule and its history are intact',s8.items['phy-11-01'].stage===1&&s8.items['phy-11-02'].forgets===1&&/Step 2 of 5/.test(reloadTxt||''),`items=${Object.keys(s8.items).length}`);

/* R17 — backup carries the family; old backups still import */
await page.evaluate(()=>{location.hash='settings'}); await sleep(600);
clearDl();
await click('[data-act="export"]','export button');
const body=await grab();
const parsed=JSON.parse(body||'{}');
ok('export includes the revision family',!!parsed.state?.revision?.items?.['phy-11-01']&&parsed.state.revision.items['phy-11-01'].history.length>=2,`items=${Object.keys(parsed.state?.revision?.items||{}).length}`);
fs.writeFileSync(TMP+'/rev-export.json',body||'');

const legacy=JSON.parse(body); delete legacy.state.revision;
fs.writeFileSync(TMP+'/rev-legacy.json',JSON.stringify(legacy));
await (await must('#import-file','import input')).uploadFile(TMP+'/rev-legacy.json');
await sleep(800);
const legacyPreview=await page.evaluate(()=>document.querySelector('.modal')?.innerText||'');
ok('an older backup without a revision family still previews',/Restore this backup\?/.test(legacyPreview),legacyPreview.split('\n')[0]||'');
await click('[data-act="import-confirm"]','confirm import');
await sleep(900);
const s9=await rev();
ok('importing an older backup yields an empty, valid schedule',s9&&s9.version===1&&Object.keys(s9.items).length===0,JSON.stringify(s9).slice(0,80));

/* restore the richer backup, then tamper it */
await (await must('#import-file','import input')).uploadFile(TMP+'/rev-export.json');
await sleep(800);
await click('[data-act="import-confirm"]','confirm import');
await sleep(900);
const s10=await rev();
ok('restoring the revision backup brings both chapters back',Object.keys(s10.items).length===2&&s10.items['phy-11-01'].stage===1,`items=${Object.keys(s10.items).length}`);

const bad=JSON.parse(body); bad.state.revision.items['phy-11-01'].stage=9;
fs.writeFileSync(TMP+'/rev-bad-stage.json',JSON.stringify(bad));
await (await must('#import-file','import input')).uploadFile(TMP+'/rev-bad-stage.json');
await sleep(800);
const badToast=await page.evaluate(()=>[...document.querySelectorAll('.toast')].map(t=>t.innerText).join(' | '));
ok('an impossible step is refused on import',/Not restored: Invalid revision step/.test(badToast),badToast.slice(0,120));

const bad2=JSON.parse(body); bad2.state.revision.items['phy-11-01'].history[0].kind='guessed';
fs.writeFileSync(TMP+'/rev-bad-hist.json',JSON.stringify(bad2));
await (await must('#import-file','import input')).uploadFile(TMP+'/rev-bad-hist.json');
await sleep(800);
const badToast2=await page.evaluate(()=>[...document.querySelectorAll('.toast')].map(t=>t.innerText).join(' | '));
ok('an invented history kind is refused on import',/Not restored: Invalid revision history kind/.test(badToast2),badToast2.slice(0,120));

/* R18 — reset clears the family */
await page.evaluate(()=>{location.hash='settings'}); await sleep(500);
clearDl();
await click('[data-act="reset-data"]','reset button');
await sleep(500);
await click('[data-act="confirm-action"]','download-backup-first confirmation');
await sleep(900);
await click('[data-act="reset-confirm"]','confirm reset step');
await sleep(1200);
const s11=await rev();
ok('a confirmed reset starts an empty revision schedule',s11&&Object.keys(s11.items).length===0,JSON.stringify(s11).slice(0,60));

/* widths, large text, overflow */
await page.evaluate(()=>{location.hash='revision'}); await sleep(400);
await click('[data-act="rev-enroll"]','enroll button');
await click('[data-act="rev-add"][data-chapter="phy-11-01"]','add chapter');
await click('[data-act="modal-close"]','close');
await sleep(300);
for(const w of [320,390,1280]){
  await page.setViewport({width:w,height:900}); await sleep(400);
  const of=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  ok(`no horizontal overflow at ${w}`,of<=0,`overflow=${of}px`);
  if(w!==320)await page.screenshot({path:`${TMP}/revision-${w}.png`});
}
await page.setViewport({width:390,height:900});
await page.evaluate(()=>{document.documentElement.style.fontSize='200%'}); await sleep(500);
const ofBig=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
ok('390 at 200% root text has no horizontal overflow',ofBig<=0,`overflow=${ofBig}px`);
await page.screenshot({path:TMP+'/revision-390-200pct.png'});
await page.evaluate(()=>{document.documentElement.style.fontSize=''});

/* the Recall page keeps its own content and gains the entry */
await page.setViewport({width:390,height:844}); await sleep(300);
await page.evaluate(()=>{location.hash='review'}); await sleep(600);
const reviewTxt=await txt('#content');
ok('Recall page still renders and links to chapter revision',/RECALL, NOT REREADING/.test(reviewTxt||'')&&/Chapter revision/.test(reviewTxt||''),(reviewTxt||'').split('\n').slice(0,4).join(' / ').slice(0,140));

console.log('\n--- console/page errors ---');
console.log(errs.length?errs.slice(0,12).join('\n'):'(none)');
const fails=results.filter(r=>!r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length-fails.length}  FAIL ${fails.length}`);
fs.writeFileSync(TMP+'/results-rev-ui.json',JSON.stringify({results,errs},null,2));
await browser.close(); srv.close(); process.exit(fails.length?1:0);
