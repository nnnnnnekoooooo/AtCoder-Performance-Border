const assert=require('node:assert/strict');
const fs=require('node:fs');
const map=new Map(), nodes={};
const box={querySelector:key=>nodes[key]??={elements:{mode:{}},replaceChildren(){},insertRow(){return {insertCell(){return {append(){}}}}}}};
Object.assign(globalThis,{window:globalThis,localStorage:{getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)},
location:{pathname:'/contests/abc490/standings'},MutationObserver:class{observe(){}},
document:{querySelector:()=>null,createElement:t=>t==='details'?box:{},addEventListener(){}}});
(async()=>{
   localStorage.setItem('ac-border.v1',JSON.stringify(['a','A','b','c'].map(user=>({user,value:0,name:user}))));
   window.calls=[]; window.active=0; window.peak=0;
   window.fetch=async url=>{
     calls.push(url);
     if(window.limit && url.includes('standings'))return new Response('',{status:429,headers:{'Retry-After':'120'}});
     if(url.includes('/history/')){
       peak=Math.max(peak,++active);
       await new Promise(r=>setTimeout(r,1500)); active--;
       return Response.json([{IsRated:true,NewRating:1234}]);
     }
     if(url.includes('standings'))return Response.json({StandingsData:[{UserScreenName:'test',Rank:1,IsRated:true,Rating:1500,Competitions:2,TotalResult:{Count:1,Score:10000,Elapsed:1e9}}]});
     return Response.json(url.includes('aperfs')?{test:1600}:[]);
   };

 require('./AtCoderBorder.user.js');
 box.open=true;
 const update=()=>nodes['header button'].onclick();
 const count=s=>calls.filter(x=>x.includes(s)).length;
 await update();
 await update();
 assert.equal(count('standings'),1);
 assert.equal(count('aperfs'),0);
 await new Promise(r=>setTimeout(r,4000));
 assert.equal(count('history'),3);
 assert.equal(peak,2);
 nodes['#acb-external'].checked=true;
 const clock=Date.now; let offset=0; Date.now=()=>clock()+offset; const advance=ms=>{offset+=ms};
 await advance(11000);await update();await advance(60000);await update();
 assert.equal(await count('aperfs'),1);assert.equal(await count('history'),3);
 window.limit=true;await advance(11000);await update();
 const n=await count('');
 await advance(90000);await update();assert.equal(await count(''),n);
 window.limit=false;await advance(31000);await update();
 assert.equal(await count(''),n+2);
 await advance(1800001);await update();
 assert.equal(await count('aperfs'),2);assert.equal(await count('history'),4);
 box.open=false; console.log('PASS');
})();
