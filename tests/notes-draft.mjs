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
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'nd-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage();
page.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,180))});
page.on('pageerror',e=>errs.push('pageerror: '+e.message.slice(0,180)));
const dialogs=[];
page.on('dialog',async d=>{dialogs.push(d.type());try{await d.accept()}catch(e){}});
const url=`http://127.0.0.1:${port}/candidate.html`;
const STORE='aaroh-integrated-coach-reader-private-v1';
const txt=s=>page.evaluate(x=>document.querySelector(x)?.innerText??null,s);
const val=s=>page.evaluate(x=>document.querySelector(x)?.value??null,s);
const notes=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'{}').notes||[],STORE);
const snap=()=>page.evaluate(async()=>{const l={},s={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);l[k]=localStorage.getItem(k)}for(let i=0;i<sessionStorage.length;i++){const k=sessionStorage.key(i);s[k]=sessionStorage.getItem(k)}let db=[];try{db=(await indexedDB.databases()).map(d=>d.name)}catch(e){db=['unavailable']}return {l,s,db}});
const modalTxt=()=>page.evaluate(()=>document.querySelector('#modal-root .modal')?.innerText||'');
const toasts=()=>page.evaluate(()=>[...document.querySelectorAll('.toast')].map(t=>t.innerText).join(' | '));
async function click(s,what){const el=await page.$(s);if(!el)throw new Error('required control missing: '+(what||s));await el.click();await sleep(320)}

await page.setViewport({width:390,height:844});
await page.goto(url,{waitUntil:'domcontentloaded'}); await sleep(1300);

