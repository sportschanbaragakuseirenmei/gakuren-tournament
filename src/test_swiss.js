// スイス式の計算の試験。node test_sw.js
const fs=require('fs'),A=require('assert');const E=new Function(fs.readFileSync(__dirname+'/engine.js','utf8')+';return {solve,drawEvent,DEF_OPT,swissPair,swissRounds,swissAuto,swissMax,rematches,countMatches}')();
let s=7;const rnd=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648};
const mk=(n,opt={},u=0)=>({fmt:'swiss',opt:{...E.DEF_OPT,...opt},players:Array.from({length:n},(_,i)=>({id:'p'+i,name:'N'+i,univ:u?'U'+Math.floor(rnd()*u):'',no:'',seed:0})),res:{},man:{}});
const fill=(ev,f)=>{for(const m of E.solve(ev).ms)if(m.st==='ready'){const k=f?f(m):'win',w=k==='win'?(+m.pa.slice(1)<+m.pb.slice(1)||rnd()<.2?m.pa:m.pb):null;ev.res[m.k]={a:m.pa,b:m.pb,w,sa:w===m.pa?1:0,sb:w===m.pb?1:0,kind:k,memo:''}}};
let maxT=0,re=0,far=0,open=0,dup=0,byes=0;
for(let n=2;n<=70;n++)for(const R of[0,E.swissMax(n)<7?E.swissMax(n):0]){const ev=mk(n,{rounds:R},6);Object.assign(ev,E.drawEvent(ev,rnd));const N=E.swissRounds(ev);if(!R)A.equal(N,E.swissAuto(n));A.equal(E.solve(ev).total,E.countMatches(ev));
 for(let r=1;r<=N;r++){A.equal(ev.rds.length,r);const ids=ev.rds[r-1].flat().filter(Boolean);A.equal(new Set(ids).size,n);A.equal(ids.length,n,'全員が毎回出る');let S=E.solve(ev);A(!S.st.S.done);A.equal(S.podium.length,0);fill(ev);S=E.solve(ev);A.equal(S.ready,0);A.equal(S.done===S.total,r===N,'最後の回戦まで終了にならない');re+=!R&&E.rematches(ev).length;
  if(r<N){const t=Date.now();ev.rds.push(E.swissPair(ev,rnd));{const y=ev.rds[r].find(p=>!p[1]);if(y){byes++;const T=S.st.S.rows,lo=Math.min(...T.map(x=>x.pts));A.equal(T.find(x=>x.id===y[0]).pts,lo,'不戦勝は最下位から')}}maxT=Math.max(maxT,Date.now()-t);if(!R){const p=Object.fromEntries(S.st.S.rows.map(x=>[x.id,x.pts/3]));for(const[a,b]of ev.rds[r])if(b&&Math.abs(p[a]-p[b])>1)far++}}}
 const S=E.solve(ev),b=ev.rds.map(x=>x.find(p=>!p[1])).filter(Boolean).map(x=>x[0]);if(!R)dup+=b.length-new Set(b).size;A.equal(b.length,n%2?N:0);A(S.st.S.done);const T=S.st.S.rows;for(let i=1;i<T.length;i++)A(T[i-1].pts>=T[i].pts&&T[i-1].rank<=T[i].rank);T.forEach(x=>A.equal(x.w+x.l+x.d,N));A(T.every(x=>!x.open||x.rank<=3));if(T.some(x=>x.open)){open++;ev.man.S=T.filter(x=>x.tied).map(x=>x.id);A(!E.solve(ev).st.S.rows.some(x=>x.open))}
 A.equal(E.solve(ev).podium.filter(p=>p.r===1).length,1);if(!R&&n===2**N)A(T[0].w===N&&T[1].w<N,'2の累乗なら全勝は1人')}
