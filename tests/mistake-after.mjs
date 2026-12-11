import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.env.ML_ROOT||new URL('..',import.meta.url).pathname;
const TMP=new URL('./.tmp',import.meta.url).pathname;
fs.mkdirSync(TMP,{recursive:true});
const results=[]; const errs=[];
const ok=(n,p,d)=>{results.push({name:n,pass:p,detail:d});console.log(`${p?'PASS':'FAIL'}  ${n}${d?' :: '+d:''}`)};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

const html=fs.readFileSync(path.join(ROOT,'candidate.html'),'utf8');
const start=html.indexOf('const PACKS = [')+'const PACKS = '.length;
let depth=0,end=start;
for(let i=start;i<html.length;i++){if(html[i]==='[')depth++;else if(html[i]===']'){depth--;if(!depth){end=i+1;break}}}
const PACKS=JSON.parse(html.slice(start,end));
const ANSWER={},STEM={},PACKOF={};
const norm=t=>String(t).replace(/\s+/g,' ').trim();
for(const p of PACKS) p.questions.forEach((q,i)=>{ANSWER[p.id+'-'+i]=q[2];STEM[norm(q[0])]=p.id+'-'+i;PACKOF[p.id+'-'+i]=p.id});

const {srv,port}=await serve(ROOT);
const browser=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'ml2-')),args:['--no-sandbox','--disable-dev-shm-usage']});
const page=await browser.newPage();
page.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text().slice(0,180))});
page.on('pageerror',e=>errs.push('pageerror: '+e.message.slice(0,180)));
page.on('dialog',async d=>{try{await d.accept()}catch(e){}});
const url=`http://127.0.0.1:${port}/candidate.html`;
const STORE='aaroh-integrated-coach-reader-private-v1';
const txt=s=>page.evaluate(x=>document.querySelector(x)?.innerText??null,s);
const store=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'{}'),STORE);
async function click(s,what){const el=await page.$(s);if(!el)throw new Error('required control missing: '+(what||s));await el.evaluate(e=>{e.scrollIntoView({block:'center'});e.click()});await sleep(320);return el}
async function currentId(){const stem=await page.evaluate(()=>document.querySelector('.quiz-q')?.innerText||'');return STEM[norm(stem)]||null}
async function answer(correct){
  const id=await currentId(); if(!id)throw new Error('no quiz question on screen');
  const opts=await page.$$('[data-act="option"]');
  const idx=correct?ANSWER[id]:(ANSWER[id]+1)%opts.length;
  await opts[idx].evaluate(e=>e.click()); await sleep(120);
  await click('[data-act="quiz-check"]','check'); await sleep(320);
  return id;
}
async function next(){const n=await page.$('[data-act="quiz-next"]');if(n){await n.evaluate(e=>e.click());await sleep(300)}}
async function reflect(id,cat,text){
  await page.evaluate(()=>{location.hash='mistakes'}); await sleep(600);
  await click(`[data-act="mistake-reflect"][data-id="${id}"]`,'reflect '+id);
  await page.select('#reflection-tag',cat);
  await page.evaluate(v=>{document.querySelector('#reflection-text').value=v},text);
  await page.evaluate(()=>document.querySelector('[data-form="reflection"] button[type=submit]').click());
  await sleep(600);
}
async function retry(id,correct){
  await page.evaluate(()=>{location.hash='mistakes'}); await sleep(600);
  await click(`[data-act="mistake-retry"][data-id="${id}"]`,'retry '+id);
  await sleep(600);
  await answer(correct);
  await next();
  await sleep(300);
}

await page.setViewport({width:390,height:900});
await page.goto(url,{waitUntil:'domcontentloaded'}); await sleep(1300);

