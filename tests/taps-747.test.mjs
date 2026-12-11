/* Batch 747 — the three follow-ups on the 44 px work. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'t747-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900,hasTouch:true});
await p.evaluateOnNewDocument(()=>{window.__net=0; const f=window.fetch; window.fetch=function(){window.__net++; return f.apply(this,arguments);};
  try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
const ROUTES=['today','library','practice','review','notebook','ai','books','ai-hub','mistake-review','settings','mocktest','learn/motion','planner'];
const measure=()=>p.evaluate(()=>{
  const sel='button, [role="button"], a[href], select, textarea, input:not([type="hidden"])';
  const bad=[], allowed=[];
  document.querySelectorAll(sel).forEach(function(el){
    const r=el.getBoundingClientRect();
    if(r.width===0||r.height===0) return;
    const cs=getComputedStyle(el);
    if(cs.visibility==='hidden'||cs.display==='none'||Number(cs.opacity)===0) return;
    if(r.height<44||r.width<44){
      const txt=(el.textContent||'').trim().slice(0,40)||el.id||el.tagName;
      const para=el.closest('p, li, .para, .prose');
      const own=(el.textContent||'').trim();
      const others=para? (para.textContent||'').trim().replace(own,'').trim() : '';
      if(el.tagName==='A' && para && others.length>0 && !el.classList.contains('btn') && !el.classList.contains('chip')){ allowed.push(txt); return; }
      bad.push({tag:el.tagName, id:el.id||'', txt:txt, w:Math.round(r.width), h:Math.round(r.height)});
    }
  });
  return {bad:bad, allowed:allowed, overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+1};
});
for(const r of ROUTES){
  await p.goto(`http://127.0.0.1:${port}/${PAGE}#${r}`,{waitUntil:'domcontentloaded'});
  await new Promise(x=>setTimeout(x,2500));
  const m=await measure();
  check(m.bad.length===0, `#${r}: no visible control under 44 px${m.bad.length?' — '+JSON.stringify(m.bad.slice(0,4)):''}`);
  if(m.allowed.length) console.log(`      allowed in-paragraph links on #${r}: ${JSON.stringify([...new Set(m.allowed)].slice(0,6))}`);
  check(!m.overflow, `#${r}: no horizontal overflow at 390 px`);
}
for(const route of ['settings','mistake-review']){
  await p.goto(`http://127.0.0.1:${port}/${PAGE}#${route}`,{waitUntil:'domcontentloaded'});
  await new Promise(x=>setTimeout(x,2500));
  const h=await p.evaluate(()=>{const a=[...document.querySelectorAll('a')].find(x=>/Slope storage/i.test(x.textContent||''));
    if(!a) return null; const r=a.getBoundingClientRect(); return {h:Math.round(r.height), w:Math.round(r.width), cls:String(a.className)};});
  check(h && h.h>=44, `#${route}: the Slope storage link is at least 44 px tall (${h?h.h+' px, class "'+h.cls+'"':'not found'})`);
}
await p.goto(`http://127.0.0.1:${port}/${PAGE}#today`,{waitUntil:'domcontentloaded'});
await new Promise(x=>setTimeout(x,2200));
/* batch 748: the tappable thing when idle is the icon, which carries an invisible 44 x 44 hit area;
   the input itself must keep its natural width so the open field is usable. */
const srch=await p.evaluate(()=>{const el=document.querySelector('#search-icon'); if(!el) return null;
  const a=getComputedStyle(el,'::after');
  return {w:parseFloat(a.width)||0, h:parseFloat(a.height)||0};});
check(srch && srch.w>=44 && srch.h>=44, `the idle search icon hit area is at least 44 x 44 (${srch?srch.w+'x'+srch.h:'not found'})`);
const clicked=await p.evaluate(()=>{
  const icon=document.querySelector('.searchbox button, .searchbox [role="button"], [data-search-icon]') || document.querySelector('.searchbox');
  if(!icon) return false; icon.setAttribute('data-tap-747','1'); return true;});
if(clicked){ await p.click('[data-tap-747="1"]'); await new Promise(x=>setTimeout(x,500));
  check(await p.evaluate(()=>{const a=document.activeElement;
    return (a && (a.id==='global-search' || a.tagName==='INPUT')) || !!document.querySelector('#global-search:focus');}),
    'a real click on the search icon focuses the search box');
} else check(false, 'the search icon was found');
await p.goto(`http://127.0.0.1:${port}/${PAGE}#settings`,{waitUntil:'domcontentloaded'});
await new Promise(x=>setTimeout(x,2500));
const found=await p.evaluate(()=>{const a=[...document.querySelectorAll('a')].find(x=>/Slope storage/i.test(x.textContent||''));
  if(!a) return null; a.setAttribute('data-tap-slope','1'); return a.getAttribute('href');});
if(found){ const before=await p.evaluate(()=>location.hash);
  await p.click('[data-tap-slope="1"]'); await new Promise(x=>setTimeout(x,900));
  const after=await p.evaluate(()=>location.hash);
  check(before!==after || /slope/i.test(after), `a real click on Slope storage still navigates (${before} -> ${after})`);
} else check(false, 'the Slope storage link was found');
check(await p.evaluate(()=>window.__net===0), 'no network call was made');
const src=fs.readFileSync(path.join(ROOT,PAGE),'utf8');
check(!/\beval\s*\(/.test(src), 'the source contains no eval(');
check(!/new\s+Function\s*\(/.test(src), 'the source contains no new Function(');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
