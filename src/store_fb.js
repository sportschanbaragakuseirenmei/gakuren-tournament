/* ===== 専用データベース（Firebase Realtime Database） =====
   meets/<大会>/<項目> と events/<大会>/<種目>/f/<項目>、events/<大会>/<種目>/res/<試合> に、値をJSONの文字列で置く。
   結果は1試合ずつ「見ていた内容から変わっていなければ書く」。送れない間は端末に残し、つながったら送る。 */
/* kind：'v' 選手用 / 'k' コート係用 / 'o' 大会運営（自分が作った大会だけの運営） / '' 全体の運営。
   大会運営は orgs/<番号>={name,mail,pass} に置き、その人が作った大会の org にその番号が入る。守るのはデータベースのルール。code：URLに入る「大会-乱数」。
   大会ごとに v-<code>@example.com や k-<code>@example.com のログインを作り、その大会だけを使えるようにする */
function fbStore(cfg, H, kind = '', code = '') {
  const self = kind === 'm'; // 受付フォームから自分で登録した大会運営。番号は u<uid>、ログインは本人のメール。入ったあとは 'o' と同じ
  const mailOf = (k, c) => k + '-' + c + '@example.com',  NODE = { v: 'pub', k: 'staff' }; let only = code.split('-')[0];
  const app = firebase.initializeApp(cfg, kind ? 'page-' + kind + '-' + code : undefined), // ログインはURLごとに分ける。同じ名前だと、別のURLを開いたタブどうしでログアウトさせ合う
     auth = app.auth(), db = app.database(); if (window.FB_EMU) { auth.useEmulator('http://127.0.0.1:' + FB_EMU.auth, { disableWarnings: true }); db.useEmulator('127.0.0.1', FB_EMU.db); }
  if (self) { kind = 'o'; auth.languageCode = 'ja'; }
  let MAIL = self ? '' : kind ? mailOf(kind, code) : 'unei@example.com'; const ROLE = { [MAIL]: { v: 'view', k: 'court' }[kind] || 'admin' }, QK = 'gakurenTBq/' + (self ? 'mail' : code || 'unei') + '/', me = sessionStorage.tbTab || (sessionStorage.tbTab = Math.random().toString(36).slice(2));
  db.goOffline(); // 同時接続の枠（無料は100台）を使うのは、運営とコート係だけにする
  let q = [], cur = null, off = null, on = false, raw = {}, seen = {}, tick = 0, lost = 0, got = false;
  if (kind !== 'v') try { Object.keys(localStorage).filter(k => k.startsWith(QK)).forEach(k => { q.push(...JSON.parse(localStorage[k])); localStorage.removeItem(k); }); } catch (e) {}
  const keep = () => { try { if (q.length) localStorage[QK + me] = JSON.stringify(q.map(({ go, ...o }) => o)); else localStorage.removeItem(QK + me); } catch (e) {} H.net(on, q.length + lost); };
  keep();
  const P = s => { try { return JSON.parse(s); } catch (e) { return null; } }, pack = o => { const r = {}; for (const k in o) if (o[k] !== undefined) r[k] = JSON.stringify(o[k]); return r; };
  const later = () => { if (!tick) tick = setTimeout(() => { tick = 0; H.render(); }, 30); };
  // 届いた内容に、まだ送れていない自分の入力を重ねて画面に出す
  const apply = () => { const out = {}; for (const id in raw) { const e = raw[id] || {}; if (!e.f) continue; const s = seen[id] = seen[id] || {}, o = { res: {} }, g = (k, v) => { const c = s[k]; return c && c[0] === v ? c[1] : (s[k] = [v, P(v)])[1]; }; for (const k in e.f) o[k] = g('f/' + k, e.f[k]); for (const k in e.res || {}) o.res[k] = g('r/' + k, e.res[k]); out[id] = JSON.parse(JSON.stringify(o)); }
    q.forEach(o => { if (o.m === cur && out[o.e]) out[o.e].res[o.k] = P(o.v); }); H.events(out); };
  const wr = p => { lost++; keep(); return p.catch(e => { H.note(/PERMISSION/i.test(e.code || e.message) ? '保存できませんでした。ログインし直すか、データベースのルールが新しいものか確認してください。' : '保存できませんでした。通信を確認して、もう一度行ってください。'); }).then(() => { lost--; keep(); }); };
  const flush = () => { if (!on || !S.role) return; const busy = new Set(); for (const o of q) { const id = o.m + '/' + o.e + '/' + o.k; if (busy.has(id)) continue; busy.add(id); if (o.go) continue; o.go = true;
    db.ref('events/' + o.m + '/' + o.e + '/res/' + o.k).transaction(c => c === null || c === o.b ? o.v : undefined, null, false).then(r => { const c = r.snapshot.val(); q = q.filter(x => x !== o); 
      if (!r.committed && c !== o.v) { q = q.filter(x => x.m !== o.m || x.e !== o.e || x.k !== o.k); H.conflict(o, P(c)); } else if (o.b !== null && o.m === cur && raw[o.e]) (raw[o.e].res = raw[o.e].res || {})[o.k] = c;
      keep(); if (o.m === cur) { apply(); later(); } flush(); }, e => { o.go = false; if (/permission/i.test(e.code || e.message)) { q = q.filter(x => x !== o); H.note('結果を保存できませんでした。種目が消されたか、ログインが切れています。'); keep(); apply(); later(); } else setTimeout(flush, 1500); }); } };
  /* 選手・観覧：つなぎっぱなしにせず、開いたときと更新のときだけ読む */
  const base = window.FB_EMU ? ['http://127.0.0.1:' + FB_EMU.db, 'ns=' + new URL(cfg.databaseURL).hostname.split('.')[0] + '&'] : [cfg.databaseURL.replace(/\/$/, ''), ''];
  const get = async p => { const r = await fetch(`${base[0]}/${p}.json?${base[1]}auth=${await auth.currentUser.getIdToken()}`); if (!r.ok) throw Error(r.status); return r.json(); };
  let at = 0, busy = false;
  const V = { at: () => at, async pull(ev) { if (busy || S.role !== 'view') return; busy = true; const id = only; try {
      if (ev && cur && raw[ev]) { const r = await get('events/' + id + '/' + ev); if (r) raw[ev] = r; else delete raw[ev]; }
      else { const p = await get('pub/' + id), r = await get('events/' + id) || {}; H.meets(p ? { [id]: P(p.i) || {} } : {}); cur = id; raw = r; }
      apply(); at = Date.now(); H.note(''); } catch (e) { if (/^40[13]$/.test(e.message)) { H.meets({}); raw = {}; cur = null; H.events({}); at = Date.now(); H.note(''); } else if (S.role) H.note('最新の内容を読めませんでした。通信を確認して「最新にする」を押してください。'); } H.ready(true); busy = false; H.render(); } };
  const info = o => JSON.stringify({ name: o.name || '', date: o.date || '', made: o.made || 0 });
  // 大会専用などのログインを作る。画面のログインはそのまま
  const mk = async (mail, pw) => { const a = firebase.apps.find(x => x.name === 'mk') || firebase.initializeApp(cfg, 'mk'), au = a.auth(); if (window.FB_EMU && !a.emu) { a.emu = 1; au.useEmulator('http://127.0.0.1:' + FB_EMU.auth, { disableWarnings: true }); } await au.setPersistence('none'); await au.createUserWithEmailAndPassword(mail, pw); au.signOut(); }, rnd = () => Math.random().toString(36).slice(2, 8);
  const S = { kind: 'fb', role: '', view: V, top: !kind,
    put(c, id) { const o = JSON.parse(JSON.stringify(H.bag(c)[id])); if (c === 'meets') { if (kind === 'o') o.org = only; return wr(db.ref('meets/' + id).set(pack(o))); } const { res, ...f } = o; q = q.filter(x => x.e !== id); return wr(db.ref('events/' + o.meet + '/' + id).set({ f: pack(f), res: pack(res || {}) })); },
    patch(c, id, d) { const o = H.bag(c)[id]; if (c === 'meets') return wr(db.ref('meets/' + id).update(pack(d)).then(() => o.share && ('name' in d || 'date' in d) ? db.ref('pub/' + id + '/i').set(info(o)) : 0)); const { res, ...f } = d, r = raw[id] && raw[id].res || {};
      if (Object.keys(f).length) { const u = {}; for (const k in f) u[k] = JSON.stringify(o[k]); wr(db.ref('events/' + o.meet + '/' + id + '/f').update(u)); }
      for (const k in res || {}) { const v = JSON.stringify(o.res[k]), L = q.filter(x => x.e === id && x.k === k), l = L[L.length - 1]; if (l && !l.go) l.v = v; else q.push({ m: o.meet, e: id, k, b: l ? l.v : r[k] === undefined ? null : r[k], v }); }
      keep(); flush(); },
    del(c, id, o) { q = q.filter(x => x.e !== id); if (c === 'meets' && o) { if (o.share) wr(db.ref('pub/' + id).remove()); if (o.staff) wr(db.ref('staff/' + id).remove()); } return wr(db.ref(c === 'meets' ? 'meets/' + id : 'events/' + o.meet + '/' + id).remove()); },
    watch(m) { if (m === cur || !S.role || S.role === 'view') return; cur = m; if (off) off(); off = null; raw = {}; seen = {}; H.events({}); if (!m) return; const r = db.ref('events/' + m), f = r.on('value', s => { raw = s.val() || {}; apply(); later(); }, () => kind === 'o' ? stop() : H.note('種目を読み込めませんでした。ページを開き直してください。')); off = () => r.off('value', f); },
    login: pw => auth.signInWithEmailAndPassword(MAIL, pw), logout: () => auth.signOut(),
    // 大会専用のログインを作る（k：'v' 選手用、'k' コート係用）。作り直すと、前のURLと合言葉では見えなくなる
    async share(k, id, o, pw) { const c = id + '-' + rnd(); await mk(mailOf(k, c), pw); await db.ref(NODE[k] + '/' + id).set({ ...(k === 'v' ? { i: info(o) } : {}), mail: mailOf(k, c) }); return c; },
    // 大会運営。作り直すと前のURLは使えなくなり、大会はそのまま引き継ぐ。止めると、名前だけ残してログインを無効にする
    async orgSet(id, name, pw) { const add = !id, c = (id = id || 'g' + Date.now().toString(36) + rnd()) + '-' + rnd(); await db.ref('orgs/' + id + '/name').set(name); try { await mk(mailOf('o', c), pw); } catch (e) { if (add) db.ref('orgs/' + id).remove(); throw e; } await db.ref('orgs/' + id).set({ name, mail: mailOf('o', c), code: c, pass: pw }); return id; },
    // 受付フォームから登録した人（u…）は、止めるときにメールを控えておき、再開で戻す。一覧から消すときは申し込みも消し、もう一度入るには申込用の合言葉が要る
    orgOff: async (id, name) => { const w = id[0] === 'u' && name && (await db.ref('orgs/' + id).once('value')).val() || {}, m = w.mail; await db.ref('orgs/' + id).set(name ? { name, ...(m ? { was: m } : {}), ...(w.no ? { no: w.no } : {}) } : null); if (!name && id[0] === 'u') await db.ref('apply/req/' + id.slice(1)).remove(); },
    orgOn: (id, o) => db.ref('orgs/' + id).set({ name: o.name, mail: o.was, ...(o.no ? { no: o.no } : {}) }),
    setKey: k => db.ref('apply/key').set(k || null),
    st: '', who: '',
    // 申し込み：ログインを作り、申込用の合言葉が合っていれば申し込みを残して、認証メールを送る。合わなければログインごと消す
    async join(name, no, key, mail, pw, agree) { hold = true; try { const u = (await auth.createUserWithEmailAndPassword(mail, pw)).user; try { await send('apply/req/' + u.uid, { name, no, key, mail: u.email, at: Date.now(), agree }); } catch (e) { await u.delete().catch(() => {}); throw e.message === '401' ? { code: 'join/key' } : e; } await S.mailTo(u).catch(() => { S.bad = true; }); } finally { hold = false; await enter(auth.currentUser); } },
    async mailTo(u = auth.currentUser) { S.bad = false; const back = { url: location.origin + location.pathname + '?u=1' }; try { await u.sendEmailVerification(back); } catch (e) { if (/continue-ur/.test(e.code)) await u.sendEmailVerification(); else throw e; } },
    signin: (mail, pw) => auth.signInWithEmailAndPassword(mail, pw), async check() { await auth.currentUser.reload(); await auth.currentUser.getIdToken(true); await enter(auth.currentUser); }, forgot: mail => auth.sendPasswordResetEmail(mail),
    unshare: (k, id) => db.ref(NODE[k] + '/' + id).remove(),
    // スプレッドシートを読むときだけ、別にGoogleの許可をもらう
    async google() { const a = firebase.apps.find(x => x.name === 'sheets') || firebase.initializeApp(cfg, 'sheets'), p = new firebase.auth.GoogleAuthProvider(); p.addScope('https://www.googleapis.com/auth/spreadsheets.readonly'); p.setCustomParameters({ prompt: 'select_account' }); const r = await a.auth().signInWithPopup(p); a.auth().signOut(); return { token: r.credential.accessToken, email: (r.user && r.user.email) || '' }; },
    // モニター表示用。live/<大会>/<コート> は誰でも読める。書けないとき（ルールが古いなど）は、入力のじゃまをしないよう黙って諦める
    live(m, c, j) { if (S.role && S.role !== 'view') db.ref('live/' + m + '/' + c).set(j).catch(() => {}); }, skew: () => skew,
    pending: () => q.length + lost };
  let hold = false;
  const send = async (p, v) => { const r = await fetch(`${base[0]}/${p}.json?${base[1]}auth=${await auth.currentUser.getIdToken()}`, { method: 'PUT', body: JSON.stringify(v) }); if (!r.ok) throw Error(r.status); };
  // 自分で登録した人が入るところ。メールの確認が済んでいれば、最初の1回だけ大会運営として登録する
  const enter = async u => { if (hold) return; S.st = ''; S.who = u ? u.email : ''; if (!u) return boot(u); only = 'u' + u.uid; MAIL = u.email;
    if (!u.emailVerified) S.st = 'wait'; else try { let w = await get('orgs/' + only).catch(e => { if (e.message !== '401') throw e; return null; }); if (!w) { const q = await get('apply/req/' + u.uid); if (q) { await u.getIdToken(true); await send('orgs/' + only, { name: q.name, mail: u.email, ...(q.no ? { no: q.no } : {}) }).then(() => { w = { mail: MAIL }; }, e => { if (e.message !== '401') throw e; }); } } if (!w || w.mail !== MAIL) S.st = 'stop'; } catch (e) { S.st = 'net'; }
    boot(u); };
  let skew = 0; db.ref('.info/serverTimeOffset').on('value', s => { skew = s.val() || 0; }); // 端末の時計のずれ。モニターに送る時刻を直すのに使う
  db.ref('.info/connected').on('value', s => { on = !!s.val(); H.net(on || !S.role || S.role === 'view', q.length + lost); if (on) flush(); });
  // 止められた大会運営は、開いている画面からも出す
  const stop = () => { if (!S.role) return; H.note(self ? 'このアカウントは使えなくなっています。全体の運営に確認してください。' : 'このURLは使えなくなっています。全体の運営に確認してください。'); auth.signOut(); };
  const orgs = () => { const r = db.ref(kind ? 'orgs/' + only : 'orgs'), f = r.on('value', s => { const w = s.val(); if (kind) { if (!w || w.mail !== MAIL) return stop(); H.orgs({ [only]: w }); } else H.orgs(w || {}); later(); }, () => { if (kind) stop(); else H.orgs(null); }); return () => r.off('value', f); };
  const keyOn = () => { const r = db.ref('apply/key'), f = r.on('value', s => { S.key = s.val() || ''; later(); }, () => { S.key = undefined; }); return () => r.off('value', f); };
  let mo = null, oo = null; const boot = u => { S.role = self ? (u && !S.st ? 'admin' : '') : u ? ROLE[u.email] || '' : ''; if (u && code && !S.role) return auth.signOut(); // 別の大会のログインが残っていたら入り直す
    const mr = kind === 'o' ? db.ref('meets').orderByChild('org').equalTo(JSON.stringify(only)) : db.ref(kind ? 'meets/' + only : 'meets'); if (mo) mr.off('value', mo); mo = null; if (oo) oo(); oo = null; if (off) off(); off = null; cur = null; raw = {}; H.meets({}); H.events({}); at = 0; busy = false; if (S.role && S.role !== 'view') db.goOnline(); else db.goOffline(); if (!S.role) { got = true; H.ready(true); return H.render(); } if (S.role === 'view') return V.pull();
    if (!kind || kind === 'o') { if (kind) H.note(''); const a = orgs(), b = kind ? () => {} : keyOn(); oo = () => { a(); b(); }; }
    mo = mr.on('value', s => { const w = s.val(), v = kind && kind !== 'o' ? w ? { [only]: w } : {} : w || {}, o = {}; for (const id in v) { o[id] = {}; for (const k in v[id]) o[id][k] = P(v[id][k]); } H.meets(o); H.ready(true); H.render(); flush(); }, () => { if (kind === 'o') { H.ready(true); return stop(); } H.meets({}); H.ready(true); H.render(); H.note(kind ? 'このURLは使えなくなっています。運営に新しいURLを確認してください。' : 'データを読み込めませんでした。ページを開き直してください。'); }); };
  auth.onAuthStateChanged(self ? enter : boot);
  addEventListener('beforeunload', e => { if (lost) e.preventDefault(); });
  return S;
}