/* ---------- a real round, deliberately wrong ---------- */
await page.evaluate(()=>{location.hash='practice'}); await sleep(800);
await click('[data-act="start-mixed"]','start mixed round');
await sleep(700);
let asked=0;
for(let i=0;i<14;i++){
  if(!(await page.$('[data-act="option"]')))break;
  await answer(false); asked++;
  if(!(await page.$('[data-act="quiz-next"]')))break;
  await next();
}
const s1=await store();
const attempts=s1.attempts||{};
const wrongIds=Object.keys(attempts).filter(id=>attempts[id].correct<attempts[id].total);
ok('a real practice round recorded attempts',Object.keys(attempts).length>0,`answered ${asked}, stored ${Object.keys(attempts).length}`);
ok('wrong answers are recorded as wrong',wrongIds.length>=3,`wrong=${wrongIds.length}`);

/* ---------- the mistake book, unchanged behaviour ---------- */
await page.evaluate(()=>{location.hash='mistakes'}); await sleep(700);
const bookTxt=await txt('#content');
ok('the book lists one entry per missed question',(await page.evaluate(()=>document.querySelectorAll('.mistake-entry').length))===wrongIds.length,`entries=${wrongIds.length}`);
ok('entries keep counts, worked solution, retry and concept link',/incorrect \/ \d+ attempts/.test(bookTxt||'')&&/Review the worked solution/.test(bookTxt||'')&&/Retry this question/.test(bookTxt||'')&&/Read the concept/.test(bookTxt||''),'all present');

/* ---------- NEW: repeated-error indicator ---------- */
const firstBadge=await page.evaluate(()=>{const b=document.querySelector('[data-ml-repeat]');return b?{kind:b.dataset.mlRepeat,text:b.innerText}:null});
ok('every entry carries a repeated-error indicator',!!firstBadge,firstBadge?`${firstBadge.kind}: "${firstBadge.text}"`:'missing');

const [q1,q2,q3,q4]=wrongIds;
await retry(q1,true);          // one correct retry  -> "First miss"
await retry(q2,false);         // missed twice       -> "Missed twice"
await retry(q3,false); await retry(q3,false);   // three misses -> "Missed 3 times"
await retry(q4,true); await retry(q4,false);    // correct then wrong -> "Missed again…"
await page.evaluate(()=>{location.hash='mistakes'}); await sleep(700);
const badges=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('.mistake-entry')].map(e=>{const h=e.querySelector('h3')?.innerText||'';const b=e.querySelector('[data-ml-repeat]');return [h.slice(0,28),b?{kind:b.dataset.mlRepeat,text:b.innerText}:null]})));
const kindOf=id=>{const q=STEM&&null;return null};
const store2=await store();
const badgeFor=id=>{const stem=Object.keys(STEM).find(s=>STEM[s]===id);return badges[stem.slice(0,28)]||null};
ok('a single miss reads "First miss"',badgeFor(q1)?.kind==='first',JSON.stringify(badgeFor(q1)));
ok('two misses read "Missed twice"',badgeFor(q2)?.kind==='twice',JSON.stringify(badgeFor(q2)));
ok('three misses read "Missed 3 times"',badgeFor(q3)?.kind==='many',JSON.stringify(badgeFor(q3)));
ok('a miss after a correct retry is named explicitly',badgeFor(q4)?.kind==='again',JSON.stringify(badgeFor(q4)));

/* ---------- NEW: category labels and the gap summary ---------- */
await reflect(q1,'Units','I ignored the prefix.');
await reflect(q2,'Sign / direction','I dropped the minus sign.');
await reflect(q3,'Units','Same prefix slip again.');
await page.evaluate(()=>{location.hash='mistakes'}); await sleep(700);
const summary=await page.evaluate(()=>{const s=document.querySelector('[data-ml-summary]');if(!s)return null;return {text:s.innerText,rows:[...s.querySelectorAll('[data-ml-cat-row]')].map(r=>({cat:r.dataset.mlCatRow,text:r.innerText.replace(/\n/g,' · ')}))}});
ok('the gap summary exists above the entries',!!summary,summary?summary.text.split('\n')[0]:'missing');
ok('it counts questions per chosen mistake type',summary&&/Units/.test(JSON.stringify(summary.rows))&&/2 questions/.test(JSON.stringify(summary.rows)),JSON.stringify(summary?.rows||[]).slice(0,180));
ok('it states that the counts are the learner\'s own labels, not a diagnosis',/not a diagnosis or a mastery score/.test(summary?.text||''),(summary?.text||'').split('\n').find(l=>/diagnosis/.test(l))||'');
ok('it names the questions with no type chosen yet',/No mistake type chosen yet/.test(summary?.text||''),(summary?.text||'').split('\n').find(l=>/chosen yet/.test(l))||'');