/* R19-a — a fresh editor, typing, and what typing does to storage */
await page.evaluate(()=>{location.hash='notebook'}); await sleep(600);
await click('[data-act="new-note"]','new note button'); await sleep(400);
const hashNew=await page.evaluate(()=>location.hash);
ok('a new note opens an empty editor at a fresh route',/^#notebook\//.test(hashNew)&&(await val('#note-title'))===''&&(await val('#note-body'))==='',hashNew);
ok('the editor starts in the ready state',/Ready to write/.test(await txt('#note-save-status')||''),await txt('#note-save-status'));
await page.click('#note-title'); await page.type('#note-title','Draft lifecycle probe');
await page.click('#note-body'); await page.type('#note-body','A worked step I do not want to lose yet.');
await sleep(250);
ok('typing marks the draft as unsaved',/Unsaved changes/.test(await txt('#note-save-status')||''),await txt('#note-save-status'));
const beforeTyping=await snap();
await page.type('#note-body',' More text typed after the snapshot.');
await sleep(250);
const afterTyping=await snap();
ok('typing writes nothing to localStorage',JSON.stringify(beforeTyping.l)===JSON.stringify(afterTyping.l),`localStorage keys=${Object.keys(afterTyping.l).length}`);
ok('typing writes nothing to sessionStorage',JSON.stringify(beforeTyping.s)===JSON.stringify(afterTyping.s),`sessionStorage keys=${Object.keys(afterTyping.s).length}`);
ok('typing creates no IndexedDB store',JSON.stringify(beforeTyping.db)===JSON.stringify(afterTyping.db),JSON.stringify(afterTyping.db));
ok('typing alone creates no note record',(await notes()).length===0,`notes=${(await notes()).length}`);

/* R19-b — the navigation guard on a dirty note draft */
await page.evaluate(()=>{location.hash='settings'}); await sleep(600);
const guard=await modalTxt();
const hashNow=await page.evaluate(()=>location.hash);
ok('leaving a dirty note draft raises a confirmation instead of navigating',/Leave this unsaved note\?/.test(guard)&&hashNow===hashNew,`hash=${hashNow} modal="${guard.replace(/\n/g,' ').slice(0,80)}"`);
ok('the confirmation names the destructive action',/Discard draft & leave/.test(guard),'button present');
await click('[data-act="modal-close"]','cancel the leave');
await sleep(400);
ok('cancelling keeps the draft and the route',(await page.evaluate(()=>location.hash))===hashNew&&/Draft lifecycle probe/.test(await val('#note-title')||''),`hash=${await page.evaluate(()=>location.hash)}`);

/* R19-c — discarding really discards */
await page.evaluate(()=>{location.hash='settings'}); await sleep(500);
await click('[data-act="confirm-action"]','discard draft and leave');
await sleep(700);
ok('discarding leaves the editor and drops the draft',(await page.evaluate(()=>location.hash))==='#settings'&&(await notes()).length===0,`hash=${await page.evaluate(()=>location.hash)} notes=${(await notes()).length}`);
await page.evaluate(h=>{location.hash=h},hashNew); await sleep(600);
ok('returning to that note id shows an empty editor, not the discarded text',(await val('#note-title'))===''&&(await val('#note-body'))==='',`title="${await val('#note-title')}"`);

/* R19-d — reload is refused-able and loses the draft */
await page.click('#note-title'); await page.type('#note-title','Second draft');
await page.click('#note-body'); await page.type('#note-body','Body typed before the reload.');
await sleep(200);
const before=dialogs.length;
await page.reload({waitUntil:'domcontentloaded'}); await sleep(1300);
ok('reloading with a dirty draft raises the browser beforeunload confirmation',dialogs.slice(before).includes('beforeunload'),`dialogs=${JSON.stringify(dialogs)}`);
await page.evaluate(h=>{location.hash=h},hashNew); await sleep(600);
ok('after the reload the unsaved draft is gone',(await val('#note-title'))===''&&(await val('#note-body'))==='',`title="${await val('#note-title')}"`);
ok('after the reload nothing was silently saved',(await notes()).length===0,`notes=${(await notes()).length}`);

/* R19-e — an explicit save is durable, and only one record is created */
await page.click('#note-title'); await page.type('#note-title','Saved note probe');
await page.click('#note-body'); await page.type('#note-body','This one is saved explicitly.');
await page.evaluate(()=>document.querySelector('[data-form="note"] button[type=submit]').click());
await sleep(600);
const saved=await notes();
ok('an explicit save creates exactly one note',saved.length===1&&saved[0].title==='Saved note probe',`notes=${saved.length} title="${saved[0]?.title}"`);
ok('the save reports where it went',/Saved in this browser/.test(await txt('#note-save-status')||''),await txt('#note-save-status'));
await page.reload({waitUntil:'domcontentloaded'}); await sleep(1300);
await page.evaluate(()=>{location.hash='notebook'}); await sleep(600);
ok('the saved note survives a reload and is listed once',(await notes()).length===1&&/Saved note probe/.test(await txt('#content')||''),`notes=${(await notes()).length}`);

/* R19-f — a refused save keeps the text and creates nothing */
await click('[data-act="new-note"]','new note button again'); await sleep(400);
await page.click('#note-title'); await page.type('#note-title','   ');
await page.click('#note-body'); await page.type('#note-body','Body that must survive the refusal.');
await page.evaluate(()=>document.querySelector('[data-form="note"] button[type=submit]').click());
await sleep(500);
ok('a whitespace-only title is refused with a message',/Give the note a title/.test(await toasts()),await toasts());
ok('the refused draft keeps its body text',/Body that must survive the refusal/.test(await val('#note-body')||''),`body="${(await val('#note-body')).slice(0,40)}"`);
ok('the refused save creates no note',(await notes()).length===1,`notes=${(await notes()).length}`);
ok('the draft is still marked unsaved after the refusal',/Unsaved changes/.test(await txt('#note-save-status')||''),await txt('#note-save-status'));

/* clear the still-dirty draft through the guard before moving on */
await page.evaluate(()=>{location.hash='notebook'}); await sleep(600);
await click('[data-act="confirm-action"]','discard the refused draft'); await sleep(700);

/* R19-g — replacement is blocked while a draft exists (reachable path: a lecture note draft,
   because the notes route has its own navigation guard that keeps you on the editor) */
await page.evaluate(()=>{location.hash='lectures'}); await sleep(500);
await click('[data-act="lecture-new"]','add lecture'); await sleep(300);
await page.type('#lecture-title','Draft guard lecture');
await page.type('#lecture-url','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
await page.evaluate(()=>document.querySelector('[data-form="lecture"] button[type=submit]').click());
await sleep(700);
await page.click('#lecture-note-text'); await page.type('#lecture-note-text','Half-written timestamp note.');
await sleep(300);
await page.evaluate(()=>{location.hash='settings'}); await sleep(600);
await click('[data-act="reset-data"]','reset button'); await sleep(400);
const resetToast=await toasts();
const modalOpen=await page.evaluate(()=>!!document.querySelector('#modal-root .modal'));
ok('an unsaved lecture draft blocks reset before any confirmation',/Save or discard your note and lecture drafts/.test(resetToast)&&!modalOpen,`toast="${resetToast.slice(0,80)}" modal=${modalOpen}`);

/* R19-h — the notebook states its durability honestly */
await page.evaluate(()=>{location.hash='notebook'}); await sleep(600);
const nb=await txt('#content');
ok('the notebook states notes are local and do not sync',/do not sync/.test(nb||'')&&/Export a backup/.test(nb||''),(nb||'').split('\n').find(l=>/sync/.test(l))?.slice(0,90)||'');

console.log('\nerrors:',errs.length?errs.slice(0,8).join('\n'):'(none)');
const fails=results.filter(r=>!r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length-fails.length}  FAIL ${fails.length}`);
fs.writeFileSync(TMP+'/results-notes-draft.json',JSON.stringify({results,errs},null,2));
await browser.close(); srv.close(); process.exit(fails.length?1:0);
