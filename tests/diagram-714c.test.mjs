/* Batch 714c — the Diagram tab (row 45). Pictures stay on the device. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'dg714-')),args:['--no-sandbox','--disable-dev-shm-usage']});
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
check(tabs.join(',')==='notes,formulas,derivations,reactions,ncert,definitions,diagram,conceptmap,mindmap,comparison,commonmistakes,handwritten,pdf', `the thirteen Notes tabs are present, in order (${tabs.join(',')})`);
await open('diagram');
check(await p.evaluate(()=>/No diagrams yet\./.test(document.body.innerText)), 'the empty state reads "No diagrams yet."');
check(await p.evaluate(()=>/Your own picture from the device, with a caption\./.test(document.body.innerText)), 'the sub line is exact');
const png=await p.evaluate(()=>{const cv=document.createElement('canvas');cv.width=160;cv.height=100;
  const c=cv.getContext('2d');c.fillStyle='#21473b';c.fillRect(0,0,160,100);c.fillStyle='#fff';c.fillRect(20,20,60,30);
  return cv.toDataURL('image/png');});
const setFile=async(type,name,bytes)=>p.evaluate((a)=>{
  const bin=atob(a.b64); const arr=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) arr[i]=bin.charCodeAt(i);
  const f=new File([arr],a.name,{type:a.type});
  const dt=new DataTransfer(); dt.items.add(f);
  const inp=document.querySelector('[data-diagram-file]'); inp.files=dt.files;
  inp.dispatchEvent(new Event('change',{bubbles:true}));},{b64:bytes,type,name});
await setFile('image/png','pic.png',png.split(',')[1]);
await new Promise(r=>setTimeout(r,1600));
const prev=await p.evaluate(()=>{const i=document.querySelector('[data-diagram-preview] img');return i?{alt:i.alt,src:i.src.slice(0,22),len:i.src.length}:null});
check(prev && prev.alt==='Chosen picture', `the preview appears with alt "Chosen picture" (${prev&&prev.alt})`);
check(prev && prev.src==='data:image/jpeg;base64', `the preview is a JPEG data URL (${prev&&prev.src})`);
// caption required
await p.evaluate(()=>{const f=document.querySelector('[data-diagram-form]'); f.querySelector('[name=caption]').value='';
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>/Add a caption\./.test(document.body.innerText)), 'a caption is required with the exact message');
// save
await p.evaluate(()=>{const f=document.querySelector('[data-diagram-form]'); f.querySelector('[name=caption]').value='My picture';
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
await new Promise(r=>setTimeout(r,1200));
const card=await p.evaluate(()=>{const c=document.querySelector('[data-diagram]'); if(!c) return null;
  const i=c.querySelector('img'); return {alt:i.alt,w:i.naturalWidth,cap:c.querySelector('h3').textContent.trim(),src:i.src.slice(0,22)};});
check(card && card.cap==='My picture', `the card shows the caption (${card&&card.cap})`);
check(card && card.alt==='My picture', 'the card image alt equals the caption');
check(card && card.w>0, `the picture really decodes (naturalWidth ${card&&card.w})`);
// reload keeps it
await p.reload({waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,3800));
await p.evaluate(()=>{const x=document.querySelector('[data-notes-tab="diagram"]'); if(x)x.click();});
await new Promise(r=>setTimeout(r,1200));
const after=await p.evaluate(()=>{const c=document.querySelector('[data-diagram]'); if(!c) return null; const i=c.querySelector('img');
  return {cap:c.querySelector('h3').textContent.trim(), w:i.naturalWidth, alt:i.alt};});
check(after && after.cap==='My picture' && after.w>0, `the diagram survives a reload and still decodes (w ${after&&after.w})`);
// edit caption
await p.evaluate(()=>{document.querySelector('[data-diagram-edit]').click();});
await new Promise(r=>setTimeout(r,600));
await p.evaluate(()=>{const f=document.querySelector('[data-diagram-form]'); f.querySelector('[name=caption]').value='Edited caption';
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
await new Promise(r=>setTimeout(r,1000));
check(await p.evaluate(()=>state.diagrams[0].caption==='Edited caption'), 'Edit changes the caption');
// export / import round-trip
const backup=await p.evaluate(()=>{const o={app:'jee-saathi',version:4,exportedAt:new Date().toISOString(),state:JSON.parse(JSON.stringify(state)),hubTools:{}};return JSON.stringify(o);});
check(backup.indexOf('data:image/jpeg;base64')>0, 'the export carries the image data URL');
await p.evaluate(()=>{state.diagrams=[]; save(); renderContent();});
await new Promise(r=>setTimeout(r,700));
check(await p.evaluate(()=>state.diagrams.length===0), 'the list is empty before the import');
const restored=await p.evaluate((raw)=>{const o=JSON.parse(raw);const v=validate(o.state);state.diagrams=v.diagrams;save();renderContent();return state.diagrams.length;},backup);
await new Promise(r=>setTimeout(r,900));
check(restored===1, 'the import brings the diagram back');
await p.evaluate(()=>{const x=document.querySelector('[data-notes-tab="diagram"]'); if(x)x.click();});
await new Promise(r=>setTimeout(r,1000));
check(await p.evaluate(()=>{const i=document.querySelector('[data-diagram] img');return i&&i.naturalWidth>0}), 'the imported picture decodes');
// text file refused
await setFile('text/plain','a.txt',Buffer.from('hello').toString('base64'));
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>/Choose a PNG or JPEG picture\./.test(document.body.innerText)), 'a text file is refused with the exact message');
// oversized path — made deterministic by stubbing the canvas encoder to always return an over-long JPEG string
await p.evaluate(()=>{
  const proto=HTMLCanvasElement.prototype;
  window.__realToDataURL=proto.toDataURL;
  proto.toDataURL=function(type){ if(String(type).indexOf('jpeg')>=0) return 'data:image/jpeg;base64,'+'A'.repeat(400050); return window.__realToDataURL.apply(this,arguments); };
});
await setFile('image/png','pic.png',png.split(',')[1]);
await new Promise(r=>setTimeout(r,1500));
const bigMsg=await p.evaluate(()=>({msg:(document.querySelector('[data-diagram-msg]')||{}).textContent||''}));
check(/Picture is too large\. Choose a smaller one\./.test(bigMsg.msg), `an oversized picture is refused with the exact message (${bigMsg.msg})`);
await p.evaluate(()=>{ HTMLCanvasElement.prototype.toDataURL=window.__realToDataURL; });
// 21st refused
await p.evaluate((img)=>{state.diagrams=[]; for(let i=0;i<20;i++) state.diagrams.push({id:'g'+i,caption:'C'+i,chapterId:'',image:img,made:today()}); save(); renderContent();},'data:image/jpeg;base64,AAAA');
await new Promise(r=>setTimeout(r,1000));
await setFile('image/png','pic.png',png.split(',')[1]);
await new Promise(r=>setTimeout(r,1500));
await p.evaluate(()=>{const f=document.querySelector('[data-diagram-form]'); f.querySelector('[name=caption]').value='One more';
  f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>state.diagrams.length===20), 'the 21st diagram is refused');
check(await p.evaluate(()=>/Diagram limit reached \(20\)\./.test(document.body.innerText)), 'with the exact limit message');
// two-tap delete
await p.evaluate(()=>{document.querySelector('[data-diagram-del]').click();});
await new Promise(r=>setTimeout(r,400));
check(await p.evaluate(()=>/Confirm delete/.test(document.querySelector('[data-diagram-del]').textContent)), 'the first delete tap asks for confirmation');
await p.evaluate(()=>{document.querySelector('[data-diagram-del]').click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>state.diagrams.length===19), 'the second tap deletes');
// HTML caption shown as text
await p.evaluate((img)=>{state.diagrams=[{id:'h1',caption:'<b>bold</b>',chapterId:'',image:img,made:today()}]; save(); renderContent();},'data:image/jpeg;base64,AAAA');
await new Promise(r=>setTimeout(r,800));
await p.evaluate(()=>{const x=document.querySelector('[data-notes-tab="diagram"]'); if(x)x.click();});
await new Promise(r=>setTimeout(r,900));
check(await p.evaluate(()=>{const c=document.querySelector('[data-diagram]');return c && c.textContent.indexOf('<b>bold</b>')>=0 && !c.querySelector('b')}), 'HTML in a caption is shown as text');
// only validated data URLs are used as src
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));o.diagrams[0].image='javascript:alert(1)';try{validate(o);return false}catch(e){return true}}), 'a non data-URL image is refused by validate');
// old backup without the key
check(await p.evaluate(()=>{const o=JSON.parse(JSON.stringify(state));delete o.diagrams;const v=validate(o);return Array.isArray(v.diagrams)&&v.diagrams.length===0}), 'an old backup without diagrams loads it empty');
// earlier tabs still work
await open('formulas');
check(await p.evaluate(()=>/Formula sheet/.test(document.body.innerText)), 'the Formulas tab still works');
await open('definitions');
check(await p.evaluate(()=>!!document.querySelector('[data-def-search]')), 'the Definitions tab still works');
await open('ncert');
check(await p.evaluate(()=>/NCERT lines/.test(document.body.innerText)), 'the NCERT tab still works');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
