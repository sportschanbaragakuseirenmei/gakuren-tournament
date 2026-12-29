const fs=require('fs');const E=new Function(fs.readFileSync(__dirname+'/engine.js','utf8')+';return {solve,build,drawEvent,DEF_OPT,place,seedOrder,parseCSV,guessColumns,rowsToPlayers,decodeText,toCSV,splitTonamel,standings,analyzeSheet,seedByPoint,looksEntry,keyOf}')();
const A=require('assert');let s=1;const rnd=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648};
const mk=(n,fmt,opt={},u=0)=>{const ev={fmt,opt:{...E.DEF_OPT,...opt},players:Array.from({length:n},(_,i)=>({id:'p'+i,name:'N'+i,univ:u?'U'+Math.floor(rnd()*u):'',no:'',seed:0,grp:''})),res:{},man:{}};return ev};
const play=(ev,o={})=>{Object.assign(ev,E.drawEvent(ev,rnd));let g=0,S;const losses={},pair={};while((S=E.solve(ev)).ready){const m=S.order.find(m=>m.st==='ready');const w=rnd()<.5?m.pa:m.pb;ev.res[m.k]={a:m.pa,b:m.pb,w,sa:w===m.pa?1:0,sb:w===m.pb?1:0,kind:'win',memo:''};const l=w===m.pa?m.pb:m.pa;losses[l]=(losses[l]||0)+1;const q=[m.pa,m.pb].sort().join();(pair[q]=pair[q]||[]).push(m.k);if(++g>9999)throw 'loop'}return{S,g,losses,pair}};
let rem=0,tot=0,early=0;
for(let n=2;n<=130;n++){for(const third of[true,false]){const ev=mk(n,'single',{third});const{S,g}=play(ev);A.equal(g,n-1+(third&&n>=4?1:0),'s'+n);A(S.podium.find(p=>p.r===1));A.equal(S.done,S.total);if(n>2)A(S.podium.some(p=>p.r===3))
 const ids=ev.slots.filter(Boolean);A.equal(new Set(ids).size,n);for(let i=0;i<ev.slots.length;i+=2)A(ev.slots[i]||ev.slots[i+1])}
 for(const reset of[true,false]){const ev=mk(n,'double',{reset});const{S,g,losses,pair}=play(ev);const f2=S.by['F-2'];const ex=2*n-2+(f2&&f2.st==='done'?1:0);A.equal(g,ex,'d'+n);const ch=S.podium.find(p=>p.r===1).id;for(const p of ev.players)if(p.id!==ch)A(losses[p.id]>=1);
  if(reset)for(const p of ev.players)A.equal(losses[p.id]||0,p.id===ch?(f2.st==='done'?1:0):2,'loss');A.equal(S.done,S.total);
  tot++;for(const v of Object.values(pair))if(v.length>1&&!v.some(k=>k[0]==='F'))(rem++, (parseInt(v[1].slice(1))<=2)&&early++)}}
console.log('double rematches before final',rem,'of',tot,'runs; early',early);
for(let n=2;n<=33;n++)for(const G of[1,2,3,4,5]){const ev=mk(n,'league',{groups:G},4);const{g,S}=play(ev);A.equal(g,ev.groups.reduce((t,x)=>t+x.length*(x.length-1)/2,0));const sz=ev.groups.map(x=>x.length);A(Math.max(...sz)-Math.min(...sz)<=1);A.equal(ev.groups.flat().length,n);
 for(const ids of ev.groups){}}
// league+KO incl. unresolved ties
let blocked=0;for(let n=6;n<=40;n++)for(const G of[2,3,4,6]){if(n/G<2)continue;const ev=mk(n,'leagueko',{groups:G,advance:2});let{S}=play(ev);for(const[g,T]of Object.entries(S.st)){if(T.rows.some(r=>r.open)){blocked++;ev.man[g]=T.rows.map(r=>r.id)}}
 let c=0;while((S=E.solve(ev)).ready&&c++<999){const m=S.order.find(m=>m.st==='ready');ev.res[m.k]={a:m.pa,b:m.pb,w:m.pa,sa:1,sb:0,kind:'win'}}A(S.podium.find(p=>p.r===1),n+'/'+G);
 // same group not in KO round 1
 const r1=S.ms.filter(m=>m.sec==='W'&&m.r===1&&m.a.t==='G'&&m.b.t==='G');if(G>2||1)for(const m of r1)A(m.a.g!==m.b.g,'same group '+n+'/'+G)}
