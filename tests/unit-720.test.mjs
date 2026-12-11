/* Batch 720 — the unit converter (row 314): exact factors, no NaN, round trips. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'u720-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
if(process.env.FAKE_NOW){const __t=process.env.FAKE_NOW;await p.evaluateOnNewDocument((iso)=>{
  const fixed=new Date(iso).getTime();
  const RealDate=Date;
  class FakeDate extends RealDate{ constructor(...a){ if(a.length===0) super(fixed); else super(...a); }
    static now(){ return fixed; } }
  window.Date=FakeDate;
},__t);}
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#ai-hub`,{waitUntil:'domcontentloaded'});
// the hub tools list is painted by a module; wait for the card, and give the split build its own longer window
await p.waitForFunction(()=>!!document.querySelector('[data-h583-tool="unit"]'),{timeout:30000,polling:150});
await p.waitForFunction(()=>!!document.querySelector('[data-unit-body]'),{timeout:30000,polling:150});
check(await p.evaluate(()=>!!document.querySelector('[data-h583-tool="unit"]')), 'the Unit converter card is in the tools list');
const setCat=async(name)=>p.evaluate((n)=>{const c=document.querySelector('[data-unit-cat]');
  const opt=[...c.options].filter(o=>o.textContent===n)[0]; c.value=opt.value; c.dispatchEvent(new Event('change',{bubbles:true}));},name);
const setSel=async(attr,val)=>p.evaluate((a)=>{const el=document.querySelector('['+a+']'); el.value=a==='data-unit-from'?a&&val:val;
  el.value=val; el.dispatchEvent(new Event('change',{bubbles:true}));},attr,val);
const setFrom=async(v)=>p.evaluate((x)=>{const el=document.querySelector('[data-unit-from]'); el.value=x; el.dispatchEvent(new Event('change',{bubbles:true}));},v);
const setTo=async(v)=>p.evaluate((x)=>{const el=document.querySelector('[data-unit-to]'); el.value=x; el.dispatchEvent(new Event('change',{bubbles:true}));},v);
const typeVal=async(v)=>p.evaluate((x)=>{const el=document.querySelector('[data-unit-val]'); el.value=x; el.dispatchEvent(new Event('input',{bubbles:true}));},v);
const result=()=>p.evaluate(()=>(document.querySelector('[data-unit-result]')||{textContent:''}).textContent.trim());
// 1 atm -> Pa
await setCat('Pressure'); await setFrom('atm'); await setTo('Pa'); await typeVal('1');
check((await result()).indexOf('101325')===0, `1 atm = 101325 Pa (${await result()})`);
// 0 C -> K
await setCat('Temperature'); await setFrom('C'); await setTo('K'); await typeVal('0');
check((await result()).indexOf('273.15')===0, `0 C = 273.15 K (${await result()})`);
// 100 C -> F
await setFrom('C'); await setTo('F'); await typeVal('100');
check((await result()).indexOf('212')===0, `100 C = 212 F (${await result()})`);
// 1 eV -> J
await setCat('Energy'); await setFrom('eV'); await setTo('J'); await typeVal('1');
check(/1\.6021766e-19/.test(await result()), `1 eV = 1.602176634e-19 J (${await result()})`);
// swap
await setCat('Pressure'); await setFrom('atm'); await setTo('Pa'); await typeVal('2');
const before=await result();
await p.evaluate(()=>document.querySelector('[data-unit-swap]').click());
const swapped=await p.evaluate(()=>({from:document.querySelector('[data-unit-from]').value,to:document.querySelector('[data-unit-to]').value,res:(document.querySelector('[data-unit-result]')||{textContent:''}).textContent.trim()}));
check(swapped.from==='Pa'&&swapped.to==='atm', `Swap flips the units (${swapped.from} -> ${swapped.to})`);
check(Math.abs(Number(swapped.res.split(' ')[0])-2/101325)<1e-12, `and the result follows: 2 Pa in atm (${swapped.res})`);
// empty and non-number show nothing
await typeVal('');
check((await result())==='', 'an empty value shows nothing');
await typeVal('abc');
check((await result())==='', 'a non-number shows nothing');
check(!/NaN/.test(await p.evaluate(()=>document.body.innerText)), 'no NaN anywhere on the page');
// all-units list
await setCat('Energy'); await setFrom('J'); await setTo('kJ'); await typeVal('1000');
const all=await p.evaluate(()=>[...document.querySelectorAll('[data-unit-row]')].map(x=>x.textContent.trim()));
check(all.length===5, `the all-units list shows every unit (${all.length})`);
check(all.some(x=>/^kJ: 1$/.test(x)), `and the entered value in each (${all.join(' | ')})`);
// round trip every pair in every category, computed in the page
const rt=await p.evaluate(()=>{
  const out=[];
  for(let ci=0; ci<window.UNIT_CATS.length; ci++){
    const cat=window.UNIT_CATS[ci];
    for(const [a] of cat.units){ for(const [b] of cat.units){
      const v=3.5, back=window.__unitAPI.convert(window.__unitAPI.convert(v,cat,a,b),cat,b,a);
      const rel=Math.abs(back-v)/Math.abs(v);
      if(!(rel<1e-9)) out.push(cat.name+':'+a+'->'+b+' rel='+rel);
    } }
  }
  return out;
});
check(rt.length===0, `every unit pair round-trips within 1e-9 relative (${rt.slice(0,3).join('; ')||'all ok'})`);
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
