/* Batch 745 — touch drag by position and the green slider. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'u745-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900,hasTouch:true,isMobile:true});
await p.evaluateOnNewDocument(()=>{window.__net=0; const f=window.fetch; window.fetch=function(){window.__net++; return f.apply(this,arguments);};
  try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#more`,{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>!!document.querySelector('[data-uc-svg]'),{timeout:30000,polling:200});
await new Promise(r=>setTimeout(r,700));
await p.evaluate(()=>{document.querySelector('[data-h583-tool="unitcircle"]').scrollIntoView({block:'start'});});
await new Promise(r=>setTimeout(r,400));
check(await p.evaluate(()=>!!document.querySelector('[data-h583-tool="unitcircle"]')), 'the Unit circle card is on More > Tools');
check(await p.evaluate(()=>document.querySelector('[data-uc-svg]').style.touchAction==='none'), 'the circle SVG has touch-action:none');
// touch drags to three targets, dispatched as real touch events through the page
const targetAngle=async(deg)=>{
  /* the point on the circle at that angle, in client pixels */
  return p.evaluate((d)=>{
    const svg=document.querySelector('[data-uc-svg]');
    const r=svg.getBoundingClientRect();
    const a=d*Math.PI/180, x=160+90*Math.cos(a), y=120-90*Math.sin(a);
    return {x:r.left+x*(r.width/320), y:r.top+y*(r.height/240)};
  },deg);
};
const dotClient=async()=>p.evaluate(()=>{
  const d=document.querySelector('[data-uc-dot]'), svg=document.querySelector('[data-uc-svg]');
  const r=svg.getBoundingClientRect(), sc=r.width/320;
  return {x:r.left+Number(d.getAttribute('cx'))*sc, y:r.top+Number(d.getAttribute('cy'))*sc};
});
for(const deg of [45,135,300]){
  await p.evaluate(()=>{const sl=document.querySelector('[data-uc-slider]'); sl.value='10'; sl.dispatchEvent(new Event('input',{bubbles:true}));});
  await new Promise(r=>setTimeout(r,150));
  const from=await dotClient();
  const to=await targetAngle(deg);
  await p.touchscreen.touchStart(from.x,from.y);
  await p.touchscreen.touchMove(to.x,to.y);
  await p.touchscreen.touchEnd();
  await new Promise(r=>setTimeout(r,300));
  const got=await p.evaluate(()=>window.__uc.deg);
  const diff=Math.min(Math.abs(got-deg), 360-Math.abs(got-deg));
  check(diff<=2 && got!==0, `touch drag to ${deg} degrees lands within 2 degrees and not at 0 (got ${got})`);
}
// a touch drag into the right half must never sit at 0
await p.evaluate(()=>{const sl=document.querySelector('[data-uc-slider]'); sl.value='10'; sl.dispatchEvent(new Event('input',{bubbles:true}));});
  await new Promise(r=>setTimeout(r,150));
const from2=await dotClient(), to2=await targetAngle(20);
await p.touchscreen.touchStart(from2.x,from2.y);
await p.touchscreen.touchMove(to2.x,to2.y);
await p.touchscreen.touchEnd();
await new Promise(r=>setTimeout(r,250));
check(await p.evaluate(()=>window.__uc.deg!==0), `a right-half touch drag does not jump to 0 (got ${await p.evaluate(()=>window.__uc.deg)})`);
// mouse drag still works
await p.evaluate(()=>{const sl=document.querySelector('[data-uc-slider]'); sl.value='10'; sl.dispatchEvent(new Event('input',{bubbles:true}));});
  await new Promise(r=>setTimeout(r,150));
const m0=await dotClient(), m1=await targetAngle(90);
await p.mouse.move(m0.x,m0.y); await p.mouse.down();
await p.mouse.move(m1.x,m1.y,{steps:6}); await p.mouse.up();
await new Promise(r=>setTimeout(r,250));
const md=await p.evaluate(()=>window.__uc.deg);
check(Math.abs(md-90)<=2, `the mouse drag still works (got ${md})`);
// the slider is green, not blue
const accent=await p.evaluate(()=>getComputedStyle(document.querySelector('[data-uc-slider]')).accentColor);
check(/rgb\(33,\s*71,\s*59\)|#21473b/.test(accent), `the slider accent is the app green (${accent})`);
check(await p.evaluate(()=>document.querySelector('[data-uc-slider]').getBoundingClientRect().height>=44), 'the slider is at least 44 px tall');
// invalid input still rejected, slider and field still in sync
await p.evaluate(()=>{const f=document.querySelector('[data-uc-field]'); f.value='400'; f.dispatchEvent(new Event('input',{bubbles:true}));});
await new Promise(r=>setTimeout(r,150));
check(/0 se 360/.test(await p.evaluate(()=>document.querySelector('[data-uc-error]').textContent)), 'invalid input is still rejected');
await p.evaluate(()=>{const f=document.querySelector('[data-uc-field]'); f.value='60'; f.dispatchEvent(new Event('input',{bubbles:true}));});
await p.waitForFunction(()=>document.querySelector('[data-uc-slider]').value==='60',{timeout:15000,polling:100});
check(await p.evaluate(()=>document.querySelector('[data-uc-slider]').value==='60'), 'the field still moves the slider');
await p.evaluate(()=>{const s=document.querySelector('[data-uc-slider]'); s.value='210'; s.dispatchEvent(new Event('input',{bubbles:true}));});
await p.waitForFunction(()=>document.querySelector('[data-uc-field]').value==='210',{timeout:15000,polling:100});
check(await p.evaluate(()=>document.querySelector('[data-uc-field]').value==='210'), 'the slider still moves the field');
// the maths is unchanged
check(await p.evaluate(()=>window.UCIRCLE.info(30).sinText==='1/2'&&window.UCIRCLE.info(135).radText==='3pi/4'&&window.UCIRCLE.info(90).tanText==='undefined'), 'window.UCIRCLE.info is unchanged');
// sizes, overflow, network, source
check(await p.evaluate(()=>[...document.querySelectorAll('[data-uc-preset]')].every(x=>x.getBoundingClientRect().height>=44)), 'every quick button is at least 44 px');
check(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1), 'no horizontal overflow at 390 px');
check(await p.evaluate(()=>window.__net===0), 'no network call was made');
const src=fs.readFileSync(path.join(ROOT,PAGE),'utf8');
check(!/\beval\s*\(/.test(src), 'the source contains no eval(');
check(!/new\s+Function\s*\(/.test(src), 'the source contains no new Function(');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
