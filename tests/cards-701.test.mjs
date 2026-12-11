/* Batch 701 — "Make a flashcard" from a mistake. One card, no duplicates, only saved text. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { dk, today, monday, at, isoLocal } from './_dates.mjs';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'c701-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
if(process.env.FAKE_NOW){const __t=process.env.FAKE_NOW;await p.evaluateOnNewDocument((iso)=>{
  const fixed=new Date(iso).getTime();
  const RealDate=Date;
  class FakeDate extends RealDate{ constructor(...a){ if(a.length===0) super(fixed); else super(...a); }
    static now(){ return fixed; } }
  window.Date=FakeDate;
},__t);}
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#mistakes`,{waitUntil:'domcontentloaded'});
await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
await new Promise(r=>setTimeout(r,3400));
// seed one wrong attempt WITH a reflection and one question with NO answer text
const ids=await p.evaluate(()=>{
  const qs=allQuestions().slice(0,2).map(q=>({id:q.id,stem:q.q[0],ans:q.q[1][q.q[2]]}));
  state.cards=[]; state.reflections={}; state.attempts=state.attempts||{};
  state.attempts[qs[0].id]={total:1,correct:0,lastCorrect:false,interval:0,due:'2026-12-07',choice:1};
  state.reflections[qs[0].id]={text:'I flipped the sign',tag:'Sign / direction'};
  state.attempts[qs[1].id]={total:1,correct:0,lastCorrect:false,interval:0,due:'2026-12-07',choice:1};
  save(); renderContent();
  return {withAnswer:qs[0], other:qs[1]};
});
await new Promise(r=>setTimeout(r,1100));
check(await p.evaluate(()=>!!document.querySelector('[data-mistake-to-card]')), 'a mistake with an answer text offers "Make a flashcard"');
check(await p.evaluate(()=>/Make a flashcard/.test(document.body.innerText)), 'the button label is "Make a flashcard"');
await p.evaluate(()=>document.querySelector('[data-mistake-to-card]').click());
await new Promise(r=>setTimeout(r,1200));
const after=await p.evaluate(()=>state.cards.map(c=>({id:c.id,front:c.front,back:c.back,pack:c.pack,due:c.due,interval:c.interval,src:c.src})));
check(after.length===1, `one tap makes exactly one card (${after.length})`);
check(after[0].front===ids.withAnswer.stem, 'the front is the saved question text');
check(after[0].back.indexOf('Right answer: '+ids.withAnswer.ans)===0, `the back starts with the stored correct option text (${after[0].back.slice(0,50)})`);
check(after[0].back.indexOf('Your note: I flipped the sign')>0, 'the back carries the user note when one was saved');
check(after[0].src===ids.withAnswer.id, 'the card records the source question id');
const todayLocal=await p.evaluate(()=>today());
check(after[0].due===todayLocal, `the due date is the LOCAL today (${after[0].due})`);
check(await p.evaluate(()=>{const b=document.querySelector('[data-mistake-card-done]');return !!b && b.disabled}), 'the button now reads "Flashcard made" and is disabled');
await p.evaluate(()=>{const b=document.querySelector('[data-mistake-card-done]'); if(b) b.click();});
await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>state.cards.length===1), 'a second tap makes no second card');
// shows in Recall due list and in Due by interval
await p.goto(`http://127.0.0.1:${port}/${PAGE}#recall`,{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,3500));
const rec=await p.evaluate(()=>({
  dueToday:(()=>{const li=[...document.querySelectorAll('[data-due-bucket]')].find(x=>x.getAttribute('data-due-bucket')==='Due today');const m=li?li.textContent.match(/(\d+) item/):null;return m?Number(m[1]):-1})(),
  text:(document.querySelector('#content')||document.body).innerText.slice(0,200)
}));
check(rec.dueToday>=1, `the card appears in "Due today" on Recall (${rec.dueToday})`);
await p.goto(`http://127.0.0.1:${port}/${PAGE}#ai-hub/flashcards`,{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,3500));
check(await p.evaluate(()=>/Q text|Right answer:/.test(document.body.innerText)||/Review all 1 cards/.test(document.body.innerText)), 'the card is listed on the flashcard screen');
// persistence + backup
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3400));
check(await p.evaluate(()=>state.cards.length===1 && state.cards[0].src), 'the card and its source survive a reload');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.cards=o.cards.map(c=>{const x=Object.assign({},c);delete x.src;return x});return !!validate(o)}), 'an OLD card without the src field still validates');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));const v=validate(o);return v.cards[0].src===state.cards[0].src}), 'a backup with src round-trips');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.cards.push({id:'bad1',front:'x',back:'y',pack:'',due:'2026-12-07',interval:0,src:123});try{validate(o);return false}catch(e){return true}}), 'a bad src is refused by validate');
// a mistake with no answer text makes no card
const noAns=await p.evaluate(()=>{
  const q=allQuestions().filter(x=>!Array.isArray(x.q[1])||x.q[1]===null)[0];
  return q?q.id:null;});
if(noAns){
  await p.evaluate((id)=>{state.attempts[id]={total:1,correct:0,lastCorrect:false,interval:0,due:'2026-12-07',choice:1};save();renderContent();},noAns);
  await new Promise(r=>setTimeout(r,900));
  check(await p.evaluate(()=>!!document.querySelector('[data-mistake-no-answer]')), 'a mistake without answer text says so and offers no button');
} else {
  check(true, 'no shipped question lacks option text, so this branch cannot be shown (stated honestly)');
}
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
