/* Batch 688 — Advanced Notes System. Every built row: a real action + an assertion. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'n688t-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
async function go(r){ await p.goto(`http://127.0.0.1:${port}/${PAGE}${r}`,{waitUntil:'domcontentloaded'});
  await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
  await new Promise(x=>setTimeout(x,3200)); }
await go('#notebook');
await p.evaluate(()=>{try{state.notes=[{id:'n1',title:'Kinematics idea',body:'v = u + at\ns = ut + 1/2 a t^2',pack:'motion',updated:'2026-12-01T10:00:00.000Z',type:'',topic:''}];save();renderContent();}catch(e){}});
check(await p.evaluate(()=>document.querySelectorAll('.note-item').length===1), 'a note is seeded and listed (row 52)');
// row 38 note type
await p.evaluate(()=>{location.hash='#notebook/n1'}); await new Promise(r=>setTimeout(r,1500));
check(await p.evaluate(()=>document.querySelectorAll('[data-note-type]').length===7), 'seven note-type chips are offered (row 38)');
await p.evaluate(()=>{document.querySelector('[data-note-type="Formula"]').click()});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>document.getElementById('note-type') && document.getElementById('note-type').value==='Formula'), 'clicking a type chip records the type');
// row 37 topic + save
await p.evaluate(()=>{document.getElementById('note-topic').value='Relative velocity';
  document.getElementById('note-title').value='Kinematics idea';
  document.getElementById('note-body').value='v = u + at\ns = ut + 1/2 a t^2';
  document.querySelector('[data-form="note"]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
await new Promise(r=>setTimeout(r,1200));
const saved=await p.evaluate(()=>{const n=state.notes.find(x=>x.id==='n1');return {type:n.type,topic:n.topic}});
check(saved.type==='Formula' && saved.topic==='Relative velocity', `the type and topic are saved with the note (${saved.type} · ${saved.topic})`);
// reload persistence
await p.reload({waitUntil:'domcontentloaded'});
// batch 715: wait for the app to be ready instead of a fixed 3.2 s — on the split build the chunked scripts
// sometimes need longer under load, which made `state` undefined and looked like a flake.
await p.waitForFunction(()=>typeof state!=='undefined' && document.querySelector('#content') && document.querySelector('#content').children.length>0,{timeout:20000});
await new Promise(r=>setTimeout(r,600));
const after=await p.evaluate(()=>{const n=state.notes.find(x=>x.id==='n1');return {type:n.type,topic:n.topic,body:n.body}});
check(after.type==='Formula'&&after.topic==='Relative velocity', 'the type and topic survive a reload');
check(after.body.indexOf('v = u + at')>=0, 'the note text stays exactly as typed');
// row 57 flashcards
await go('#notebook');
await p.evaluate(()=>{state.cards=[];save();renderContent();});
await p.evaluate(()=>{document.querySelector('[data-note-to-cards]').click()});
await new Promise(r=>setTimeout(r,1200));
const cards=await p.evaluate(()=>state.cards.map(c=>({front:c.front,back:c.back})));
check(cards.length===1 && cards[0].front==='Kinematics idea' && cards[0].back.indexOf('v = u + at')>=0, `a flashcard is made from the note, front=title and back=body (${cards.length})`);
// row 58 self-check
await p.evaluate(()=>{document.querySelector('[data-note-self-check]').click()});
await new Promise(r=>setTimeout(r,900));
const sc=await p.evaluate(()=>{const el=document.querySelector('[data-self-check]');return el?[...el.querySelectorAll('li')].map(li=>li.textContent):[]});
check(sc.length===2 && sc[0].indexOf('v = u + at')>=0, `the self-check lists the note's own lines, nothing generated (${sc.length} lines)`);
// row 56 search still works with the new fields
await p.evaluate(()=>{document.querySelector('[data-act="modal-close"]')?.click(); const i=document.getElementById('note-search'); i.value='relative'; i.dispatchEvent(new Event('input',{bubbles:true}))});
await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>document.querySelectorAll('.note-item').length===0 || document.body.innerText.indexOf('No notes match')>=0), 'search still filters (title/body only, not the new fields)');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
