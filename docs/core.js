/* 공통: 상태, 저장, 입력창, 암호화, 지도 자료 */
const VER = '1.7.0'; // desktop/package.json과 같은 번호. 다르면 npm test가 실패한다
const $ = id => document.getElementById(id), hm = Engine.hm, clone = x => JSON.parse(JSON.stringify(x));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COL = ['#3a5be0', '#c9305f', '#0a7f76', '#8b45d6', '#b4500f', '#0878a8', '#a62a9c', '#4c7d1f', '#4a5a8c', '#7a5138'], col = i => COL[i % COL.length];
const WK = '일월화수목금토', KIND = { food: '맛집', sight: '볼거리', culture: '문화', act: '액티비티', shop: '쇼핑', stay: '숙소', move: '이동' };
const MODE = { car: '차로', walk: '도보', taxi: '택시', transit: '대중교통', train: '기차', bus: '버스', ferry: '배', flight: '비행기' };
const lab = d => `${+d.date.slice(5, 7)}/${+d.date.slice(8)} ${WK[d.dow]}`, dur = m => (m = Math.round(m)) >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ' ' + m % 60 + '분' : ''}` : `${m}분`;
const won = n => Math.round(n || 0).toLocaleString('ko-KR') + '원', uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const cash = n => { try { return new Intl.NumberFormat('ko-KR', { style: 'currency', currency: D.cur.code, maximumFractionDigits: 0 }).format(n || 0); } catch { return Math.round(n || 0).toLocaleString('ko-KR') + ' ' + D.cur.code; } };
const toWon = n => (n || 0) * D.cur.krw, stamp = t => { const d = new Date(t), z = x => String(x).padStart(2, '0'); return `${d.getMonth() + 1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())}`; };
const by = (a, id) => a.find(x => x.id === id), ext = (u, t, c = '') => `<a class="${c}" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${t}</a>`;
const gmap = s => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([s.ja || s.n, s.addr].filter(Boolean).join(' ')), gpos = s => `https://www.google.com/maps/search/?api=1&query=${+s.la},${+s.lo}`;
const LS = { get(k, d = null) { try { const v = localStorage.getItem('tp:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { v == null ? localStorage.removeItem('tp:' + k) : localStorage.setItem('tp:' + k, JSON.stringify(v)); return true; } catch { return false; } } };
const SS = { get(k) { try { return sessionStorage.getItem('tp:' + k) || ''; } catch { return ''; } }, set(k, v) { try { v ? sessionStorage.setItem('tp:' + k, v) : sessionStorage.removeItem('tp:' + k); } catch { } } };
const EMBED = $('trip')?.type === 'application/json'; // 내보낸 여행 페이지로 열렸는가
const verName = () => `${EMBED ? '공유 페이지' : window.desktop ? 'PC 앱' : window.TripApp ? '안드로이드 앱' : '웹'} 버전 ${VER}`;
let D = null, days = [], plan = [], sims = [], undo = [];
const hooks = { render() { }, saved() { } }, act = {};

/* ---------- 일정 계산 ---------- */
const hotel = s => by(s.opts, s.sel) || s.opts[0], /* 첫날 밤을 비행기에서 보내면(air) 숙박은 둘째 날부터 센다 */ night = (T, i) => { let n = 0; if (T.days[0]?.air) i--; if (i < 0) return null; for (const s of T.stays) { n += s.nights; if (i < n) return s; } return null; };
/* 숙소를 옮기는 날, 체크아웃하거나 짐을 찾는 것은 그날 밤이 아니라 전날 잔 숙소다 */
const morning = s => s.w ? s.w === 'out' : /체크 ?아웃|짐을? ?찾|퇴실/.test(s.note || '') && !/체크 ?인|입실/.test(s.note || '');
const viewOf = T => {
  const place = (i, end) => { const s = night(T, i), h = s && hotel(s); return h ? { id: h.id, n: h.n, ja: h.ja, la: h.la, lo: h.lo } : end; };
  const ds = T.days.map((d, i) => ({ ...d, mode: d.mode || T.mode, from: i ? place(i - 1, T.arr) : T.arr, to: { ...(i < T.days.length - 1 ? place(i, !i && d.air ? T.arr : T.dep) : T.dep), ...(d.ret || {}) } }));
  return { days: ds, plan: T.plan.map((p, i) => p.map(s => s.slot ? { ...s, ...(i === ds.length - 1 || i && morning(s) ? ds[i].from : ds[i].to), via: s.via, tm: s.tm, pv: s.pv, line: s.line, id: s.id } : s)) };
};
const simOf = T => { const v = viewOf(T); return { ...v, sims: v.days.map((d, i) => Engine.sim(d, v.plan[i])) }; };
const calc = () => { Engine.roads = D.roads ||= {}; ({ days, plan, sims } = simOf(D)); };
/* 화면에서 바꾼 하루를 저장 형태로 되돌린다 */
const back = v => v.map(p => p.map(s => s.slot ? { id: s.id, slot: 1, k: 'stay', d: s.d, ...(s.at ? { at: s.at } : {}), ...(s.w ? { w: s.w } : {}), ...(s.via ? { via: s.via } : {}), ...(s.tm ? { tm: s.tm } : {}), ...(s.line ? { line: s.line } : {}), ...(s.pv ? { pv: s.pv } : {}), note: s.note || '' } : s));
const keepName = () => (EMBED ? 'x:' : 'trip:') + D.id;
/* quiet: 도로 경로처럼 사용자가 고치지 않은 것을 저장할 때 */
const save = quiet => { if (!quiet) D.at = Date.now(); const ok = Lock.key ? (Lock.seal(D, Lock.key, Lock.sl).then(x => LS.set(keepName(), x)), true) : LS.set(keepName(), D); if (!EMBED) { const L = LS.get('list', []).filter(x => x.id !== D.id); L.unshift({ id: D.id, title: D.title, a: D.days[0].date, b: D.days.at(-1).date, at: D.at }); LS.set('list', L); } if (!ok) toast('이 기기에 저장하지 못했습니다. HTML로 저장해 두세요.'); if (!quiet) hooks.saved(); hooks.kept?.(); };
const edit = (fn, t) => { const had = new Set(D.plan.flat().map(s => s.id)); undo.push(JSON.stringify(D)); if (undo.length > 30) undo.shift(); fn(D); D.plan = D.plan.map(p => p.map(s => had.has(s.id) || s.nt !== undefined ? s : { ...s, nt: Date.now() })); calc(); save(); hooks.render(); Roads.later(); if (t) toast(t, true); };
act.undo = () => { if (!undo.length) return; const r = D.roads; D = JSON.parse(undo.pop()); D.roads = { ...r, ...D.roads }; $('toast').hidden = true; calc(); save(); hooks.render(); };
let tt; const toast = (t, u) => { const e = $('toast'); e.innerHTML = `<span>${esc(t)}</span>${u ? '<button data-a="undo">되돌리기</button>' : ''}`; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => e.hidden = true, 7000); };
const copy = async t => { try { await navigator.clipboard.writeText(t); return true; } catch { const a = document.createElement('textarea'); a.value = t; (document.querySelector('dialog[open]') || document.body).append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; } };
const down = (name, text, type = 'text/html') => { if (window.Droid?.file(name, text, type)) return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); };

/* ---------- 입력창 ---------- */
const dlg = $('dlg'); let onOk = null, onDel = null;
const show = (h, ok = null, del = null) => { dlg.className = ''; hooks.unstage?.(); dlg.innerHTML = h; onOk = ok; onDel = del; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; };
const field = ([k, t, ty = 'text', o = {}], v) => {
  const a = `id="f-${k}" name="${k}" ${o.req ? 'required' : ''} ${o.ph ? `placeholder="${esc(o.ph)}"` : ''}`;
  const i = ty === 'area' ? `<textarea ${a}>${esc(v)}</textarea>` : ty === 'sel' ? `<select ${a}>${o.of.map(x => Array.isArray(x) ? x : [x, x]).map(([p, q]) => `<option value="${esc(p)}" ${String(p) === String(v ?? '') ? 'selected' : ''}>${esc(q)}</option>`).join('')}</select>` : `<input ${a} type="${ty}" value="${esc(v)}" ${ty === 'number' ? `step="any" min="${o.min ?? 0}" inputmode="decimal"` : ''}>`;
  return `<label class="${o.full || ty === 'area' ? 'full' : ''}">${t}${i}</label>`;
};
const form = (title, F, v, ok, del, intro = '') => show(`<form method="dialog"><h2>${title}</h2>${intro}<div class="ff">${F.map(f => field(f, v[f[0]])).join('')}</div><p id="fe" class="err" role="alert"></p><div class="bar">${del ? '<button type="button" class="del" data-a="fdel">삭제</button>' : ''}<button type="button" data-a="fno">취소</button><button class="pri">저장</button></div></form>`,
  () => { const o = {}; F.forEach(([k, , ty]) => { const x = $('f-' + k).value; o[k] = ty === 'number' ? (x === '' ? 0 : +x) : x.trim(); }); return ok(o); }, del);
dlg.addEventListener('submit', async e => { e.preventDefault(); if (!onOk) return dlg.close(); const r = await onOk(); if (typeof r === 'string') { const m = $('fe'); if (m) m.textContent = r; } else if (r !== false) dlg.close(); });
act.fno = () => dlg.close(); act.fdel = () => { const f = onDel; dlg.close(); f?.(); };
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && act[b.dataset.a]) { if (b.tagName === 'A') e.preventDefault(); act[b.dataset.a](b); } });
const mins = v => { const m = String(v ?? '').match(/^(\d{1,2}):(\d{2})/); return m && +m[1] < 31 && +m[2] < 60 ? +m[1] * 60 + +m[2] : undefined; };

