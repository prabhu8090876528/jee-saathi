/* Batch 715 — Concept map and Mind map tabs. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'m715-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
const tabs=await p.evaluate(()=>[...document.querySelectorAll('[data-notes-tab]')].map(x=>({t:x.getAttribute('data-notes-tab'),h:Math.round(x.getBoundingClientRect().height)})));
check(tabs.map(t=>t.t).join(',')==='notes,formulas,derivations,reactions,ncert,definitions,diagram,conceptmap,mindmap,comparison,commonmistakes,handwritten,pdf', `the thirteen Notes tabs are present, in order (${tabs.map(t=>t.t).join(',')})`);
check(tabs.every(t=>t.h>=44), `every tab is at least 44 px (${tabs.map(t=>t.h).join(',')})`);
// CONCEPT MAP
await open('conceptmap');
check(await p.evaluate(()=>/No concept maps yet\./.test(document.body.innerText)), 'the concept-map empty state is shown');
await p.evaluate(()=>{const f=document.querySelector('[data-cm-form]'); f.querySelector('[name=title]').value='Motion basics';
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>state.conceptMaps.length===1), 'a concept map is created');
await p.evaluate(()=>{document.querySelector('[data-cm-open]').click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>/No boxes yet\./.test(document.body.innerText)), 'the open map shows "No boxes yet."');
const addBox=async(label)=>p.evaluate((l)=>{const f=document.querySelector('[data-cm-box-form]');
  f.querySelector('[name=label]').value=l; f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));},label);
await addBox('Motion'); await new Promise(r=>setTimeout(r,600));
await addBox('Speed'); await new Promise(r=>setTimeout(r,600));
await addBox('Velocity'); await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>document.querySelectorAll('[data-cm-box]').length===3), 'three boxes are listed');
const link=async(from,to)=>p.evaluate((a)=>{
  const m=state.conceptMaps[0]; const f=document.querySelector('[data-cm-link-form]');
  const sel=[...f.querySelectorAll('select')];
  const idOf=(lab)=>{const bx=m.boxes.filter(b=>b.label===lab)[0]; return bx?bx.id:'';};
  sel[0].value=idOf(a.from); sel[1].value=idOf(a.to);
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));},{from,to});
await link('Motion','Speed'); await new Promise(r=>setTimeout(r,700));
await link('Motion','Velocity'); await new Promise(r=>setTimeout(r,800));
check(await p.evaluate(()=>state.conceptMaps[0].links.length===2), 'two links are saved');
const outline=await p.evaluate(()=>{const c=document.querySelector('[data-cm-outline]');return c?c.innerText.replace(/\n/g,' | '):''});
check(/Motion/.test(outline) && /Speed/.test(outline) && /Velocity/.test(outline), `the outline lists the boxes — ${outline.slice(0,80)}`);
check(await p.evaluate(()=>document.querySelectorAll('[data-cm-arrow]').length===2), 'the outline draws one ↓ per child');
check(await p.evaluate(()=>{const nodes=[...document.querySelectorAll('[data-cm-node]')]; const root=nodes[0], kids=nodes.slice(1);
  return parseInt(kids[0].style.marginLeft) > parseInt(root.style.marginLeft)}), 'the children are indented under the root');
// refusals
await link('Speed','Speed'); await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>/cannot link to itself/.test(document.body.innerText)), 'a self link is refused');
await link('Motion','Speed'); await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>/already exists/.test(document.body.innerText)), 'a duplicate link is refused');
await p.evaluate(()=>{const m=state.conceptMaps[0]; const a=m.boxes[0].id;
  commit(s=>{ s.conceptMaps[0].links=[]; for(let i=0;i<60;i++) s.conceptMaps[0].links.push({from:a,to:m.boxes[1].id}); });
  renderContent();});
await new Promise(r=>setTimeout(r,900));
await link('Motion','Velocity'); await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>/holds 60 links/.test(document.body.innerText)), 'the 61st link is refused');
// loop does not hang
// remove a link, delete a box removes its links
await p.evaluate(()=>{commit(s=>{ s.conceptMaps=[{id:'cm-del',title:'Del',chapterId:'',
  boxes:[{id:'A',label:'A'},{id:'B',label:'B'}],links:[{from:'A',to:'B'}]}]; }); window.__cmOpen='cm-del'; renderContent();});
await new Promise(r=>setTimeout(r,800));
await p.evaluate(()=>{document.querySelector('[data-cm-link-del]').click();});
await new Promise(r=>setTimeout(r,800));
check(await p.evaluate(()=>state.conceptMaps[0].links.length===0), 'removing a link works');
await p.evaluate(()=>{document.querySelector('[data-cm-box-del]').click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>state.conceptMaps[0].boxes.length===1 && state.conceptMaps[0].links.length===0), 'deleting a box removes its links');
await p.evaluate(()=>{commit(s=>{ s.conceptMaps=[{id:'cm-loop',title:'Loop',chapterId:'',
  boxes:[{id:'A',label:'A'},{id:'B',label:'B'},{id:'C',label:'C'}],
  links:[{from:'A',to:'B'},{from:'B',to:'A'},{from:'A',to:'C'}]}]; }); window.__cmOpen='cm-loop'; renderContent();});
await new Promise(r=>setTimeout(r,1200));
check(await p.evaluate(()=>/already shown above/.test(document.body.innerText)), 'a loop prints "(already shown above)" instead of hanging');
// restore a simple map for the reload and export checks
await p.evaluate(()=>{commit(s=>{ s.conceptMaps=[{id:'cm1',title:'Motion basics',chapterId:'',boxes:[{id:'b1',label:'Speed'},{id:'b2',label:'Velocity'}],links:[{from:'b1',to:'b2'}]}]; });
  window.__cmOpen=null; renderContent();});
await new Promise(r=>setTimeout(r,800));
// reload + export/import
await p.reload({waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>typeof state!=='undefined',{timeout:20000});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>state.conceptMaps.length===1 && state.conceptMaps[0].boxes.length===2), 'the concept map survives a reload');
const backup=await p.evaluate(()=>JSON.stringify({app:'jee-saathi',version:4,state:JSON.parse(JSON.stringify(state)),hubTools:{}}));
check(await p.evaluate((raw)=>{const o=JSON.parse(raw);const v=validate(o.state);return v.conceptMaps.length===1&&v.conceptMaps[0].boxes.length===2},backup), 'export → validate round-trips the concept map');
// MIND MAP
await open('mindmap');
check(await p.evaluate(()=>/No mind maps yet\./.test(document.body.innerText)), 'the mind-map empty state is shown');
await p.evaluate(()=>{const f=document.querySelector('[data-mm-form]');
  f.querySelector('[name=title]').value='Thermo'; f.querySelector('[name=centre]').value='Thermodynamics';
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>state.mindMaps.length===1), 'a mind map is created');
await p.evaluate(()=>{document.querySelector('[data-mm-open]').click();});
await new Promise(r=>setTimeout(r,900));
const addBranch=async(label)=>p.evaluate((l)=>{const f=document.querySelector('[data-mm-branch-form]');
  const i=f.querySelector('[name=label]'); i.removeAttribute('data-mm-parent'); i.value=l;
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));},label);
await addBranch('Laws'); await new Promise(r=>setTimeout(r,700));
await addBranch('Processes'); await new Promise(r=>setTimeout(r,800));
check(await p.evaluate(()=>state.mindMaps[0].branches.length===2), 'two branches are added');
// sub-branch under Processes
const pid=await p.evaluate(()=>state.mindMaps[0].branches.filter(b=>b.label==='Processes')[0].id);
await p.evaluate((id)=>{const f=document.querySelector('[data-mm-branch-form]');
  const i=f.querySelector('[name=label]'); i.setAttribute('data-mm-parent',id); i.value='Isothermal';
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));},pid);
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>state.mindMaps[0].branches.length===3), 'a sub-branch is added');
const tree=await p.evaluate(()=>{const c=document.querySelector('[data-mm-tree]');return c?c.innerText.replace(/\n/g,' | '):''});
check(/Laws/.test(tree)&&/Processes/.test(tree)&&/Isothermal/.test(tree), `the tree lists centre children — ${tree.slice(0,90)}`);
check(await p.evaluate(()=>{const ps=[...document.querySelectorAll('[data-mm-branch]')].filter(x=>/Processes/.test(x.textContent))[0];
  const is=[...document.querySelectorAll('[data-mm-branch]')].filter(x=>/Isothermal/.test(x.textContent))[0];
  return parseInt(is.style.marginLeft) > parseInt(ps.style.marginLeft)}), 'the sub-branch is indented under its parent');
// depth 5 refused: build 4 levels then try a 5th
await p.evaluate(()=>{const m=state.mindMaps[0];
  let parent=''; const labels=['A','B','C','D'];
  labels.forEach((l,i)=>{ const id='deep'+i; m.branches.push({id:id,parentId:parent,label:l}); parent=id; });
  save(); renderContent();});
await new Promise(r=>setTimeout(r,900));
const deepest=await p.evaluate(()=>state.mindMaps[0].branches.filter(b=>/^deep/.test(b.id)).slice(-1)[0].id);
await p.evaluate((id)=>{const f=document.querySelector('[data-mm-branch-form]');
  const i=f.querySelector('[name=label]'); i.setAttribute('data-mm-parent',id); i.value='Too deep';
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));},deepest);
await new Promise(r=>setTimeout(r,800));
check(await p.evaluate(()=>/4 levels deep/.test(document.body.innerText)), 'a branch at depth 5 is refused');
// 61st refused
await p.evaluate(()=>{const m=state.mindMaps[0]; while(m.branches.length<60) m.branches.push({id:'x'+m.branches.length,parentId:'',label:'X'});
  save(); renderContent();});
await new Promise(r=>setTimeout(r,900));
await addBranch('One more'); await new Promise(r=>setTimeout(r,800));
check(await p.evaluate(()=>/Branch limit reached \(60\)\./.test(document.body.innerText)), 'the 61st branch is refused with the exact message');
// delete a branch with a child
await p.evaluate(()=>{const m=state.mindMaps[0]; m.branches=[{id:'p1',parentId:'',label:'Parent'},{id:'c1',parentId:'p1',label:'Child'}]; save(); renderContent();});
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>{document.querySelector('[data-mm-del]').click();});
await new Promise(r=>setTimeout(r,400));
check(await p.evaluate(()=>/Confirm delete \(2\)/.test(document.querySelector('[data-mm-del]').textContent)), 'the confirm text shows the subtree count');
await p.evaluate(()=>{document.querySelector('[data-mm-del]').click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>state.mindMaps[0].branches.length===0), 'deleting a branch removes its subtree');
// reload + export/import
await p.evaluate(()=>{const m=state.mindMaps[0]; m.branches=[{id:'p2',parentId:'',label:'Laws'},{id:'c2',parentId:'p2',label:'Zeroth'}]; save(); renderContent();});
await p.reload({waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>typeof state!=='undefined',{timeout:20000});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>state.mindMaps[0].branches.length===2), 'the mind map survives a reload');
const backup2=await p.evaluate(()=>JSON.stringify({app:'jee-saathi',version:4,state:JSON.parse(JSON.stringify(state)),hubTools:{}}));
check(await p.evaluate((raw)=>{const o=JSON.parse(raw);const v=validate(o.state);return v.mindMaps.length===1&&v.mindMaps[0].branches.length===2},backup2), 'export → validate round-trips the mind map');
// validate rejects bad parent and cycle
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.mindMaps[0].branches=[{id:'z1',parentId:'nope',label:'X'}];try{validate(o);return false}catch(e){return true}}), 'validate rejects a parentId that does not exist');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.mindMaps[0].branches=[{id:'a1',parentId:'a2',label:'A'},{id:'a2',parentId:'a1',label:'B'}];try{validate(o);return false}catch(e){return true}}), 'validate rejects a cycle');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.mindMaps[0].branches=[{id:'d1',parentId:'',label:'1'},{id:'d2',parentId:'d1',label:'2'},{id:'d3',parentId:'d2',label:'3'},{id:'d4',parentId:'d3',label:'4'},{id:'d5',parentId:'d4',label:'5'}];try{validate(o);return false}catch(e){return true}}), 'validate rejects depth over 4');
// escaping + old backup + earlier tabs
await p.evaluate(()=>{state.conceptMaps=[{id:'c1',title:'<b>bold</b>',chapterId:'',boxes:[{id:'b1',label:'<i>x</i>'}],links:[]}]; save(); renderContent();});
await new Promise(r=>setTimeout(r,700));
await p.evaluate(()=>{const x=document.querySelector('[data-notes-tab="conceptmap"]'); if(x)x.click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>{const c=document.querySelector('[data-cm-row]');return c && c.textContent.indexOf('<b>bold</b>')>=0 && !c.querySelector('b')}), 'HTML in a title is shown as text');
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.conceptMaps;delete o.mindMaps;const v=validate(o);
  return Array.isArray(v.conceptMaps)&&v.conceptMaps.length===0&&Array.isArray(v.mindMaps)&&v.mindMaps.length===0}), 'an old backup without the new keys loads them empty');
await open('diagram');
check(await p.evaluate(()=>/Diagram/.test(document.body.innerText)), 'the Diagram tab still works');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
