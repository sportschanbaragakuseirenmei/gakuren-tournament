// スイス式の画面の試験。node ui18.js
const{chromium}=require('/opt/node22/lib/node_modules/playwright'),A=require('assert');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'}),p=await b.newPage({viewport:{width:1180,height:860},colorScheme:'light',deviceScaleFactor:1}),er=[];p.setDefaultTimeout(5000);p.on('pageerror',e=>er.push(e.message));await p.route('**/fonts.g*',r=>r.abort());
await p.goto('file://'+__dirname+'/dist/index.html');await p.fill('#mname','スイス');await p.click('[data-a=meetadd]');await p.click('#nav [data-a=evnew]');await p.fill('#q0','男子小太刀');await p.fill('#q1','赤坂\n白川\n小手川\n面谷\n胴前\n足立\n太刀岡\n楯野\n槍田');await p.click('#dlg [value=y]');
const txt=s=>p.innerText(s),ev=()=>p.evaluate(()=>Object.values(evs)[0]).catch(()=>null);
await p.click('#f-swiss');A.equal(await p.inputValue('#o-rounds'),'4');A.match(await txt('main'),/9人なら4回戦が目安/);await p.fill('#o-courts','1-2');await p.press('#o-courts','Tab');await p.selectOption('#o-rounds','3');A.equal(await p.inputValue('#o-rounds'),'3');await p.screenshot({path:'/tmp/w0.png'});
// 勝ち点を手で変える（全角、小数、誤り）
A.deepEqual([await p.inputValue('#o-ptW'),await p.inputValue('#o-ptL'),await p.inputValue('#o-ptB')],['3','0','3']);const setP=async(k,v)=>{await p.fill('#o-'+k,v);await p.press('#o-'+k,'Tab');await p.waitForTimeout(120)};await setP('ptW','２');A.equal(await p.inputValue('#o-ptW'),'2');A.equal(await p.inputValue('#o-ptB'),'2');await setP('ptW','あ');A.match(await txt('#toast'),/0.5点きざみ/);A.equal(await p.inputValue('#o-ptW'),'2');await setP('ptB','1.5');A.equal(await p.inputValue('#o-ptB'),'1.5');await p.check('#o-draw');A.equal(await p.inputValue('#o-ptD'),'1');await p.uncheck('#o-draw');await p.screenshot({path:'/tmp/w5.png',fullPage:true});
await p.click('[data-a=draw]');await p.waitForSelector('#tab-tb');A.equal(await txt('#tab-tb'),'順位表');A.equal(await p.locator('.lg tbody tr').count(),9);A.match(await txt('main'),/0\/12試合/);A.match(await txt('main'),/勝ちは2点、負けは0点、不戦勝は1.5点/);await p.click('#tab-st');await setP('ptB','3');await setP('ptW','3');await p.click('#tab-tb');A.match(await txt('main'),/勝ちは3点、負けは0点、不戦勝は3点/);A.match(await txt('main'),/不戦勝/);
await p.click('#tab-go');A.match(await txt('main'),/あと4試合が終わると、2回戦/);A.equal(await p.locator('[data-a=swnext]').count(),0);A.match(await txt('main'),/相手がいないため、不戦勝/);
const win=async()=>{await p.locator('.m .pri').first().click();await p.click('#dlg [data-w=a]');await p.click('#dlg [data-g="面"]');await p.click('#dlg [data-ok]');await p.waitForTimeout(150)};
// コートの画面から入れても、次の回戦の案内が出る。まだ回戦が残るコートは「終わったコート」にならない
await p.click('#nav [data-a=court]');for(let i=0;i<4;i++)await win();A.match(await txt('#toast'),/1回戦が全部終わりました/);A.equal(await p.locator('[data-a=finc]').count(),0);
await p.locator('#nav [data-a=ev]').first().click();A(!/終了/.test(await txt('#nav [data-a=ev]')));await p.click('#tab-go');A.equal(await p.locator('[data-a=swredo]').count(),0);await p.screenshot({path:'/tmp/w1.png'});
// 途中棄権にすると次の組に入らない。戻すと入る
await p.click('#tab-tb');await p.locator('[data-a=swout]').last().click();await p.click('#dlg [value=y]');await p.waitForTimeout(200);A.match(await txt('.lg'),/途中棄権/);await p.click('#tab-go');await p.click('[data-a=swnext]');A.match(await txt('main'),/2回戦　全3回戦/);A.equal(await p.locator('.m .pri').count(),4);A(!/相手がいないため/.test(await txt('main')));
await p.click('#tab-st');A.match(await txt('main'),/2回戦の組み合わせの入れ替え/);const a0=await txt('#sl0-0');await p.click('#sl0-0');await p.click('#sl1-1');A.equal(await txt('#sl1-1'),a0);
await p.click('#tab-go');await win();await p.click('[data-a=swredo]');A.match(await txt('#dlg'),/入力済みの1試合の結果は消えます/);await p.click('#dlg [value=y]');await p.waitForTimeout(200);A.equal(await p.locator('.m .pri').count(),4);
// 途中から1人追加
await p.click('#tab-pl');await p.click('[data-a=padd]');await p.fill('#q2','新入');await p.click('#dlg [value=y]');await p.waitForTimeout(200);A.match(await txt('#toast'),/次の回戦から入ります/);
await p.click('#tab-go');for(let i=0;i<4;i++)await win();
// 相打ちは両者負け
await p.click('[data-a=swnext]');await p.locator('.m .pri').first().click();await p.locator('#dlg button',{hasText:'相打ち'}).click();await p.click('#dlg [data-ok]');await p.waitForTimeout(150);while(await p.locator('.m .pri').count())await win();
A.equal(await p.locator('[data-a=swnext]').count(),0);A.match(await txt('main'),/全試合が終わりました/);await p.click('#tab-tb');if(await p.locator('[data-a=tie]').count()&&/順位を決めてください/.test(await txt('main'))){await p.click('[data-a=tie]');await p.screenshot({path:'/tmp/w3.png'});await p.click('#dlg [data-ok]');await p.waitForTimeout(200)}
A.match(await txt('main'),/最終順位/);await p.screenshot({path:'/tmp/w2.png'});await p.click('#tab-rs');A.match(await txt('.pod'),/優勝/);await p.click('#nav [data-a=home]');A.match(await txt('main'),/12\/12|1[0-9]\/1[0-9]/);
// 結果を1つ直す・取り消し、スマホの幅
await p.setViewportSize({width:390,height:780});await p.click('.back');await p.click('#nav [data-a=fin]').catch(()=>{});await p.locator('#nav [data-a=ev]').first().click();await p.click('#tab-tb');A(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:'/tmp/w4.png'});
await p.click('#tab-st');await p.click('[data-a=undraw]');await p.click('#dlg [value=y]');await p.waitForSelector('[data-a=draw]');A.equal(await p.locator('#tab-tb').count(),0);
A.deepEqual(er,[]);console.log('OK');await b.close()})().catch(e=>{console.error(e);process.exit(1)});
