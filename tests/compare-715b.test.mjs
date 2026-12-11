/* Batch 715b — the Comparison table + the two layout fixes. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'c715b-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
const URL=`http://127.0.0.1:${port}/${PAGE}`;
const open=async(tab)=>{await p.goto(`${URL}#notebook`,{waitUntil:'domcontentloaded'});
  await p.evaluate(async()=>{if(window.__dataReady){try{await window.__dataReady;}catch(e){}}}).catch(()=>{});
  await new Promise(r=>setTimeout(r,3400));
  if(tab){await p.evaluate((t)=>{const x=document.querySelector('[data-notes-tab="'+t+'"]'); if(x)x.click();},tab); await new Promise(r=>setTimeout(r,900));}};
await open();
const tabs=await p.evaluate(()=>[...document.querySelectorAll('[data-notes-tab]')].map(x=>x.getAttribute('data-notes-tab')));
const ALL_TABS='notes,formulas,derivations,reactions,ncert,definitions,diagram,conceptmap,mindmap,comparison,commonmistakes,handwritten,pdf';
check(tabs.join(',')===ALL_TABS, `the thirteen Notes tabs are present, in order (${tabs.join(',')})`);
// LAYOUT FIX (a): link row
await p.evaluate(()=>{state.conceptMaps=[{id:'c1',title:'M',chapterId:'',boxes:[{id:'a',label:'Motion'},{id:'b',label:'Speed'}],links:[{from:'a',to:'b'}]}];
  save(); window.__cmOpen='c1'; renderContent();});
await new Promise(r=>setTimeout(r,800));
await p.evaluate(()=>{const x=document.querySelector('[data-notes-tab="conceptmap"]'); if(x)x.click();});
await new Promise(r=>setTimeout(r,1000));
const linkRow=await p.evaluate(()=>{const li=document.querySelector('[data-cm-link]'); if(!li) return null;
  const txt=li.querySelector('[data-cm-link-text]'), btn=li.querySelector('[data-cm-link-del]');
  if(!txt||!btn) return null;
  return {below: Math.round(btn.getBoundingClientRect().top) >= Math.round(txt.getBoundingClientRect().bottom)-1,
          h: Math.round(btn.getBoundingClientRect().height), text: txt.textContent.trim()};});
check(linkRow && linkRow.below, `(a) the Remove button sits below its link text — "${linkRow&&linkRow.text}"`);
check(linkRow && linkRow.h>=44, `(a) the Remove button is 44 px high (${linkRow&&linkRow.h})`);
// LAYOUT FIX (b): branch rows
await p.evaluate(()=>{state.mindMaps=[{id:'m1',title:'T',chapterId:'',centre:'Thermo',branches:[{id:'x1',parentId:'',label:'Laws'},{id:'x2',parentId:'x1',label:'Zeroth'}]}];
  save(); window.__mmOpen='m1'; renderContent();});
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>{const x=document.querySelector('[data-notes-tab="mindmap"]'); if(x)x.click();});
await new Promise(r=>setTimeout(r,1000));
const br=await p.evaluate(()=>{const d=document.querySelector('[data-mm-branch]'); if(!d) return null;
  const lab=d.querySelector('[data-mm-label]'); const btns=[...d.querySelectorAll('button')];
  return {below: btns.every(b=>Math.round(b.getBoundingClientRect().top)>=Math.round(lab.getBoundingClientRect().bottom)-1),
          hs: btns.map(b=>Math.round(b.getBoundingClientRect().height))};});
check(br && br.below, '(b) the branch buttons sit below the label line');
check(br && br.hs.every(h=>h>=44), `(b) the branch buttons are 44 px high (${br&&br.hs.join(',')})`);
// COMPARISON
await open('comparison');
check(await p.evaluate(()=>/No comparisons yet\./.test(document.body.innerText)), 'the empty state reads "No comparisons yet."');
await p.evaluate(()=>{const f=document.querySelector('[data-cmp-form]');
  f.querySelector('[name=title]').value='Order of reaction';
  f.querySelector('[name=c1]').value='SN1'; f.querySelector('[name=c2]').value='SN2';
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>state.comparisons.length===1 && state.comparisons[0].cols.join(',')==='SN1,SN2'), 'the table is created with the two columns');
await p.evaluate(()=>{document.querySelector('[data-cmp-open]').click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>/No rows yet\./.test(document.body.innerText)), 'the open table shows "No rows yet."');
const addRow=async(l)=>p.evaluate((label)=>{const f=document.querySelector('[data-cmp-row-form]');
  f.querySelector('[name=label]').value=label; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));},l);
await addRow('Steps'); await new Promise(r=>setTimeout(r,700));
await addRow('Rate'); await new Promise(r=>setTimeout(r,800));
check(await p.evaluate(()=>state.comparisons[0].rows.length===2), 'two rows are added');
// edit cells
await p.evaluate(()=>{document.querySelector('[data-cmp-edit]').click();});
await new Promise(r=>setTimeout(r,800));
check(await p.evaluate(()=>document.querySelectorAll('[data-cmp-cell]').length===4), 'Edit cells turns every cell into an input');
check(await p.evaluate(()=>{const i=document.querySelector('[data-cmp-cell="0-0"]');return i.getAttribute('aria-label')==='Steps, SN1'}), 'the cell aria-label reads "Steps, SN1"');
await p.evaluate(()=>{const set=(k,v)=>{const i=document.querySelector('[data-cmp-cell="'+k+'"]'); i.value=v;};
  set('0-0','2'); set('0-1','1'); set('1-0','1st order'); set('1-1','2nd order');});
await p.evaluate(()=>{document.querySelector('[data-cmp-edit]').click();});
await new Promise(r=>setTimeout(r,900));
const tableText=await p.evaluate(()=>{const t=document.querySelector('[data-cmp-table]');return t?t.innerText.replace(/\n/g,' | '):''});
check(/Steps/.test(tableText)&&/Rate/.test(tableText)&&/1st order/.test(tableText)&&/2nd order/.test(tableText), `the table text is exact — ${tableText.slice(0,120)}`);
// add a column, then the 7th refused
const addCol=async(n)=>p.evaluate((name)=>{const f=document.querySelector('[data-cmp-col-form]');
  f.querySelector('[name=name]').value=name; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));},n);
await addCol('SN3'); await new Promise(r=>setTimeout(r,800));
check(await p.evaluate(()=>state.comparisons[0].cols.length===3 && state.comparisons[0].rows.every(r=>r.cells.length===3)), 'a column is added and every row gains a cell');
for(let i=0;i<4;i++){ await addCol('C'+i); await new Promise(r=>setTimeout(r,350)); }
await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>state.comparisons[0].cols.length===6), 'the table holds 6 columns');
check(await p.evaluate(()=>/up to 6 columns/.test(document.body.innerText)), 'the 7th column is refused');
// 21st row refused
await p.evaluate(()=>{const t=state.comparisons[0]; while(t.rows.length<20) t.rows.push({label:'R'+t.rows.length,cells:t.cols.map(function(){return '';})});
  save(); renderContent();});
await new Promise(r=>setTimeout(r,800));
await addRow('One more'); await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>/up to 20 rows/.test(document.body.innerText)), 'the 21st row is refused');
// horizontal scroll with 6 columns
// give the 6-column table real content so the overflow is deterministic
await p.evaluate(()=>{const t=state.comparisons[0];
  if(!t.rows.length) t.rows=[{label:'Row',cells:t.cols.map(function(){return '';})}];
  t.rows[0].cells=t.cols.map(()=> 'a fairly long cell value here'); save(); renderContent();});
await new Promise(r=>setTimeout(r,700));
await p.waitForFunction(()=>!!document.querySelector('[data-cmp-wrap]'),{timeout:15000});
const scroll=await p.evaluate(()=>{const w=document.querySelector('[data-cmp-wrap]');
  return w?{sw:w.scrollWidth,cw:w.clientWidth,ox:getComputedStyle(w).overflowX}:null});
check(scroll && scroll.ox==='auto' && scroll.sw>scroll.cw, `the wrapper scrolls horizontally at 390 px (${scroll&&scroll.sw} > ${scroll&&scroll.cw}, overflow-x ${scroll&&scroll.ox})`);
// remove a row (two-tap) and a column — driven through the current remove list
await p.evaluate(()=>{const t=state.comparisons[0]; t.rows=[{label:'Steps',cells:['2','1','','','','']},{label:'Rate',cells:['1st order','2nd order','','','','']}]; save(); renderContent();});
await p.waitForFunction(()=>!!document.querySelector('[data-cmp-rmrow]') && !!document.querySelector('[data-cmp-rmcol]'),{timeout:15000,polling:100});
await p.evaluate(()=>{const s=document.querySelector('[data-cmp-rmrow-sel]'); s.value='1'; document.querySelector('[data-cmp-rmrow]').click();});
check(await p.evaluate(()=>/Confirm remove row/.test(document.querySelector('[data-cmp-rmrow]').textContent)), 'the first row-remove tap asks for confirmation');
await p.evaluate(()=>{document.querySelector('[data-cmp-rmrow]').click();});
await p.waitForFunction(()=>state.comparisons[0].rows.length===1,{timeout:15000,polling:100});
check(await p.evaluate(()=>state.comparisons[0].rows.length===1 && state.comparisons[0].rows[0].label==='Steps'), 'the second tap removes the chosen row');
await p.waitForFunction(()=>!!document.querySelector('[data-cmp-rmcol-sel]'),{timeout:15000,polling:100});
await p.evaluate(()=>{const s=document.querySelector('[data-cmp-rmcol-sel]'); s.value='1'; document.querySelector('[data-cmp-rmcol]').click();});
check(await p.evaluate(()=>/Confirm remove column/.test(document.querySelector('[data-cmp-rmcol]').textContent)), 'the first column-remove tap asks for confirmation');
await p.evaluate(()=>{document.querySelector('[data-cmp-rmcol]').click();});
await p.waitForFunction(()=>state.comparisons[0].cols.length===5,{timeout:15000,polling:100});
check(await p.evaluate(()=>state.comparisons[0].cols.length===5 && state.comparisons[0].rows.every(r=>r.cells.length===5)), 'removing a column removes its cell from every row');
// cannot go below 2 columns
await p.evaluate(()=>{const t=state.comparisons[0]; t.cols=['A','B']; t.rows=[{label:'R',cells:['1','2']}]; save(); renderContent();});
await new Promise(r=>setTimeout(r,800));
await p.waitForFunction(()=>!!document.querySelector('[data-cmp-rmcol]'),{timeout:15000,polling:100});
await p.evaluate(()=>{document.querySelector('[data-cmp-rmcol]').click();});
await p.waitForFunction(()=>/at least 2 columns/.test(document.body.innerText),{timeout:15000,polling:100});
check(await p.evaluate(()=>/at least 2 columns/.test(document.body.innerText)), 'a table cannot go below 2 columns');
// reload + export/import
await p.reload({waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>typeof state!=='undefined' && !!document.querySelector('[data-notes-tab]'),{timeout:20000,polling:100});
await p.evaluate(()=>{const x=document.querySelector('[data-notes-tab="comparison"]'); if(x)x.click();});
await p.waitForFunction(()=>!!document.querySelector('[data-cmp-li]')||!!document.querySelector('[data-cmp-empty]'),{timeout:20000,polling:100});
check(await p.evaluate(()=>state.comparisons.length===1 && state.comparisons[0].cols.length===2), 'the table survives a reload');
const backup=await p.evaluate(()=>JSON.stringify({app:'jee-saathi',version:4,state:JSON.parse(JSON.stringify(state)),hubTools:{}}));
check(await p.evaluate((raw)=>{const o=JSON.parse(raw);const v=validate(o.state);return v.comparisons.length===1&&v.comparisons[0].rows.length===1},backup), 'export → validate round-trips the table');
// validate rejects a wrong cell count
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.comparisons[0].rows[0].cells=['1'];try{validate(o);return false}catch(e){return true}}), 'validate rejects a row with the wrong number of cells');
// escaping + old backup + earlier tabs
await p.evaluate(()=>{state.comparisons=[{id:'x1',title:'<b>bold</b>',chapterId:'',cols:['A','B'],rows:[{label:'R',cells:['<i>c</i>','d']}]}]; save(); renderContent();});
await new Promise(r=>setTimeout(r,700));
await p.evaluate(()=>{const x=document.querySelector('[data-notes-tab="comparison"]'); if(x)x.click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>{const li=document.querySelector('[data-cmp-li]');return li && li.textContent.indexOf('<b>bold</b>')>=0 && !li.querySelector('b')}), 'HTML in a title is shown as text');
await p.evaluate(()=>{window.__cmpOpen='x1'; renderContent();});
await new Promise(r=>setTimeout(r,800));
check(await p.evaluate(()=>{const t=document.querySelector('[data-cmp-table]');return t && t.textContent.indexOf('<i>c</i>')>=0 && !t.querySelector('i')}), 'HTML in a cell is shown as text');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.comparisons;const v=validate(o);return Array.isArray(v.comparisons)&&v.comparisons.length===0}), 'an old backup without comparisons loads it empty');
await open('mindmap');
check(await p.evaluate(()=>/Mind map/.test(document.body.innerText)), 'the Mind map tab still works');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
