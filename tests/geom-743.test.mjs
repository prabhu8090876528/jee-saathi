/* Batch 743 — grabbing the triangle by the dot itself, with real mouse and touch input. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'g743-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900,hasTouch:true,isMobile:false});
await p.evaluateOnNewDocument(()=>{window.__net=0; const f=window.fetch; window.fetch=function(){window.__net++; return f.apply(this,arguments);};
  try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#more`,{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>!!document.querySelector('[data-geo-svg]'),{timeout:30000,polling:200});
await new Promise(r=>setTimeout(r,700));
await p.evaluate(()=>{const el=document.querySelector('[data-h583-tool="geometry"]'); el.scrollIntoView({block:'start'});});
await new Promise(r=>setTimeout(r,400));
const dotCentre=async(i)=>p.evaluate((n)=>{
  const d=document.querySelector('[data-geo-dot="'+n+'"]'), svg=document.querySelector('[data-geo-svg]');
  const r=svg.getBoundingClientRect(), sc=r.width/320;
  return {x:r.left+Number(d.getAttribute('cx'))*sc, y:r.top+Number(d.getAttribute('cy'))*sc};
},i);
const pt=async(i)=>p.evaluate((n)=>window.__geo.pts[n],i);
// the hit circle is now at least 44 px on screen
check(await p.evaluate(()=>{const h=document.querySelector('[data-geo-hit="0"]');const r=h.getBoundingClientRect();return r.width>=44&&r.height>=44;}), `the hit circle renders at least 44 px (${await p.evaluate(()=>Math.round(document.querySelector('[data-geo-hit="0"]').getBoundingClientRect().width))} px)`);
check(await p.evaluate(()=>Number(document.querySelector('[data-geo-hit="0"]').getAttribute('r'))>=24), `the hit circle radius is at least 24 in the viewBox (${await p.evaluate(()=>document.querySelector('[data-geo-hit="0"]').getAttribute('r'))})`);
check(await p.evaluate(()=>getComputedStyle(document.querySelector('[data-geo-dot="0"]')).pointerEvents==='none'), 'the visible dot does not swallow the press');
check(await p.evaluate(()=>{const c=[...document.querySelector('[data-geo-svg]').children];const dot=c.findIndex(n=>n.hasAttribute&&n.hasAttribute('data-geo-dot'));const hit=c.findIndex(n=>n.hasAttribute&&n.hasAttribute('data-geo-hit'));return hit>dot;}), 'the hit circle is drawn after the dot');
// real mouse: press the exact centre of each dot and move 60 px
for(const i of [0,1,2]){
  const before=await pt(i);
  const c=await dotCentre(i);
  await p.mouse.move(c.x,c.y);
  await p.mouse.down();
  await p.mouse.move(c.x+60,c.y-40,{steps:6});
  await p.mouse.up();
  await new Promise(r=>setTimeout(r,250));
  const after=await pt(i);
  check(before.x!==after.x||before.y!==after.y, `mouse: pressing the centre of dot ${i} and moving 60 px moves the vertex (${before.x},${before.y} -> ${after.x},${after.y})`);
}
// real touch
await p.evaluate(()=>document.querySelector('[data-geo-reset]').click());
await new Promise(r=>setTimeout(r,300));
const beforeT=await pt(2), cT=await dotCentre(2);
await p.touchscreen.touchStart(cT.x,cT.y);
await p.touchscreen.touchMove(cT.x+50,cT.y-30);
await p.touchscreen.touchEnd();
await new Promise(r=>setTimeout(r,300));
const afterT=await pt(2);
check(beforeT.x!==afterT.x||beforeT.y!==afterT.y, `touch: dragging from the centre of dot C moves it (${beforeT.x},${beforeT.y} -> ${afterT.x},${afterT.y})`);
// dragging outside clamps
await p.evaluate(()=>document.querySelector('[data-geo-reset]').click());
await new Promise(r=>setTimeout(r,300));
const c0=await dotCentre(2);
await p.mouse.move(c0.x,c0.y); await p.mouse.down();
await p.mouse.move(-400,-400,{steps:8}); await p.mouse.up();
await new Promise(r=>setTimeout(r,250));
const cl=await pt(2);
check(cl.x>=14&&cl.x<=306&&cl.y>=14&&cl.y<=226, `a vertex dragged outside clamps into the box (${cl.x},${cl.y})`);
// snap on lands on multiples of 20
await p.evaluate(()=>document.querySelector('[data-geo-snap]').click());
await p.waitForFunction(()=>window.__geo.snap===true,{timeout:15000,polling:100});
const c1=await dotCentre(1);
await p.mouse.move(c1.x,c1.y); await p.mouse.down();
await p.mouse.move(c1.x-77,c1.y-63,{steps:8}); await p.mouse.up();
await new Promise(r=>setTimeout(r,250));
const sn=await pt(1);
check(sn.x%20===0&&sn.y%20===0, `with snap ON the vertex ends on multiples of 20 (${sn.x},${sn.y})`);
// the right-angle marker is redrawn while dragging
await p.evaluate(()=>document.querySelector('[data-geo-snap]').click());
await p.evaluate(()=>document.querySelector('[data-geo-reset]').click());
await new Promise(r=>setTimeout(r,300));
check(await p.evaluate(()=>!!document.querySelector('[data-geo-right]')), 'the right-angle marker is present at the start');
const c2=await dotCentre(2);
await p.mouse.move(c2.x,c2.y); await p.mouse.down();
await p.mouse.move(c2.x-40,c2.y-10,{steps:4}); await p.mouse.up();
await new Promise(r=>setTimeout(r,250));
check(await p.evaluate(()=>!!document.querySelector('[data-geo-result]')), 'the results are still shown after the drag');
// network and source
check(await p.evaluate(()=>window.__net===0), 'no network call was made');
const src=fs.readFileSync(path.join(ROOT,PAGE),'utf8');
check(!/\beval\s*\(/.test(src), 'the source contains no eval(');
check(!/new\s+Function\s*\(/.test(src), 'the source contains no new Function(');
/* behaviour, not source text: these handlers must really end a drag on both builds */
await p.evaluate(()=>{
  const hit=document.querySelector('[data-geo-hit="0"]');
  hit.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:77,clientX:0,clientY:0}));
});
const dragStarted=await p.evaluate(()=>window.__geo.drag);
await p.evaluate(()=>document.dispatchEvent(new PointerEvent('lostpointercapture',{bubbles:true,pointerId:77})));
const dragAfterLost=await p.evaluate(()=>window.__geo.drag);
check(dragStarted===0 && dragAfterLost===-1, `lostpointercapture ends the drag (${dragStarted} -> ${dragAfterLost})`);
await p.evaluate(()=>{
  const hit=document.querySelector('[data-geo-hit="0"]');
  hit.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:78,clientX:0,clientY:0}));
});
await p.evaluate(()=>document.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true,pointerId:78})));
check(await p.evaluate(()=>window.__geo.drag===-1), 'pointercancel ends the drag');
check(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1), 'no horizontal page overflow at 390 px');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
