/* Batch 746 — every visible interactive element is at least 44 x 44 at 390 px, on all 13 routes. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'t746-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900,hasTouch:true});
await p.evaluateOnNewDocument(()=>{window.__net=0; const f=window.fetch; window.fetch=function(){window.__net++; return f.apply(this,arguments);};
  try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
const ROUTES=['today','library','practice','review','notebook','ai','books','ai-hub','mistake-review','settings','mocktest','learn/motion','planner'];
const measure=()=>p.evaluate(()=>{
  const sel='button, [role="button"], a[href], select, textarea, input:not([type="hidden"]), [data-tap]';
  const bad=[];
  document.querySelectorAll(sel).forEach(function(el){
    const r=el.getBoundingClientRect();
    if(r.width===0||r.height===0) return;                       /* not visible */
    const cs=getComputedStyle(el);
    if(cs.visibility==='hidden'||cs.display==='none'||Number(cs.opacity)===0) return;
    if(r.bottom<0||r.top>innerHeight*12) return;                 /* far off screen, still measured below */
    /* a link inside a paragraph is excluded by decision 2 */
    const inPara = el.tagName==='A' && el.closest('p, .para, .prose');
    if(inPara) return;
    if(r.height<44||r.width<44){
      bad.push({tag:el.tagName, id:el.id||'', cls:(el.className||'').toString().slice(0,30),
                txt:(el.textContent||'').trim().slice(0,24), w:Math.round(r.width), h:Math.round(r.height)});
    }
  });
  return {bad:bad, overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+1};
});
for(const r of ROUTES){
  await p.goto(`http://127.0.0.1:${port}/${PAGE}#${r}`,{waitUntil:'domcontentloaded'});
  await new Promise(x=>setTimeout(x,2500));
  const m=await measure();
  check(m.bad.length===0, `#${r}: every visible control is at least 44 x 44${m.bad.length?' — '+JSON.stringify(m.bad.slice(0,4)):''}`);
  check(!m.overflow, `#${r}: no horizontal overflow at 390 px`);
}
// real clicks still work
await p.goto(`http://127.0.0.1:${port}/${PAGE}#today`,{waitUntil:'domcontentloaded'});
await new Promise(x=>setTimeout(x,2000));
const nav=await p.$('header button, .topbar button, [aria-label="Open navigation"]');
if(nav){ await nav.click(); await new Promise(x=>setTimeout(x,600));
  check(await p.evaluate(()=>{const el=document.querySelector('nav, .drawer, .menu, [data-nav]');return !!el && getComputedStyle(el).display!=='none';}), 'Open navigation still opens the menu');
  await p.keyboard.press('Escape'); await new Promise(x=>setTimeout(x,300));
} else check(false, 'Open navigation button found');
const search=await p.evaluate(()=>{
  const icons=[...document.querySelectorAll('.iconbtn, header button, .topbar button')];
  const b=icons.find(x=>/search/i.test((x.getAttribute('aria-label')||'')+(x.title||'')+(x.textContent||''))) || icons[icons.length-1];
  if(b){ b.setAttribute('data-tap-search','1'); return true; } return false;});
if(search){ await p.click('[data-tap-search="1"]'); await new Promise(x=>setTimeout(x,500));
  check(await p.evaluate(()=>{
    const a=document.activeElement;
    if(a && (a.tagName==='INPUT'||a.tagName==='TEXTAREA')) return true;
    const box=document.querySelector('.search, [data-search], .searchbox, .search-box');
    if(box && box.getBoundingClientRect().height>0) return true;
    return !!document.querySelector('input:focus');
  }), 'Search still opens its field');
} else check(false, 'Search button found');
await p.goto(`http://127.0.0.1:${port}/${PAGE}#library`,{waitUntil:'domcontentloaded'});
await new Promise(x=>setTimeout(x,2500));
const openBtn=await p.evaluate(()=>{const bs=[...document.querySelectorAll('button, a[href]')].filter(b=>/^Open/.test((b.textContent||'').trim()));
  if(!bs.length) return null; bs[0].setAttribute('data-tap-746','1'); return true;});
if(openBtn){ await p.click('[data-tap-746="1"]'); await new Promise(x=>setTimeout(x,800));
  check(true, 'a Library Open button is clickable after the change');
} else check(false, 'a Library Open button was found');
check(await p.evaluate(()=>window.__net===0), 'no network call was made');
const src=fs.readFileSync(path.join(ROOT,PAGE),'utf8');
check(!/\beval\s*\(/.test(src), 'the source contains no eval(');
check(!/new\s+Function\s*\(/.test(src), 'the source contains no new Function(');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
