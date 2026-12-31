/* ===== 対戦表エンジン（画面に依存しない計算だけ） =====
 * 種目 ev = { players:[{id,name,univ,no,seed,grp}], fmt:'single'|'double'|'league'|'leagueko'|'swiss',
 *   rds:[[[id,id],[id,null]]] スイス式の回戦ごとの組（null は不戦勝）, out:[id] スイス式の途中棄権,
 *   opt:{...}, slots:[id|null], groups:[[id]], res:{試合キー:{a,b,w,sa,sb,kind,memo,court}}, man:{組:[id]} }
 * 表は slots / groups と res から毎回計算し直す。途中の結果を直すと、その先も自動で変わる。 */
const DEF_OPT = { third: true, reset: true, need: 1, needSF: 1, needF: 2, needP: 1,
  groups: 2, advance: 2, draw: false, ptW: 3, ptD: 1, ptL: 0,
  tie: 'h2h', draw_mode: 'random', separate: true, rounds: 0 };
const pow2 = n => { let s = 2; while (s < n) s *= 2; return s; };
function seedOrder(size) {
  let a = [1];
  while (a.length < size) { const m = a.length * 2 + 1; a = a.flatMap((x, i) => i % 2 ? [m - x, x] : [x, m - x]); }
  return a;
}
function shuffle(a, rnd) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* entries:[{v,key,seed}] を 2^k の枠に置く。戻り値は v または null（不戦） */
function place(entries, { random = false, separate = false, rnd = Math.random } = {}) {
  const n = entries.length, size = pow2(n), K = Math.log2(size), so = seedOrder(size);
  const out = Array(size).fill(null), fixed = Array(size).fill(false);
  const seeded = entries.filter(e => e.seed > 0).sort((x, y) => x.seed - y.seed);
  let rest = entries.filter(e => !(e.seed > 0));
  seeded.forEach((e, i) => { const p = so.indexOf(i + 1); out[p] = e; fixed[p] = true; });
  const free = []; so.forEach((s, p) => { if (s <= n && !out[p]) free.push(p); });
  if (random) rest = shuffle(rest, rnd);
  if (!separate) { free.forEach((p, i) => { out[p] = rest[i]; }); return out.map(e => e ? e.v : null); }
  // 同じ大学が早く当たるほど重い罰点をつけ、合計が小さくなるように置く
  const cnt = new Map(), at = (k, r, b) => cnt.get(k + '|' + r + '|' + b) || 0;
  const add = (k, p, d) => { if (k) for (let r = 0; r <= K; r++) { const q = k + '|' + r + '|' + (p >> r); cnt.set(q, (cnt.get(q) || 0) + d); } };
  const cost = (k, p) => { if (!k) return 0; let c = 0; for (let r = 1; r <= K; r++) c += (at(k, r, p >> r) - at(k, r - 1, p >> (r - 1))) * 4 ** (K - r); return c; };
  out.forEach((e, p) => e && add(e.key, p, 1));
  const size_ = {}; rest.forEach(e => { size_[e.key] = (size_[e.key] || 0) + 1; });
  const big = rest.map((e, i) => ({ e, i })).sort((x, y) => size_[y.e.key] - size_[x.e.key] || (x.e.key < y.e.key ? -1 : x.e.key > y.e.key ? 1 : x.i - y.i));
  const pool = random ? shuffle(free, rnd) : free.slice();
  for (const { e } of big) {
    let bi = 0, bc = Infinity;
    pool.forEach((p, i) => { const c = cost(e.key, p); if (c < bc) { bc = c; bi = i; } });
    const p = pool.splice(bi, 1)[0]; out[p] = e; add(e.key, p, 1);
  }
  const mv = so.map((s, p) => p).filter(p => out[p] && !fixed[p]);
  if (mv.length > 1) for (let t = 0, T = Math.min(20000, mv.length * 60); t < T; t++) {
    const p = random ? mv[Math.floor(rnd() * mv.length)] : mv[t % mv.length], q = random ? mv[Math.floor(rnd() * mv.length)] : mv[(t * 7 + 3) % mv.length];
    const x = out[p], y = out[q]; if (p === q || x.key === y.key) continue;
    add(x.key, p, -1); add(y.key, q, -1);
    if (cost(x.key, q) + cost(y.key, p) < cost(x.key, p) + cost(y.key, q)) { out[p] = y; out[q] = x; add(x.key, q, 1); add(y.key, p, 1); }
    else { add(x.key, p, 1); add(y.key, q, 1); }
  }
  return out.map(e => e ? e.v : null);
}

const gname = i => i < 26 ? String.fromCharCode(65 + i) : 'G' + (i + 1);
function makeGroups(players, o, rnd = Math.random) {
  const named = [...new Set(players.map(p => p.grp).filter(Boolean))].sort();
  if (named.length > 1 && players.every(p => p.grp)) return named.map(g => players.filter(p => p.grp === g).map(p => p.id));
  const G = Math.max(1, Math.min(o.groups || 1, Math.floor(players.length / 2)));
  const cap = Array.from({ length: G }, (_, i) => Math.floor(players.length / G) + (i < players.length % G ? 1 : 0));
  const gs = cap.map(() => []);
  const seeded = players.filter(p => p.seed > 0).sort((a, b) => a.seed - b.seed);
  seeded.forEach((p, i) => { const r = Math.floor(i / G), c = i % G; let g = r % 2 ? G - 1 - c : c; while (gs[g].length >= cap[g]) g = (g + 1) % G; gs[g].push(p); });
  let rest = players.filter(p => !(p.seed > 0));
  if (o.draw_mode === 'random') rest = shuffle(rest, rnd);
  if (o.separate) { const c = {}; rest.forEach(p => { c[keyOf(p)] = (c[keyOf(p)] || 0) + 1; }); rest = rest.map((p, i) => ({ p, i })).sort((x, y) => c[keyOf(y.p)] - c[keyOf(x.p)] || (keyOf(x.p) < keyOf(y.p) ? -1 : keyOf(x.p) > keyOf(y.p) ? 1 : x.i - y.i)).map(x => x.p); }
  for (const p of rest) {
    let b = -1, bs;
    gs.forEach((g, i) => { if (g.length >= cap[i]) return; const s = [o.separate && keyOf(p) ? g.filter(q => keyOf(q) === keyOf(p)).length : 0, o.draw_mode === 'order' && !o.separate ? i : g.length / cap[i], i]; if (b < 0 || s[0] < bs[0] || s[0] === bs[0] && (s[1] < bs[1] || s[1] === bs[1] && s[2] < bs[2])) { b = i; bs = s; } });
    gs[b].push(p);
  }
  return gs.map(g => g.map(p => p.id));
}
/* 「同じ大学」の判定。選手番号の頭2文字は大学ごとに決まっているので、「個人参加」でも所属が分かる */
/* ----- スイス式 -----
 * 全員が毎回戦を行い、勝ち点の近い相手と当たる。1度当たった相手とは当たらない。次の回戦の組は、前の回戦が全部終わってから作って rds に残す。 */
