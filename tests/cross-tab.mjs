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
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'xt-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const url=`http://127.0.0.1:${port}/candidate.html`;
const STORE='aaroh-integrated-coach-reader-private-v1';
const ctx=browser.defaultBrowserContext();

async function openTab(tag){
  const p=await browser.newPage();
  p.on('console',m=>{if(m.type()==='error')errs.push(tag+' console: '+m.text().slice(0,160))});
  p.on('pageerror',e=>errs.push(tag+' pageerror: '+e.message.slice(0,160)));
  p.on('dialog',async d=>{try{await d.accept()}catch(e){}});
  await p.setViewport({width:390,height:844});
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await sleep(1200);
  return p;
}
const notesOf=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)||'{}').notes||[],STORE);
const bannerOf=p=>p.evaluate(()=>{const b=document.querySelector('#storage-banner');return {visible:b?.classList.contains('show'),text:b?.innerText||''}});
const memNotes=p=>p.evaluate(()=>{const el=document.querySelector('#content');return el?el.innerText.length:0});

async function addNote(p,title,body){
  await p.evaluate(()=>{location.hash='notebook'}); await sleep(500);
  const btn=await p.$('[data-act="new-note"]'); if(!btn)throw new Error('required control missing: new-note in tab');
  await btn.click(); await sleep(400);
  await p.click('#note-title'); await p.type('#note-title',title);
  await p.click('#note-body'); await p.type('#note-body',body);
  await p.evaluate(()=>document.querySelector('[data-form="note"] button[type=submit]').click());
  await sleep(700);
}

const A=await openTab('A');
const B=await openTab('B');
ok('two tabs are open on the same origin',(await A.evaluate(()=>location.origin))===(await B.evaluate(()=>location.origin)),await A.evaluate(()=>location.origin));
ok('both tabs start from an empty record',(await notesOf(A)).length===0&&(await notesOf(B)).length===0,`A=${(await notesOf(A)).length} B=${(await notesOf(B)).length}`);

/* A writes */
await addNote(A,'Note from tab A','Written and saved in tab A.');
const afterA=await notesOf(A);
ok('tab A saves its note normally',afterA.length===1&&afterA[0].title==='Note from tab A',`storage notes=${afterA.map(n=>n.title).join(' / ')}`);

/* B is now stale and must be told, not silently overwritten */
await sleep(900);
const bBanner=await bannerOf(B);
ok('tab B is warned that another tab changed the records',bBanner.visible&&/Another tab changed this app/.test(bBanner.text),`visible=${bBanner.visible} text="${bBanner.text.replace(/\n/g,' ').slice(0,110)}"`);

await addNote(B,'Note from tab B','Written in tab B after A changed the record.');
await sleep(600);
const storageAfterB=await notesOf(B);
const bBanner2=await bannerOf(B);
const bToast=await B.evaluate(()=>[...document.querySelectorAll('.toast')].map(t=>t.innerText).join(' | '));
ok('tab B does NOT overwrite the stored record',storageAfterB.length===1&&storageAfterB[0].title==='Note from tab A',`storage notes=${storageAfterB.map(n=>n.title).join(' / ')}`);
ok('tab B reports the refusal honestly to the user',/Kept in this tab only/.test(bToast)||/changed since this tab read it/.test(bBanner2.text),`toast="${bToast.slice(0,70)}" banner="${bBanner2.text.replace(/\n/g,' ').slice(0,90)}"`);
const bDraftTitle=await B.evaluate(()=>document.querySelector('#note-title')?.value||'');
await B.evaluate(()=>{location.hash='notebook'}); await sleep(600);
const bList=await B.evaluate(()=>document.querySelector('#content')?.innerText||'');
ok('tab B keeps its own work in memory rather than losing it',/Note from tab B/.test(bList)&&bDraftTitle==='Note from tab B',`editor title="${bDraftTitle}" · notebook list has it: ${/Note from tab B/.test(bList)}`);
ok('the kept work is still absent from shared storage',(await notesOf(B)).length===1,`storage notes=${(await notesOf(B)).length}`);
const aBanner=await bannerOf(A);
ok('tab A is not disturbed by the refused write',!aBanner.visible||!/changed/.test(aBanner.text),`visible=${aBanner.visible}`);

/* what a reload does: B adopts the stored record, its refused note is gone */
await B.reload({waitUntil:'domcontentloaded'}); await sleep(1400);
const bAfterReload=await notesOf(B);
ok('after reload tab B holds exactly the stored record (last real write, not a merge)',bAfterReload.length===1&&bAfterReload[0].title==='Note from tab A',`B notes=${bAfterReload.map(n=>n.title).join(' / ')}`);
const bBanner3=await bannerOf(B);
ok('the conflict banner clears after the reload',!bBanner3.visible,`visible=${bBanner3.visible}`);

/* B writes again from a fresh baseline, then A is the stale one */
await addNote(B,'Note from tab B after reload','Saved after B reloaded.');
const afterB2=await notesOf(B);
ok('the reloaded tab can save again',afterB2.length===2,`storage notes=${afterB2.map(n=>n.title).join(' / ')}`);
await sleep(900);
await addNote(A,'Note from tab A second','A tries to save while stale.');
const finalStorage=await notesOf(A);
const aBanner2=await bannerOf(A);
ok('the stale tab is refused, so the newest stored record survives',finalStorage.length===2&&finalStorage.map(n=>n.title).join('|')==='Note from tab A|Note from tab B after reload',`storage=${finalStorage.map(n=>n.title).join(' / ')}`);
ok('the stale tab shows the conflict banner',aBanner2.visible&&/Another tab changed this app/.test(aBanner2.text),`"${aBanner2.text.replace(/\n/g,' ').slice(0,100)}"`);

console.log('\nobserved behaviour: banner + refusal (no silent last-write-wins, no merge).');
console.log('errors:',errs.length?errs.slice(0,8).join('\n'):'(none)');
const fails=results.filter(r=>!r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length-fails.length}  FAIL ${fails.length}`);
fs.writeFileSync(TMP+'/results-cross-tab.json',JSON.stringify({results,errs},null,2));
await browser.close(); srv.close(); process.exit(fails.length?1:0);
