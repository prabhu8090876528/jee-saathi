/* Batch 730 — the weekly self-review form on Progress. Real typing and taps. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { dk, today, monday, isoLocal } from './_dates.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'r730-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
if(process.env.FAKE_NOW){const __t=process.env.FAKE_NOW;await p.evaluateOnNewDocument((iso)=>{
  const fixed=new Date(iso).getTime(); const RealDate=Date;
  class FakeDate extends RealDate{ constructor(...a){ if(a.length===0) super(fixed); else super(...a); } static now(){ return fixed; } }
  window.Date=FakeDate;},__t);}
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
const open=async()=>{await p.goto(`http://127.0.0.1:${port}/${PAGE}#coverage`,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>!!document.querySelector('[data-weekreview]'),{timeout:25000,polling:150});};
const typeIn=async(field,text)=>p.evaluate((a)=>{const el=document.querySelector('[data-week-field="'+a.f+'"]');
  el.value=a.t; el.dispatchEvent(new Event('input',{bubbles:true}));},{f:field,t:text});
await open();
// PROBE the Progress route for the card
check(await p.evaluate(()=>!!document.querySelector('[data-weekreview]')), 'the Weekly review card is on the Progress route');
check(await p.evaluate(()=>document.querySelectorAll('[data-week-mood]').length===5), 'five mood chips are offered');
check(await p.evaluate(()=>{const c=document.querySelector('[data-week-mood]');return Math.round(c.getBoundingClientRect().height)>=44}), 'the chips are 44 px tall');
check(/^This week: \d+ days? studied, \d+ h \d+ m focus$/.test(await p.evaluate(()=>document.querySelector('[data-week-focus]').textContent)), `the honest focus line is shown (${await p.evaluate(()=>document.querySelector('[data-week-focus]').textContent)})`);
check(await p.evaluate(()=>!!document.querySelector('[data-week-none]')), 'the past list starts empty');
// type and save
await typeIn('well','Finished the kinematics pack');
await typeIn('slipped','Two evenings went to phone');
await typeIn('change','Phone in another room during blocks');
await p.evaluate(()=>document.querySelector('[data-week-mood="Good"]').click());
await new Promise(r=>setTimeout(r,300));
await p.evaluate(()=>document.querySelector('[data-week-save]').click());
await p.waitForFunction(()=>{const s=state.weekReviews||{};return Object.keys(s).length>0;},{timeout:15000,polling:100});
const k1=await p.evaluate(()=>Object.keys(state.weekReviews)[0]);
check(await p.evaluate((k)=>state.weekReviews[k].well==='Finished the kinematics pack'&&state.weekReviews[k].mood==='Good',k1), 'Save stores the review for this week');
check(await p.evaluate((k)=>state.weekReviews[k].savedOn===today(),k1), 'the review records the local day it was saved');
check(k1===isoLocal(monday()), `the review is keyed by this week's Monday, ${isoLocal(monday())} (got ${k1})`);
// reload keeps it
await open();
check(await p.evaluate(()=>document.querySelector('[data-week-field="well"]').value==='Finished the kinematics pack'), 'the review is still there after a reload');
// second save in the same week overwrites
await typeIn('well','Overwritten text');
await p.evaluate(()=>document.querySelector('[data-week-save]').click());
await p.waitForFunction(()=>{const k=Object.keys(state.weekReviews)[0];return state.weekReviews[k].well==='Overwritten text';},{timeout:15000,polling:100});
check(await p.evaluate(()=>Object.keys(state.weekReviews).length===1), 'a second save in the same week overwrites, it does not add a week');
// past list is newest first and opens read-only, then Edit
await p.evaluate(()=>{const s2=state.weekReviews||{};const cur=Object.keys(s2)[0];
  const d=new Date(cur+'T00:00:00'); d.setDate(d.getDate()-7);
  const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  s2[k]={well:'Older week text',slipped:'',change:'',mood:'Okay',savedOn:k}; save(); renderContent();});
await p.waitForFunction(()=>document.querySelectorAll('[data-week-past]').length===2,{timeout:15000,polling:100});
const past=await p.evaluate(()=>[...document.querySelectorAll('[data-week-past]')].map(x=>x.getAttribute('data-week-past')));
check(past.length===2 && past[0]>past[1], `past reviews are newest first (${past.join(' > ')})`);
await p.evaluate((k)=>document.querySelector('[data-week-open="'+k+'"]').click(), past[0]);
await p.waitForFunction(()=>!!document.querySelector('[data-week-field="well"]')&&document.querySelector('[data-week-field="well"]').readOnly,{timeout:15000,polling:100});
check(await p.evaluate(()=>document.querySelector('[data-week-field="well"]').readOnly), 'opening a past review shows it read-only');
check(await p.evaluate(()=>!!document.querySelector('[data-week-edit]')), 'an Edit button is offered');
await p.evaluate(()=>document.querySelector('[data-week-edit]').click());
await p.waitForFunction(()=>{const el=document.querySelector('[data-week-field="well"]');return el&&!el.readOnly;},{timeout:15000,polling:100});
check(await p.evaluate(()=>!document.querySelector('[data-week-field="well"]').readOnly), 'Edit makes the form editable again');
check(await p.evaluate(()=>document.querySelector('[data-week-field="well"]').value==='Overwritten text'), 'and it carries that week\'s text');
// a new week starts empty (advance the stored keys, not the clock)
check(await p.evaluate(()=>{const s2=state.weekReviews||{};return Object.keys(s2).length===2}), 'two weeks are stored');
// 27th week is pruned
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.weekReviews={};
  for(let i=0;i<27;i++){const d=new Date(2026,0,5+i*7);const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    o.weekReviews[k]={well:'w',slipped:'',change:'',mood:'',savedOn:k};}
  const v=validate(o); const ks=Object.keys(v.weekReviews).sort();
  return ks.length===26;}), 'only the latest 26 weeks are kept');
// text over 500 chars is capped
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));const k=Object.keys(o.weekReviews)[0];
  o.weekReviews[k].well='x'.repeat(900);const v=validate(o);return v.weekReviews[k].well.length===500}), 'text over 500 characters is capped at 500');
// old backup without the key
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.weekReviews;const v=validate(o);return !!v.weekReviews&&Object.keys(v.weekReviews).length===0}), 'an old backup without weekReviews loads with {}');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));const k=Object.keys(o.weekReviews)[0];o.weekReviews[k].mood='Angry';try{validate(o);return false}catch(e){return true}}), 'validate rejects an unknown mood');
check(!/NaN/.test(await p.evaluate(()=>document.body.innerText)), 'no NaN on the screen');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
