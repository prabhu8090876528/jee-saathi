/* Batch 713 — Notes tabs: Formulas, Derivations, Reactions. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'n713-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
if(process.env.FAKE_NOW){const __t=process.env.FAKE_NOW;await p.evaluateOnNewDocument((iso)=>{
  const fixed=new Date(iso).getTime();
  const RealDate=Date;
  class FakeDate extends RealDate{ constructor(...a){ if(a.length===0) super(fixed); else super(...a); }
    static now(){ return fixed; } }
  window.Date=FakeDate;
},__t);}
await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}
  window.__printed=0; window.print=function(){ window.__printed++; };});
const URL=`http://127.0.0.1:${port}/${PAGE}`;
const open=async(tab)=>{await p.goto(`${URL}#notebook`,{waitUntil:'domcontentloaded'});
  await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
  await new Promise(r=>setTimeout(r,3400));
  if(tab){await p.evaluate((t)=>{const x=document.querySelector('[data-notes-tab="'+t+'"]'); if(x)x.click();},tab); await new Promise(r=>setTimeout(r,900));}};
await open();
check(await p.evaluate(()=>document.querySelectorAll('[data-notes-tab]').length>=4), 'the tab row has at least the four batch-713 tabs');
check(await p.evaluate(()=>{const t=[...document.querySelectorAll('[data-notes-tab]')].map(x=>x.textContent.trim());return t.slice(0,4).join('|')==='Notes|Formulas|Derivations|Reactions'}), 'the first four tabs read Notes / Formulas / Derivations / Reactions');
check(await p.evaluate(()=>/YOUR OWN WORDS/.test(document.body.innerText)), 'the Notes tab is unchanged');
// FORMULAS
const addFormulaNote=async(title,body,pack)=>p.evaluate((a)=>{
  state.notes=(state.notes||[]).concat([{id:'n'+Math.random().toString(36).slice(2,8),title:a.title,body:a.body,pack:a.pack,updated:new Date().toISOString(),type:'',topic:'',kind:'formula'}]);
  save(); renderContent();},{title,body,pack});
await addFormulaNote('v = u + at','velocity relation','motion');
await addFormulaNote('s = ut + ½at²','displacement','motion');
await addFormulaNote('v² = u² + 2as','third equation','motion');
await addFormulaNote('PV = nRT','gas law','mole');
await p.evaluate(()=>{state.notes=state.notes.concat([{id:'plain1',title:'A plain note',body:'not a formula',pack:'motion',updated:new Date().toISOString(),type:'',topic:'',kind:'note'},
  {id:'old1',title:'An old note',body:'no kind field',pack:'motion',updated:new Date().toISOString(),type:'',topic:''}]); save(); renderContent();});
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>{const x=document.querySelector('[data-notes-tab="formulas"]'); if(x)x.click();});
await new Promise(r=>setTimeout(r,1000));
const sheet=await p.evaluate(()=>({text:(document.querySelector('[data-formula-sheet]')||{innerText:''}).innerText.replace(/\n/g,' | '),
  groups:[...document.querySelectorAll('[data-formula-group]')].length,
  notes:[...document.querySelectorAll('[data-formula-note]')].length}));
check(sheet.groups===2, `the sheet groups by chapter (${sheet.groups})`);
check(/From your notes: 3 formula notes/.test(sheet.text), `the motion group counts 3 formula notes — ${sheet.text.slice(0,160)}`);
check(/From your notes: 1 formula note(?!s)/.test(sheet.text), 'the mole group uses the singular');
check(!/A plain note/.test(sheet.text) && !/An old note/.test(sheet.text), 'plain notes and old notes without kind are NOT in the sheet');
check(sheet.notes===4, `four formula lines are listed (${sheet.notes})`);
await p.evaluate(()=>{document.querySelector('[data-formula-print]').click();});
await new Promise(r=>setTimeout(r,300));
check(await p.evaluate(()=>window.__printed===1), 'Print sheet calls window.print');
check(await p.evaluate(()=>{const st=document.getElementById('print713');return !!st && /data-formula-sheet/.test(st.textContent)}), 'the print stylesheet exists and targets the sheet');
// DERIVATIONS
await open('derivations');
check(await p.evaluate(()=>/No derivations yet\./.test(document.body.innerText)), 'the derivations empty state is shown');
const saveDeriv=async(title,steps)=>p.evaluate((a)=>{
  const f=document.querySelector('[data-deriv-form]');
  f.querySelector('[name=title]').value=a.title; f.querySelector('[name=steps]').value=a.steps;
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));},{title,steps});
await saveDeriv('Projectile range','Step one\nStep two\nStep three');
await new Promise(r=>setTimeout(r,1000));
check(await p.evaluate(()=>document.querySelectorAll('[data-deriv-row]').length===1), 'the derivation is saved');
await p.evaluate(()=>{document.querySelector('[data-deriv-open]').click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>/Step 1 of 3 shown/.test(document.body.innerText)), 'the viewer starts at "Step 1 of 3 shown"');
await p.evaluate(()=>{document.querySelector('[data-deriv-next]').click();});
await new Promise(r=>setTimeout(r,500));
await p.evaluate(()=>{document.querySelector('[data-deriv-next]').click();});
await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>/Step 3 of 3 shown/.test(document.body.innerText)), 'two Next taps reach "Step 3 of 3 shown"');
await p.evaluate(()=>{document.querySelector('[data-deriv-all]').click();});
await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>document.querySelectorAll('[data-deriv-view] li').length===3), 'Show all lists three steps');
await p.evaluate(()=>{document.querySelector('[data-deriv-hide]').click();});
await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>/Step 1 of 3 shown/.test(document.body.innerText)), 'Hide all returns to step 1');
// edit
await p.evaluate(()=>{document.querySelector('[data-deriv-edit]').click();});
await new Promise(r=>setTimeout(r,600));
await p.evaluate(()=>{const f=document.querySelector('[data-deriv-form]');
  const ta=f.querySelector('[name=steps]'); ta.value='Changed one\nStep two\nStep three';
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>state.derivations[0].steps[0]==='Changed one'), 'Edit changes a step');
// limits
await saveDeriv('Too many','1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11\n12\n13\n14\n15\n16\n17\n18\n19\n20\n21\n22\n23\n24\n25\n26\n27\n28\n29\n30\n31');
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>/30 steps/.test(document.body.innerText)), '31 steps are rejected');
await saveDeriv('No steps','   \n  ');
await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>/at least one step/.test(document.body.innerText)), 'zero steps are rejected');
await p.evaluate(()=>{state.derivations=[]; for(let i=0;i<100;i++) state.derivations.push({id:'d'+i,title:'D'+i,chapterId:'',steps:['x'],made:today()}); save(); renderContent();});
await new Promise(r=>setTimeout(r,900));
await saveDeriv('One more','x');
await new Promise(r=>setTimeout(r,800));
check(await p.evaluate(()=>state.derivations.length===100), 'the 101st derivation is refused');
check(await p.evaluate(()=>/holds 100 derivations/.test(document.body.innerText)), 'with a plain message');
// two-tap delete
await p.evaluate(()=>{document.querySelector('[data-deriv-del]').click();});
await new Promise(r=>setTimeout(r,400));
check(await p.evaluate(()=>/Confirm delete/.test(document.querySelector('[data-deriv-del]').textContent)), 'the first delete tap asks for confirmation');
await p.evaluate(()=>{document.querySelector('[data-deriv-del]').click();});
await new Promise(r=>setTimeout(r,800));
check(await p.evaluate(()=>state.derivations.length===99), 'the second tap deletes');
// REACTIONS
await open('reactions');
check(await p.evaluate(()=>/No reactions yet\./.test(document.body.innerText)), 'the reactions empty state is shown');
const addReaction=async(o)=>p.evaluate((a)=>{
  const f=document.querySelector('[data-reaction-form]');
  ['name','from','to','reagent','note'].forEach(k=>{f.querySelector('[name='+k+']').value=a[k]||'';});
  f.querySelector('[name=chapterId]').value=a.chapterId||'';
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));},o);
await addReaction({name:'Aldehyde to alcohol',from:'RCHO',to:'RCH2OH',reagent:'NaBH4',note:'check selectivity',chapterId:'mole'});
await new Promise(r=>setTimeout(r,800));
await addReaction({name:'Alkene to alkane',from:'C=C',to:'CH-CH',reagent:'H2/Pd',note:'',chapterId:'mole'});
await new Promise(r=>setTimeout(r,900));
const rx=await p.evaluate(()=>[...document.querySelectorAll('[data-reaction]')].map(x=>x.innerText.replace(/\n/g,' | ')));
check(rx.length===2, `two reactions are listed (${rx.length})`);
check(/Aldehyde to alcohol/.test(rx[0]) && /RCHO to RCH2OH/.test(rx[0]) && /Reagent: NaBH4/.test(rx[0]) && /Your note: check selectivity/.test(rx[0]), `the card text is exact — ${rx[0]}`);
await p.evaluate(()=>{document.querySelector('[data-reaction-edit]').click();});
await new Promise(r=>setTimeout(r,600));
await p.evaluate(()=>{const f=document.querySelector('[data-reaction-form]'); f.querySelector('[name=name]').value='Aldehyde to alcohol (edited)';
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>state.reactions.some(r=>r.name==='Aldehyde to alcohol (edited)')), 'Edit changes the reaction');
await p.evaluate(()=>{state.reactions=[]; for(let i=0;i<200;i++) state.reactions.push({id:'r'+i,name:'R'+i,from:'',to:'',reagent:'',note:'',chapterId:''}); save(); renderContent();});
await new Promise(r=>setTimeout(r,900));
await addReaction({name:'One more',from:'',to:'',reagent:'',note:'',chapterId:''});
await new Promise(r=>setTimeout(r,800));
check(await p.evaluate(()=>state.reactions.length===200), 'the 201st reaction is refused');
// HTML is shown as text
await p.evaluate(()=>{state.reactions=[{id:'x1',name:'<b>bold</b>',from:'<i>a</i>',to:'b',reagent:'c',note:'<script>alert(1)</script>',chapterId:''}];
  state.derivations=[{id:'x2',title:'<img src=x>',chapterId:'',steps:['<b>step</b>'],made:today()}];
  save(); renderContent();});
await new Promise(r=>setTimeout(r,300));
await p.evaluate(()=>{const x=document.querySelector('[data-notes-tab="reactions"]'); if(x)x.click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>{const c=document.querySelector('[data-reaction]');return !!c && c.innerHTML.indexOf('<b>bold</b>')<0 && c.textContent.indexOf('<b>bold</b>')>=0}), 'HTML in a name is shown as text');
check(await p.evaluate(()=>!document.querySelector('[data-reaction] script')), 'a script tag in a note is not executed');
// reload + backups
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3600));
check(await p.evaluate(()=>Array.isArray(state.reactions)&&Array.isArray(state.derivations)), 'the new keys survive a reload');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.derivations;delete o.reactions;const v=validate(o);
  return Array.isArray(v.derivations)&&v.derivations.length===0&&Array.isArray(v.reactions)&&v.reactions.length===0}), 'an old backup without the new keys loads both as []');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));const v=validate(o);return v.reactions.length>0&&v.derivations.length>0}), 'a backup with the new keys round-trips');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.notes=o.notes.map(n=>{const x=Object.assign({},n);delete x.kind;return x});const v=validate(o);return v.notes.every(n=>n.kind==='note')}), 'an old note without kind counts as a note');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