const swissMax = n => Math.max(1, Math.min(15, n % 2 ? n : n - 1));
const swissAuto = n => Math.min(swissMax(n), Math.max(1, Math.ceil(Math.log2(Math.max(2, n)))));
const swissRounds = ev => Math.max((ev.rds || []).length, Math.min(swissMax(ev.players.length), (ev.opt || {}).rounds || swissAuto(ev.players.length)));
const swissIn = ev => ev.players.filter(p => !(ev.out || []).includes(p.id));
/* 罰点の合計が最小になる組を選ぶ。14人以下は全部の組み方を調べ、それより多いときは入れ替えで改善する */
function bestPairs(ids, cost, rnd) {
  const n = ids.length, C = ids.map((a, i) => ids.map((b, j) => i < j ? cost(a, b) + rnd() * .5 : 0)), c = (i, j) => i < j ? C[i][j] : C[j][i];
  if (n <= 14) { const F = new Float64Array(1 << n).fill(Infinity), B = new Int8Array(1 << n), all = (1 << n) - 1; F[all] = 0;
    for (let s = all - 1; s >= 0; s--) { let i = 0; while (s >> i & 1) i++; for (let j = i + 1; j < n; j++) if (!(s >> j & 1)) { const v = c(i, j) + F[s | 1 << i | 1 << j]; if (v < F[s]) { F[s] = v; B[s] = j; } } }
    const out = []; for (let s = 0; s !== all;) { let i = 0; while (s >> i & 1) i++; out.push([ids[i], ids[B[s]]]); s |= 1 << i | 1 << B[s]; } return out; }
  let best = null, bv = Infinity;
  for (let t = 0; t < 24; t++) { const o = ids.map((_, i) => [i, i + rnd() * t]).sort((x, y) => x[1] - y[1]).map(x => x[0]), P = []; for (let i = 0; i < n; i += 2) P.push([o[i], o[i + 1]]);
    for (let go = true; go;) { go = false; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const [a, b] = P[i], [d, e] = P[j], v = c(a, b) + c(d, e), x = c(a, d) + c(b, e), y = c(a, e) + c(b, d); if (Math.min(x, y) < v - 1e-6) { [P[i], P[j]] = x <= y ? [[a, d], [b, e]] : [[a, e], [b, d]]; go = true; } } }
    const v = P.reduce((q, [a, b]) => q + c(a, b), 0); if (v < bv) { bv = v; best = P; } }
  return best.map(p => p.sort((a, b) => a - b).map(i => ids[i]));
}
const byePt = o => o.ptB == null ? o.ptW : o.ptB; // 不戦勝の点。決めていなければ勝ちと同じ
function swissPair(ev, rnd = Math.random) {
  const o = { ...DEF_OPT, ...ev.opt }, rds = ev.rds || [], P = swissIn(ev), by = Object.fromEntries(P.map(p => [p.id, p])), bye = (id, b) => b ? [id, null] : null;
  if (!rds.length) {
    let L = P.slice(); if (o.draw_mode === 'order') { const out = []; for (let i = 0; i < L.length; i += 2) out.push([L[i].id, L[i + 1] ? L[i + 1].id : null]); return out; }
    L = shuffle(L, rnd); let b = null; if (L.length % 2) { const i = L.findIndex(p => !(p.seed > 0)); b = L.splice(Math.max(0, i), 1)[0]; }
    const r = bestPairs(L.map(p => p.id), (x, y) => (by[x].seed > 0 && by[y].seed > 0 ? 1000 : 0) + (o.separate && keyOf(by[x]) && keyOf(by[x]) === keyOf(by[y]) ? 10 : 0), rnd); return b ? [...r, bye(b.id, 1)] : r;
  }
  const T = solve(ev).st.S.rows, pt = Object.fromEntries(T.map(r => [r.id, r.pts / (o.ptW || 1)])), met = {}, had = new Set();
  rds.forEach(R => R.forEach(([a, b]) => { if (!b) return had.add(a); met[a + '|' + b] = met[b + '|' + a] = (met[a + '|' + b] || 0) + 1; }));
  const L = T.map(r => r.id).filter(id => by[id]); let b = null;
  // 不戦勝は、その時点で勝ち点がいちばん低い人の中から選ぶ。その中では、まだ不戦勝のない人、順位が下の人の順で、まったく同じなら抽選
  if (L.length % 2) { const Q = T.filter(r => by[r.id]), lo = Math.min(...Q.map(r => r.pts)); let c = Q.filter(r => r.pts === lo); if (c.some(r => !had.has(r.id))) c = c.filter(r => !had.has(r.id)); const k = Math.max(...c.map(r => r.rank)); c = c.filter(r => r.rank === k); b = c[Math.floor(rnd() * c.length)].id; L.splice(L.indexOf(b), 1); }
  const r = bestPairs(L, (x, y) => 1e6 * (met[x + '|' + y] || 0) + 1000 * (pt[x] - pt[y]) ** 2 + (o.separate && keyOf(by[x]) && keyOf(by[x]) === keyOf(by[y]) ? 10 : 0), rnd);
  return b ? [...r, bye(b, 1)] : r;
}
const rematches = ev => { const R = ev.rds || [], last = R[R.length - 1] || [], old = new Set(R.slice(0, -1).flat().filter(p => p[1]).map(p => p.slice().sort().join('|'))); return last.filter(p => p[1] && old.has(p.slice().sort().join('|'))); };
function buildSwiss(ev, o, ms) { ev.rds.forEach((R, i) => { let c = 0; const N = R.filter(p => p[1]).length; R.forEach(([a, b]) => { if (!b) return; ms.push({ k: i + 1 + '-' + (++c), sec: 'S', g: 'S', r: i + 1, R: swissRounds(ev), n: c, a: { t: 'P', id: a }, b: { t: 'P', id: b }, fr: (c - 1) / N, label: i + 1 + '回戦', need: o.need }); }); }); }
const keyOf = p => { const m = String(p.no || '').normalize('NFKC').toLowerCase().match(/^([a-z]{2})\d{2,4}$/); return m ? m[1] : /^(個人参加|個人|無所属)$/.test(p.univ || '') ? '' : p.univ || ''; };
function drawEvent(ev, rnd = Math.random) {
  const o = { ...DEF_OPT, ...ev.opt };
  if (ev.fmt === 'swiss') return { slots: null, groups: null, rds: [swissPair({ ...ev, rds: null, out: [] }, rnd)], out: [] };
  if (ev.fmt === 'single' || ev.fmt === 'double')
    return { slots: place(ev.players.map(p => ({ v: p.id, key: keyOf(p), seed: p.seed })), { random: o.draw_mode === 'random', separate: o.separate, rnd }), groups: null };
  return { slots: null, groups: makeGroups(ev.players, ev.fmt === 'league' && !o.multi ? { ...o, groups: o.groups } : o, rnd) };
}

