/* ===== Googleスプレッドシートを直接読む ===== */
const sheetId = u => { const m = String(u).match(/\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{20,})/) || String(u).trim().match(/^([\w-]{30,})$/); return m ? m[1] : ''; };
const a1 = t => "'" + t.replace(/'/g, "''") + "'";
/* 読み口は { tabs(id), values(id, range) }。Claudeの画面では Google Sheets 接続、専用データベース版では Sheets API を使う */
const mcpSrc = mcp => { const call = async (t, a) => { const r = await mcp.callTool('Google Sheets', t, a); let p = r && r.payload !== undefined ? r.payload : r; if (typeof p === 'string') p = JSON.parse(p); return p; };
  return { tabs: async id => { let p = await call('get_spreadsheet', { spreadsheetId: id, fields: ['properties.title', 'sheets.properties.title', 'sheets.properties.gridProperties'] }); p = p.content || p; if (typeof p === 'string') p = JSON.parse(p); return { title: (p.properties || {}).title || '', tabs: (p.sheets || []).map(s => ({ name: s.properties.title, n: (s.properties.gridProperties || {}).rowCount || 0 })).filter(t => t.n) }; },
    values: async (id, range) => { let p = await call('get_values', { spreadsheetId: id, range }); p = p.content || p; if (typeof p === 'string') p = JSON.parse(p); return p.values || []; } }; };
const restSrc = (token, email = '') => { const get = async u => { const r = await fetch('https://sheets.googleapis.com/v4/spreadsheets/' + u, { headers: { Authorization: 'Bearer ' + token } }); if (!r.ok) { const j = await r.json().catch(() => ({})), m = JSON.stringify(j); throw Object.assign(Error(m), { code: /SERVICE_DISABLED|has not been used in project/.test(m) ? 'api_off' : /SCOPE_INSUFFICIENT|insufficient authentication scopes/i.test(m) ? 'no_scope' : r.status === 400 && /not supported for this document/i.test(m) ? 'office' : r.status === 404 ? 'not_found' : r.status === 403 ? 'no_access' : r.status === 401 ? 'needs_reauth' : r.status === 429 ? 'rate_limited' : 'error' }); } return r.json(); };
  return { email, tabs: async id => { const p = await get(id + '?fields=' + encodeURIComponent('properties.title,sheets.properties(title,gridProperties.rowCount)')); return { title: p.properties.title, tabs: p.sheets.map(s => ({ name: s.properties.title, n: (s.properties.gridProperties || {}).rowCount || 0 })).filter(t => t.n) }; }, values: async (id, range) => (await get(id + '/values/' + encodeURIComponent(range))).values || [] }; };
const again = async (f, n = 3) => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i >= n || !(e.code === 'rate_limited' || e.retryable)) throw e; await new Promise(r => setTimeout(r, 1500 * 2 ** i)); } };
async function pool(xs, n, f) { const out = []; let i = 0; await Promise.all(Array.from({ length: Math.min(n, xs.length) }, async () => { while (i < xs.length) { const j = i++; out[j] = await f(xs[j], j); } })); return out; }
async function readTab(src, id, t) {
  let rows = [], at = 1, step = 200;
  while (at <= t.n) { let v; try { v = await again(() => src.values(id, `${a1(t.name)}!A${at}:BZ${Math.min(t.n, at + step - 1)}`)); } catch (e) { if (e.code === 'response_too_large' && step > 10) { step = Math.ceil(step / 3); continue; } throw e; } if (!v.length) break; rows.push(...v); at += step; }
  const w = rows.reduce((a, r) => Math.max(a, r.length), 0); return rows.map(r => Array.from({ length: w }, (_, i) => r[i] == null ? '' : String(r[i]))).filter(r => r.some(x => x));
}
/* 見出しだけ先に読み、エントリーの一覧とわかったシートだけ全部読む */
async function readBook(src, url, say) {
  const id = sheetId(url); if (!id) throw Object.assign(Error('url'), { code: 'url' }); const { title, tabs } = await again(() => src.tabs(id)); let n = 0;
  const heads = await pool(tabs, 4, async t => { const v = await again(() => src.values(id, a1(t.name) + '!A1:BZ1')); say(`見出しを確認しています（${++n}/${tabs.length}）`); return (v[0] || []).map(String); });
  const hit = tabs.filter((t, i) => heads[i].length && looksEntry(heads[i])); say(hit.length ? '選手を読み込んでいます' : '');
  return { id, title, tabs, sheets: await pool(hit, 2, async t => ({ name: t.name, rows: await readTab(src, id, t) })) };
}