console.log('ties needing manual',blocked);
// univ separation
for(const[n,u]of[[22,8],[64,12],[100,20],[256,25],[1000,40]]){const ev=mk(n,'single',{},u);const t=Date.now();Object.assign(ev,E.drawEvent(ev,rnd));const U=Object.fromEntries(ev.players.map(p=>[p.id,p.univ]));let c=0,c2=0;for(let i=0;i<ev.slots.length;i+=2)if(ev.slots[i]&&ev.slots[i+1]&&U[ev.slots[i]]===U[ev.slots[i+1]])c++;for(let i=0;i<ev.slots.length;i+=4){const x=ev.slots.slice(i,i+4).filter(Boolean).map(q=>U[q]);c2+=x.length-new Set(x).size}console.log(n,u,'R1 same',c,'by R2',c2,Date.now()-t+'ms')}
// correction clears downstream only
{const ev=mk(8,'single');play(ev);const m=E.solve(ev).by['1-1'];ev.res['1-1']={...ev.res['1-1'],w:m.l};const S=E.solve(ev);console.log('stale after flip',S.stale)}
{const ev=mk(8,'single');Object.assign(ev,E.drawEvent(ev,rnd));let S=E.solve(ev);const m=S.by['1-1'];ev.res['1-1']={a:m.pa,b:m.pb,w:null,kind:'both',sa:0,sb:0};const n=S.by['1-2'];ev.res['1-2']={a:n.pa,b:n.pb,w:n.pa,kind:'win',sa:1,sb:0};S=E.solve(ev);A.equal(S.by['2-1'].st,'auto');A.equal(S.by['2-1'].w,n.pa)}
// seeds
{const ev=mk(22,'single');ev.players.slice(0,8).forEach((p,i)=>p.seed=i+1);Object.assign(ev,E.drawEvent(ev,rnd));const pos=i=>ev.slots.indexOf('p'+i);A(Math.floor(pos(0)/16)!==Math.floor(pos(1)/16));A.equal(new Set([0,1,2,3].map(i=>Math.floor(pos(i)/8))).size,4);for(let i=0;i<8;i++)A.equal(ev.slots[pos(i)^1],null)}
// CSV
const P=t=>{const r=E.parseCSV(t);const g=E.guessColumns(r);return{g,...E.rowsToPlayers(r,g)}};
console.log(JSON.stringify(P('区分,種目,大学名,選手番号,氏名,ふりがな,シード\n新人女子,二刀,"A,大学",ta001,山田 花子,やまだ,1\n新人女子,二刀,B大学,tb002,,x,\n')));
console.log(JSON.stringify(P('愛媛大学wa089加形太郎\n東洋大学tf100高橋次郎(ak1)\n').list));console.log(JSON.stringify(P('早稲田大学,tb001,甲野\n明治大学,tc002,乙川').list));console.log(P('山田\n鈴木').list.length, P('姓,名,所属\n山,田,X大').list[0].name);
const sj=Buffer.from([0x8e,0x81,0x96,0xbc,0x0a,0x8e,0x52,0x93,0x63]);console.log(E.decodeText(sj));
console.log('OK');
;{const E=new Function(require('fs').readFileSync(__dirname+'/engine.js','utf8')+';return{courtList,solve,drawEvent,DEF_OPT}')(),A=require('assert');
for(const s of['1-4','１－４','1〜4','1～4コート','1コートから4コート','1,2,3-4'])A.equal(E.courtList(s).join(),'1,2,3,4',s);A.equal(E.courtList('3、5 A').join(),'3,5,A');A.equal(E.courtList('4-1').join(),'4-1');A.equal(E.courtList('').length,0);
const ev={fmt:'single',opt:{...E.DEF_OPT,courts:'1-4'},players:Array.from({length:54},(_,i)=>({id:'p'+i,name:'n'+i,univ:'u'+i%9,no:'',seed:i<8?i+1:0})),res:{},man:{}};Object.assign(ev,E.drawEvent(ev));const s=E.solve(ev),c={};s.order.forEach(m=>{const k=m.label||m.r;(c[k]=c[k]||{})[m.court]=(c[k][m.court]||0)+1});console.log('54人・1-4コート',JSON.stringify(c));}
;{const E=new Function(require('fs').readFileSync(__dirname+'/engine.js','utf8')+';return{planCourts,countMatches,solve,drawEvent,DEF_OPT}')(),A=require('assert'),R=n=>1+Math.floor(Math.random()*n);
for(const[f,o]of[['single',{}],['single',{third:false}],['double',{reset:false}],['league',{groups:3}],['leagueko',{groups:4,advance:2}]])for(const n of[2,3,4,9,16,33]){const ev={fmt:f,opt:{...E.DEF_OPT,...o},players:Array.from({length:n},(_,i)=>({id:'p'+i,name:'n'+i,univ:'',no:'',seed:0})),res:{},man:{}};if(f==='leagueko'&&n<8)continue;Object.assign(ev,E.drawEvent(ev));const a=E.countMatches(ev),b=E.solve(ev).total;if(Math.abs(a-b)>1)throw Error([f,n,a,b])}
for(let i=0;i<3000;i++){const C=R(16),cs=Array.from({length:C},(_,i)=>String(i+1)),it=Array.from({length:R(20)},(_,j)=>{const n=1+R(130);return{id:'e'+j,n,w:n}}),r=E.planCourts(it,cs),ld={};for(const x of it){A(r[x.id].length>=1);A.deepEqual(r[x.id],cs.slice(+r[x.id][0]-1,+r[x.id][0]-1+r[x.id].length));r[x.id].forEach(c=>ld[c]=(ld[c]||0)+x.w/r[x.id].length)}const mx=Math.max(...Object.values(ld)),lb=it.reduce((t,x)=>t+x.w,0)/C;A(mx<=Math.max(2*lb+1,...it.map(x=>x.w/Math.max(1,Math.min(C,Math.floor(x.n/4)))+1)),mx+' '+lb)}
const z=E.planCourts([['男S',73],['女S',38],['男A',68],['男B',31],['女AB',41]].map(([id,n])=>({id,n,w:n})),Array.from({length:13},(_,i)=>String(i+1)));console.log('全日本 小太刀 13コート',Object.entries(z).map(([k,v])=>k+' '+v[0]+(v[1]?'-'+v[v.length-1]:'')).join(' / '));
const z2=E.planCourts([['短槍男',12],['短槍女',5],['杖',3],['短刀',3],['楯短刀',3]].map(([id,n])=>({id,n,w:n})),['9','10','11']);console.log(JSON.stringify(z2));}
// ダブルの相打ち：勝者側は2人とも敗者側へ、敗者側は両者敗退。2敗するまで残り、優勝者は必ず1人
{let N=0,wf=0;for(let n=2;n<=33;n++)for(let t=0;t<60;t++){const p=[0,.1,.3,1][t%4],ev=mk(n,'double',{needF:1});Object.assign(ev,E.drawEvent(ev,rnd));const L=Object.fromEntries(ev.players.map(p=>[p.id,0]));let S,c=0;
 while((S=E.solve(ev)).ready){A(c++<200);const R=S.ms.filter(m=>m.st==='ready'),ids=R.flatMap(m=>[m.pa,m.pb]);A.equal(new Set(ids).size,ids.length,'同時に2試合');const m=R[Math.floor(rnd()*R.length)];A.notEqual(m.pa,m.pb);A(L[m.pa]<2&&L[m.pb]<2,'敗退した選手 '+n);if(m.sec==='W')A(!L[m.pa]&&!L[m.pb]);
  const ai=(m.sec==='W'||m.sec==='L')&&rnd()<p;if(ai){L[m.pa]++;L[m.pb]++;N++;if(m.sec==='W'&&m.r===m.R)wf++;ev.res[m.k]={a:m.pa,b:m.pb,w:null,sa:0,sb:0,kind:'ai',memo:''}}else{const a=rnd()<.5;L[a?m.pb:m.pa]++;ev.res[m.k]={a:m.pa,b:m.pb,w:a?m.pa:m.pb,sa:a?1:0,sb:a?0:1,kind:'win'}}}
 A(!S.stale.length);A.equal(S.done,S.total);const w=S.podium.filter(x=>x.r===1);A.equal(w.length,1,'優勝なし '+n);A(L[w[0].id]<2);for(const q of ev.players)if(q.id!==w[0].id)A.equal(L[q.id],2,`${n}人 ${q.id} は${L[q.id]}敗`)}console.log('ダブルの相打ち',N,'件、勝者側決勝',wf)}
{const ev=mk(8,'double');Object.assign(ev,E.drawEvent(ev,rnd));const m=E.solve(ev).by['W1-1'];ev.res['W1-1']={a:m.pa,b:m.pb,w:null,sa:0,sb:0,kind:'both',memo:''};const n=E.solve(ev).by['W1-2'];ev.res['W1-2']={a:n.pa,b:n.pb,w:n.pa,sa:1,sb:0,kind:'win'};const S=E.solve(ev);A.equal(S.by['W2-1'].l,null);A(!S.ms.some(x=>x.sec==='L'&&[x.pa,x.pb].some(i=>i===m.pa||i===m.pb)),'両者失格は敗者側に回らない')}
