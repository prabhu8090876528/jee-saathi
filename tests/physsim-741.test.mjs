/* Batch 741 — the projectile drawing fix and the exact pendulum. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'ps741-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{window.__net=0; const f=window.fetch; window.fetch=function(){window.__net++; return f.apply(this,arguments);};
  try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#more`,{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>document.querySelectorAll('[data-sim-tab]').length===3,{timeout:30000,polling:200});
await new Promise(r=>setTimeout(r,700));
await p.waitForFunction(()=>document.querySelectorAll('[data-sim-tab]').length===3,{timeout:30000,polling:200});
const setProj=async(v,a)=>{
  await p.evaluate((o)=>{document.querySelector('[data-sim-tab="projectile"]').click();},0);
  await new Promise(r=>setTimeout(r,200));
  await p.evaluate((o)=>{const i=document.querySelector('[data-sim-field="v0"]'); i.value=String(o.v); i.dispatchEvent(new Event('input',{bubbles:true}));
    const j=document.querySelector('[data-sim-field="ang"]'); j.value=String(o.a); j.dispatchEvent(new Event('input',{bubbles:true}));},{v:v,a:a});
  await new Promise(r=>setTimeout(r,300));
  return p.evaluate(()=>{const el=document.querySelector('[data-sim-path]'); if(!el) return null;
    const pts=el.getAttribute('points').trim().split(' ').map(s=>s.split(',').map(Number));
    const xs=pts.map(q=>q[0]), ys=pts.map(q=>q[1]);
    return {minx:Math.min(...xs), maxx:Math.max(...xs), miny:Math.min(...ys), maxy:Math.max(...ys), n:pts.length};});
};
for(const c of [[20,30],[20,45],[20,80],[100,5]]){
  const r=await setProj(c[0],c[1]);
  check(!!r && r.minx>=14 && r.maxx<=306 && r.miny>=14 && r.maxy<=156, `v0 ${c[0]} at ${c[1]} deg: every path point is inside [14,306] x [14,156] (${r?r.minx.toFixed(1)+'-'+r.maxx.toFixed(1)+' / '+r.miny.toFixed(1)+'-'+r.maxy.toFixed(1):'no path'})`);
}
await setProj(20,30);
const scale=await p.evaluate(()=>{
  const r=window.PHYSSIM.projectile(20,30,9.8,0);
  const el=document.querySelector('[data-sim-path]');
  const pts=el.getAttribute('points').trim().split(' ').map(s=>s.split(',').map(Number));
  const W=320,H=170;
  const scx=(pts[pts.length-1][0]-pts[0][0])/r.R;         /* x scale from the drawn path */
  const Hm=Math.max(r.H,1);
  const scy=Math.abs(pts.reduce((m,q)=>Math.min(m,q[1]),1e9)-pts[0][1])/Hm;  /* y scale from the drawn peak */
  return {scx:scx, scy:scy};
});
check(Math.abs(scale.scx-scale.scy)<0.02, `x and y use the same scale (${scale.scx.toFixed(3)} vs ${scale.scy.toFixed(3)})`);
check(await p.evaluate(()=>!!document.querySelector('[data-sim-landing]')), 'the landing point is marked with a tick');
check(await p.evaluate(()=>{const t=document.querySelector('[data-sim-landing]');const x=Number(t.getAttribute('x1'));return x>14&&x<=306;}), 'the landing tick sits inside the box');
check(await p.evaluate(()=>{const t=document.querySelector('[data-sim-landing]');return Number(t.getAttribute('y2'))<Number(t.getAttribute('y1'));}), 'the landing tick stands on the ground line');
check(await p.evaluate(()=>!!document.querySelector('[data-sim-svg] line')), 'the ground line is drawn');
// numbers unchanged
const pr=await p.evaluate(()=>{const r=window.PHYSSIM.projectile(20,30,9.8,0);return {T:r.T,R:r.R,H:r.H};});
check(Math.abs(pr.T-2.04)<0.02 && Math.abs(pr.R-35.3)<0.3 && Math.abs(pr.H-5.10)<0.05, `T, R and H are unchanged (${pr.T.toFixed(2)}, ${pr.R.toFixed(2)}, ${pr.H.toFixed(2)})`);
// pendulumExact
const pe10=await p.evaluate(()=>window.PHYSSIM.pendulumExact(1,10,9.8,0.002,20).Tnum);
check(pe10!==null && Math.abs(pe10-2.007)/2.007<0.005, `pendulumExact L=1 at 10 deg: Tnum is within 0.5 percent of 2.007 s (${pe10===null?'null':pe10.toFixed(4)})`);
const pe60=await p.evaluate(()=>window.PHYSSIM.pendulumExact(1,60,9.8,0.002,20).Tnum);
check(pe60!==null && pe60>=2.12 && pe60<=2.18, `at 60 deg: Tnum is near 2.15 s (${pe60===null?'null':pe60.toFixed(4)})`);
const t0=await p.evaluate(()=>window.PHYSSIM.pendulum(1,60,9.8).T0);
check(pe60>t0, `the exact period at 60 deg is longer than the small-angle T0 (${pe60.toFixed(3)} > ${t0.toFixed(3)})`);
check(await p.evaluate(()=>{const q=window.PHYSSIM.pendulumExact(1,10,9.8,0.002,20);return Math.abs(q.theta(0)-10*Math.PI/180)<1e-12;}), 'pendulumExact theta(0) is the starting angle');
check(await p.evaluate(()=>{const q=window.PHYSSIM.pendulumExact(1,10,9.8,0.002,20);return q.dt===0.002;}), 'pendulumExact uses the fixed 0.002 s step');
// the note and the exact line in the card
await p.evaluate(()=>document.querySelector('[data-sim-tab="pendulum"]').click());
await new Promise(r=>setTimeout(r,300));
await p.evaluate(()=>{const j=document.querySelector('[data-sim-field="th"]'); j.value='10'; j.dispatchEvent(new Event('input',{bubbles:true}));});
await p.waitForFunction(()=>/T0 = 2\.007 s/.test((document.querySelector('[data-sim-result]')||{textContent:''}).textContent),{timeout:15000,polling:100});
const line10=await p.evaluate(()=>document.querySelector('[data-sim-result]').textContent);
check(/T0 = 2\.007 s/.test(line10) && !/small angle only/.test(line10), `at 10 deg the note is absent (${line10})`);
await p.evaluate(()=>{const j=document.querySelector('[data-sim-field="th"]'); j.value='60'; j.dispatchEvent(new Event('input',{bubbles:true}));});
await p.waitForFunction(()=>/small angle only/.test((document.querySelector('[data-sim-result]')||{textContent:''}).textContent),{timeout:15000,polling:100});
const line60=await p.evaluate(()=>document.querySelector('[data-sim-result]').textContent);
check(/small angle only/.test(line60), `above 15 deg the small-angle note appears (${line60})`);
check(/T \(exact\) = 2\.1\d\d s/.test(line60), `the results line shows the exact period (${line60})`);
// network and source
check(await p.evaluate(()=>window.__net===0), 'no network call was made');
const src=fs.readFileSync(path.join(ROOT,PAGE),'utf8');
check(!/\beval\s*\(/.test(src), 'the source contains no eval(');
check(!/new\s+Function\s*\(/.test(src), 'the source contains no new Function(');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