/* 出どころ src: {t:'P',id} 選手 / {t:'W'|'L',m} 試合の勝者・敗者 / {t:'G',g,r} 組の順位 */
function koRounds(slots, pre, ms, sec) {
  let cur = slots, r = 0; const losers = [], R = Math.log2(slots.length);
  while (cur.length > 1) {
    r++; const nx = [], ls = []; let c = 0;
    for (let i = 0; i < cur.length; i += 2) {
      const a = cur[i], b = cur[i + 1];
      if (a && b) { const k = pre + r + '-' + (++c); ms.push({ k, sec, r, R, n: c, a, b, fr: i / cur.length }); nx.push({ t: 'W', m: k }); ls.push({ t: 'L', m: k }); }
      else { nx.push(a || b || null); ls.push(null); }
    }
    losers[r] = ls; cur = nx;
  }
  return { win: cur[0], losers, R };
}
const roundName = (r, R) => r === R ? '決勝' : r === R - 1 ? '準決勝' : r + '回戦';
function buildSingle(slots, o, ms) {
  const from = ms.length, { losers, R } = koRounds(slots, '', ms, 'W');
  for (const m of ms.slice(from)) { m.label = roundName(m.r, R); m.need = m.r === R ? o.needF : m.r === R - 1 ? o.needSF : o.need; }
  if (o.third && R > 1 && losers[R - 1][0] && losers[R - 1][1])
    ms.push({ k: 'P' + R + '-2', sec: 'P', r: R, R, n: 2, a: losers[R - 1][0], b: losers[R - 1][1], label: '3位決定戦', need: o.needP });
}
function buildDouble(slots, o, ms) {
  const { win, losers, R } = koRounds(slots, 'W', ms, 'W');
  for (const m of ms) { m.label = m.r === R ? '勝者側決勝' : '勝者側' + m.r + '回戦'; m.need = m.r === R ? o.needSF : o.need; }
  let lb = losers[1], lr = 0; const L = [];
  const step = pairs => { let j = 0; const nx = [], real = pairs.some(([a, b]) => a && b); if (real) lr++; let c = 0;
    for (const [a, b] of pairs) { const fr = j++ / pairs.length; if (a && b) { const k = 'L' + lr + '-' + (++c); const m = { k, sec: 'L', r: lr, n: c, a, b, fr, need: o.need }; ms.push(m); L.push(m); nx.push({ t: 'W', m: k }); } else nx.push(a || b || null); }
    return nx; };
  for (let r = 2; r <= R; r++) {
    lb = step(lb.reduce((p, x, i) => (i % 2 ? p[p.length - 1].push(x) : p.push([x]), p), []));
    let d = losers[r].slice(); const h = d.length / 2;
    if (r % 2 === 0) d.reverse(); else if (h >= 1) d = d.slice(h).concat(d.slice(0, h)); // 再戦を遅らせる並べ替え
    lb = step(d.map((x, i) => [x, lb[i]]));
  }
  for (const m of L) { m.R = lr; m.label = m.r === lr ? '敗者側決勝' : '敗者側' + m.r + '回戦'; if (m.r === lr) m.need = o.needSF; }
  if (win && lb[0]) {
    ms.push({ k: 'F-1', sec: 'F', r: 1, R: 1, n: 1, a: win, b: lb[0], label: '決勝', need: o.needF });
    if (o.reset) ms.push({ k: 'F-2', sec: 'F', r: 2, R: 2, n: 1, a: win, b: lb[0], label: '決勝（再戦）', need: o.needF, cond: 'F-1' });
  }
}
function buildLeague(groups, o, ms) {
  groups.forEach((ids, gi) => {
    const g = gname(gi), a = ids.slice(); if (a.length % 2) a.push(null);
    const N = a.length; let c = 0;
    for (let r = 1; r < N; r++) {
      for (let i = 0; i < N / 2; i++) { let x = a[i], y = a[N - 1 - i]; if (!x || !y) continue; if (i === 0 && r % 2 === 0) [x, y] = [y, x];
        c++; ms.push({ k: g + '-' + c, sec: 'G', g, gi, r, n: c, a: { t: 'P', id: x }, b: { t: 'P', id: y }, label: g + '組 第' + r + '節', need: o.need }); }
      a.splice(1, 0, a.pop());
    }
  });
}
function koFromGroups(groups, adv) {
  const es = [];
  for (let r = 1; r <= adv; r++) groups.forEach((g, gi) => { if (g.length >= r) es.push({ v: { t: 'G', g: gname(gi), r }, key: gname(gi), seed: r === 1 ? gi + 1 : 0 }); });
  return es.length > 1 ? place(es, { separate: true }) : null;
}
function build(ev) {
  const o = { ...DEF_OPT, ...ev.opt }, ms = [], P = id => id ? { t: 'P', id } : null;
  if (ev.slots && ev.fmt === 'single') buildSingle(ev.slots.map(P), o, ms);
  if (ev.rds && ev.fmt === 'swiss') buildSwiss(ev, o, ms);
  if (ev.slots && ev.fmt === 'double') buildDouble(ev.slots.map(P), o, ms);
  if (ev.groups) { buildLeague(ev.groups, o, ms); if (ev.fmt === 'leagueko') { const s = koFromGroups(ev.groups, o.advance); if (s) buildSingle(s, o, ms); } }
  return ms;
}

