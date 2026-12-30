// モニター表示：コート係の端末が送る内容と、monitor.html の映り方
const{chromium}=require('/opt/node22/lib/node_modules/playwright'),A=require('assert');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'}),p=await b.newPage({viewport:{width:1280,height:900},colorScheme:'dark'}),er=[];p.setDefaultTimeout(5000);p.on('pageerror',e=>er.push(e.message));await p.route('**/fonts.g*',r=>r.abort());await p.clock.install();
await p.addInitScript(()=>{window.__m=[];window.__monTest=(m,c,j)=>window.__m.push([m,c,JSON.parse(j)])});
await p.goto('file://'+__dirname+'/dist/index.html');await p.fill('#mname','春季大会');await p.click('[data-a=meetadd]');await p.click('#nav [data-a=evnew]');await p.fill('#q0','男子小太刀');await p.fill('#q1','甲\n乙\n丙\n丁');await p.click('#dlg [value=y]');await p.click('[data-a=draw]');await p.click('#tab-go');await p.setViewportSize({width:390,height:780});
const open=k=>p.locator(`.m button[data-id="${k}"]`).first().click(),last=async()=>{await p.clock.runFor(300);return p.evaluate(()=>window.__m[window.__m.length-1])},cnt=()=>p.evaluate(()=>window.__m.length);
// 試合を開くと、選手名と次の試合が送られる
await open('1-1');let [m,c,o]=await last();A.equal(c,'0');A.equal(o.ev,'男子小太刀');A.equal(o.k,'1-1');A.equal(o.meet,'春季大会');A.equal(o.need,1);A(o.a.n&&o.b.n);A.equal(o.sa,0);A.equal(o.tm.left,60000);A.equal(o.tm.used,0);A(o.next&&o.next.a.n&&o.next.a.n!==o.a.n,'次の試合');A(o.at>0);
// 時計を動かしている間は、1度送るだけ
await p.click('#tmb');await p.click('[data-go]');[m,c,o]=await last();A(o.tm.run>0);A.equal(o.tm.left,0);const n0=await cnt();await p.clock.runFor(10000);A.equal(await cnt(),n0,'動いている間は送らない');
await p.click('[data-go]');[m,c,o]=await last();A.equal(o.tm.run,0);A(Math.abs(o.tm.left-50000)<400,'止めた時間');A.equal(o.tm.used,1);await p.click('[data-go]');
// 勝者を押すと本数が送られ、保存すると終了と次の試合になる
await p.click('[data-w=a]');[m,c,o]=await last();A.equal(o.sa,1);A.equal(o.w,'a');A.equal(o.tm.run,0,'1本勝負は時計が止まる');A(!o.fin);
await p.click('[data-g="面"]');await p.click('[data-ok]');[m,c,o]=await last();A.equal(o.fin,1);A.equal(o.w,'a');A.equal(o.tm,null);A.equal(o.k,'1-1');A(o.next,'次の試合');
// 終わった試合を「直す」で開いても、モニターは変わらない
const n1=await cnt();await open('1-1');await p.clock.runFor(500);A.equal(await cnt(),n1);await p.click('#dlg [data-x]');
await open('1-2');[m,c,o]=await last();A.equal(o.k,'1-2');A(!o.fin);A.equal(o.next,null,'決勝はまだ相手が決まらない');await p.click('#tmb');await p.click('[data-go]');await p.clock.runFor(61000);[m,c,o]=await last();A.equal(o.tm.over,1);await p.click('[data-go]');[m,c,o]=await last();A.equal(o.tm.ot,1);A.equal(o.tm.n,1);await p.click('[data-fr]');[m,c,o]=await last();A.equal(o.tm.free,1);
console.log('送る内容 OK',await cnt(),'回',er);A.deepEqual(er,[]);

