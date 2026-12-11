const C=require('../sync-core.js');
const base=()=>({version:4,practiceMeta:{},revision:{},lectures:[],notes:[],cards:[],reflections:{},tasks:[],bookmarks:[],attempts:{},recall:{},edits:{},mistakeReview:{},lastPack:'motion',timer:{remaining:1500,duration:1500,running:false,end:0},focus:{}});
let seed=1;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};const ri=n=>Math.floor(rnd()*n);
const strip=s=>JSON.stringify(C.split(Object.assign({},s,{attempts:{}})));
function run(nd,ops,reorder){const D=['A','B','C'].slice(0,nd).map(id=>({id,state:base(),meta:C.emptyMeta(id),graveyard:[]}));let t=1000,uid=0;const remote=[];
 const push=d=>{const r=C.push(d.state,d.meta,d.id,++t);d.meta=r.meta;r.records.forEach(x=>{remote.push(x);if(reorder&&rnd()<.2)remote.push(x)})};
 const pull=d=>{let rem=remote.slice();if(reorder)rem.sort(()=>rnd()-.5);const r=C.pull(d.state,d.meta,rem,d.id);d.state=r.state;d.meta=r.meta};
 for(let i=0;i<ops;i++){const d=D[ri(nd)],k=ri(10),s=d.state,T=s.tasks;
  if(k==0)T.push({id:'u'+(++uid),text:'x'+ri(9),date:'2026-11-29',done:false});
  else if(k==1&&T.length)T[ri(T.length)].text='e'+ri(9);
  else if(k==2&&T.length)T[ri(T.length)].done=!!ri(2);
  else if(k==3&&T.length){const x=T.splice(ri(T.length),1)[0];d.graveyard.push(x)}
  else if(k==4&&d.graveyard.length){const x=d.graveyard.splice(ri(d.graveyard.length),1)[0];if(!T.some(y=>y.id===x.id))T.push(x)}
  else if(k==5)s.bookmarks=rnd()<.5?s.bookmarks.filter(()=>rnd()<.5):s.bookmarks.concat('m:'+ri(4));
  else if(k==6)s.edits['n'+ri(2)]=[{text:'t'+ri(4),at:'2026-11-2'+ri(9)}];
  else if(k==7)push(d);else if(k==8)pull(d);else s.focus['2026-11-2'+ri(3)]=ri(60);}
 let settled=false;for(let r=0;r<8&&!settled;r++){const before=D.map(d=>strip(d.state)+JSON.stringify(d.meta));D.forEach(push);D.forEach(pull);settled=D.every((d,i)=>strip(d.state)+JSON.stringify(d.meta)===before[i])}
 const j=D.map(d=>strip(d.state));return {div:!j.every(x=>x===j[0]),unsettled:!settled};}
for(const [nd,re] of [[2,false],[3,false],[3,true]]){let div=0,uns=0;const S=[];for(let r=0;r<2000;r++){seed=r+9000;const o=run(nd,50,re);if(o.div){div++;S.push(r)}if(o.unsettled)uns++}console.log(nd+' devices reorder='+re+': diverged '+div+'/2000 unsettled '+uns+' failing run indexes',JSON.stringify(S.slice(0,5)))}