function standings(ev, g, ids, ms, o) {
  const S = {}; ids.forEach(id => { S[id] = { id, n: 0, w: 0, d: 0, l: 0, pts: 0, f: 0, ag: 0 }; });
  const sw = g === 'S' && !ev.groups, mine = ms.filter(m => (sw || m.sec === 'G') && m.g === g), fin = mine.filter(m => m.st === 'done');
  const score = (T, m, add) => { const x = T[m.pa], y = T[m.pb]; if (!x || !y) return; const k = m.res.kind;
    const pt = s => { if (add) { x.n++; y.n++; } };
    pt(); if (k === 'draw') { x.d++; y.d++; x.pts += o.ptD; y.pts += o.ptD; } else if (k === 'both' || k === 'ai') { x.l++; y.l++; x.pts += o.ptL; y.pts += o.ptL; }
    else { const [W, L] = m.w === m.pa ? [x, y] : [y, x]; W.w++; L.l++; W.pts += o.ptW; L.pts += o.ptL; }
    x.f += +m.res.sa || 0; x.ag += +m.res.sb || 0; y.f += +m.res.sb || 0; y.ag += +m.res.sa || 0; };
  fin.forEach(m => score(S, m, true));
  // スイス式：不戦勝は勝ちの点だけを足す。opp は、対戦した相手の勝ち点の平均（強い相手と当たった人を上にする）
  if (sw) { ids.forEach(id => { S[id].bye = 0; S[id].opp = 0; }); ev.rds.forEach(R => R.forEach(([a, b]) => { if (!b && S[a]) { S[a].bye++; S[a].w++; S[a].pts += byePt(o); } })); const O = {}; fin.forEach(m => { (O[m.pa] = O[m.pa] || []).push(m.pb); (O[m.pb] = O[m.pb] || []).push(m.pa); }); ids.forEach(id => { const q = (O[id] || []).filter(x => S[x]); if (q.length) S[id].opp = Math.round(q.reduce((t, x) => t + S[x].pts, 0) / q.length * 100) / 100; }); }
  const val = { pts: (id) => S[id].pts, diff: id => S[id].f - S[id].ag, f: id => S[id].f,
    opp: id => S[id].opp,
    h2h: (id, list) => { if (sw && list.length > 2) return 0; const T = {}; list.forEach(i => { T[i] = { w: 0, d: 0, l: 0, pts: 0, f: 0, ag: 0 }; }); fin.forEach(m => score(T, m)); return T[id].pts; } };
  const crit = sw ? ['pts', 'opp', 'h2h', 'diff', 'f'] : o.tie === 'diff' ? ['pts', 'diff', 'f', 'h2h'] : ['pts', 'h2h', 'diff', 'f'];
  const split = (list, cs) => { if (list.length < 2 || !cs.length) return [list]; const by = new Map(); list.forEach(id => { const v = val[cs[0]](id, list); by.set(v, [...(by.get(v) || []), id]); });
    return [...by.keys()].sort((a, b) => b - a).flatMap(v => split(by.get(v), cs.slice(1))); };
  const done = mine.length > 0 && fin.length === mine.length && (!sw || ev.rds.length >= swissRounds(ev)); let cl = split(ids, crit); const man = ev.man && ev.man[g];
  let top = 1; const low = c => { const x = sw && top > 3; top += c.length; return x; }; // スイス式で順位を手で決めるのは、3位以内にかかわる同順位だけ
  const tied = done ? cl.filter(c => !low(c) && c.length > 1).flat() : [];
  if (done && man) cl = cl.flatMap(c => c.every(id => man.includes(id)) ? c.slice().sort((a, b) => man.indexOf(a) - man.indexOf(b)).map(id => [id]) : [c]);
  let rk = 1; const rows = [];
  for (const c of cl) { for (const id of c) rows.push({ ...S[id], rank: rk, open: done && c.length > 1 && !(sw && rk > 3), tied: tied.includes(id) }); rk += c.length; }
  return { rows, done, total: mine.length, fin: fin.length };
}

const courtList = s => [...new Set(String(s || '').normalize('NFKC').replace(/コート/g, '').replace(/第(?=\d)/g, '').replace(/(\d+)\s*(?:-|~|〜|–|—|−|ー|から)\s*(\d+)/g, (m, a, b) => +a < +b && b - a < 40 ? Array.from({ length: b - a + 1 }, (_, i) => +a + i).join() : m).split(/[,、，\s]+/).filter(Boolean))];
/* コートは、表を上から均等に分けて割り当てる。決勝などは先頭のコート */
/* 相打ち（両者負け）。両者失格（both）と違い、ダブルの勝者側では2人とも敗者側に回る */
const isAi = r => !!r && (r.kind === 'ai' || r.kind === 'both' && r.memo === '相打ち');
/* ダブルの相打ち：2人のうち1人（表の上側）はその試合の敗者の枠へ、もう1人（m.g）は、相手が不戦で上がって空いた次の試合の敗者の枠へ入る。
   勝者側決勝の相打ちだけは枠が残らないので、もう1人は決勝で待つ。このとき2人とも1敗なので再戦はない（lone） */
