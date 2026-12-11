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
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'lt-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage();
page.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,160))});
page.on('pageerror',e=>errs.push('pageerror: '+e.message.slice(0,160)));
page.on('dialog',async d=>{try{await d.accept()}catch(e){}});
const url=`http://127.0.0.1:${port}/candidate.html`;
const STORE='aaroh-integrated-coach-reader-private-v1';
const txt=s=>page.evaluate(x=>document.querySelector(x)?.innerText??null,s);
const appToday=()=>page.evaluate(()=>{let d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`});
const shift=(d,n)=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
async function click(s,what){const el=await page.$(s);if(!el)throw new Error('required control missing: '+(what||s));await el.click();await sleep(300)}
async function reschedule(ch,to,reason){
  await click(`[data-act="rev-resched"][data-chapter="${ch}"]`,'reschedule');
  await page.evaluate(v=>{document.querySelector('#rev-date').value=v},to);
  await page.evaluate(v=>{document.querySelector('#rev-reason').value=v},reason);
  await page.evaluate(()=>document.querySelector('[data-form="rev-reschedule"] button[type=submit]').click());
  await sleep(450);
}

await page.setViewport({width:390,height:844});
await page.goto(url,{waitUntil:'domcontentloaded'}); await sleep(1300);

/* populate a real queue: one overdue, one due today, one upcoming */
const today=await appToday();
await page.evaluate(()=>{location.hash='revision'}); await sleep(600);
for(const ch of ['phy-11-01','phy-11-02','phy-11-03']){
  await click('[data-act="rev-enroll"]','enroll'); 
  await click(`[data-act="rev-add"][data-chapter="${ch}"]`,'add '+ch);
  await click('[data-act="modal-close"]','close enroll');
  await sleep(250);
}
await reschedule('phy-11-01',shift(today,-3),'missed three days');
await reschedule('phy-11-02',today,'revise today');
const stored=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).revision.items,STORE);
ok('three chapters are enrolled with one overdue and one due today',Object.keys(stored).length===3&&stored['phy-11-01'].due===shift(today,-3)&&stored['phy-11-02'].due===today,JSON.stringify(Object.entries(stored).map(([k,v])=>[k,v.due])));

/* R14 — the queue surfaces in Today's plan, display only */
await page.evaluate(()=>{location.hash='today'}); await sleep(700);
const card=await page.evaluate(()=>{const c=document.querySelector('[data-rev-today="1"]');if(!c)return null;return {text:c.innerText,rows:[...c.querySelectorAll('[data-rev-plan-row]')].map(r=>r.innerText.replace(/\n/g,' · ')),acts:[...c.querySelectorAll('[data-act]')].length,links:[...c.querySelectorAll('a[href="#revision"]')].length}});
ok('Today shows the due and overdue chapters as rows',!!card&&card.rows.length===2,card?`rows=${card.rows.length}`:'no card');
ok('each row names the chapter, its lateness and its step',!!card&&/3 days overdue/.test(card.rows.join(' '))&&/due today/.test(card.rows.join(' '))&&/Step 1 of 5/.test(card.rows.join(' ')),card?card.rows.join(' || ').slice(0,150):'');
ok('the Today list is display-only: no action buttons in the card',!!card&&card.acts===0,`data-act buttons=${card?.acts}`);
ok('the card navigates to #revision',!!card&&card.links===1,`links to #revision=${card?.links}`);
await click('[data-rev-today="1"] a[href="#revision"]','open revision from Today');
await sleep(600);
ok('that link really opens the revision queue',(await page.evaluate(()=>location.hash))==='#revision',await page.evaluate(()=>location.hash));
const revPage=await txt('#content');
ok('the revision page shows the same overdue and due chapters',/Overdue · 1/.test(revPage||'')&&/Due today · 1/.test(revPage||'')&&/Next 7 days · 1/.test(revPage||''),(revPage||'').split('\n').slice(0,4).join(' / '));

/* populated screenshots at both widths */
await page.evaluate(()=>{location.hash='revision'}); await sleep(500);
await page.evaluate(()=>window.scrollTo(0,0)); await sleep(200);
await page.screenshot({path:TMP+'/populated-revision-390.png'});
await page.evaluate(()=>{location.hash='today'}); await sleep(600);
await page.evaluate(()=>window.scrollTo(0,0)); await sleep(200);
await page.screenshot({path:TMP+'/populated-today-390.png'});
await page.setViewport({width:1280,height:900}); await sleep(400);
await page.evaluate(()=>{location.hash='revision'}); await sleep(600);
await page.screenshot({path:TMP+'/populated-revision-1280.png'});
await page.evaluate(()=>{location.hash='today'}); await sleep(600);
await page.screenshot({path:TMP+'/populated-today-1280.png'});

/* 200% root text at 390 */
await page.setViewport({width:390,height:900}); await sleep(300);
await page.evaluate(()=>{document.documentElement.style.fontSize='200%'}); await sleep(600);

await page.evaluate(()=>{location.hash='revision'}); await sleep(700);
const ofRev=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
ok('200% text: no horizontal overflow on the revision queue',ofRev<=0,`overflow=${ofRev}px`);
const targets=await page.evaluate(()=>{
  const sel='#content button, #content a.btn, #content [data-act]';
  const els=[...document.querySelectorAll(sel)];
  const rows=els.map(e=>{const r=e.getBoundingClientRect();return {t:(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,26),w:Math.round(r.width),h:Math.round(r.height)}});
  const small=rows.filter(r=>r.h<44||r.w<44);
  const links=[...document.querySelectorAll('#content a:not(.btn)')].map(e=>{const r=e.getBoundingClientRect();return {t:(e.innerText||'').trim().slice(0,26),w:Math.round(r.width),h:Math.round(r.height)}});
  return {count:rows.length,minH:Math.min(...rows.map(r=>r.h)),small,links:links.length,smallLinks:links.filter(l=>l.h<44).length};
});
ok('200% text: every button and action keeps a 44px tap target',targets.small.length===0,`${targets.count} controls, min height ${targets.minH}px${targets.small.length?', under-size: '+JSON.stringify(targets.small.slice(0,4)):''}`);
const clip=await page.evaluate(()=>{
  const out=[];
  for(const el of document.querySelectorAll('#content .rev-row h3, #content .rev-row p, #content .notice p, #content .tag')){
    const cs=getComputedStyle(el);
    if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1&&cs.overflow!=='visible')out.push({tag:el.tagName,txt:el.innerText.slice(0,30),sw:el.scrollWidth,cw:el.clientWidth,overflow:cs.overflow});
  }
  return out;
});
ok('200% text: queue rows and the preview card are not clipped',clip.length===0,clip.length?JSON.stringify(clip.slice(0,3)):'no clipped element');
const removed200=await page.evaluate(()=>({cards:document.querySelectorAll('[data-rev-preview]').length,notice:document.querySelector('#content .notice')?.innerText.slice(0,60)||''}));
ok('200% text: the removed preview card is still absent',removed200.cards===0,`[data-rev-preview] nodes=${removed200.cards}`);
ok('200% text: the queue notice is unclipped and readable',removed200.notice.length>30,`"${removed200.notice}"`);
await page.evaluate(()=>window.scrollTo(0,0)); await sleep(200);
await page.screenshot({path:TMP+'/populated-revision-390-200pct.png'});

await page.evaluate(()=>{location.hash='today'}); await sleep(700);
const ofToday=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
ok('200% text: no horizontal overflow on Today',ofToday<=0,`overflow=${ofToday}px`);
const today200=await page.evaluate(()=>{const c=document.querySelector('[data-rev-today="1"]');if(!c)return null;const rows=[...c.querySelectorAll('[data-rev-plan-row]')];return {rows:rows.length,clip:rows.filter(r=>r.scrollWidth>r.clientWidth+1).length,h:Math.round(c.getBoundingClientRect().height),btn:Math.round((c.querySelector('a.btn')?.getBoundingClientRect().height)||0)}});
ok('200% text: the Today revision rows render unclipped',!!today200&&today200.rows===2&&today200.clip===0&&today200.btn>=44,JSON.stringify(today200));
await page.evaluate(()=>window.scrollTo(0,0)); await sleep(200);
await page.screenshot({path:TMP+'/populated-today-390-200pct.png'});
await page.evaluate(()=>{document.documentElement.style.fontSize=''});

console.log('\nerrors:',errs.length?errs.slice(0,8).join('\n'):'(none)');
const fails=results.filter(r=>!r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length-fails.length}  FAIL ${fails.length}`);
fs.writeFileSync(TMP+'/results-large-text.json',JSON.stringify({results,errs,targets,clip},null,2));
await browser.close(); srv.close(); process.exit(fails.length?1:0);
