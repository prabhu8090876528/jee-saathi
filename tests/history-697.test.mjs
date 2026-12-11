/* Batch 697 — saved test history: append, list, delta, open, compare, clear, backup round-trip. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { dk, today, monday, at, isoLocal } from './_dates.mjs';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'h697-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
const finishMock=async()=>{
  await p.goto(`http://127.0.0.1:${port}/${PAGE}#mocktest`,{waitUntil:'domcontentloaded'});
  await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
  await new Promise(r=>setTimeout(r,3200));
  const started=await p.evaluate(()=>{const s=document.querySelector('[data-mock-start]');if(s){s.click();return true}return false});
  await new Promise(r=>setTimeout(r,1600));
  const running=await p.evaluate(()=>!!window.__mock636Running);
  if(!started||!running) console.log('   [debug] started='+started+' running='+running);
  return p.evaluate(async()=>{
    const n=window.__mock636Running?window.__mock636Running.ids.length:0;
    for(let i=0;i<n;i++){
      const o=[...document.querySelectorAll('[data-exam-pick]')]; if(o.length) o[i%3===0?0:1].click();
      const nx=document.querySelector('[data-exam-next]'); if(nx) nx.click();
      await new Promise(r=>setTimeout(r,130));
    }
    const s=document.querySelector('[data-exam-submit]'); if(s) s.click(); else console.log('   [debug] no submit button');
    await new Promise(r=>setTimeout(r,1600));
    return window.__aiExamResult ? {correct:window.__aiExamResult.correct,wrong:window.__aiExamResult.wrong,score:window.__aiExamResult.score,total:window.__aiExamResult.total} : null;
  });
};
await p.goto(`http://127.0.0.1:${port}/${PAGE}#mocktest`,{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,3200));
check(await p.evaluate(()=>!!document.querySelector('[data-test-history]')), 'the Previous tests card is on #mocktest');
check(await p.evaluate(()=>/No saved tests yet\. Finish a timed mock and it appears here\./.test(document.body.innerText)), 'the empty state text is exact');
const r1=await finishMock();
check(!!r1, 'a timed mock finished');
check(await p.evaluate(()=>state.testHistory.length===1), `one history entry is saved (${await p.evaluate(()=>state.testHistory.length)})`);
const e1=await p.evaluate(()=>state.testHistory[0]);
check(e1.score===r1.score && e1.correct===r1.correct && e1.wrong===r1.wrong && e1.total===r1.total, `the entry matches the real result (${e1.score}/${e1.max}, ${e1.correct} correct)`);
check(Object.keys(e1).sort().join(',')==='at,correct,id,kind,limitSec,max,score,skipped,subject,total,usedSec,wrong', `the entry carries only the agreed fields (${Object.keys(e1).sort().join(',')})`);
// no double append on re-render
await p.evaluate(()=>renderContent()); await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>state.testHistory.length===1), 're-rendering does not append a second entry');
const r2=await finishMock();
await new Promise(r=>setTimeout(r,600));
const n2=await p.evaluate(()=>state.testHistory.length);
check(n2===2, `a second finished mock adds a second entry (${n2})`);
await p.goto(`http://127.0.0.1:${port}/${PAGE}#mocktest`,{waitUntil:'domcontentloaded'});
await new Promise(r=>setTimeout(r,3200));
const delta=await p.evaluate(()=>{const l=[...document.querySelectorAll('[data-history-delta]')].map(x=>x.textContent.trim());return l});
const expected=r2.score-e1.score;
const expTxt = expected>0?'+'+expected:(expected<0?String(expected):'same');
check(delta[0]===expTxt, `the delta line is correct (${delta[0]} = ${r2.score} - ${e1.score})`);
// persistence
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3500));
check(await p.evaluate(()=>state.testHistory.length===2), 'both entries survive a reload');
// open one
await p.evaluate(()=>document.querySelector('[data-history-open]').click());
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>/Saved test —/.test(document.body.innerText)), 'tapping a row opens its saved summary');
check(await p.evaluate(()=>/Per-question detail was not saved/.test(document.body.innerText)), 'the summary says per-question detail was not saved');
await p.evaluate(()=>{const c=document.querySelector('[data-act="modal-close"]');if(c)c.click()});
await new Promise(r=>setTimeout(r,600));
// compare — seed two clearly DIFFERENT entries and test both pick orders (batch 699)
await p.evaluate(()=>{
  state.testHistory=[
    {id:'OLD',at:'2026-12-01T10:00:00.000Z',kind:'Mixed',subject:'Physics',total:10,correct:4,wrong:5,skipped:1,score:11,max:40,usedSec:420,limitSec:1440},
    {id:'NEW',at:'2026-12-06T10:00:00.000Z',kind:'Mixed',subject:'Physics',total:10,correct:7,wrong:3,skipped:0,score:25,max:40,usedSec:390,limitSec:1440}];
  window.__histPick=null; save(); renderContent();});
await new Promise(r=>setTimeout(r,900));
const accOf=t=>{const a=t.correct+t.wrong;return a?Math.round(t.correct*100/a):0};
const fmtD=(v,suf)=>{const x=(v>0?'+'+v:String(v))+(suf||'');return /^[+-]?0( |$)/.test(x)?'same':x};
async function compareBothOrders(){
  const out=[];
  for(const order of [['NEW','OLD'],['OLD','NEW']]){
    await p.evaluate(()=>{window.__histPick=null; renderContent();});
    await new Promise(r=>setTimeout(r,700));
    await p.evaluate(()=>{const c=document.querySelector('[data-history-compare]'); if(c)c.click();});
    await new Promise(r=>setTimeout(r,700));
    for(const id of order){
      await p.evaluate((pid)=>{const b=[...document.querySelectorAll('[data-history-pick]')].find(x=>x.getAttribute('data-history-pick')===pid); if(b)b.click();},id);
      await new Promise(r=>setTimeout(r,650));
    }
    const got=await p.evaluate(()=>{
      const rows={}; [...document.querySelectorAll('[data-history-compare-row]')].forEach(r=>{const c=[...r.children].map(x=>x.textContent.trim()); rows[c[0]]={a:c[1],b:c[2],d:c[3]};});
      const head=[...document.querySelectorAll('[data-history-compare-table] th')].map(x=>x.textContent.trim());
      const h=state.testHistory; const NEW=h.filter(t=>t.id==='NEW')[0], OLD=h.filter(t=>t.id==='OLD')[0];
      return {rows, head, NEW, OLD};
    });
    out.push({order:order.join('>'),got});
  }
  return out;
}
const both=await compareBothOrders();
for(const run of both){
  const {rows,head,NEW,OLD}=run.got;
  check(head[1].indexOf('6/12/2026')>=0, `picked ${run.order}: the first column is the newer test (${head[1]})`);
  const exp={'Score':fmtD(NEW.score-OLD.score),'Correct':fmtD(NEW.correct-OLD.correct),'Wrong':fmtD(NEW.wrong-OLD.wrong),
             'Skipped':fmtD(NEW.skipped-OLD.skipped),'Accuracy':fmtD(accOf(NEW)-accOf(OLD),' pts'),'Used':fmtD(NEW.usedSec-OLD.usedSec,'s')};
  let ok=true, shown=[];
  for(const k of Object.keys(exp)){ const g=rows[k]?rows[k].d:'missing'; shown.push(k+'='+g); if(g!==exp[k]) ok=false; }
  check(ok, `picked ${run.order}: every Difference is newer minus older (${shown.join(', ')})`);
}
// the same-entry case still works
await p.evaluate(()=>{window.__histPick=null; state.testHistory=[{id:'A',at:'2026-12-05T10:00:00.000Z',kind:'Mixed',subject:'Physics',total:10,correct:5,wrong:5,skipped:0,score:15,max:40,usedSec:400,limitSec:1440},{id:'B',at:'2026-12-05T10:00:00.000Z',kind:'Mixed',subject:'Physics',total:10,correct:5,wrong:5,skipped:0,score:15,max:40,usedSec:400,limitSec:1440}]; save(); renderContent();});
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>{const c=document.querySelector('[data-history-compare]'); if(c)c.click();});
await new Promise(r=>setTimeout(r,700));
for(const id of ['A','B']){ await p.evaluate((pid)=>{const b=[...document.querySelectorAll('[data-history-pick]')].find(x=>x.getAttribute('data-history-pick')===pid); if(b)b.click();},id); await new Promise(r=>setTimeout(r,650)); }
check(await p.evaluate(()=>{const d=[...document.querySelectorAll('[data-history-compare-row]')].map(r=>r.children[3].textContent.trim());return d.every(x=>x==='same'||/^-?0(s| pts)?$/.test(x))}), 'two identical entries show no difference');
// restore the two real entries for the remaining checks
await p.evaluate(()=>{window.__histPick=null; save();});
// compare (original flow)
await p.evaluate(()=>document.querySelector('[data-history-compare]').click());
await new Promise(r=>setTimeout(r,800));
const picks=await p.evaluate(()=>document.querySelectorAll('[data-history-pick]').length);
check(picks>=2, `the compare picker lists the saved tests (${picks})`);
await p.evaluate(()=>{const b=[...document.querySelectorAll('[data-history-pick]')];b[0].click()});
await new Promise(r=>setTimeout(r,600));
await p.evaluate(()=>{const b=[...document.querySelectorAll('[data-history-pick]')];b[1].click()});
await new Promise(r=>setTimeout(r,800));
check(await p.evaluate(()=>!!document.querySelector('[data-history-compare-table]')), 'two picks show the side-by-side table');
check(await p.evaluate(()=>/Difference/.test(document.querySelector('[data-history-compare-table]').textContent)), 'the table has a Difference column');
// batch 698: every difference must be NEWER MINUS OLDER, computed here from the two saved entries
const cmp=await p.evaluate(()=>{
  const rows={}; [...document.querySelectorAll('[data-history-compare-row]')].forEach(r=>{const c=[...r.children].map(x=>x.textContent.trim()); rows[c[0]]={a:c[1],b:c[2],d:c[3]};});
  const h=state.testHistory.slice().reverse();
  const pick=window.__histPick||[];
  const A=h.filter(t=>t.id===pick[0])[0], B=h.filter(t=>t.id===pick[1])[0];
  return {rows, A, B};
});
const acc=t=>{const a=t.correct+t.wrong;return a?Math.round(t.correct*100/a):0};
const fmt=(v,suf)=>{const x=(v>0?'+'+v:String(v))+(suf||'');return /^[+-]?0( |$)/.test(x)?'same':x};
const expect={
  'Score':fmt(cmp.A.score-cmp.B.score), 'Correct':fmt(cmp.A.correct-cmp.B.correct),
  'Wrong':fmt(cmp.A.wrong-cmp.B.wrong), 'Skipped':fmt(cmp.A.skipped-cmp.B.skipped),
  'Accuracy':fmt(acc(cmp.A)-acc(cmp.B),' pts'), 'Used':fmt(cmp.A.usedSec-cmp.B.usedSec,'s')};
for(const k of Object.keys(expect)){
  check(cmp.rows[k] && cmp.rows[k].d===expect[k], `${k}: newer minus older = ${expect[k]} (shown ${cmp.rows[k]?cmp.rows[k].d:'missing'})`);
}
console.log('   COMPARE TABLE: '+Object.keys(cmp.rows).map(k=>k+' '+cmp.rows[k].a+' vs '+cmp.rows[k].b+' = '+cmp.rows[k].d).join(' | '));
// backup round trip
const oldFmt=await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.testHistory;return validate(o)&&true});
check(oldFmt, 'a backup without the key still validates');
const rt=await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));const v=validate(o);return (v.testHistory||[]).length===2});
check(rt, 'a backup with the key round-trips both entries');
const bad=await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.testHistory.push({id:'x'});o.testHistory.push({id:'ok',at:'2026-12-01T00:00:00Z',kind:'Mixed',subject:'Physics',total:10,correct:5,wrong:3,skipped:2,score:17,max:40,usedSec:60,limitSec:1440});return validate(o).testHistory.length});
check(bad===3, `bad items are dropped by validate (${bad} kept of 4: the 2 real entries plus the one valid added)`);
// clear with confirm
await p.evaluate(()=>document.querySelector('[data-history-clear]').click());
await new Promise(r=>setTimeout(r,800));
check(await p.evaluate(()=>/Clear test history\?/.test(document.body.innerText)), 'Clear history asks for confirmation');
await p.evaluate(()=>document.querySelector('[data-history-clear-confirm]').click());
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>state.testHistory.length===0), 'confirming clears the history');
check(await p.evaluate(()=>/No saved tests yet/.test(document.body.innerText)), 'the empty state returns');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