function solve(ev) {
  const o = { ...DEF_OPT, ...ev.opt }, ms = build(ev), by = {}, stale = [], st = {}, res = ev.res || {};
  const side = s => { if (s.t === 'P') return s.id; if (s.t === 'G') { const T = st[s.g] || (st[s.g] = standings(ev, s.g, ev.groups[s.g.length > 1 ? +s.g.slice(1) - 1 : s.g.charCodeAt(0) - 65], ms, o)); if (!T.done) return undefined; const x = T.rows[s.r - 1]; return x && !x.open ? x.id : undefined; } const m = by[s.m]; return s.t === 'W' ? m.w : m.l; };
  const cs = courtList(o.courts), sw = ev.fmt === 'swiss' && !!ev.rds;
  for (const m of ms) {
    by[m.k] = m; m.auto = cs.length ? cs[m.sec === 'G' ? m.gi % cs.length : Math.floor((m.fr || 0) * cs.length)] : ''; m.pa = side(m.a); m.pb = side(m.b); m.w = m.l = undefined; m.g2 = null; const r = res[m.k]; m.res = null; m.court = (r && r.court) || m.auto;
    if (m.k === 'F-1' && m.pa === null && m.a.t === 'W' && by[m.a.m].g2) { m.pa = by[m.a.m].g2; m.lone = true; }
    if (m.cond) { const c = by[m.cond]; if (c.lone) { m.st = 'skip'; if (r && r.kind) stale.push(m.k); continue; } if (c.st === 'wait' || c.st === 'ready') { m.st = 'wait'; m.pa = m.pb = undefined; if (r && r.kind) stale.push(m.k); continue; } if (c.st !== 'done' || c.w !== c.pb) { m.st = 'skip'; if (r && r.kind) stale.push(m.k); continue; } }
    const ok = r && r.kind && m.pa && m.pb && r.a === m.pa && r.b === m.pb;
    if (r && r.kind && !ok) stale.push(m.k);
    if (m.pa === undefined || m.pb === undefined) m.st = 'wait';
    else if (!m.pa || !m.pb) { m.st = 'auto'; m.w = m.pa || m.pb || null; const q = m.sec === 'W' && ev.fmt === 'double' ? [m.a, m.b].map(s => s.t === 'W' && by[s.m].g2).filter(Boolean) : []; m.l = q[0] || null; m.g2 = q[1] || null; }
    else if (ok) { m.st = 'done'; m.res = r; if (isAi(r) && m.sec === 'W' && ev.fmt === 'double') { m.w = null; m.l = m.pa; m.g2 = m.pb; } else if (r.kind === 'draw' || r.kind === 'both' || r.kind === 'ai') m.w = m.l = null; else { m.w = r.w; m.l = r.w === m.pa ? m.pb : m.pa; } }
    else m.st = 'ready';
  }
  if (ev.groups) ev.groups.forEach((ids, i) => { const g = gname(i); if (!st[g]) st[g] = standings(ev, g, ids, ms, o); });
  if (sw) st.S = standings(ev, 'S', ev.players.map(p => p.id), ms, o);
  // 進行順：前の試合に依存しないものから
  const dep = {}; for (const m of ms) { const d = s => s.t === 'W' || s.t === 'L' ? dep[s.m] : s.t === 'G' ? 900 : 0; dep[m.k] = m.sec === 'G' || m.sec === 'S' ? m.r : 1 + Math.max(d(m.a), d(m.b), m.cond ? dep[m.cond] : 0); }
  const sr = { G: 0, S: 0, W: 1, L: 2, P: 3, F: 4 }, last = m => m.sec === 'W' && m.r === m.R && ev.fmt !== 'double' ? 1 : 0; // 3位決定戦は決勝の前
  const order = ms.slice().sort((x, y) => dep[x.k] - dep[y.k] || last(x) - last(y) || sr[x.sec] - sr[y.sec] || (x.gi || 0) - (y.gi || 0) || x.n - y.n);
  const count = ms.filter(m => m.st !== 'skip' && m.st !== 'auto'); const optional = count.filter(m => m.cond && m.st === 'wait').length;
  const rest = sw ? (swissRounds(ev) - ev.rds.length) * Math.floor(swissIn(ev).length / 2) : 0; // まだ組んでいない回戦の試合数
  return { ms, by, order, stale, st, rest, done: count.filter(m => m.st === 'done').length, total: count.length - optional + rest, ready: ms.filter(m => m.st === 'ready').length, podium: podium(ev, ms, by, st) };
}
function podium(ev, ms, by, st) {
  const out = [], put = (r, id) => { if (id) out.push({ r, id }); };
  if (ev.fmt === 'league') { if (ev.groups && ev.groups.length === 1 && st.A && st.A.done) st.A.rows.slice(0, 3).forEach(x => !x.open && put(x.rank, x.id)); return out; }
  if (ev.fmt === 'swiss') { if (st.S && st.S.done) st.S.rows.forEach(x => x.rank <= 3 && !x.open && put(x.rank, x.id)); return out; }
  if (ev.fmt === 'double') {
    const f = by['F-1'], f2 = by['F-2']; if (!f) return out; const z = f2 && f2.st !== 'skip' ? f2 : f;
    if (z.st === 'done' || z.st === 'auto') { put(1, z.w); put(2, z.l); }
    const L = ms.filter(m => m.sec === 'L'), last = L[L.length - 1]; if (last) put(3, last.l); return out;
  }
  const W = ms.filter(m => m.sec === 'W'), f = W[W.length - 1]; if (!f) return out;
  if (f.st === 'done' || f.st === 'auto') { put(1, f.w); put(2, f.l); }
  const p = ms.find(m => m.sec === 'P'); if (p) { put(3, p.w); put(4, p.l); } else W.filter(m => m.r === f.R - 1).forEach(m => put(3, m.l));
  return out;
}

