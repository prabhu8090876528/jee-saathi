/* Batch 687 — Lecture Companion. Every row: a real action + an assertion. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'l687-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0, fail=0;
const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`); ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
if(process.env.FAKE_NOW){const __t=process.env.FAKE_NOW;await p.evaluateOnNewDocument((iso)=>{
  const fixed=new Date(iso).getTime();
  const RealDate=Date;
  class FakeDate extends RealDate{ constructor(...a){ if(a.length===0) super(fixed); else super(...a); }
    static now(){ return fixed; } }
  window.Date=FakeDate;
},__t);}
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#lectures`,{waitUntil:'domcontentloaded'});
await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
await new Promise(r=>setTimeout(r,3500));
const seeded=await p.evaluate(()=>{try{
  state.lectures=[{id:'L1',title:'Kinematics lecture',videoId:'dQw4w9WgXcQ',chapter:'phy-11-03',position:0,notes:[],transcript:'',bookmarks:[],complete:false,speed:1,playlist:'Physics basics',questions:[]},
                  {id:'L2',title:'Optics lecture',videoId:'abc12345678',chapter:'phy-11-02',position:0,notes:[],transcript:'',bookmarks:[],complete:false,speed:1,playlist:'',questions:[]}];
  save(); renderContent(); return state.lectures.length;}catch(e){return 'ERR '+e.message}});
check(seeded===2, `two lectures seeded through the app's own store (${seeded})`);
check(await p.evaluate(()=>document.querySelectorAll('a[href^="#lecture/"]').length===2), 'both lectures are listed with an Open companion link');
check(await p.evaluate(()=>/0 of 2 completed/.test(document.body.innerText)), 'the completed count is shown (0 of 2)');
// row 21 + search
await p.evaluate(()=>{const i=document.querySelector('#lecture-search');i.value='optics';i.dispatchEvent(new Event('input',{bubbles:true}))});
await new Promise(r=>setTimeout(r,600));
check(await p.evaluate(()=>document.querySelectorAll('a[href^="#lecture/"]').length===1), 'search finds a lecture by title (1 of 2 listed)');
await p.evaluate(()=>{const i=document.querySelector('#lecture-search');i.value='';i.dispatchEvent(new Event('input',{bubbles:true}))});
await new Promise(r=>setTimeout(r,500));
// playlist chip filter
check(await p.evaluate(()=>!!document.querySelector('[data-lecture-playlist]')), 'the playlist chip is shown');
await p.evaluate(()=>document.querySelector('[data-lecture-playlist]').click());
await new Promise(r=>setTimeout(r,500));
check(await p.evaluate(()=>document.querySelectorAll('a[href^="#lecture/"]').length===1), 'clicking the playlist chip filters to that group (1 of 2)');
await p.evaluate(()=>{const i=document.querySelector('#lecture-search');i.value='';i.dispatchEvent(new Event('input',{bubbles:true}))});
await new Promise(r=>setTimeout(r,500));
// complete toggle
await p.evaluate(()=>document.querySelector('[data-lecture-complete="L1"]').click());
await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>/1 of 2 completed/.test(document.body.innerText)), 'Mark completed updates the count (1 of 2)');
// open the companion
await p.evaluate(()=>{location.hash='#lecture/L1'});
await new Promise(r=>setTimeout(r,1200));
check(await p.evaluate(()=>!!document.querySelector('#lecture-player-host')), 'the companion opens with a player host');
check(await p.evaluate(()=>!!document.querySelector('#lecture-note-time')&&!!document.querySelector('#lecture-note-text')), 'a timestamped note field exists');
// speed
const speeds=await p.evaluate(()=>document.querySelectorAll('[data-speed]').length);
await p.evaluate(()=>{const t=[...document.querySelectorAll('[data-speed]')].find(x=>x.getAttribute('data-speed')==='1.5');t.click()});
await new Promise(r=>setTimeout(r,700));
check(speeds>=4 && await p.evaluate(()=>/Saved speed: 1\.5x/.test(document.body.innerText)), `a speed control changes the saved speed (${speeds} chips, now 1.5x)`);
// bookmark
await p.evaluate(()=>{document.querySelector('#lecture-bookmark-time').value='1:30';document.querySelector('#lecture-bookmark-label').value='Re-watch the derivation';document.querySelector('[data-form="lecture-bookmark"]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>!!document.querySelector('[data-lecture-bookmarks]')&&/Re-watch the derivation/.test(document.body.innerText)), 'a bookmark saves with its time and label and is listed');
// question link
await p.evaluate(()=>{document.querySelector('#lecture-question-id').value='motion-3';document.querySelector('#lecture-question-time').value='2:00';document.querySelector('[data-form="lecture-question"]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>!!document.querySelector('[data-lecture-questions]')&&/motion-3/.test(document.body.innerText)), 'a question links to a timestamp and is listed');
// position
await p.evaluate(()=>{document.querySelector('#lecture-position').value='3:45';document.querySelector('[data-form="lecture-position"]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))});
await new Promise(r=>setTimeout(r,900));
// persistence across reload
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3500));
const after=await p.evaluate(()=>{const l=state.lectures.find(x=>x.id==='L1');return {speed:l.speed,bookmarks:(l.bookmarks||[]).length,questions:(l.questions||[]).length,complete:l.complete,position:l.position}});
check(after.speed===1.5, `the speed persists after reload (${after.speed})`);
check(after.bookmarks===1, `the bookmark persists after reload (${after.bookmarks})`);
check(after.questions===1, `the linked question persists after reload (${after.questions})`);
check(after.complete===true, 'the completed flag persists after reload');
check(after.position===225, `the saved position persists after reload (${after.position}s)`);
await p.evaluate(()=>{location.hash='#lecture/L1'}); await new Promise(r=>setTimeout(r,1200));
check(await p.evaluate(()=>/3:45/.test(document.querySelector('#lecture-position').value)), 'the resume line shows the saved position after reload');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
