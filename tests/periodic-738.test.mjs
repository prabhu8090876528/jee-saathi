/* Batch 738 — the periodic table card on More > Tools. 118 rows, no other property. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'pt738-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{window.__net=0; const f=window.fetch; window.fetch=function(){window.__net++; return f.apply(this,arguments);};
  try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#more`,{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>!!document.querySelector('[data-h583-tool="periodic"]'),{timeout:30000,polling:200});
/* the split build re-paints the tools list once more after the first paint: wait until it settles */
await p.waitForFunction(()=>document.querySelectorAll('[data-pt-cell]').length===118,{timeout:30000,polling:200});
await new Promise(r=>setTimeout(r,600));
await p.waitForFunction(()=>document.querySelectorAll('[data-pt-cell]').length===118,{timeout:30000,polling:200});
const el=(z)=>p.evaluate((n)=>{const r=PERIODIC.filter(e=>e[0]===n)[0];return r?{z:r[0],sym:r[1],name:r[2],mass:r[3],cls:r[4],per:r[5],grp:r[6]}:null;},z);
check(await p.evaluate(()=>!!document.querySelector('[data-h583-tool="periodic"]')), 'the Periodic table card is reachable on More > Tools');
check(await p.evaluate(()=>document.querySelector('[data-h583-tool="periodic"]').previousElementSibling.getAttribute('data-h583-tool')==='graph'), 'it sits under the Graph card');
check(await p.evaluate(()=>document.querySelectorAll('[data-pt-cell]').length===118), `118 cells are drawn (${await p.evaluate(()=>document.querySelectorAll('[data-pt-cell]').length)})`);
check(await p.evaluate(()=>PERIODIC.length===118), 'the data array holds exactly 118 rows');
// spot checks
const h=await el(1); check(h.sym==='H'&&String(h.mass)==='1.008'&&h.grp===1&&h.per===1, `H: 1.0080, group 1, period 1 (${JSON.stringify(h)})`);
const c=await el(6); check(c.sym==='C'&&String(c.mass)==='12.011', `C: 12.011 (${c.mass})`);
const fe=await el(26); check(fe.sym==='Fe'&&fe.per===4&&fe.grp===8, `Fe: period 4 group 8 (${fe.per}/${fe.grp})`);
const au=await el(79); check(au.sym==='Au'&&au.per===6&&au.grp===11, `Au: period 6 group 11 (${au.per}/${au.grp})`);
const u=await el(92); check(u.sym==='U'&&u.cls==='Actinide'&&u.grp==='f', `U: actinide (${u.cls})`);
const og=await el(118); check(og.sym==='Og'&&og.per===7&&og.grp===18, `Og: period 7 group 18 (${og.per}/${og.grp})`);
const li=await el(3); check(String(li.mass)==='6.94', `Li: 6.94 (${li.mass})`);
check(await p.evaluate(()=>PERIODIC.every(e=>e.length===7)), 'every row has exactly the seven fields given');
check(await p.evaluate(()=>PERIODIC.filter(e=>e[6]==='f').length===30), 'the f-block holds 30 elements (15 lanthanides + 15 actinides)');
// tap shows the detail line
check(/Tap an element/.test(await p.evaluate(()=>document.querySelector('[data-pt-detail]').textContent)), 'before a tap the detail line invites one');
await p.evaluate(()=>document.querySelector('[data-pt-cell="79"]').click());
await p.waitForFunction(()=>/Gold/.test((document.querySelector('[data-pt-detail]')||{textContent:''}).textContent),{timeout:15000,polling:100});
const det=await p.evaluate(()=>document.querySelector('[data-pt-detail]').textContent);
check(/Gold/.test(det)&&/79/.test(det)&&/Au/.test(det)&&/196\.96657/.test(det)&&/Transition metal/.test(det)&&/period 6/.test(det)&&/group 11/.test(det), `the detail line shows name, number, symbol, mass, class, period and group (${det.slice(0,110)})`);
check(/Atomic mass \(u\)/.test(await p.evaluate(()=>document.body.innerText)), "the mass is labelled 'Atomic mass (u)'");
// 44px cells and horizontal scroll
check(await p.evaluate(()=>{const cs=[...document.querySelectorAll('[data-pt-cell]')];return cs.every(c=>{const r=c.getBoundingClientRect();return r.height>=44&&r.width>=44;})}), 'every cell is at least 44 px');
check(await p.evaluate(()=>{const g=document.querySelector('[data-pt-grid]');return g.scrollWidth>g.clientWidth}), 'the grid scrolls horizontally at 390 px');
// no network, no dynamic code
check(await p.evaluate(()=>window.__net===0), 'no network call was made');
const src=fs.readFileSync(path.join(ROOT,PAGE),'utf8');
check(!/\beval\s*\(/.test(src), 'the source contains no eval(');
check(!/new\s+Function\s*\(/.test(src), 'the source contains no new Function(');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