/* ===== CSV ===== */
function decodeText(buf) {
  const u = new Uint8Array(buf);
  if (u[0] === 0xff && u[1] === 0xfe) return new TextDecoder('utf-16le').decode(u);
  if (u[0] === 0xfe && u[1] === 0xff) return new TextDecoder('utf-16be').decode(u);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(u); } catch (e) { return new TextDecoder('shift_jis').decode(u); }
}
function parseCSV(t) {
  t = t.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'); const line = t.split('\n').find(l => l.trim()) || '';
  const d = line.includes('\t') ? '\t' : line.includes(',') ? ',' : line.includes(';') ? ';' : ','; const rows = []; let row = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) { const x = t[i];
    if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; }
    else if (x === '"' && c === '') q = true; else if (x === d) { row.push(c.trim()); c = ''; } else if (x === '\n') { row.push(c.trim()); rows.push(row); row = []; c = ''; } else c += x; }
  row.push(c.trim()); rows.push(row); return rows.filter(r => r.some(x => x));
}
const FIELDS = [['', '使わない'], ['name', '氏名'], ['sei', '姓'], ['mei', '名'], ['univ', '大学・所属'], ['no', '選手番号'], ['ev', '種目'], ['kubun', '区分'], ['seed', 'シード順'], ['grp', '組・ブロック']];
const HEAD = [['sei', /^(姓|氏|名字|苗字)$/], ['mei', /^(名|下の名前)$/], ['no', /(番号|ゼッケン|^no\.?$|^id$)/i], ['name', /(氏名|名前|選手名|チーム名|エントリー名|^選手$|^チーム$|^name$)/i], ['univ', /(大学|所属|学校|団体|univ)/i], ['kubun', /(区分|^部$)/], ['ev', /(種目|部門|クラス|カテゴリ)/], ['seed', /(シード|seed)/i], ['grp', /(ブロック|^組$|グループ|group)/i]];
const headOf = h => { h = h.normalize('NFKC').replace(/\s/g, ''); if (/(ふりがな|フリガナ|カナ|かな|よみ|電話|携帯|学籍|郵便)/.test(h)) return ''; const f = HEAD.find(([, re]) => re.test(h)); return f ? f[0] : ''; };
/* トナメルの書き方「愛媛大学wa089加形真滉(ak1)」を分解 */
function splitTonamel(s) { const m = s.normalize('NFC').match(/^(\D*?(?:大学院|大学|大|高専|短大))?\s*([a-zA-Z]{1,3}\d{2,4})\s*(.+)$/); return m ? { univ: m[1] || '', no: m[2], name: m[3].trim() } : null; }
function guessColumns(rows) {
  const w = Math.max(...rows.map(r => r.length)), h = Array.from({ length: w }, (_, i) => headOf(rows[0][i] || '')), seen = new Set();
  const map = h.map(f => f && !seen.has(f) ? (seen.add(f), f) : '');
  if (map.includes('name') || map.includes('sei')) return { header: true, map };
  if (map.filter(Boolean).length > 1) return { header: true, map };
  if (w === 1) return { header: false, map: ['name'] };
  const col = i => rows.map(r => r[i] || ''), frac = (i, re) => col(i).filter(x => re.test(x)).length / rows.length; const m2 = Array(w).fill('');
  for (let i = 0; i < w; i++) { if (!m2.includes('no') && frac(i, /^[a-z]{0,3}\d+$/i) > .7) m2[i] = 'no'; else if (!m2.includes('univ') && frac(i, /(大学|大|学院|高専)$/) > .5) m2[i] = 'univ'; }
  const f = m2.indexOf(''); if (f >= 0) m2[f] = 'name'; return { header: false, map: m2 };
}
function rowsToPlayers(rows, { header, map }) {
  const out = [], errs = [];
  rows.slice(header ? 1 : 0).forEach((r, i) => {
    const v = {}; map.forEach((f, c) => { if (f) v[f] = (r[c] || '').trim(); });
    let name = v.name || [v.sei, v.mei].filter(Boolean).join(' '), univ = v.univ || '', no = v.no || '';
    if (name && !univ && !no) { const t = splitTonamel(name); if (t) ({ name, univ, no } = t); }
    if (!name) { errs.push(i + (header ? 2 : 1)); return; }
    const sd = parseInt((v.seed || '').normalize('NFKC').replace(/\D/g, ''), 10);
    out.push({ name, univ, no, seed: sd > 0 ? sd : 0, grp: (v.grp || '').replace(/(組|ブロック)$/, ''), ev: (v.kubun || '') + (v.ev || '') });
  });
  return { list: out, errs };
}
/* ===== コート割りの案 ===== */
/* 組み合わせ前でも使える試合数の見込み */
function countMatches(ev) { const o = { ...DEF_OPT, ...ev.opt }, n = ev.players.length, rr = k => k * (k - 1) / 2; if (n < 2) return 0; if (ev.fmt === 'swiss') return swissRounds({ ...ev, rds: null }) * Math.floor(n / 2);
  const ko = k => k < 2 ? 0 : k - 1 + (o.third && k > 3 ? 1 : 0); if (ev.fmt === 'single') return ko(n); if (ev.fmt === 'double') return Math.max(1, 2 * n - 2);
  const G = Math.max(1, Math.min(o.groups, Math.floor(n / 2))), lg = Array.from({ length: G }, (_, i) => rr(Math.floor(n / G) + (i < n % G ? 1 : 0))).reduce((a, b) => a + b, 0); return ev.fmt === 'league' ? lg : lg + ko(G * o.advance); }
/* items: [{id, w:試合数, n:人数}]（並び順のまま）、courts: コート名の配列。
   いちばん遅いコートがなるべく早く終わるように分ける。試合の多い種目は続き番号の複数コート、少ない種目は1コートに続けて入れる。
   戻り値は { id: [コート] } */
