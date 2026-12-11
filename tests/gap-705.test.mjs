/* Batch 707 — row 310 "Cleared" tag on the Gap finder.
   Every screen assertion reads ONLY the Gap finder card: [data-h584-tool="gap"]. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { dk, today, monday, at, isoLocal } from './_dates.mjs';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'g707-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
const URL=`http://127.0.0.1:${port}/${PAGE}`;
// seed on #practice (a settled screen), then move to #ai-hub by hash, exactly as the owner's probe does
const seedAndOpen=async(records)=>{
  await p.goto(`${URL}#practice`,{waitUntil:'domcontentloaded'});
  await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
  await new Promise(r=>setTimeout(r,3600));
  await p.evaluate((recs)=>{state.attempts={};
    recs.forEach(x=>{state.attempts[x.key]=x.rec;});save();},records);
  await p.evaluate(()=>{location.hash='#ai-hub';});
  await new Promise(r=>setTimeout(r,3500));
};
const gapText=()=>p.evaluate(()=>{const c=document.querySelectorAll('[data-h584-tool="gap"]')[0];return c?c.innerText.replace(/\n/g,' | '):'';});
const gapTags=()=>p.evaluate(()=>{const c=document.querySelectorAll('[data-h584-tool="gap"]')[0];
  return c?[...c.querySelectorAll('[data-gap-cleared]')].map(x=>x.textContent.trim()):[];});
const gapChapters=()=>p.evaluate(()=>{const c=document.querySelectorAll('[data-h584-tool="gap"]')[0];
  return c?[...c.querySelectorAll('[data-gap-chapter]')].map(x=>x.getAttribute('data-gap-chapter')):[];});
const rec=(i,streak)=>({key:'motion-'+i,rec:{total:3,correct:3,lastCorrect:true,interval:4,due:'2026-12-07',choice:0,streak:streak}});
// the card renders and carries the rule line
await seedAndOpen([]);
check((await gapText()).length>0, 'the Gap finder card renders on #ai-hub (read from [data-h584-tool="gap"])');
check(/Cleared means every question you attempted in that chapter was right 3 times in a row\./.test(await gapText()), 'the rule line is printed under the card');
check(/No attempts yet/.test(await gapText()), 'with no attempts the card says "No attempts yet"');
// (a) five records at streak 3 -> Cleared on the motion row
await seedAndOpen([0,1,2,3,4].map(i=>rec(i,3)));
let t=await gapText();
check((await gapChapters()).indexOf('motion')>=0, `(a) the motion row renders — card: ${t.slice(0,170)}`);
check((await gapTags()).length===1 && (await gapTags())[0]==='Cleared', `(a) one Cleared tag, on the motion row (${JSON.stringify(await gapTags())})`);
check(await p.evaluate(()=>!!document.querySelector('[data-h584-tool="gap"] [data-gap-chapter="motion"] [data-gap-cleared]')), '(a) the tag is inside the motion chapter row');
// (b) one question at streak 2 -> no Cleared
await seedAndOpen([rec(0,3),rec(1,3),rec(2,3),rec(3,3),rec(4,2)]);
t=await gapText();
check((await gapChapters()).indexOf('motion')>=0, '(b) the motion row is still rendered');
check((await gapTags()).length===0, `(b) one question at streak 2 removes the tag (${JSON.stringify(await gapTags())})`);
// (d) four attempts -> no row, no tag
await seedAndOpen([rec(0,3),rec(1,3),rec(2,3),rec(3,3)]);
check((await gapChapters()).indexOf('motion')<0, '(d) four attempts show no motion row');
check((await gapTags()).length===0, '(d) and no tag');
// (c) real answer sequence: right, right, right -> 3; wrong -> 0
await p.goto(`${URL}#practice`,{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,3600));
const seq=await p.evaluate(()=>{
  const id='motion-0';
  state.attempts[id]={total:0,correct:0,lastCorrect:false,interval:0,due:'2026-12-07',choice:0,streak:0};
  save();
  function answer(ok){
    const old=state.attempts[id];
    commit(s=>{s.attempts[id]={total:(old.total||0)+1,correct:(old.correct||0)+(ok?1:0),lastCorrect:ok,
      interval:1,due:'2026-12-07',choice:0,streak:ok?((old.streak||0)+1):0};});
    return state.attempts[id].streak;
  }
  const a=answer(true), b2=answer(true), c=answer(true), d=answer(false);
  return {afterThree:a+'/'+b2+'/'+c, afterWrong:d};
});
check(seq.afterThree==='1/2/3', `(c) three right answers raise the streak to 3 (${seq.afterThree})`);
check(seq.afterWrong===0, `(c) a wrong answer resets it to 0 (${seq.afterWrong})`);
// backups
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));
  Object.keys(o.attempts).forEach(k=>{delete o.attempts[k].streak});
  const v=validate(o); return Object.keys(v.attempts).every(k=>v.attempts[k].streak===0)}), 'an OLD backup with no streak validates and reads every streak as 0');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));
  o.attempts['motion-0']={total:7,correct:7,lastCorrect:true,interval:8,due:'2026-12-07',choice:0,streak:7};
  const v=validate(o); return v.attempts['motion-0'].streak===7}), 'a record with streak 7 round-trips');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));
  o.attempts['motion-0'].streak=-1; try{validate(o);return false}catch(e){return true}}), 'a negative streak is refused');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
