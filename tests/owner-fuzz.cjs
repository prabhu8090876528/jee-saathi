const C=require('../sync-core.js');
const base=()=>({version:4,practiceMeta:{},revision:{},lectures:[],notes:[],cards:[],reflections:{},tasks:[],bookmarks:[],attempts:{},recall:{},edits:{},mistakeReview:{},lastPack:'motion',timer:{remaining:1500,duration:1500,running:false,end:0},focus:{}});
let seed=1;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};const ri=n=>Math.floor(rnd()*n);
const strip=s=>JSON.stringify(C.split(Object.assign({},s,{attempts:{}})));
function run(nd,ops,reorder){const ids=['A','B','C'].slice(0,nd);const D=ids.map(id=>({id,state:base(),meta:C.emptyMeta(id)}));let t=1000;const remote=[];
 const push=d=>{const r=C.push(d.state,d.meta,d.id,++t);d.meta=r.meta;r.records.forEach(x=>{remote.push(x);if(reorder&&rnd()<.2)remote.push(x)})};
 const pull=d=>{let rem=remote.slice();if(reorder)rem.sort(()=>rnd()-.5);const r=C.pull(d.state,d.meta,rem,d.id);d.state=r.state;d.meta=r.meta};
 for(let i=0;i<ops;i++){const d=D[ri(nd)],k=ri(8);const s=d.state;
  if(k==0)s.focus['2026-11-'+(20+ri(3))]=ri(60);
  else if(k==1)s.edits['n'+ri(2)]=[{text:'t'+ri(4),at:'2026-11-2'+ri(9)}];
  else if(k==2)s.tasks.push({id:'t'+ri(5),text:'x'+ri(9),date:'2026-11-29',done:!!ri(2)});
  else if(k==3)s.tasks=s.tasks.filter(()=>rnd()<.6);
  else if(k==4)s.bookmarks=rnd()<.5?['m:'+ri(3)]:s.bookmarks.concat('m:'+ri(4));
  else if(k==5)s.attempts['q'+ri(3)]={total:1+ri(5),correct:ri(2),lastCorrect:true,due:'2026-12-01',interval:1,choice:0};
  else if(k==6)push(d);
  else pull(d);}
 for(let r=0;r<8;r++){D.forEach(push);D.forEach(pull)}
 const j=D.map(d=>strip(d.state));return j.every(x=>x===j[0])?null:j.map(x=>j.indexOf(x));}
for(const [nd,re] of [[2,false],[3,false],[3,true]]){let bad=0;const S=[];for(let r=0;r<300;r++){seed=r+7;let o;try{o=run(nd,40,re)}catch(e){o='ERR '+e.message}if(o){bad++;S.push(r+7)}}console.log(nd+' devices reorder='+re+': diverged '+bad+'/300 seeds',JSON.stringify(S))}
