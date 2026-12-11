/* Batch 752 — keyboard focus visibility, the unit-circle slider, and text contrast. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'f752-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{window.__net=0; const f=window.fetch; window.fetch=function(){window.__net++; return f.apply(this,arguments);};
  try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
const ROUTES=['today','library','practice','review','notebook','ai','books','ai-hub','mistake-review','settings','mocktest','learn/motion','planner'];
for(const r of ROUTES){
  await p.goto(`http://127.0.0.1:${port}/${PAGE}#${r}`,{waitUntil:'domcontentloaded'});
  await new Promise(x=>setTimeout(x,1800));
  await p.evaluate(()=>{const a=document.activeElement; if(a&&a.blur) a.blur();});
  const stops=[];
  for(let i=0;i<20;i++){
    await p.keyboard.press('Tab');
    stops.push(await p.evaluate(()=>{
      const el=document.activeElement;
      if(!el||el===document.body) return null;
      const cs=getComputedStyle(el);
      return {tag:el.tagName, type:el.type||'', outline:cs.outlineStyle, width:cs.outlineWidth,
              isTime:(el.tagName==='INPUT'&&el.type==='time')};
    }));
  }
  const real=stops.filter(Boolean);
  const ringed=(x)=>x.outline!=='none'&&parseFloat(x.width)>=2;
  const plain=real.filter(x=>!x.isTime);
  const timeStops=real.filter(x=>x.isTime);
  const missingPlain=plain.filter(x=>!ringed(x)).length;
  const timeOk=timeStops.length===0 || timeStops.some(ringed);
  check(real.length>0 && missingPlain===0 && timeOk,
    `#${r}: 20 Tab stops, every one shows the focus ring (${real.length} stops, ${missingPlain} without a ring, `+
    `${timeStops.length} time-field stops, time field ringed: ${timeOk})`);
}
// no ring on a mouse click
await p.goto(`http://127.0.0.1:${port}/${PAGE}#library`,{waitUntil:'domcontentloaded'});
await new Promise(x=>setTimeout(x,2000));
const btn=await p.evaluate(()=>{const b2=[...document.querySelectorAll('button')].filter(x=>{const r=x.getBoundingClientRect();
    return r.height>0 && r.width>0 && getComputedStyle(x).visibility!=='hidden';})[0];
  if(!b2) return null; b2.setAttribute('data-f752','1'); return true;});
if(btn){
  const box=await p.evaluate(()=>{const r=document.querySelector('[data-f752="1"]').getBoundingClientRect();
    return {x:r.x+r.width/2, y:r.y+r.height/2};});
  await p.mouse.move(box.x,box.y); await p.mouse.down(); await p.mouse.up();
  await new Promise(x=>setTimeout(x,200));
  const st=await p.evaluate(()=>{const el=document.querySelector('[data-f752="1"]'); const cs=getComputedStyle(el);
    return {outline:cs.outlineStyle, matches:el.matches(':focus-visible')};});
  check(!st.matches || st.outline==='none', `a mouse click does not draw the ring (focus-visible ${st.matches}, outline ${st.outline})`);
} else check(false, 'a clickable element was found');
// the unit circle dot is a slider reachable by Tab and moved by the arrow keys
await p.goto(`http://127.0.0.1:${port}/${PAGE}#more`,{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>!!document.querySelector('[data-uc-dot]'),{timeout:30000,polling:200});
await new Promise(x=>setTimeout(x,1200));
const role=await p.evaluate(()=>{const d=document.querySelector('[data-uc-dot]');
  return {role:d.getAttribute('role'), label:d.getAttribute('aria-label'), now:d.getAttribute('aria-valuenow'),
          min:d.getAttribute('aria-valuemin'), max:d.getAttribute('aria-valuemax'), tab:d.getAttribute('tabindex')};});
check(role.role==='slider' && role.label && role.min==='0' && role.max==='360' && role.tab==='0',
  `the dot is a slider with an English label and aria values (${JSON.stringify(role)})`);
await p.evaluate(()=>{document.querySelector('[data-uc-dot]').focus();});
await new Promise(x=>setTimeout(x,200));
const start=await p.evaluate(()=>window.__uc.deg);
await p.keyboard.press('ArrowRight');
await new Promise(x=>setTimeout(x,200));
const after5=await p.evaluate(()=>window.__uc.deg);
check(((after5-start+360)%360)===5, `ArrowRight moves 5 degrees (${start} -> ${after5})`);
await p.keyboard.down('Shift'); await p.keyboard.press('ArrowRight'); await p.keyboard.up('Shift');
await new Promise(x=>setTimeout(x,200));
const after15=await p.evaluate(()=>window.__uc.deg);
check(((after15-after5+360)%360)===15, `Shift+ArrowRight moves 15 degrees (${after5} -> ${after15})`);
check(await p.evaluate(()=>document.querySelector('[data-uc-dot]').getAttribute('aria-valuenow')===String(window.__uc.deg)),
  'aria-valuenow follows the angle');
check(await p.evaluate(()=>{const cs=getComputedStyle(document.querySelector('[data-uc-dot]'));
  return document.activeElement===document.querySelector('[data-uc-dot]') && cs.outlineStyle!=='none' && parseFloat(cs.outlineWidth)>=2;}),
  'the focused dot shows the ring');
// the slider and the drag still work
check(await p.evaluate(()=>{const s=document.querySelector('[data-uc-slider]'); s.value='200'; s.dispatchEvent(new Event('input',{bubbles:true}));
  return window.__uc.deg===200;}), 'the slider still sets the angle');
// contrast of the text colours on cards and chips
const contrast=await p.evaluate(()=>{
  const lum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*r+0.7152*g+0.0722*b;};
  const parse=s=>{const m=s.match(/rgba?\(([^)]+)\)/); if(!m) return null; const a=m[1].split(',').map(Number); return {rgb:[a[0],a[1],a[2]],a:a.length>3?a[3]:1};};
  const bgOf=el=>{ let e=el; while(e){ const cs2=getComputedStyle(e); const img=cs2.backgroundImage;
      if(img&&img!=='none'){ const m2=img.match(/rgba?\(([^)]+)\)/); if(m2){ const a2=m2[1].split(',').map(Number); if(a2.length<4||a2[3]>0.5) return [a2[0],a2[1],a2[2]]; } }
      const c=parse(cs2.backgroundColor); if(c&&c.a>0.5) return c.rgb; e=e.parentElement; } return [255,255,255]; };
  const out=[];
  document.querySelectorAll('.card *, .chip, .tag, .small, .muted, p, h1, h2, h3, li, span').forEach(el=>{
    if(!el.textContent||!el.textContent.trim()) return;
    const r0=el.getBoundingClientRect(); if(!r0.width||!r0.height) return;
    const cs=getComputedStyle(el); if(cs.visibility==='hidden'||cs.display==='none') return;
    const fg=parse(cs.color); if(!fg) return;
    const bg=bgOf(el); const L1=lum(fg.rgb), L2=lum(bg);
    const ratio=(Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);
    const fs2=parseFloat(cs.fontSize)||14, bold=(parseInt(cs.fontWeight,10)>=700);
    const need=((fs2>=24)||(bold&&fs2>=18.66))?3:4.5;
    if(ratio<need) out.push({cls:String(el.className||el.tagName).slice(0,24), ratio:Math.round(ratio*100)/100, need:need});
  });
  return out;
});
check(contrast.length===0, `no text on a card or chip is below its contrast threshold (${contrast.length} below${contrast.length?': '+JSON.stringify(contrast.slice(0,4)):''})`);
check(await p.evaluate(()=>window.__net===0), 'no network call was made');
const src=fs.readFileSync(path.join(ROOT,PAGE),'utf8');
check(!/\beval\s*\(/.test(src), 'the source contains no eval(');
check(!/new\s+Function\s*\(/.test(src), 'the source contains no new Function(');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