/* ---------- NEW: category retry ---------- */
const beforeCat=(await store()).attempts;
await click('[data-act="mistake-retry-cat"][data-cat="Units"]','retry the Units group');
await sleep(700);
const catQuiz=await page.evaluate(()=>({hash:location.hash,top:document.querySelector('.quiz-top')?.innerText||'',opts:document.querySelectorAll('[data-act="option"]').length}));
ok('category retry starts a quiz with that group',/^#practice\/session/.test(catQuiz.hash)&&catQuiz.opts===4&&/RETRY: UNITS/i.test(catQuiz.top),`hash=${catQuiz.hash} title="${catQuiz.top.replace(/\n/g,' ')}"`);
const catFirst=await currentId();
ok('the category quiz starts on a question of that category',[q1,q3].includes(catFirst),`first=${catFirst} expected one of ${[q1,q3].join(',')}`);
const total1=(await store()).attempts;
await answer(true);
const total2=(await store()).attempts;
ok('answering inside the category retry records a new attempt',total2[catFirst].total===total1[catFirst].total+1,`total ${total1[catFirst].total} -> ${total2[catFirst].total}`);

/* ---------- existing behaviours still hold ---------- */
await page.evaluate(()=>{location.hash='mistakes'}); await sleep(600);
await click('.mistake-entry a.quiet-link','concept link');
await sleep(600);
ok('the concept link still opens the pack notes',/^#learn\//.test(await page.evaluate(()=>location.hash)),await page.evaluate(()=>location.hash));
await page.evaluate(()=>{location.hash='mistake-review'}); await sleep(600);
ok('the separate review list still renders',/Mistake review/.test(await txt('#content')||''),(await txt('#content')||'').split('\n').slice(0,2).join(' / '));

/* ---------- widths ---------- */
for(const w of [320,390,1280]){
  await page.setViewport({width:w,height:900}); await sleep(300);
  await page.evaluate(()=>{location.hash='mistakes'}); await sleep(500);
  const of=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  ok(`no horizontal overflow on the mistake book at ${w}`,of<=0,`overflow=${of}px`);
}
await page.setViewport({width:390,height:900}); await sleep(300);
await page.evaluate(()=>{location.hash='mistakes'}); await sleep(500);
await page.evaluate(()=>{const s=document.querySelector('[data-ml-summary]');s?.scrollIntoView({block:'start'})}); await sleep(300);
await page.screenshot({path:TMP+'/mistakes-390.png'});
await page.evaluate(()=>{const s=document.querySelector('[data-ml-summary]');s?.scrollIntoView({block:'start'})}); await sleep(200);
await page.setViewport({width:1280,height:1000}); await sleep(400);
await page.evaluate(()=>{location.hash='mistakes'}); await sleep(600);
await page.screenshot({path:TMP+'/mistakes-1280.png'});
await page.setViewport({width:390,height:900}); await sleep(300);
await page.evaluate(()=>{document.documentElement.style.fontSize='200%'}); await sleep(400);
await page.evaluate(()=>{location.hash='mistakes'}); await sleep(600);
const of200=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
ok('no horizontal overflow at 390 with 200% root text',of200<=0,`overflow=${of200}px`);
await page.screenshot({path:TMP+'/mistakes-390-200pct.png'});
await page.evaluate(()=>{document.documentElement.style.fontSize=''});

console.log('\nerrors:',errs.length?errs.slice(0,6).join('\n'):'(none)');
const fails=results.filter(r=>!r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length-fails.length}  FAIL ${fails.length}`);
fs.writeFileSync(TMP+'/results-mistake-after.json',JSON.stringify({results,errs},null,2));
await browser.close(); srv.close(); process.exit(fails.length?1:0);
