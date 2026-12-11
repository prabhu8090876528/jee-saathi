/* Batch 748 — the global search must behave exactly as in s745, and the idle icon keeps a 44 px hit area. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'s748-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900,hasTouch:true,isMobile:true});
await p.evaluateOnNewDocument(()=>{window.__net=0; const f=window.fetch; window.fetch=function(){window.__net++; return f.apply(this,arguments);};
  try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#today`,{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>!!document.querySelector('#global-search'),{timeout:30000,polling:200});
await new Promise(r=>setTimeout(r,1500));
// (a) the idle icon has a 44 x 44 hit area, and it has not moved the layout
const idle=await p.evaluate(()=>{
  const icon=document.querySelector('#search-icon');
  const box=document.querySelector('.searchbox');
  const title=document.querySelector('.fd-brand');
  const menu=document.querySelector('.menu-btn');
  const ri=icon?icon.getBoundingClientRect():null;
  const after=icon?getComputedStyle(icon,'::after'):null;
  const rb=box.getBoundingClientRect(), rt=title.getBoundingClientRect(), rm=menu?menu.getBoundingClientRect():null;
  return {icon:ri?{x:Math.round(ri.x),y:Math.round(ri.y),w:Math.round(ri.width),h:Math.round(ri.height)}:null,
          hit:after?{w:parseFloat(after.width),h:parseFloat(after.height),content:after.content}:null,
          box:{x:Math.round(rb.x),y:Math.round(rb.y),w:Math.round(rb.width),h:Math.round(rb.height)},
          title:{x:Math.round(rt.x),y:Math.round(rt.y),w:Math.round(rt.width),h:Math.round(rt.height)},
          menu:rm?{x:Math.round(rm.x),w:Math.round(rm.width)}:null};
});
check(idle.hit && idle.hit.w>=44 && idle.hit.h>=44, `the idle icon carries a 44 x 44 hit area (${idle.hit?idle.hit.w+'x'+idle.hit.h:'none'})`);
check(idle.box.w<200, `the collapsed search box is still small (${idle.box.w} px)`);
// (e) the box does not overlap the header title
const overlap=await p.evaluate(()=>{
  const a=document.querySelector('.searchbox').getBoundingClientRect();
  const b=document.querySelector('.fd-brand').getBoundingClientRect();
  return !(a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom);
});
check(!overlap, 'the search box does not overlap the header title while idle');
// (b) a real touch on the icon opens and focuses the field
const c=await p.evaluate(()=>{const i=document.querySelector('#search-icon').getBoundingClientRect();return {x:i.x+i.width/2,y:i.y+i.height/2};});
await p.touchscreen.tap(c.x,c.y);
await new Promise(r=>setTimeout(r,600));
const openState=await p.evaluate(()=>{const i=document.querySelector('#global-search');const r=i.getBoundingClientRect();
  return {focused:document.activeElement===i, w:Math.round(r.width), x:Math.round(r.x)};});
check(openState.focused, 'a real touch on the search icon focuses the field');
check(openState.w>=300, `the open field is wide again (${openState.w} px at x=${openState.x})`);
// (c) typing shows the text
await p.keyboard.type('moment',{delay:40});
await new Promise(r=>setTimeout(r,500));
const typed=await p.evaluate(()=>{const i=document.querySelector('#global-search');
  return {value:i.value, w:Math.round(i.getBoundingClientRect().width), clientW:i.clientWidth, scrollW:i.scrollWidth};});
check(typed.value==='moment', `the typed text is "moment" (${typed.value})`);
check(typed.w>=120 && typed.scrollW<=typed.clientW+2, `the text fits inside the field (width ${typed.w}, scrollWidth ${typed.scrollW}, clientWidth ${typed.clientW})`);
// (d) STRICT: the first three results are block rows with the source on its own full-width line
const rows=await p.evaluate(()=>{
  const hits=[...document.querySelectorAll('a.search-hit')].filter(x=>x.getBoundingClientRect().height>0).slice(0,3);
  return hits.map(function(h){
    const r=h.getBoundingClientRect();
    const sm=h.querySelector('small');
    let titleBottom=null;
    /* the title is the text before <small>; measure it with a Range when it is a text node */
    const tn=[...h.childNodes].find(n=>n.nodeType===3 && n.textContent.trim());
    if(tn){ const rg=document.createRange(); rg.selectNodeContents(tn); const rr=rg.getBoundingClientRect(); if(rr.height) titleBottom=rr.bottom; }
    if(titleBottom===null){
      const first=[...h.children].find(x=>x!==sm);
      if(first) titleBottom=first.getBoundingClientRect().bottom;
    }
    const s2=sm?sm.getBoundingClientRect():null;
    return {display:getComputedStyle(h).display,
            rowW:Math.round(r.width), smW:s2?Math.round(s2.width):0,
            smTop:s2?Math.round(s2.top):null, titleBottom:titleBottom===null?null:Math.round(titleBottom),
            rowH:Math.round(r.height), rowX:Math.round(r.x)};
  });
});
check(rows.length>=1, `the results list shows rows (${rows.length})`);
check(rows.every(x=>x.display==='block'), `every result row is display:block (${rows.map(x=>x.display).join(',')})`);
check(rows.every(x=>x.smW>=0.8*x.rowW), `the source line is at least 80% of the row width, not a narrow column (${rows.map(x=>x.smW+'/'+x.rowW).join(', ')})`);
check(rows.every(x=>x.titleBottom!==null && x.smTop>=x.titleBottom-2), `the source starts below the title text (${rows.map(x=>x.smTop+' vs '+x.titleBottom).join(', ')})`);
// (d2) the row must measure the same with the taps CSS blocks removed
const noTaps=await p.evaluate(()=>{
  document.getElementById('taps-746')?.remove();
  document.getElementById('taps-747')?.remove();
  const h=document.querySelector('a.search-hit');
  if(!h) return null;
  const r=h.getBoundingClientRect();
  return {x:Math.round(r.x), w:Math.round(r.width), h:Math.round(r.height)};
});
const withTaps=rows[0]?{x:rows[0].rowX,w:rows[0].rowW,h:rows[0].rowH}:null;
check(noTaps && withTaps && Math.abs(noTaps.x-withTaps.x)<=2 && Math.abs(noTaps.w-withTaps.w)<=2 && Math.abs(noTaps.h-withTaps.h)<=2,
  `the first result matches the same measurement with the taps CSS removed (${JSON.stringify(withTaps)} vs ${JSON.stringify(noTaps)})`);
// (f) no overflow on the 13 routes
const ROUTES=['today','library','practice','review','notebook','ai','books','ai-hub','mistake-review','settings','mocktest','learn/motion','planner'];
let overflow=0;
for(const r of ROUTES){
  await p.goto(`http://127.0.0.1:${port}/${PAGE}#${r}`,{waitUntil:'domcontentloaded'});
  await new Promise(x=>setTimeout(x,1200));
  const o=await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1);
  if(o){ overflow++; console.log(`      overflow on #${r}`); }
}
check(overflow===0, `no horizontal overflow on any of the 13 routes (${overflow} bad)`);
check(await p.evaluate(()=>window.__net===0), 'no network call was made');
const src=fs.readFileSync(path.join(ROOT,PAGE),'utf8');
check(!/\beval\s*\(/.test(src), 'the source contains no eval(');
check(!/new\s+Function\s*\(/.test(src), 'the source contains no new Function(');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
