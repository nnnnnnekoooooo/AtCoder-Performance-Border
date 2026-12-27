const assert=require('node:assert/strict');
const fs=require('node:fs');
const session=new Map();
globalThis.sessionStorage={getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v)};
const map=new Map(), nodes={};
const source=fs.readFileSync(__dirname+'/AtCoderBorder.user.js','utf8');
const formatTime=require('node:vm').runInNewContext('('+source.match(/function clock\(ns\) \{[^}]+\}/)[0]+')');
for (const [seconds,expected] of [[0,'0:00'],[3599,'59:59'],[3600,'60:00'],[4325,'72:05'],[7200,'120:00'],[-1,'—']]) {
  assert.equal(formatTime(seconds*1e9),expected);
}
const buttons=[];
const box={querySelector:key=>nodes[key]??={elements:{mode:{}},replaceChildren(){buttons.length=0},insertRow(){return {insertCell(){return {append(button){buttons.push(button)}}}}}}};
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
 assert.ok(box.innerHTML.includes("<th>該当ユーザー</th><th>該当ユーザーのPerf</th>"));
 const order=()=>JSON.parse(map.get('ac-border.v1')).map(g=>g.name);
 assert.equal(buttons[0].disabled,true);
 assert.equal(buttons.at(-2).disabled,true);
 buttons[1].onclick();
 assert.deepEqual(order(),['A','a','b','c']);
 buttons[3].onclick();
 assert.deepEqual(order(),['a','A','b','c']);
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
 box.open=false;
 localStorage.setItem('ac-border.v1','[]');
 localStorage.setItem('ac-border.v1.external','1');
 const reload=async()=>{
   delete require.cache[require.resolve('./AtCoderBorder.user.js')];
   require('./AtCoderBorder.user.js');
   box.open=true;
   await update();
   return nodes['[role=status]'].textContent;
 };
 assert.match(await reload(),/^推定 ・/);
 assert.equal(count('aperfs'),2);
 location.pathname='/contests/abc491/standings';
 const originalFetch=fetch;
 window.fetch=async url=>{
   if(!url.includes('aperfs'))return originalFetch(url);
   calls.push(url);
   throw new TypeError('offline');
 };
 assert.match(await reload(),/^推定（レート等で代用）/);
 advance(11000);await update();
 assert.equal(count('aperfs'),3);
 location.pathname='/contests/abc490/standings';
 advance(1800001);
 window.fetch=async url=>url.includes('aperfs')?Response.json({error:'invalid'}):originalFetch(url);
 assert.match(await reload(),/^推定（レート等で代用）/);
 window.fetch=originalFetch;
 sessionStorage.getItem=sessionStorage.setItem=()=>{throw Error('storage disabled')};
 assert.match(await reload(),/^推定 ・/);
 advance(11000);await update();
 assert.equal(count('aperfs'),4);
 const mine=()=>['name','rank','score','time','note'].map(k=>nodes['#acb-'+k].textContent);
 assert.match(mine()[4],/ログイン/);
 window.userScreenName='Test';
 await reload();
 assert.deepEqual(mine(),['test','1位','100','0:01','']);
 window.fetch=async url=>url.includes('standings')?Response.json({StandingsData:[
   {UserScreenName:'test',Rank:42,IsRated:false,TotalResult:{Score:25000,Elapsed:4325e9}}
 ]}):originalFetch(url);
 await reload();
 assert.deepEqual(mine(),['test','42位','250','72:05','']);
 window.userScreenName='other';
 await reload();
 assert.deepEqual(mine(),['other','—','—','—','順位表に掲載されていません']);
 box.open=false; console.log('PASS');
})();
