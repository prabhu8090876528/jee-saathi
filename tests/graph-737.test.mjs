/* Batch 737 — the Graph card on More > Tools. Inline SVG, every value through window.__calcEval. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'g737-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{window.__net=0; const f=window.fetch; window.fetch=function(){window.__net++; return f.apply(this,arguments);};
  try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
const open=async()=>{await p.goto(`http://127.0.0.1:${port}/${PAGE}#more`,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>!!document.querySelector('[data-h583-tool="graph"]'),{timeout:30000,polling:200});
  await p.waitForFunction(()=>!!document.querySelector('[data-graph-svg]')||!!document.querySelector('[data-graph-err]'),{timeout:30000,polling:200});};
const setExpr=async(v)=>p.evaluate((x)=>{const i=document.querySelector('[data-graph-expr]'); i.value=x; document.querySelector('[data-graph-plot]').click();},v);
const errText=()=>p.evaluate(()=>(document.querySelector('[data-graph-err]')||{textContent:''}).textContent.trim());
const pathD=()=>p.evaluate(()=>{const el=document.querySelector('[data-graph-path]');return el?el.getAttribute('d'):'';});
await open();
check(await p.evaluate(()=>!!document.querySelector('[data-h583-tool="graph"]')), 'the Graph card is reachable on More > Tools');
check(await p.evaluate(()=>document.querySelector('[data-h583-tool="graph"]').previousElementSibling.getAttribute('data-h583-tool')==='calc'), 'it sits right under the Calculator card');
check(await p.evaluate(()=>{const bs=[...document.querySelectorAll('[data-graph-plot],[data-graph-reset],[data-graph-zoom]')];return bs.length===4 && bs.every(x=>{const r=x.getBoundingClientRect();return r.height>=44&&r.width>=44;})}), 'Plot, Reset and both Zoom buttons are at least 44 px');
// sin(x) draws a polyline
await setExpr('sin(x)');
await p.waitForFunction(()=>!!document.querySelector('[data-graph-path]'),{timeout:20000,polling:150});
const d1=await pathD();
check(d1.split('M').length-1===1, `sin(x) draws one continuous path (${d1.split('M').length-1} segment)`);
check(d1.split('L').length-1>50, `the path has many points (${d1.split('L').length-1})`);
check(await p.evaluate(()=>!!document.querySelector('[data-graph-svg]')), 'the graph is an inline SVG');
// x^2-4 crosses y=0 at 2 and -2, checked through the engine
check(await p.evaluate(()=>Math.abs(window.__calcEval('x^2-4','DEG',{x:2}).value)<1e-9), 'x^2-4 is 0 at x = 2 (through the engine)');
check(await p.evaluate(()=>Math.abs(window.__calcEval('x^2-4','DEG',{x:-2}).value)<1e-9), 'x^2-4 is 0 at x = -2');
// 1/x breaks the line at 0 -> more than one segment
await setExpr('1/x');
await p.waitForFunction(()=>{const el=document.querySelector('[data-graph-path]');return el && el.getAttribute('d').split('M').length-1>=2;},{timeout:20000,polling:150});
check((await pathD()).split('M').length-1>=2, `1/x breaks the line at x = 0 (${(await pathD()).split('M').length-1} segments)`);
// tan in RAD does not draw across the asymptote
await p.evaluate(()=>{const b=document.querySelector('[data-graph-angle="RAD"]'); if(b) b.click();});
await p.waitForFunction(()=>state.calcAngle==='RAD',{timeout:25000,polling:150});
await p.waitForFunction(()=>!!document.querySelector('[data-graph-expr]'),{timeout:25000,polling:150});
await setExpr('tan(x)');
await p.waitForFunction(()=>{const el=document.querySelector('[data-graph-path]');return el && el.getAttribute('d').split('M').length-1>=2;},{timeout:20000,polling:150});
check((await pathD()).split('M').length-1>=2, `tan(x) in RAD is broken at its asymptotes (${(await pathD()).split('M').length-1} segments)`);
// invalid expression -> inline error, never a blank chart
await setExpr('2+');
await p.waitForFunction(()=>/Check the expression/.test((document.querySelector('[data-graph-err]')||{textContent:''}).textContent),{timeout:20000,polling:150});
check((await errText())==='Check the expression', `an invalid expression shows the plain error (${await errText()})`);
// x min >= x max
await p.evaluate(()=>{const a=document.querySelector('[data-graph-xmin]'); a.value='10'; const c=document.querySelector('[data-graph-xmax]'); c.value='-10';
  const i=document.querySelector('[data-graph-expr]'); i.value='sin(x)'; document.querySelector('[data-graph-plot]').click();});
await p.waitForFunction(()=>/x min must be less than x max/.test((document.querySelector('[data-graph-err]')||{textContent:''}).textContent),{timeout:20000,polling:150});
check((await errText())==='x min must be less than x max', `x min >= x max shows its own error (${await errText()})`);
// zoom in halves, reset restores
await p.evaluate(()=>document.querySelector('[data-graph-reset]').click());
await p.waitForFunction(()=>window.__graph.xmin===-10&&window.__graph.xmax===10,{timeout:15000,polling:100});
check(await p.evaluate(()=>window.__graph.xmin===-10&&window.__graph.xmax===10), 'Reset view restores -10..10');
await p.evaluate(()=>document.querySelector('[data-graph-zoom="in"]').click());
await p.waitForFunction(()=>window.__graph.xmax===5,{timeout:15000,polling:100});
check(await p.evaluate(()=>window.__graph.xmin===-5&&window.__graph.xmax===5), `Zoom in halves the range (${await p.evaluate(()=>window.__graph.xmin+'..'+window.__graph.xmax)})`);
await p.evaluate(()=>document.querySelector('[data-graph-zoom="out"]').click());
await p.waitForFunction(()=>window.__graph.xmax===10,{timeout:15000,polling:100});
check(await p.evaluate(()=>window.__graph.xmin===-10&&window.__graph.xmax===10), 'Zoom out doubles it back');
// the range line
check(/^x -?\d+(\.\d+)? to -?\d+(\.\d+)? · y /.test(await p.evaluate(()=>document.querySelector('[data-graph-range]').textContent)), `the range line shows both ranges (${await p.evaluate(()=>document.querySelector('[data-graph-range]').textContent)})`);
// the engine still rejects x without vars
check(await p.evaluate(()=>window.__calcEval('x+1','DEG').error==='Check the expression'), "the engine without vars still rejects x ('Check the expression')");
check(await p.evaluate(()=>window.__calcEval('x+1','DEG',{x:2}).value===3), 'and accepts x when vars are passed');
// batch 738: the graph has its own DEG/RAD toggle, and Reset keeps the typed expression
await p.evaluate(()=>{state.calcAngle='DEG'; save(); renderContent();});
await p.waitForFunction(()=>!!document.querySelector('[data-graph-angle]'),{timeout:20000,polling:150});
check(await p.evaluate(()=>!!document.querySelector('[data-graph-angle="RAD"]')), 'the graph card has its own DEG/RAD toggle');
check(/Mode: DEG/.test(await p.evaluate(()=>document.querySelector('[data-graph-mode]').textContent)), 'the current mode is shown under the title');
await p.evaluate(()=>{const i=document.querySelector('[data-graph-expr]'); i.value='sin(x)'; document.querySelector('[data-graph-plot]').click();});
await p.waitForFunction(()=>!!document.querySelector('[data-graph-path]'),{timeout:20000,polling:150});
const yDeg=await p.evaluate(()=>Math.abs(window.__graph.ymax));
await p.evaluate(()=>document.querySelector('[data-graph-angle="RAD"]').click());
await p.waitForFunction(()=>state.calcAngle==='RAD',{timeout:20000,polling:150});
await p.waitForFunction(()=>!!document.querySelector('[data-graph-path]'),{timeout:20000,polling:150});
const yRad=await p.evaluate(()=>Math.abs(window.__graph.ymax));
check(yDeg>0.1&&yDeg<0.3, `in DEG sin(x) spans about +-0.17 (${yDeg.toFixed(2)})`);
check(yRad>1.0&&yRad<1.4, `in RAD sin(x) spans about +-1.18 (${yRad.toFixed(2)})`);
check(await p.evaluate(()=>document.querySelector('[data-graph-angle="RAD"]').getAttribute('aria-pressed')==='true'), 'the RAD button shows as selected on the graph card');
await p.evaluate(()=>{const i=document.querySelector('[data-graph-expr]'); i.value='x^2-4'; document.querySelector('[data-graph-plot]').click();});
await new Promise(r=>setTimeout(r,300));
await p.evaluate(()=>document.querySelector('[data-graph-reset]').click());
await p.waitForFunction(()=>window.__graph.xmin===-10&&window.__graph.xmax===10,{timeout:15000,polling:100});
check(await p.evaluate(()=>window.__graph.expr==='x^2-4'), `Reset keeps the typed expression (${await p.evaluate(()=>window.__graph.expr)})`);
// no network, no dynamic code
check(await p.evaluate(()=>window.__net===0), 'no network call was made');
const src=fs.readFileSync(path.join(ROOT,PAGE),'utf8');
check(!/\beval\s*\(/.test(src), 'the source contains no eval(');
check(!/new\s+Function\s*\(/.test(src), 'the source contains no new Function(');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
