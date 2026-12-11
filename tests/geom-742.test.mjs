/* Batch 742 — the draggable triangle on More > Tools. Maths through window.GEOM. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'g742-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{window.__net=0; const f=window.fetch; window.fetch=function(){window.__net++; return f.apply(this,arguments);};
  try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#more`,{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>!!document.querySelector('[data-h583-tool="geometry"]'),{timeout:30000,polling:200});
await p.waitForFunction(()=>!!document.querySelector('[data-geo-svg]'),{timeout:30000,polling:200});
await new Promise(r=>setTimeout(r,600));
check(await p.evaluate(()=>!!document.querySelector('[data-h583-tool="geometry"]')), 'the Geometry card is reachable on More > Tools');
check(await p.evaluate(()=>document.querySelector('[data-h583-tool="geometry"]').previousElementSibling.getAttribute('data-h583-tool')==='sims'), 'it sits right after the Physics sims card');
check(await p.evaluate(()=>typeof window.GEOM==='object'&&typeof window.GEOM.triangleInfo==='function'), 'window.GEOM.triangleInfo is exposed');
// 3-4-5
const t345=await p.evaluate(()=>window.GEOM.triangleInfo([{x:0,y:0},{x:3,y:0},{x:0,y:4}]));
check(Math.abs(t345.a-5)<1e-9 && Math.abs(t345.b-4)<1e-9 && Math.abs(t345.c-3)<1e-9, `sides 5, 4, 3 with a opposite A (${t345.a},${t345.b},${t345.c})`);
check(Math.abs(t345.A-90)<1e-9 && Math.abs(t345.B-53.130102)<1e-4 && Math.abs(t345.C-36.869898)<1e-4, `angles 90, about 53.13, about 36.87 (${t345.A.toFixed(3)}, ${t345.B.toFixed(3)}, ${t345.C.toFixed(3)})`);
check(t345.angleKind==='right', `kind is right (${t345.kind})`);
check(Math.abs(t345.area-6)<1e-9, `area is 6 (${t345.area})`);
check(Math.abs(t345.perimeter-12)<1e-9, `perimeter is 12 (${t345.perimeter})`);
// equilateral
const eq=await p.evaluate(()=>window.GEOM.triangleInfo([{x:0,y:0},{x:2,y:0},{x:1,y:1.7320508075688772}]));
check(Math.abs(eq.A-60)<1e-6 && Math.abs(eq.B-60)<1e-6 && Math.abs(eq.C-60)<1e-6, `equilateral gives 60 each (${eq.A.toFixed(4)}, ${eq.B.toFixed(4)}, ${eq.C.toFixed(4)})`);
check(eq.sideKind==='equilateral', `and is labelled equilateral (${eq.kind})`);
// collinear
const col=await p.evaluate(()=>window.GEOM.triangleInfo([{x:0,y:0},{x:1,y:0},{x:2,y:0}]));
check(col.ok===false && col.reason==='collinear', 'three points on a line are rejected as collinear');
// 200 random triangles
const rnd=await p.evaluate(()=>{
  let worstSum=0, worstArea=0, ok=0;
  for(let i=0;i<200;i++){
    const pts=[{x:Math.random()*10,y:Math.random()*10},{x:Math.random()*10,y:Math.random()*10},{x:Math.random()*10,y:Math.random()*10}];
    const r=window.GEOM.triangleInfo(pts);
    if(!r.ok) continue;
    ok++;
    worstSum=Math.max(worstSum,Math.abs(r.A+r.B+r.C-180));
    worstArea=Math.max(worstArea,Math.abs(r.areaHeron-r.areaShoelace));
  }
  return {worstSum:worstSum, worstArea:worstArea, ok:ok};
});
check(rnd.ok>190, `most random triangles are valid (${rnd.ok} of 200)`);
check(rnd.worstSum<1e-9, `the angles always sum to 180 within 1e-9 (worst ${rnd.worstSum.toExponential(2)})`);
check(rnd.worstArea<1e-6, `areaHeron equals areaShoelace within 1e-6 (worst ${rnd.worstArea.toExponential(2)})`);
// isosceles and obtuse
const iso=await p.evaluate(()=>window.GEOM.triangleInfo([{x:0,y:0},{x:4,y:0},{x:2,y:5}]));
check(iso.sideKind==='isosceles', `an isosceles triangle is detected (${iso.kind})`);
const obt=await p.evaluate(()=>window.GEOM.triangleInfo([{x:0,y:0},{x:1,y:0},{x:-0.2,y:0.3}]));
check(obt.angleKind==='obtuse', `an obtuse triangle is detected (${obt.kind})`);
// the drawn start triangle and its results
check(await p.evaluate(()=>!!document.querySelector('[data-geo-tri]')), 'the triangle is drawn');
check(await p.evaluate(()=>document.querySelectorAll('[data-geo-dot]').length===3), 'three vertex dots are drawn');
check(await p.evaluate(()=>document.querySelectorAll('[data-geo-hit]').length===3), 'three hit circles are drawn');
check(await p.evaluate(()=>{const hs=[...document.querySelectorAll('[data-geo-hit]')];return hs.every(h=>Number(h.getAttribute('r'))*2>=44);}), 'each hit area is at least 44 px across');
check(await p.evaluate(()=>document.querySelector('[data-geo-svg]').style.touchAction==='none'), 'the SVG has touch-action:none');
check(/a = 11\.7/.test(await p.evaluate(()=>document.querySelector('[data-geo-result]').textContent)), `the start triangle shows its sides (${(await p.evaluate(()=>document.querySelector('[data-geo-result]').textContent)).slice(0,40)})`);
check(await p.evaluate(()=>!!document.querySelector('[data-geo-right]')), 'a right-angle marker is drawn for the right triangle');
// drag C
const before=await p.evaluate(()=>JSON.stringify(window.__geo.pts[2]));
const box=await p.evaluate(()=>{const s=document.querySelector('[data-geo-svg]').getBoundingClientRect();return {x:s.x,y:s.y,w:s.width,h:s.height};});
const cxy=await p.evaluate(()=>{const d=document.querySelector('[data-geo-dot="2"]');return {x:Number(d.getAttribute('cx')),y:Number(d.getAttribute('cy'))};});
await p.evaluate((o)=>{
  const svg=document.querySelector('[data-geo-svg]');
  const hit=document.querySelector('[data-geo-hit="2"]');
  const r=svg.getBoundingClientRect();
  const toClient=(px,py)=>({x:r.left+px*(r.width/320), y:r.top+py*(r.height/240)});
  const a=toClient(o.cx,o.cy), b2=toClient(o.tx,o.ty);
  hit.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,clientX:a.x,clientY:a.y}));
  svg.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:1,clientX:b2.x,clientY:b2.y}));
  hit.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1,clientX:b2.x,clientY:b2.y}));
},{cx:cxy.x,cy:cxy.y,tx:250,ty:60});
await new Promise(r=>setTimeout(r,400));
const after=await p.evaluate(()=>JSON.stringify(window.__geo.pts[2]));
check(before!==after, `dragging C moves the vertex (${before} -> ${after})`);
const info2=await p.evaluate(()=>window.GEOM.triangleInfo(window.__geo.pts.map(q=>({x:q.x/20,y:(240-q.y)/20}))));
check(info2.ok && Math.abs(info2.C-90)>1, `the results change with the drag (C is now ${info2.C.toFixed(1)} degrees)`);
// clamp: drag far outside the box
await p.evaluate(()=>{
  const svg=document.querySelector('[data-geo-svg]');
  const hit=document.querySelector('[data-geo-hit="2"]');
  hit.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:2,clientX:0,clientY:0}));
  svg.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:2,clientX:-500,clientY:-500}));
  hit.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:2}));
});
await new Promise(r=>setTimeout(r,300));
const clamped=await p.evaluate(()=>window.__geo.pts[2]);
check(clamped.x>=14&&clamped.x<=306&&clamped.y>=14&&clamped.y<=226, `a vertex dragged outside stays inside the box (${clamped.x},${clamped.y})`);
// snap
await p.evaluate(()=>document.querySelector('[data-geo-snap]').click());
await p.waitForFunction(()=>window.__geo.snap===true,{timeout:15000,polling:100});
await p.evaluate(()=>{
  const svg=document.querySelector('[data-geo-svg]');
  const hit=document.querySelector('[data-geo-hit="1"]');
  const r=svg.getBoundingClientRect();
  const toClient=(px,py)=>({x:r.left+px*(r.width/320), y:r.top+py*(r.height/240)});
  const a=toClient(260,200), b2=toClient(173,133);
  hit.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:3,clientX:a.x,clientY:a.y}));
  svg.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:3,clientX:b2.x,clientY:b2.y}));
  hit.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:3}));
});
await new Promise(r=>setTimeout(r,300));
check(await p.evaluate(()=>window.__geo.pts[1].x%20===0&&window.__geo.pts[1].y%20===0), `with snap ON the vertex lands on a multiple of 20 (${await p.evaluate(()=>window.__geo.pts[1].x+','+window.__geo.pts[1].y)})`);
// reset
await p.evaluate(()=>document.querySelector('[data-geo-reset]').click());
await p.waitForFunction(()=>window.__geo.pts[0].x===60&&window.__geo.pts[2].y===80,{timeout:15000,polling:100});
check(await p.evaluate(()=>JSON.stringify(window.__geo.pts)===JSON.stringify([{x:60,y:200},{x:260,y:200},{x:60,y:80}])), 'Reset restores the start triangle');
// sizes, overflow, network, source
check(await p.evaluate(()=>{const bs=[...document.querySelectorAll('[data-geo-reset],[data-geo-snap]')];return bs.length===2&&bs.every(x=>{const r=x.getBoundingClientRect();return r.height>=44&&r.width>=44;});}), 'Reset and Snap are at least 44 px');
check(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1), 'no horizontal page overflow at 390 px');
check(await p.evaluate(()=>window.__net===0), 'no network call was made');
const src=fs.readFileSync(path.join(ROOT,PAGE),'utf8');
check(!/\beval\s*\(/.test(src), 'the source contains no eval(');
check(!/new\s+Function\s*\(/.test(src), 'the source contains no new Function(');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
