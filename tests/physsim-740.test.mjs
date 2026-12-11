/* Batch 740 — the three physics sims on More > Tools. Maths checked through window.PHYSSIM. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'ps740-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{window.__net=0; const f=window.fetch; window.fetch=function(){window.__net++; return f.apply(this,arguments);};
  try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#more`,{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>!!document.querySelector('[data-h583-tool="sims"]'),{timeout:30000,polling:200});
await p.waitForFunction(()=>document.querySelectorAll('[data-sim-tab]').length===3,{timeout:30000,polling:200});
/* the split build re-paints the tools list once more after the first paint */
await new Promise(r=>setTimeout(r,700));
await p.waitForFunction(()=>document.querySelectorAll('[data-sim-tab]').length===3,{timeout:30000,polling:200});
check(await p.evaluate(()=>!!document.querySelector('[data-h583-tool="sims"]')), 'the Physics sims card is reachable on More > Tools');
check(await p.evaluate(()=>document.querySelector('[data-h583-tool="sims"]').previousElementSibling.getAttribute('data-h583-tool')==='molecules'), 'it sits after the Molecules (2D) card');
check(await p.evaluate(()=>typeof window.PHYSSIM==='object'&&typeof window.PHYSSIM.projectile==='function'), 'window.PHYSSIM is exposed');
// projectile 20 m/s at 30 deg
const pr=await p.evaluate(()=>{const r=window.PHYSSIM.projectile(20,30,9.8,0);return {T:r.T,R:r.R,H:r.H};});
check(Math.abs(pr.T-2.04)<0.02, `projectile 20 m/s at 30 deg: T is about 2.04 s (${pr.T.toFixed(3)})`);
check(Math.abs(pr.R-35.3)<0.3, `R is about 35.3 m (${pr.R.toFixed(2)})`);
check(Math.abs(pr.H-5.10)<0.05, `H is about 5.10 m (${pr.H.toFixed(2)})`);
// 45 deg gives the maximum range for h0 = 0
check(await p.evaluate(()=>{let best=0,ba=0;for(let a=5;a<=85;a+=1){const r=window.PHYSSIM.projectile(20,a,9.8,0);if(r.R>best){best=r.R;ba=a;}}return ba===45;}), '45 degrees gives the maximum range for h0 = 0');
// the parametric functions agree with T, R, H
check(await p.evaluate(()=>{const r=window.PHYSSIM.projectile(20,30,9.8,0);return Math.abs(r.x(r.T)-r.R)<1e-9 && Math.abs(r.y(r.T))<1e-9;}), 'x(T) = R and y(T) = 0');
check(await p.evaluate(()=>{const r=window.PHYSSIM.projectile(20,30,9.8,0);let m=0;for(let t=0;t<=r.T;t+=r.T/200)m=Math.max(m,r.y(t));return Math.abs(m-r.H)<0.02;}), 'the peak of y(t) is H');
check(await p.evaluate(()=>{const r=window.PHYSSIM.projectile(20,30,9.8,5);return Math.abs(r.H-10.10)<0.05 && r.T>2.04;}), 'a starting height raises H and lengthens T');
// pendulum
check(await p.evaluate(()=>Math.abs(window.PHYSSIM.pendulum(1,10,9.8).T0-2.007)<0.005), `pendulum L=1: T0 is about 2.007 s (${await p.evaluate(()=>window.PHYSSIM.pendulum(1,10,9.8).T0.toFixed(3))})`);
check(await p.evaluate(()=>{const q=window.PHYSSIM.pendulum(1,10,9.8);return Math.abs(q.theta(0)-10*Math.PI/180)<1e-12;}), 'theta(0) is the starting angle');
check(await p.evaluate(()=>{const q=window.PHYSSIM.pendulum(1,10,9.8);return q.smallAngle===true;}), 'theta0 = 10 deg is flagged as small angle');
check(await p.evaluate(()=>window.PHYSSIM.pendulum(1,40,9.8).smallAngle===false), 'theta0 = 40 deg is not');
// spring
check(await p.evaluate(()=>Math.abs(window.PHYSSIM.spring(1,100,0.5).T-0.628)<0.002), `spring m=1 k=100: T is about 0.628 s (${await p.evaluate(()=>window.PHYSSIM.spring(1,100,0.5).T.toFixed(4))})`);
check(await p.evaluate(()=>{const s=window.PHYSSIM.spring(1,100,0.5);return Math.abs(s.E-0.5*100*0.25)<1e-12;}), 'E = 0.5 k A^2');
check(await p.evaluate(()=>{const s=window.PHYSSIM.spring(2,50,0.2);return Math.abs(s.omega-Math.sqrt(50/2))<1e-12 && Math.abs(s.vmax-0.2*s.omega)<1e-12;}), 'omega and vmax follow the formulas');
check(await p.evaluate(()=>{const s=window.PHYSSIM.spring(1,100,0.5);return Math.abs(s.x(0)-0.5)<1e-12;}), 'x(0) = A');
// the card shows the numbers and rejects bad input
check(/T = 2\.04 s/.test(await p.evaluate(()=>document.querySelector('[data-sim-result]').textContent)), `the results line shows T, R and H (${await p.evaluate(()=>document.querySelector('[data-sim-result]').textContent)})`);
await p.evaluate(()=>{const i=document.querySelector('[data-sim-field="v0"]'); i.value='200'; i.dispatchEvent(new Event('input',{bubbles:true}));});
await p.waitForFunction(()=>/1-100/.test((document.querySelector('[data-sim-result]')||{textContent:''}).textContent),{timeout:15000,polling:100});
check(/1-100/.test(await p.evaluate(()=>document.querySelector('[data-sim-result]').textContent)), 'an out-of-range v0 is rejected with a short message');
await p.evaluate(()=>document.querySelector('[data-sim-play]').click());
await new Promise(r=>setTimeout(r,300));
check(await p.evaluate(()=>window.__sim.running===false), 'invalid input does not animate');
await p.evaluate(()=>{const i=document.querySelector('[data-sim-field="v0"]'); i.value='20'; i.dispatchEvent(new Event('input',{bubbles:true}));});
// the three tabs switch
await p.evaluate(()=>document.querySelector('[data-sim-tab="pendulum"]').click());
await p.waitForFunction(()=>/T0 =/.test((document.querySelector('[data-sim-result]')||{textContent:''}).textContent),{timeout:15000,polling:100});
check(/T0 = 2\.007 s/.test(await p.evaluate(()=>document.querySelector('[data-sim-result]').textContent)), `the Pendulum tab shows T0 (${await p.evaluate(()=>document.querySelector('[data-sim-result]').textContent)})`);
await p.evaluate(()=>document.querySelector('[data-sim-tab="spring"]').click());
await p.waitForFunction(()=>/vmax/.test((document.querySelector('[data-sim-result]')||{textContent:''}).textContent),{timeout:15000,polling:100});
check(/T = 0\.628 s/.test(await p.evaluate(()=>document.querySelector('[data-sim-result]').textContent)), `the Spring-mass tab shows T, vmax and E (${await p.evaluate(()=>document.querySelector('[data-sim-result]').textContent)})`);
check(await p.evaluate(()=>document.querySelectorAll('[data-sim-svg]').length===1), 'each tab draws one inline SVG');
// start, pause, reset
await p.evaluate(()=>document.querySelector('[data-sim-play]').click());
await new Promise(r=>setTimeout(r,600));
const moving=await p.evaluate(()=>window.__sim.t>0);
check(moving, `Start runs the animation (${await p.evaluate(()=>window.__sim.t.toFixed(2))} s)`);
await p.evaluate(()=>document.querySelector('[data-sim-play]').click());
await new Promise(r=>setTimeout(r,200));
check(await p.evaluate(()=>window.__sim.running===false), 'Pause stops it');
await p.evaluate(()=>document.querySelector('[data-sim-reset]').click());
check(await p.evaluate(()=>window.__sim.t===0), 'Reset puts the clock back to zero');
// sizes, overflow, network, source
check(await p.evaluate(()=>{const bs=[...document.querySelectorAll('[data-sim-tab],[data-sim-play],[data-sim-reset]')];return bs.length===5&&bs.every(x=>{const r=x.getBoundingClientRect();return r.height>=44&&r.width>=44;})}), 'the three tabs and both buttons are at least 44 px');
check(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1), 'no horizontal page overflow at 390 px');
check(await p.evaluate(()=>window.__net===0), 'no network call was made');
const src=fs.readFileSync(path.join(ROOT,PAGE),'utf8');
check(!/\beval\s*\(/.test(src), 'the source contains no eval(');
check(!/new\s+Function\s*\(/.test(src), 'the source contains no new Function(');
check(await p.evaluate(()=>{const S=window.__sim;return typeof S==='object'&&!JSON.stringify(state).includes('__sim');}), 'nothing about the sims is saved in the state');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