A.equal(re,0,'目安の回戦数なら再戦なし');console.log('組む時間 最大',maxT+'ms','勝ち数が2つ以上離れた組',far,'手で決める同順位',open);A(maxT<1500);
// 総当たりと同じ回数：避けられない再戦は出しても、止まらない
{const ev=mk(6,{rounds:5});Object.assign(ev,E.drawEvent(ev,rnd));for(let r=1;r<5;r++){fill(ev);ev.rds.push(E.swissPair(ev,rnd))}fill(ev);A(E.solve(ev).st.S.done);console.log('6人5回戦の再戦',E.rematches(ev).length)}
// 相打ち・両者失格はどちらも0点、引き分けは1点ずつ
{const ev=mk(4,{draw:true});Object.assign(ev,E.drawEvent(ev,rnd));fill(ev,m=>m.n===1?'ai':'draw');const T=E.solve(ev).st.S.rows;A.deepEqual(T.map(x=>x.pts),[1,1,0,0]);A.deepEqual(T.map(x=>x.l),[0,0,1,1])}
// シードどうしは1回戦で当たらない・同じ大学を離す・一覧の順
{for(let i=0;i<20;i++){const ev=mk(16,{},0);ev.players.forEach((p,i)=>{p.seed=i<8?i+1:0;p.univ='U'+(i>>2)});const d=E.drawEvent(ev,rnd).rds[0],n=x=>+x.slice(1);A(d.every(([a,b])=>n(a)<8!==n(b)<8));A(d.every(([a,b])=>n(a)>>2!==n(b)>>2))}
 A.deepEqual(E.drawEvent(mk(5,{draw_mode:'order'}),rnd).rds,[[['p0','p1'],['p2','p3'],['p4',null]]])}
// 途中棄権は次から入らない・途中から入った人・前の結果を直しても組は変わらない
{const ev=mk(8);Object.assign(ev,E.drawEvent(ev,rnd));fill(ev);ev.out=['p0'];ev.rds.push(E.swissPair(ev,rnd));A(!ev.rds[1].flat().includes('p0'));A.equal(ev.rds[1].filter(p=>!p[1]).length,1);A.equal(E.solve(ev).total,4+3+3);const k=ev.rds[0][0],o=ev.res['1-1'];ev.res['1-1']={...o,w:o.w===o.a?o.b:o.a};A.deepEqual(E.solve(ev).stale,[]);fill(ev);ev.players.push({id:'p99',name:'x',univ:'',seed:0});ev.rds.push(E.swissPair(ev,rnd));A(ev.rds[2].flat().includes('p99'));fill(ev);A(E.solve(ev).ms.every(m=>m.st==='done'))}
// 組を入れ替えると、その試合の結果だけが無効になる
{const ev=mk(8);Object.assign(ev,E.drawEvent(ev,rnd));fill(ev);const L=ev.rds[0];[L[0][0],L[1][0]]=[L[1][0],L[0][0]];A.deepEqual(E.solve(ev).stale,['1-1','1-2'])}
console.log('不戦勝',byes,'同じ人が2度',dup);
// 点を変えると、勝ち点と不戦勝の点が変わる。不戦勝の点は、決めなければ勝ちと同じ
{const ev=mk(5,{ptW:2,ptL:.5});Object.assign(ev,E.drawEvent(ev,rnd));fill(ev);const g=()=>E.solve(ev).st.S.rows.map(x=>x.pts);A.deepEqual(g(),[2,2,2,.5,.5]);ev.opt.ptB=1;A.deepEqual(g(),[2,2,1,.5,.5]);ev.opt.ptB=0;const b=ev.rds[0].find(p=>!p[1])[0];A.equal(E.swissPair(ev,rnd).find(p=>!p[1])[0],b,'0点の不戦勝で1人だけ最下位なら、その人')}
// 最下位が何人もまったく同じ成績なら、名簿の順ではなく抽選
{const ev=mk(9);Object.assign(ev,E.drawEvent(ev,rnd));fill(ev);const q=new Set();for(let i=0;i<60;i++)q.add(E.swissPair(ev,rnd).find(p=>!p[1])[0]);A(q.size>1)}
// 途中棄権した人が最下位でも、残った人の最下位から選ぶ
{const ev=mk(8);Object.assign(ev,E.drawEvent(ev,rnd));fill(ev);const T=E.solve(ev).st.S.rows;ev.out=[T[7].id];const y=E.swissPair(ev,rnd).find(p=>!p[1])[0];A(y!==T[7].id);A.equal(T.find(x=>x.id===y).pts,0)}
console.log('OK');
