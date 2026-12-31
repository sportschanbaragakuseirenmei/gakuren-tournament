// node fb/mkrules.js … データベースのルール（database.rules.json）を作る。同じ条件を何度も手で書かないため
const fs = require('fs'), U = "(auth != null && auth.token.email === 'unei@example.com')";
const has = p => `(auth != null && ${p}.child('mail').isString() && auth.token.email === ${p}.child('mail').val())`; // そのログインが今も有効か
const K = has("root.child('staff').child($meet)"), V = has("root.child('pub').child($meet)");
const org = m => { const o = `root.child('orgs').child(${m}.child('org').val().replace('"', ''))`; return `(auth != null && ${m}.child('org').isString() && ${o}.child('mail').isString() && auth.token.email === ${o}.child('mail').val())`; }; // 大会 m を作った大会運営か
const O = org("root.child('meets').child($meet)"), res = "newData.isString() && newData.val().length < ";
const R = { rules: {
  meets: { '.indexOn': ['org'],
    '.read': `${U} || (auth != null && query.orderByChild === 'org' && query.equalTo !== null && root.child('orgs').child(query.equalTo.replace('"', '')).child('mail').isString() && auth.token.email === root.child('orgs').child(query.equalTo.replace('"', '')).child('mail').val())`,
    '.write': U,
    $meet: { '.read': `${K} || ${org('data')}`, '.write': `(data.exists() || newData.exists()) && (!data.exists() || ${org('data')}) && (!newData.exists() || ${org('newData')})` } },
  events: { $meet: { '.read': [U, K, V, O].join(' || '), '.write': `${U} || ${O}`,
    $ev: { res: { $k: { '.write': `${K} && root.child('events').child($meet).child($ev).child('f').exists()`, '.validate': res + 2000 } } } } },
  pub: { '.write': U, $meet: { '.read': has('data'), '.write': O } },
  staff: { '.write': U, $meet: { '.write': O } },
  orgs: { '.read': U, '.write': U, $org: { '.read': has('data') } },
  live: { '.read': true, $meet: { $court: { '.write': [U, K, O].join(' || '), '.validate': res + 3000 } } } } };
fs.writeFileSync(__dirname + '/database.rules.json', JSON.stringify(R, null, 2) + '\n');
