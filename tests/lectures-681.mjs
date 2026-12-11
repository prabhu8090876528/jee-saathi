/* Batch 687 step 1 — lecture companion probe with seeded data. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]||'/scratch/work/y87'; const PAGE=process.argv[3]||'candidate.html';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'l681-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#lectures`,{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,3500));
const seeded=await p.evaluate(()=>{ try{
  state.lectures=[{id:'L1',title:'Kinematics lecture',videoId:'dQw4w9WgXcQ',chapter:'phy-11-03',position:0,notes:[],transcript:'',complete:false},
                  {id:'L2',title:'Optics lecture',videoId:'abc12345678',chapter:'phy-11-02',position:0,notes:[],transcript:'',complete:false}];
  save(); renderContent(); return state.lectures.length; }catch(e){ return 'ERR '+e.message } });
console.log('seeded lectures:', seeded);
const R=[];
const chk=(n,label,ok,note)=>{R.push({n,label,ok,note});console.log(`${ok?'PASS':'FAIL'}  ${n} ${label} — ${note}`)};
// open one lecture
const opened=await p.evaluate(()=>{const a=document.querySelector('a[href="#lecture/L1"]');if(!a)return false;a.click();return true});
await new Promise(r=>setTimeout(r,1200));
chk(21,'recorded video lectures (a lecture opens)',opened&&(await p.evaluate(()=>!!document.querySelector('#lecture-player-host'))),'player host present');
chk(24,'topic/chapter organisation',await p.evaluate(()=>!!document.querySelector('#lecture-chapter')),'chapter selector');
chk(25,'timestamps',await p.evaluate(()=>!!document.querySelector('#lecture-note-time')),'timestamp field');
chk(26,'bookmarks',await p.evaluate(()=>/bookmark/i.test(document.body.innerText)),'bookmark wording only');
chk(27,'playback speed',await p.evaluate(()=>!!document.querySelector('[data-speed]')),'data-speed control');
chk(28,'personal lecture notes',await p.evaluate(()=>!!document.querySelector('#lecture-note-text')),'note field');
chk(29,'lecture-linked questions',await p.evaluate(()=>!!document.querySelector('[data-lecture-question],[data-linked-question]')),'question link');
chk(30,'completion tracking',await p.evaluate(()=>/complete/i.test(document.body.innerText)),'completion wording only');
chk(32,'resume from position',await p.evaluate(()=>!!document.querySelector('#lecture-position')),'position field');
chk(33,'transcript',await p.evaluate(()=>!!document.querySelector('#lecture-transcript-panel')),'transcript panel');
const search=await p.evaluate(async()=>{const i=document.querySelector('#lecture-search');if(!i)return {ok:false,note:'no search box'};i.value='optics';i.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,400));return {ok:document.body.innerText.indexOf('Optics lecture')>=0,note:'search found by title'}});
chk(21.5,'lecture search',search.ok,search.note);
console.log('\nPROBE RESULT: '+R.filter(r=>r.ok).length+'/'+R.length+' present');
await b.close(); srv.close();