function planCourts(items, courts) {
  const it = items.filter(x => x.w > 0), C = courts.length, out = {}; if (!it.length || !C) return out;
  const cap = x => Math.max(1, Math.min(C, Math.floor(x.n / 4)));
  const fit = T => { const big = it.filter(x => x.w > T), units = big.map(x => ({ ids: [x], k: Math.min(cap(x), Math.ceil(x.w / T)) })), bins = [];
    it.filter(x => x.w <= T).sort((a, b) => b.w - a.w).forEach(x => { const b = bins.filter(b => b.s + x.w <= T).sort((p, q) => q.s - p.s)[0]; if (b) { b.s += x.w; b.ids.push(x); } else bins.push({ s: x.w, ids: [x], k: 1 }); });
    const U = [...units, ...bins]; return U.reduce((t, u) => t + u.k, 0) <= C ? U : null; };
  const sum = it.reduce((t, x) => t + x.w, 0); let U = null; for (let T = Math.max(1, Math.ceil(sum / C)); !(U = fit(T)); T++);
  // 余ったコートは、まとめた種目を分けるか、いちばん時間のかかる種目に足す
  let free = C - U.reduce((t, u) => t + u.k, 0); const load = u => u.ids.reduce((t, x) => t + x.w, 0) / u.k;
  while (free > 0) { const u = U.filter(u => u.ids.length > 1 || u.k < cap(u.ids[0])).sort((a, b) => load(b) - load(a))[0]; if (!u) break; if (u.ids.length > 1) { const x = u.ids.sort((a, b) => b.w - a.w).shift(); U.push({ ids: [x], k: 1 }); } else u.k++; free--; }
  const pos = new Map(it.map((x, i) => [x, i])), first = u => Math.min(...u.ids.map(x => pos.get(x))); let c = 0;
  U.sort((a, b) => first(a) - first(b)).forEach(u => { const cs = courts.slice(c, c += u.k); u.ids.forEach(x => { out[x.id] = cs; }); }); return out;
}
/* ===== エントリーフォームの回答（1人1行で複数種目） ===== */
const nk = x => String(x == null ? '' : x).normalize('NFKC').trim();
const CLS = /^(Superior|Advanced|Basic|[SABC])(?:クラス)?$/i, DAN = /^(有段|有級|段外|[1-9一二三四五]級(?:以上|以下)?|[初二三四五1-5]段(?:以上|以下)?)$/, YES = /^(出場する|出る|参加する|参加|出場|○|〇|◯)$/;
const NOENT = /^(|-|なし|無し|いない|未定|不参加|出場しない|出ない|×|欠場.*|棄権.*)$/, CANCEL = /(キャンセル|取消|取り消|辞退)/;
const BASES = ['基本動作', '小太刀', '長剣フリー', '楯小太刀', '長剣両手', '短刀', '楯短刀', '短槍', '杖', '二刀', '楯長剣', '長槍・長巻', '長槍', '長巻', '棒'], GORD = ['有段', 'Superior', 'S', 'Advanced', 'A', 'Basic', 'B', 'C', '1級', '2級', '3級', '4級', '有級', ''];
const baseOf = x => { const m = x.replace(/\s/g, '').replace(/盾/g, '楯').match(/^(.*?)([SABC])?(?:\((.*)\))?([SABC])?$/), b = m[1], k = m[3] && m[3].match(CLS); return BASES.includes(b) ? { base: b, cls: m[2] || m[4] || (k ? k[1] : ''), dan: m[3] && DAN.test(m[3]) ? m[3] : '' } : null; };
/* 見出しだけで、エントリーの一覧かどうかを見分ける */
const looksEntry = h => { h = h.map(x => nk(x).replace(/\s/g, '')); const q = re => h.some(x => re.test(x)); return (q(/先鋒/) && q(/大将/)) || q(/^1人目氏名/) || (q(/^(氏|姓|氏名|名前|選手名)$/) && (q(/^(種目|部門)$/) || h.filter(x => baseOf(x) || /^(選択|部外)/.test(x)).length > 1)); };
const stamp = v => { const n = Number(v); if (v !== '' && !isNaN(n)) return n; const d = Date.parse(String(v).replace(/-/g, '/').replace(/\.\d+$/, '')); return isNaN(d) ? 0 : d / 864e5; };
const lastOnly = (rows, key, at) => { const m = new Map(), dup = []; rows.forEach((r, i) => { const k = key(r); if (!k) return m.set('#' + i, r); const o = m.get(k); if (o) dup.push(k); if (!o || at(r) >= at(o)) m.set(k, r); }); return { rows: [...m.values()], dup: [...new Set(dup)] }; };
/* 戻り値 {kind:'form'|'team', events:[{name,team,players}], people, dup, bad} / 当てはまらなければ null */
function analyzeSheet(rows) {
  if (rows.length < 2) return null;
  const H = rows[0].map(nk), W = H.length, find = re => H.findIndex(h => re.test(h.replace(/\s/g, ''))), body = rows.slice(1).filter(r => r.some(x => nk(x))), at = find(/タイムスタンプ|timestamp/i), T = r => at < 0 ? 0 : stamp(r[at]);
  const uni = find(/^(所属)?(大学|学校|団体|チーム)名?$|^所属$/);
  const why = find(/^送信目的$/), live = L => L.filter(r => why < 0 || !CANCEL.test(nk(r[why])));
  if ((find(/先鋒/) >= 0 && find(/大将/) >= 0 || find(/^1人目氏名/) >= 0) && uni >= 0) {
    const sx = find(/^(性別|部門|部|区分|種別)$/), pos = [];
    H.forEach((h, i) => { const m = h.match(/^(先鋒|次鋒|中堅|副将|大将|補欠\s*\d*|\d人目)(?:\((.*?)\))?\s*氏名/); if (m) pos.push({ i, pos: m[1].replace(/\s/g, ''), wep: m[2] || '' }); });
    const col = (p, re) => { for (let j = p.i + 1; j < W && !/氏名/.test(H[j]); j++) if (re.test(H[j])) return j; return -1; };
    pos.forEach(p => { p.no = col(p, /番号/); p.w = col(p, /得物/); });
    const L = lastOnly(body.filter(r => nk(r[uni])), r => nk(r[uni]) + '｜' + (sx < 0 ? '' : nk(r[sx])), T), g = new Map(); L.rows = live(L.rows);
    for (const r of L.rows) { const mem = pos.filter(p => !NOENT.test(nk(r[p.i]))).map(p => ({ pos: p.pos, name: nk(r[p.i]), no: p.no < 0 ? '' : nk(r[p.no]), wep: (p.w >= 0 && nk(r[p.w])) || (/or|自由/.test(p.wep) ? '' : p.wep) }));
      const n = (sx < 0 ? '' : nk(r[sx])) + (/人目/.test(pos[0].pos) ? '基本動作団体' : '団体戦'); if (!g.has(n)) g.set(n, []); g.get(n).push({ name: nk(r[uni]), univ: '', no: '', seed: 0, pt: 0, mem }); }
    return g.size ? { kind: 'team', people: L.rows.length, dup: L.dup, bad: 0, cancel: 0, events: [...g].map(([name, players]) => ({ name, players, team: true })).sort((a, b) => a.name < b.name ? 1 : -1).sort((a, b) => /女子/.test(b.name) - /女子/.test(a.name) || (a.name < b.name ? -1 : 1)) } : null;
  }
  const hd = rows[0].map(headOf), c = f => hd.indexOf(f), nm = c('name'), sei = c('sei'), mei = c('mei'), no = c('no'), sx = H.findIndex((h, i) => /(種別|性別|区分|部門)/.test(h) && body.some(r => /(男|女)/.test(nk(r[i])))), pt = find(/ポイント|point/i);
  if (nm < 0 && sei < 0) return null;
  // 「A（２級）」のように、1人の全種目のクラスと級をまとめて書く列
  const KC = /^(?:([SABC])(?:クラス)?)?(?:\(?([1-9]級)(?:以[上下])?\)?)?$/, kc = H.findIndex((h, i) => { if (!/クラス/.test(h)) return false; const v = body.map(r => nk(r[i]).replace(/\s/g, '')).filter(Boolean); return v.length && v.filter(x => KC.test(x)).length / v.length > .8; }), skip = [];
  const evc = []; for (let i = 0; i < W; i++) { if ([nm, sei, mei, no, sx, pt, at, uni, why, kc].includes(i) || /(段級|段位|級位|学年|同意|希望|保険|順位)/.test(H[i])) continue; const v = body.map(r => nk(r[i])).filter(x => !NOENT.test(x)); if (!v.length) continue;
    const own = baseOf(H[i]) && v.filter(x => CLS.test(x) || DAN.test(x) || YES.test(x)).length / v.length > .8; if (own) evc.push({ i, own }); else if (v.filter(baseOf).length / v.length > .8) evc.push({ i }); else if (baseOf(H[i])) skip.push(H[i]); }
  if (!evc.length || (evc.length < 2 && !evc[0].own)) return null;
  const name = r => nm >= 0 ? nk(r[nm]) : [nk(r[sei]), mei < 0 ? '' : nk(r[mei])].filter(Boolean).join(' '), U = r => uni < 0 ? '' : nk(r[uni]);
  const bad = body.filter(r => !name(r)).length, L = lastOnly(body.filter(name), r => (no >= 0 && nk(r[no]).toLowerCase()) || name(r) + U(r), T), g = new Map(), miss = new Set(), sent = L.rows.length; L.rows = live(L.rows);
  // クラスの列があって小太刀の欄がないときは、全員が小太刀に出るものとして数える
  const all = kc >= 0 && !evc.some(e => e.own ? baseOf(H[e.i]).base === '小太刀' : body.some(r => (baseOf(nk(r[e.i])) || {}).base === '小太刀')) && !skip.length; if (all) evc.push({ i: -1 });
  for (const r of L.rows) for (const e of evc) {
    const x = e.i < 0 ? '小太刀' : nk(r[e.i]); if (NOENT.test(x)) continue; const q = baseOf(e.own ? H[e.i] : x); if (!q || e.own && !CLS.test(x) && !DAN.test(x) && !YES.test(x)) miss.add(`${H[e.i]}：${x}`); if (!q) continue; let { base, cls, dan } = q; if (e.own) { const c = x.match(CLS); if (c) cls = c[1]; else if (DAN.test(x)) dan = x; }
    const sx0 = sx < 0 ? '' : nk(r[sx]), rook = /新人/.test(sx0), sex = /女/.test(sx0) ? '女子' : /男/.test(sx0) ? '男子' : ''; dan = dan.replace(/以[上下]$/, ''); if (kc >= 0) { const c = nk(r[kc]).replace(/\s/g, '').match(KC) || []; if (base === '基本動作') dan = dan || c[2] || ''; else cls = cls || c[1] || ''; }
    const n = base === '基本動作' ? (rook ? '新人' : kc >= 0 ? sex + dan : dan) + base : (rook ? '新人' : dan) + sex + base + (rook ? '' : cls), gr = dan || cls;
    if (!g.has(n)) g.set(n, { name: n, players: [], o: [base === '基本動作' ? 0 : rook ? 2 : 1, sex === '女子' && n.includes(sex) ? 1 : 0, BASES.indexOf(base), GORD.indexOf(gr) < 0 ? 9 : GORD.indexOf(gr)] });
    g.get(n).players.push({ name: name(r), univ: U(r), no: no < 0 ? '' : nk(r[no]), seed: 0, pt: pt < 0 ? 0 : Number(nk(r[pt])) || 0 });
  }
  return { kind: 'form', people: L.rows.length, cancel: sent - L.rows.length, dup: L.dup, bad, skip, miss: [...miss], all, hasPt: pt >= 0, events: [...g.values()].sort((a, b) => a.o[0] - b.o[0] || a.o[1] - b.o[1] || a.o[2] - b.o[2] || a.o[3] - b.o[3]) };
}
/* ポイント順のシード。rule: 'auto' | 0 | 2 | 4 | 8 | 16 */
function seedByPoint(ps, rule) { const n = ps.length, k = rule === 'auto' ? n < 4 ? 0 : n < 8 ? 2 : n < 16 ? 4 : 8 : +rule; ps.forEach(p => { p.seed = 0; }); ps.map((p, i) => ({ p, i })).filter(x => x.p.pt > 0).sort((a, b) => b.p.pt - a.p.pt || a.i - b.i).slice(0, k).forEach((x, i) => { x.p.seed = i + 1; }); return ps; }