// ---- monitor.html ----
const q=await b.newPage({viewport:{width:1280,height:720}}),e2=[];q.on('pageerror',e=>e2.push(e.message));await q.clock.install({time:new Date('2026-12-30T04:00:00Z')});const T=+new Date('2026-12-30T04:00:00Z');
let live={};await q.route('**/live/**',r=>{const u=new URL(r.request().url()),k=decodeURIComponent(u.pathname).replace(/^\/live\//,'').replace(/\.json$/,'').split('/');const v=k.length>1?(live[k[1]]??null):(Object.keys(live).length?live:null);r.fulfill({json:v})});
const base={meet:'春季大会',court:'3コート',ev:'男子長剣フリーSuperior',k:'1-16',label:'1回戦',need:1,a:{n:'飯塚 創太',u:'法政大学'},b:{n:'平野 慈英',u:'愛媛大学'},next:{ev:'男子長剣フリーSuperior',label:'1回戦',a:{n:'財前 太一',u:'明治大学'},b:{n:'黒板 海斗',u:'立命館大学'}}},set=(o,c='3')=>{live[c]=JSON.stringify(o)},step=async()=>{await q.clock.runFor(1200);await q.waitForTimeout(150);await q.clock.runFor(200)};
await q.addInitScript(()=>{window.MON_DB='http://mon.test'});await q.goto('file://'+__dirname+'/../monitor.html?m=m1&c=3');await step();A.match(await q.innerText('#msg'),/記録係が開くと/);
set({...base,sa:0,sb:0,w:'',kind:'',tm:{run:T+45000+2800,left:0,ot:0,n:0,over:0,free:0,used:1}});await step();await step();A.equal(await q.innerText('#pa .nm'),'飯塚 創太');A.equal(await q.innerText('#pb .un'),'愛媛大学');A.match(await q.innerText('#tx'),/^0:4[2-5]$/);A.match(await q.innerText('#nx'),/次の試合.*財前 太一.*対.*黒板 海斗/s);A.equal(await q.innerText('#crt'),'3コート');await q.screenshot({path:'/tmp/m1.png'});
await q.clock.runFor(40000);A.match(await q.innerText('#tx'),/^0:0[1-5]$/);A(await q.evaluate(()=>document.body.classList.contains('low')));await q.clock.runFor(8000);A.equal(await q.innerText('#tx'),'0:00');A.equal(await q.innerText('#st'),'時間です','記録係の知らせが届く前でも0:00で止まる');
set({...base,sa:0,sb:0,w:'',kind:'',tm:{run:0,left:18000,ot:1,n:2,over:0,free:0,used:1}});await step();A.equal(await q.innerText('#tx'),'0:18');A.equal(await q.innerText('#st'),'延長戦（2回目）');await q.screenshot({path:'/tmp/m2.png'});
set({...base,sa:0,sb:0,w:'',kind:'',tm:{run:0,left:0,ot:1,n:2,over:0,free:1,used:1}});await step();A.equal(await q.innerText('#st'),'時間無制限');A.equal(await q.innerText('#tx'),'');
set({...base,sa:1,sb:0,w:'a',kind:'',fin:1,tm:null});await step();A.equal(await q.innerText('#st'),'試合終了');A.equal(await q.innerText('#pa .sc'),'1');A(await q.evaluate(()=>document.querySelector('#pa').classList.contains('w')));await q.screenshot({path:'/tmp/m3.png'});
A(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight),'はみ出さない');
// 名前に記号があってもそのまま文字として出る
set({...base,a:{n:'<img src=x onerror=alert(1)>',u:''},sa:0,sb:0,w:'',kind:'',tm:null});await step();A.equal(await q.innerText('#pa .nm'),'<img src=x onerror=alert(1)>');A.equal(await q.locator('#pa img').count(),0);
// 縦長（スマホ）
await q.setViewportSize({width:390,height:780});set({...base,sa:1,sb:1,w:'',kind:'',need:2,tm:{run:0,left:95000,ot:0,n:0,over:0,free:0,used:1}});await step();await q.screenshot({path:'/tmp/m4.png'});A(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight));
// コートを選ぶ画面
set({...base,court:'4コート'},'4');await q.goto('file://'+__dirname+'/../monitor.html?m=m1');await q.clock.runFor(300);await q.waitForTimeout(200);A.deepEqual(await q.$$eval('#msg a',a=>a.map(x=>x.textContent)),['3コート','4コート']);await q.click('#msg a >> nth=1');await step();A.equal(await q.innerText('#crt'),'4コート');
console.log('monitor OK',e2);A.deepEqual(e2,[]);await b.close()})().catch(e=>{console.error(e);process.exit(1)});