/* ---------- 비밀번호 잠금 ---------- */
const Lock = (() => {
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), IT = 600000;
  const derive = async (pw, salt, it = IT) => crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: un(salt), iterations: it }, await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  return { b64, un, derive, salt: () => b64(crypto.getRandomValues(new Uint8Array(16))), out: async k => b64(new Uint8Array(await crypto.subtle.exportKey('raw', k))), into: s => crypto.subtle.importKey('raw', un(s), 'AES-GCM', true, ['encrypt', 'decrypt']),
    seal: async (o, key, salt) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return { lock: 1, it: IT, salt, iv: b64(iv), data: b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(o))))) }; },
    open: async (x, key) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un(x.iv) }, key, un(x.data)))) };
})();

/* ---------- 실제 도로 경로 (FOSSGIS OSRM). 하루에 한 번씩, 1초 넘게 띄워서 요청한다 ---------- */
const Roads = (() => {
  let run = false, t = 0; const wait = ms => new Promise(r => setTimeout(r, ms));
  const need = i => { const L = [days[i].from, ...plan[i], days[i].to], g = [...sims[i].rows.map(r => r.leg), sims[i].last]; return g.some(l => ['car', 'taxi'].includes(l.mode) && l.est) ? L.filter((p, j) => !j || Engine.km(L[j - 1], p) > .03) : null; };
  const get = async L => {
    const r = await fetch(`https://routing.openstreetmap.de/routed-car/route/v1/driving/${L.map(p => (+p.lo).toFixed(5) + ',' + (+p.la).toFixed(5)).join(';')}?overview=simplified&geometries=geojson`); if (!r.ok) return false; const j = await r.json(), q = j.routes?.[0]; if (!q) return false;
    const G = q.geometry.coordinates.map(([x, y]) => [+y.toFixed(5), +x.toFixed(5)]), near = (p, from) => { let b = from, m = 1e9; for (let i = from; i < G.length; i++) { const d = (G[i][0] - p[1]) ** 2 + (G[i][1] - p[0]) ** 2; if (d < m - 1e-12) { m = d; b = i; } } return b; };
    let a = 0; q.legs.forEach((l, i) => { const z = i === q.legs.length - 1 ? G.length - 1 : near(j.waypoints[i + 1].location, a), p = G.slice(a, z + 1); a = z; if (Engine.km(L[i], L[i + 1]) * 1000 < l.distance * 1.05 + 500) D.roads[Engine.key(L[i], L[i + 1])] = [+(l.distance / 1000).toFixed(1), Math.round(l.duration / 60), [[L[i].la, L[i].lo], ...p, [L[i + 1].la, L[i + 1].lo]]]; }); return true;
  };
  const all = async say => { if (run) return 0; run = true; const id = D.id; let n = 0, miss = 0; try { for (let i = 0; i < days.length && D?.id === id; i++) { const L = need(i); if (!L || L.length < 2) continue; say?.(i); if (n++) await wait(1100); try { if (!await get(L)) miss++; } catch { if (++miss > 1) break; } } } finally { run = false; } if (n && D?.id === id) { calc(); save(true); } return miss ? -1 : n; };
  return { all, later() { clearTimeout(t); t = setTimeout(async () => { if (run) return; if (days.some((_, i) => need(i)) && await all() > 0) hooks.render(true); }, 2500); } };
})();

