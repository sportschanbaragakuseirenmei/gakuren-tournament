// 試合のタイマー：時計を早送りして確かめる
const{chromium}=require('/opt/node22/lib/node_modules/playwright'),A=require('assert');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'}),p=await b.newPage({viewport:{width:1280,height:900},colorScheme:'dark'}),er=[];p.setDefaultTimeout(5000);p.on('pageerror',e=>er.push(e.message));await p.route('**/fonts.g*',r=>r.abort());await p.clock.install();
await p.addInitScript(()=>{window.__b=0;const o=AudioContext.prototype.createOscillator;AudioContext.prototype.createOscillator=function(){window.__b++;return o.call(this)}});
await p.goto('file://'+__dirname+'/dist/index.html');await p.fill('#mname','T');await p.click('[data-a=meetadd]');await p.click('#nav [data-a=evnew]');await p.fill('#q0','男子小太刀');await p.fill('#q1','甲\n乙\n丙\n丁');await p.click('#dlg [value=y]');await p.click('[data-a=draw]');await p.click('#tab-go');await p.setViewportSize({width:390,height:780});
const open=k=>p.locator(`.m button[data-id="${k}"]`).first().click(),tx=()=>p.innerText('#tmx'),tb=()=>p.innerText('#tmb');
await open('1-1');A.equal(await tb(),'タイマー');await p.screenshot({path:'/tmp/c0.png'});await p.click('[data-w=a]');await p.click('#tmb');A.equal(await tx(),'1:00','1本勝負は1分');await p.clock.runFor(500);await p.waitForTimeout(400);await p.screenshot({path:'/tmp/c1.png'});
await p.click('[data-dur="180"]');A.equal(await tx(),'3:00');await p.click('[data-ad="-10"]');A.equal(await tx(),'2:50');await p.click('[data-dur="90"]');await p.click('[data-go]');await p.clock.runFor(30000);A.equal(await tx(),'1:00');A.equal(await p.innerText('[data-go]'),'一時停止');
await p.click('[data-go]');await p.clock.runFor(20000);A.equal(await tx(),'1:00','止めたら進まない');await p.click('[data-go]');await p.screenshot({path:'/tmp/c2.png'});
// 閉じても動き続け、入力した内容は消えない
await p.click('#tmr [data-x]');A.equal(await p.locator('#tmr').count(),0);A(await p.locator('#da.on').count());await p.clock.runFor(15000);A.equal(await tb(),'タイマー 0:45');await p.click('#dlg [data-x]');await p.clock.runFor(5000);await open('1-1');A.equal(await tb(),'タイマー 0:40');
// 動いている間に別の試合を開いても止まらない
await p.click('#dlg [data-x]');await open('1-2');await p.click('#tmb');A.match(await p.innerText('#tmo'),/#1-1/);await p.clock.runFor(41000);A.equal(await tx(),'0:00');A.match(await p.innerText('#tmo'),/時間です/);A.equal(await p.evaluate(()=>window.__b),3);await p.screenshot({path:'/tmp/c3.png'});await p.clock.runFor(5000);A.equal(await p.evaluate(()=>window.__b),3,'音は1度だけ');await p.click('#tmr [data-x]');A.equal(await tb(),'時間です');
// 次に別の試合を開くと、決めた長さに戻る
await p.click('#dlg [data-x]');await open('1-2');A.equal(await tb(),'タイマー');await p.click('#tmb');A.equal(await tx(),'1:00');await p.click('[data-go]');await p.clock.runFor(10000);await p.keyboard.press('Escape');A(await p.locator('#dlg').isVisible(),'タイマーだけ閉じる');
// 結果を保存したら戻る
await p.click('[data-w=a]');await p.click('[data-g="面"]');await p.click('[data-ok]');await p.clock.runFor(200);await open('1-1');A.equal(await tb(),'タイマー');
// 画面を閉じている間に時間になったら知らせる
await p.click('#tmb');await p.click('[data-go]');await p.click('#tmr [data-x]');await p.click('#dlg [data-x]');await p.clock.runFor(61000);A.match(await p.innerText('#toast'),/#1-1.*時間になりました/);
// 決勝（3本勝負）は3分
await open('1-1');await p.click('[data-w=a]');await p.click('[data-g="面"]');await p.click('[data-ok]');await p.clock.runFor(200);await open('2-1');await p.click('#tmb');A.equal(await tx(),'3:00');
A(await p.evaluate(()=>{const d=document.querySelector('#tmr');return d.scrollWidth<=d.clientWidth&&d.scrollHeight<=d.clientHeight+1}));console.log('errors',er);A(!er.length);await b.close()})().catch(e=>{console.error(e);process.exit(1)});
