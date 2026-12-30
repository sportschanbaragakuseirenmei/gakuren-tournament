// node build.js … dist/index.html（Claudeの画面・単体ファイル用）と dist/fb/index.html（専用データベース用。設定は fb/config.json）
const fs = require('fs'), D = __dirname + '/', R = f => fs.readFileSync(D + f, 'utf8'), W = (f, t) => { fs.mkdirSync(D + f.replace(/[^/]*$/, ''), { recursive: true }); fs.writeFileSync(D + f, t); };
const page = R('page.html').replace('/*ENGINE*/', () => R('engine.js') + '\n' + R('sheets.js')); W('dist/index.html', page.replace('/*FB*/', ''));
const sdk = (process.env.FB_SDK || '/home/user/fb/node_modules/firebase') + '/', js = n => fs.readFileSync(sdk + `firebase-${n}-compat.js`, 'utf8').replace(/\/\/# sourceMappingURL.*/g, '').replace(/<\/script/g, '<\\/script');
const cfg = fs.existsSync(D + 'fb/config.json') ? R('fb/config.json').trim() : 'null';
W('dist/fb/index.html', page.replace('<script>\n/*FB*/', () => ['app', 'auth', 'database'].map(n => `<script>${js(n)}</script>`).join('\n') + '\n<script>\nwindow.FB_CONFIG = ' + cfg.replace(/</g, '\\u003c') + ';\n' + R('store_fb.js')));
// monitor.html が時計のずれを測るのに使うSDK（ログインの部分は入れない）
W('dist/monitor-sdk.js', ['app', 'database'].map(js).join('\n'));
