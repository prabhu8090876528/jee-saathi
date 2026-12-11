/* Batch 750 — strict 44 px check on every route, with the exceptions printed. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'t750-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900,hasTouch:true});
await p.evaluateOnNewDocument(()=>{window.__net=0; const f=window.fetch; window.fetch=function(){window.__net++; return f.apply(this,arguments);};
  try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
const ROUTES=['today','library','practice','review','notebook','ai','books','ai-hub','mistake-review','settings','mocktest','learn/motion','planner','more'];
const allExceptions=[];
for(const r of ROUTES){
  await p.goto(`http://127.0.0.1:${port}/${PAGE}#${r}`,{waitUntil:'domcontentloaded'});
  await new Promise(x=>setTimeout(x,4000));   /* the pack cards paint late; measuring early gave a false green in a first run */
  const m=await p.evaluate(()=>{
    const bad=[], ex=[];
    document.querySelectorAll('a[href], button, select, input:not([type=checkbox]):not([type=radio]):not([type=hidden])').forEach(function(el){
      const r=el.getBoundingClientRect();
      if(!r.width||!r.height) return;
      const cs=getComputedStyle(el);
      if(cs.display==='none'||cs.visibility==='hidden') return;
      if(el.id==='global-search') return;                     /* its 44x44 hit area is the ::after */
      if(r.height>=44&&r.width>=44) return;
      /* decision 2: in-sentence only when another piece of text shares the link's line box:
         a non-whitespace text-node sibling, or an inline sibling whose top is within 4px. */
      const par=el.parentElement;
      const own=(el.textContent||'').trim();
      let inSentence=false, prevTag='';
      if(par){
        for(const n of par.childNodes){
          if(n===el) continue;
          if(n.nodeType===3 && n.textContent.trim().length>0){ inSentence=true; break; }
        }
        const sibs=[...par.children].filter(x=>x!==el);
        const r0=el.getBoundingClientRect();
        for(const sib of sibs){
          const cs2=getComputedStyle(sib);
          if(cs2.display==='inline'||cs2.display==='inline-block'||cs2.display==='inline-flex'){
            const rr=sib.getBoundingClientRect();
            if(Math.abs(rr.top-r0.top)<=4){ inSentence=true; break; }
          }
        }
        const prev=el.previousElementSibling; prevTag=prev?prev.tagName:'(none)';
      }
      if(el.tagName==='A'&&inSentence){ ex.push({txt:own.slice(0,40), prev:prevTag, w:Math.round(r.width), h:Math.round(r.height)}); return; }
      bad.push({tag:el.tagName, cls:String(el.className||'').slice(0,26), txt:own.slice(0,34)||el.id, w:Math.round(r.width), h:Math.round(r.height)});
    });
    return {bad:bad, ex:ex, overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+1};
  });
  allExceptions.push({route:r, ex:m.ex});
  if(m.ex.length) console.log(`      #${r} excluded: `+JSON.stringify(m.ex.slice(0,6)));
  check(m.bad.length===0, `#${r}: every visible control is at least 44 x 44${m.bad.length?' — '+JSON.stringify(m.bad.slice(0,5)):''}`);
  check(!m.overflow, `#${r}: no horizontal overflow`);
}
console.log('\n--- allowed exceptions (a link with other text in the same parent) ---');
allExceptions.forEach(x=>{ if(x.ex.length) console.log(`   #${x.route}: ${JSON.stringify([...new Set(x.ex.map(e=>e.txt))].slice(0,8))}`); });
// the header icon keeps its place
await p.goto(`http://127.0.0.1:${port}/${PAGE}#today`,{waitUntil:'domcontentloaded'});
await new Promise(x=>setTimeout(x,1800));
const nav=await p.evaluate(()=>{
  const b2=document.querySelector('.menu-btn')||document.querySelector('[aria-label="Open navigation"]');
  if(!b2) return null; const r=b2.getBoundingClientRect();
  return {w:Math.round(r.width), h:Math.round(r.height), cx:Math.round(r.x+r.width/2)};
});
check(nav && nav.w>=44 && nav.h>=44, `the Open navigation button is at least 44 x 44 (${nav?nav.w+'x'+nav.h:'not found'})`);
check(await p.evaluate(()=>window.__net===0), 'no network call was made');
const src=fs.readFileSync(path.join(ROOT,PAGE),'utf8');
check(!/\beval\s*\(/.test(src), 'the source contains no eval(');
check(!/new\s+Function\s*\(/.test(src), 'the source contains no new Function(');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
