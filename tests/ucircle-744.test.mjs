/* Batch 744 — the Unit circle card on More > Tools. Maths through window.UCIRCLE. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'u744-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900,hasTouch:true});
await p.evaluateOnNewDocument(()=>{window.__net=0; const f=window.fetch; window.fetch=function(){window.__net++; return f.apply(this,arguments);};
  try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#more`,{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>!!document.querySelector('[data-h583-tool="unitcircle"]'),{timeout:30000,polling:200});
await p.waitForFunction(()=>!!document.querySelector('[data-uc-svg]'),{timeout:30000,polling:200});
await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>!!document.querySelector('[data-h583-tool="unitcircle"]')), 'the Unit circle card is reachable on More > Tools');
check(await p.evaluate(()=>document.querySelector('[data-h583-tool="unitcircle"]').previousElementSibling.getAttribute('data-h583-tool')==='geometry'), 'it sits right after the Geometry card');
check(await p.evaluate(()=>typeof window.UCIRCLE==='object'&&typeof window.UCIRCLE.info==='function'), 'window.UCIRCLE.info is exposed');
// sin^2 + cos^2 = 1 for every whole degree
const ident=await p.evaluate(()=>{let worst=0;for(let d=0;d<=360;d++){const i=window.UCIRCLE.info(d);worst=Math.max(worst,Math.abs(i.sin*i.sin+i.cos*i.cos-1));}return worst;});
check(ident<1e-12, `sin^2 + cos^2 = 1 within 1e-12 for every whole degree (worst ${ident.toExponential(2)})`);
// exact texts
const ex=await p.evaluate(()=>({
  s30:window.UCIRCLE.info(30).sinText, c30:window.UCIRCLE.info(30).cosText, t30:window.UCIRCLE.info(30).tanText,
  s45:window.UCIRCLE.info(45).sinText, s60:window.UCIRCLE.info(60).sinText, c60:window.UCIRCLE.info(60).cosText,
  s120:window.UCIRCLE.info(120).sinText, c120:window.UCIRCLE.info(120).cosText,
  s135:window.UCIRCLE.info(135).cosText, s150:window.UCIRCLE.info(150).sinText,
  s210:window.UCIRCLE.info(210).sinText, s225:window.UCIRCLE.info(225).cosText, s240:window.UCIRCLE.info(240).sinText,
  s300:window.UCIRCLE.info(300).cosText, s315:window.UCIRCLE.info(315).sinText, s330:window.UCIRCLE.info(330).cosText
}));
check(ex.s30==='1/2'&&ex.c30==='sqrt3/2'&&ex.t30==='1/sqrt3', `30 deg: sin 1/2, cos sqrt3/2, tan 1/sqrt3 (${ex.s30}, ${ex.c30}, ${ex.t30})`);
check(ex.s45==='sqrt2/2'&&ex.s60==='sqrt3/2'&&ex.c60==='1/2', '45 and 60 deg exact texts');
check(ex.s120==='sqrt3/2'&&ex.c120==='-1/2', `120 deg: sin sqrt3/2, cos -1/2 (${ex.s120}, ${ex.c120})`);
check(ex.s135==='-sqrt2/2'&&ex.s150==='1/2', `135 deg cos is -sqrt2/2 and 150 deg sin is 1/2 (${ex.s135}, ${ex.s150})`);
check(ex.s210==='-1/2'&&ex.s225==='-sqrt2/2'&&ex.s240==='-sqrt3/2', '210, 225, 240 deg exact texts');
check(ex.s300==='1/2'&&ex.s315==='-sqrt2/2'&&ex.s330==='sqrt3/2', `300 deg cos 1/2, 315 deg sin -sqrt2/2, 330 deg cos sqrt3/2 (${ex.s300}, ${ex.s315}, ${ex.s330})`);
check(await p.evaluate(()=>window.UCIRCLE.info(90).tanText==='undefined'&&window.UCIRCLE.info(270).tanText==='undefined'), 'tan is undefined at 90 and 270');
check(await p.evaluate(()=>window.UCIRCLE.info(90).tan===null&&window.UCIRCLE.info(270).tan===null), 'and the tan value is null there');
// radText
check(await p.evaluate(()=>window.UCIRCLE.info(30).radText==='pi/6'), `30 deg radText is pi/6 (${await p.evaluate(()=>window.UCIRCLE.info(30).radText)})`);
check(await p.evaluate(()=>window.UCIRCLE.info(135).radText==='3pi/4'), `135 deg radText is 3pi/4 (${await p.evaluate(()=>window.UCIRCLE.info(135).radText)})`);
check(await p.evaluate(()=>window.UCIRCLE.info(360).radText==='2pi'), `360 deg radText is 2pi (${await p.evaluate(()=>window.UCIRCLE.info(360).radText)})`);
check(await p.evaluate(()=>window.UCIRCLE.info(0).radText==='0'), '0 deg radText is 0');
check(/^\d\.\d{3}$/.test(await p.evaluate(()=>window.UCIRCLE.info(70).radText)), `a non-multiple of 15 shows a decimal (${await p.evaluate(()=>window.UCIRCLE.info(70).radText)})`);
// quadrants
check(await p.evaluate(()=>window.UCIRCLE.info(10).quadrant===1&&window.UCIRCLE.info(100).quadrant===2&&window.UCIRCLE.info(190).quadrant===3&&window.UCIRCLE.info(280).quadrant===4), 'quadrants 1..4 for 10, 100, 190, 280');
check(await p.evaluate(()=>window.UCIRCLE.info(90).quadrant==='axis'), '90 deg is on an axis');
check(await p.evaluate(()=>{const q=window.UCIRCLE.info(120);return q.sin>0&&q.cos<0&&q.tan<0;}), 'quadrant II signs: sin +, cos -, tan -');
check(await p.evaluate(()=>{const q=window.UCIRCLE.info(200);return q.sin<0&&q.cos<0&&q.tan>0;}), 'quadrant III signs: sin -, cos -, tan +');
// the drawing
check(await p.evaluate(()=>!!document.querySelector('[data-uc-svg]')), 'the circle is drawn as inline SVG');
check(await p.evaluate(()=>!!document.querySelector('[data-uc-radius]')&&!!document.querySelector('[data-uc-sin]')&&!!document.querySelector('[data-uc-cos]')&&!!document.querySelector('[data-uc-arc]')), 'radius, sin, cos and the angle arc are drawn');
check(await p.evaluate(()=>/I{1,2}/.test(document.querySelector('[data-uc-svg]').textContent)), 'the quadrant labels are drawn');
check(await p.evaluate(()=>{const h=document.querySelector('[data-uc-hit]');const r=h.getBoundingClientRect();return r.width>=44&&r.height>=44;}), `the grab circle renders at least 44 px (${await p.evaluate(()=>Math.round(document.querySelector('[data-uc-hit]').getBoundingClientRect().width))} px)`);
check(await p.evaluate(()=>getComputedStyle(document.querySelector('[data-uc-dot]')).pointerEvents==='none'), 'the dot does not swallow the press');
// slider and field in sync
await p.evaluate(()=>{const s=document.querySelector('[data-uc-slider]'); s.value='135'; s.dispatchEvent(new Event('input',{bubbles:true}));});
await p.waitForFunction(()=>/135/.test((document.querySelector('[data-uc-result]')||{textContent:''}).textContent),{timeout:15000,polling:100});
check(await p.evaluate(()=>document.querySelector('[data-uc-field]').value==='135'), 'moving the slider updates the number field');
await p.evaluate(()=>{const f=document.querySelector('[data-uc-field]'); f.value='45'; f.dispatchEvent(new Event('input',{bubbles:true}));});
await p.waitForFunction(()=>document.querySelector('[data-uc-slider]').value==='45',{timeout:15000,polling:100});
check(await p.evaluate(()=>document.querySelector('[data-uc-slider]').value==='45'), 'typing in the field moves the slider');
// invalid input
for(const bad of ['-5','400','abc']){
  await p.evaluate((v)=>{const f=document.querySelector('[data-uc-field]'); f.value=v; f.dispatchEvent(new Event('input',{bubbles:true}));},bad);
  await new Promise(r=>setTimeout(r,150));
  const msg=await p.evaluate(()=>document.querySelector('[data-uc-error]').textContent);
  check(/0 se 360/.test(msg), `"${bad}" is rejected with a short message (${msg})`);
}
await p.evaluate(()=>{const f=document.querySelector('[data-uc-field]'); f.value='30'; f.dispatchEvent(new Event('input',{bubbles:true}));});
await new Promise(r=>setTimeout(r,200));
// presets
check(await p.evaluate(()=>document.querySelectorAll('[data-uc-preset]').length===17), '17 quick buttons are offered');
check(await p.evaluate(()=>[...document.querySelectorAll('[data-uc-preset]')].every(x=>x.getBoundingClientRect().height>=44)), 'every quick button is at least 44 px tall');
await p.evaluate(()=>document.querySelector('[data-uc-preset="225"]').click());
await p.waitForFunction(()=>/225/.test((document.querySelector('[data-uc-result]')||{textContent:''}).textContent),{timeout:15000,polling:100});
check(/225/.test(await p.evaluate(()=>document.querySelector('[data-uc-result]').textContent)), 'a quick button sets the angle');
await p.evaluate(()=>document.querySelector('[data-uc-preset="135"]').click());
await p.waitForFunction(()=>/Quadrant II/.test((document.querySelector('[data-uc-hint]')||{textContent:''}).textContent),{timeout:15000,polling:100});
check(/Quadrant II: sin \+, cos -, tan -/.test(await p.evaluate(()=>document.querySelector('[data-uc-hint]').textContent)), `the quadrant hint follows the angle (${await p.evaluate(()=>document.querySelector('[data-uc-hint]').textContent)})`);
await p.evaluate(()=>document.querySelector('[data-uc-preset="30"]').click());
await p.waitForFunction(()=>/Quadrant I:/.test((document.querySelector('[data-uc-hint]')||{textContent:''}).textContent),{timeout:15000,polling:100});
check(/Quadrant I: sin \+, cos \+, tan \+/.test(await p.evaluate(()=>document.querySelector('[data-uc-hint]').textContent)), 'and back to Quadrant I at 30 deg');
// real mouse drag from the exact centre of P
await p.evaluate(()=>{document.querySelector('[data-h583-tool="unitcircle"]').scrollIntoView({block:'start'});});
await new Promise(r=>setTimeout(r,400));
const before=await p.evaluate(()=>window.__uc.deg);
const c=await p.evaluate(()=>{const d=document.querySelector('[data-uc-dot]'),s=document.querySelector('[data-uc-svg]');
  const r=s.getBoundingClientRect(),sc=r.width/320;
  return {x:r.left+Number(d.getAttribute('cx'))*sc,y:r.top+Number(d.getAttribute('cy'))*sc};});
await p.mouse.move(c.x,c.y); await p.mouse.down();
await p.mouse.move(c.x-60,c.y+60,{steps:8}); await p.mouse.up();
await new Promise(r=>setTimeout(r,250));
const after=await p.evaluate(()=>window.__uc.deg);
check(before!==after, `a real mouse drag from the centre of P changes the angle (${before} -> ${after})`);
// real touch drag
await p.evaluate(()=>{document.querySelector('[data-h583-tool="unitcircle"]').scrollIntoView({block:'start'});});
await new Promise(r=>setTimeout(r,300));
const c2=await p.evaluate(()=>{const d=document.querySelector('[data-uc-dot]'),s=document.querySelector('[data-uc-svg]');
  const r=s.getBoundingClientRect(),sc=r.width/320;
  return {x:r.left+Number(d.getAttribute('cx'))*sc,y:r.top+Number(d.getAttribute('cy'))*sc};});
const beforeT=await p.evaluate(()=>window.__uc.deg);
await p.touchscreen.touchStart(c2.x,c2.y);
await p.touchscreen.touchMove(c2.x+40,c2.y-70);
await p.touchscreen.touchEnd();
await new Promise(r=>setTimeout(r,250));
check(await p.evaluate((b)=>window.__uc.deg!==b,beforeT), `a real touch drag from P changes the angle (${beforeT} -> ${await p.evaluate(()=>window.__uc.deg)})`);
check(await p.evaluate(()=>Number.isInteger(window.__uc.deg)), 'dragging rounds to whole degrees');
// network, overflow, source
check(await p.evaluate(()=>window.__net===0), 'no network call was made');
check(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1), 'no horizontal page overflow at 390 px');
const src=fs.readFileSync(path.join(ROOT,PAGE),'utf8');
check(!/\beval\s*\(/.test(src), 'the source contains no eval(');
check(!/new\s+Function\s*\(/.test(src), 'the source contains no new Function(');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