/* ===== Excelファイル（.xlsx）。中身はZIPに入ったXML ===== */
async function unzip(buf) {
  const v = new DataView(buf), u = new Uint8Array(buf); let e = u.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw Error('zip');
  const files = {}; let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i--;) { const m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), o = v.getUint32(p + 42, true); files[new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl))] = { m, cs, o }; p += 46 + nl + xl + cl; }
  return async n => { const f = files[n]; if (!f) return ''; const s = f.o + 30 + v.getUint16(f.o + 26, true) + v.getUint16(f.o + 28, true), d = u.subarray(s, s + f.cs); return f.m ? new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(d); };
}
async function readXlsx(buf) {
  const get = await unzip(buf), xml = async n => new DOMParser().parseFromString((await get(n)) || '<x/>', 'text/xml'), all = (n, t) => [...n.getElementsByTagNameNS('*', t)];
  const txt = n => all(n, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join(''), ss = all(await xml('xl/sharedStrings.xml'), 'si').map(txt), rel = {};
  all(await xml('xl/_rels/workbook.xml.rels'), 'Relationship').forEach(r => { rel[r.getAttribute('Id')] = r.getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/'); }); const out = [];
  for (const s of all(await xml('xl/workbook.xml'), 'sheet')) {
    const id = [...s.attributes].find(a => a.localName === 'id' && a.name !== 'id'), rows = [];
    for (const c of all(await xml(rel[id && id.value]), 'c')) { const m = (c.getAttribute('r') || '').match(/^([A-Z]+)(\d+)$/); if (!m) continue; const y = m[2] - 1, x = [...m[1]].reduce((a, q) => a * 26 + q.charCodeAt(0) - 64, 0) - 1, t = c.getAttribute('t'), vv = all(c, 'v')[0], raw = vv ? vv.textContent : ''; const val = t === 's' ? ss[+raw] || '' : t === 'inlineStr' ? txt(c) : t === 'e' ? '' : raw; if (val !== '') (rows[y] = rows[y] || [])[x] = val; }
    const w = rows.reduce((a, r) => Math.max(a, r ? r.length : 0), 0); out.push({ name: s.getAttribute('name'), rows: Array.from(rows, r => Array.from({ length: w }, (_, i) => (r && r[i]) || '')).filter(r => r.some(x => x)) });
  }
  return out;
}
const csvCell = x => { x = String(x == null ? '' : x); if (/^[=+@\t]/.test(x)) x = "'" + x; return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
const toCSV = rows => '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