/* ---------- 일정 비교 ---------- */
/* 이 기기를 쓰는 사람의 자리. 다른 기기에서 이름을 고쳐도 자리로 찾는다 */
const meAt = () => { const n = LS.get('me:' + D.id), i = D.people.indexOf(n), j = LS.get('mi:' + D.id); return i >= 0 ? i : n && Number.isInteger(j) && j < D.people.length ? j : -1; }, setMe = i => { LS.set('me:' + D.id, D.people[i]); LS.set('mi:' + D.id, i); };
const changes = (a, b) => {
  const A = simOf(a), B = simOf(b), tm = r => `${hm(r.st)}~${hm(r.en)}`, ids = X => new Set(X.plan.flat().map(s => s.id)), had = ids(A), has = ids(B), out = [];
  B.days.forEach((d, i) => { const l = [], o = A.sims[i], n = B.sims[i]; n.rows.forEach(r => { const q = o.rows.find(y => y.s.id === r.s.id); if (!q) l.push(`${had.has(r.s.id) ? '다른 날에서 옮겨 옴' : '추가'}: ${r.s.n} ${tm(r)}`); else if (q.s.n !== r.s.n) l.push(`변경: ${q.s.n} → ${r.s.n}`); else if (tm(q) !== tm(r)) l.push(`시간: ${r.s.n} ${tm(q)} → ${tm(r)}`); }); o.rows.forEach(r => { if (!n.rows.some(y => y.s.id === r.s.id)) l.push(`${has.has(r.s.id) ? '다른 날로 옮김' : '뺌'}: ${r.s.n}`); });
    const bad = n.bad.filter(x => !o.bad.some(y => y.id === x.id && y.m === x.m)).map(x => (B.plan[i].find(s => s.id === x.id)?.n || '') + ' ' + x.m); if (l.length || bad.length) out.push({ date: d.date, was: o.move, now: n.move, l, bad }); });
  const T = { stays: '숙소', shop: '쇼핑', wish: '후보', book: '예약', pack: '준비물', costs: '비용', fly: '오가는 교통편', hop: '도시 간 이동', car: '렌터카', tr: '대중교통', bk: '예약 완료', people: '일행 이름' }; return { days: out, etc: Object.keys(T).filter(k => JSON.stringify(a[k] ?? null) !== JSON.stringify(b[k] ?? null)).map(k => T[k]) };
};
