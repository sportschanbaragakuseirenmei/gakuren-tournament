/* ===== 専用データベース（Firebase Realtime Database） =====
   meets/<大会>/<項目> と events/<大会>/<種目>/f/<項目>、events/<大会>/<種目>/res/<試合> に、値をJSONの文字列で置く。
   結果は1試合ずつ「見ていた内容から変わっていなければ書く」。送れない間は端末に残し、つながったら送る。 */
function fbStore(cfg, H) {
  const app = firebase.initializeApp(cfg), auth = app.auth(), db = app.database(); if (window.FB_EMU) { auth.useEmulator('http://127.0.0.1:' + FB_EMU.auth, { disableWarnings: true }); db.useEmulator('127.0.0.1', FB_EMU.db); }
  const ROLE = { 'unei@example.com': 'admin', 'kakari@example.com': 'court' }, QK = 'gakurenTBq/', me = sessionStorage.tbTab || (sessionStorage.tbTab = Math.random().toString(36).slice(2));
  let q = [], cur = null, off = null, on = false, raw = {}, seen = {}, tick = 0, lost = 0, got = false;
  try { Object.keys(localStorage).filter(k => k.startsWith(QK)).forEach(k => { q.push(...JSON.parse(localStorage[k])); localStorage.removeItem(k); }); } catch (e) {}
  const keep = () => { try { if (q.length) localStorage[QK + me] = JSON.stringify(q.map(({ go, ...o }) => o)); else localStorage.removeItem(QK + me); } catch (e) {} H.net(on, q.length + lost); };
  keep();
  const P = s => { try { return JSON.parse(s); } catch (e) { return null; } }, pack = o => { const r = {}; for (const k in o) if (o[k] !== undefined) r[k] = JSON.stringify(o[k]); return r; };
  const later = () => { if (!tick) tick = setTimeout(() => { tick = 0; H.render(); }, 30); };
  // 届いた内容に、まだ送れていない自分の入力を重ねて画面に出す
  const apply = () => { const out = {}; for (const id in raw) { const e = raw[id] || {}; if (!e.f) continue; const s = seen[id] = seen[id] || {}, o = { res: {} }, g = (k, v) => { const c = s[k]; return c && c[0] === v ? c[1] : (s[k] = [v, P(v)])[1]; }; for (const k in e.f) o[k] = g('f/' + k, e.f[k]); for (const k in e.res || {}) o.res[k] = g('r/' + k, e.res[k]); out[id] = JSON.parse(JSON.stringify(o)); }
    q.forEach(o => { if (o.m === cur && out[o.e]) out[o.e].res[o.k] = P(o.v); }); H.events(out); };
  const wr = p => { lost++; keep(); return p.catch(e => { H.note(/PERMISSION/i.test(e.code || e.message) ? '保存できませんでした。この操作は「運営」でログインすると行えます。' : '保存できませんでした。通信を確認して、もう一度行ってください。'); }).then(() => { lost--; keep(); }); };
  const flush = () => { if (!on || !S.role) return; const busy = new Set(); for (const o of q) { const id = o.m + '/' + o.e + '/' + o.k; if (busy.has(id)) continue; busy.add(id); if (o.go) continue; o.go = true;
    db.ref('events/' + o.m + '/' + o.e + '/res/' + o.k).transaction(c => c === null || c === o.b ? o.v : undefined, null, false).then(r => { const c = r.snapshot.val(); q = q.filter(x => x !== o); 
      if (!r.committed && c !== o.v) { q = q.filter(x => x.m !== o.m || x.e !== o.e || x.k !== o.k); H.conflict(o, P(c)); } else if (o.b !== null && o.m === cur && raw[o.e]) (raw[o.e].res = raw[o.e].res || {})[o.k] = c;
      keep(); if (o.m === cur) { apply(); later(); } flush(); }, e => { o.go = false; if (/permission/i.test(e.code || e.message)) { q = q.filter(x => x !== o); H.note('結果を保存できませんでした。種目が消されたか、ログインが切れています。'); keep(); apply(); later(); } else setTimeout(flush, 1500); }); } };
  const S = { kind: 'fb', role: '',
    put(c, id) { const o = JSON.parse(JSON.stringify(H.bag(c)[id])); if (c === 'meets') return wr(db.ref('meets/' + id).set(pack(o))); const { res, ...f } = o; q = q.filter(x => x.e !== id); return wr(db.ref('events/' + o.meet + '/' + id).set({ f: pack(f), res: pack(res || {}) })); },
    patch(c, id, d) { const o = H.bag(c)[id]; if (c === 'meets') return wr(db.ref('meets/' + id).update(pack(d))); const { res, ...f } = d, r = raw[id] && raw[id].res || {};
      if (Object.keys(f).length) { const u = {}; for (const k in f) u[k] = JSON.stringify(o[k]); wr(db.ref('events/' + o.meet + '/' + id + '/f').update(u)); }
      for (const k in res || {}) { const v = JSON.stringify(o.res[k]), L = q.filter(x => x.e === id && x.k === k), l = L[L.length - 1]; if (l && !l.go) l.v = v; else q.push({ m: o.meet, e: id, k, b: l ? l.v : r[k] === undefined ? null : r[k], v }); }
      keep(); flush(); },
    del(c, id, o) { q = q.filter(x => x.e !== id); return wr(db.ref(c === 'meets' ? 'meets/' + id : 'events/' + o.meet + '/' + id).remove()); },
    watch(m) { if (m === cur || !S.role) return; cur = m; if (off) off(); off = null; raw = {}; seen = {}; H.events({}); if (!m) return; const r = db.ref('events/' + m), f = r.on('value', s => { raw = s.val() || {}; apply(); later(); }, () => H.note('種目を読み込めませんでした。ページを開き直してください。')); off = () => r.off('value', f); },
    login: (role, pw) => auth.signInWithEmailAndPassword(role === 'admin' ? 'unei@example.com' : 'kakari@example.com', pw), logout: () => auth.signOut(),
    // スプレッドシートを読むときだけ、別にGoogleの許可をもらう
    async google() { const a = firebase.apps.find(x => x.name === 'sheets') || firebase.initializeApp(cfg, 'sheets'), p = new firebase.auth.GoogleAuthProvider(); p.addScope('https://www.googleapis.com/auth/spreadsheets.readonly'); p.setCustomParameters({ prompt: 'select_account' }); const r = await a.auth().signInWithPopup(p); a.auth().signOut(); return { token: r.credential.accessToken, email: (r.user && r.user.email) || '' }; },
    pending: () => q.length + lost };
  db.ref('.info/connected').on('value', s => { on = !!s.val(); H.net(on, q.length + lost); if (on) flush(); });
  let mo = null; auth.onAuthStateChanged(u => { S.role = u ? ROLE[u.email] || '' : ''; if (mo) db.ref('meets').off('value', mo); mo = null; if (off) off(); off = null; cur = null; raw = {}; H.meets({}); H.events({}); if (!S.role) { got = true; H.ready(true); return H.render(); }
    mo = db.ref('meets').on('value', s => { const v = s.val() || {}, o = {}; for (const id in v) { o[id] = {}; for (const k in v[id]) o[id][k] = P(v[id][k]); } H.meets(o); H.ready(true); H.render(); flush(); }, () => H.note('データを読み込めませんでした。ページを開き直してください。')); });
  addEventListener('beforeunload', e => { if (lost) e.preventDefault(); });
  return S;
}
