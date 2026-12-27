/* 함께 고치기. 저장소의 data 브랜치에 있는 trip.json이 원본이고, 고친 내용은 암호화한 조각(patch)으로 이슈에 올린다.
   모든 화면은 원본에 열린 조각을 얹어 보여 준다. 원본은 주인 열쇠(Contents)가 있는 앱만 고치고, 합친 조각의 이슈를 닫는다.
   친구가 쓰는 열쇠(rk)는 Issues만 되며 암호화된 원본 안에 있다. */
const Sync = (() => {
  const KEYS = ['title', 'sum', 'people', 'budget', 'cur', 'mode', 'arr', 'dep', 'days', 'plan', 'stays', 'costs', 'book', 'shop', 'wish', 'pack', 'tips', 'exp', 'rev', 'fly', 'hop', 'car', 'tr', 'bk'], TITLE = 'trip patch';
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), isO = x => x && typeof x === 'object' && !Array.isArray(x), ids = a => Array.isArray(a) && a.every(x => isO(x) && x.id), pick = (o, ks = KEYS) => Object.fromEntries(ks.filter(k => o[k] !== undefined).map(k => [k, o[k]]));
  /* 마지막으로 같았던 상태(b)를 기준으로 내 것(m)과 남의 것(t)을 항목마다 합친다. 같은 칸을 둘 다 고치면 m이 남는다 */
  const merge = (b, m, t) => {
    if (eq(m, b) || eq(m, t)) return t; if (eq(t, b)) return m;
    if (isO(m) && isO(t)) { const o = {}; for (const k of new Set([...Object.keys(m), ...Object.keys(t)])) { const v = k === 'people' && [m[k], t[k], b?.[k]].every(a => Array.isArray(a) && a.length === m[k].length) ? m[k].map((x, i) => x === b[k][i] ? t[k][i] : x) : merge(b?.[k], m[k], t[k]); if (v !== undefined) o[k] = v; } return o; }
    if (ids(m) && ids(t) && ids(b || [])) {
      const B = new Map((b || []).map(x => [x.id, x])), M = new Map(m.map(x => [x.id, x])), T = new Map(t.map(x => [x.id, x])), f = x => x.map(y => y.id).join(), lead = f(m) !== f(b || []) ? m : t, rest = lead === m ? t : m, order = lead.map(x => x.id);
      rest.forEach((x, i) => { if (!order.includes(x.id)) { const p = i ? order.indexOf(rest[i - 1].id) : -1; order.splice(p < 0 && i ? order.length : p + 1, 0, x.id); } });
      return order.map(id => { const bb = B.get(id), mm = M.get(id), tt = T.get(id); return mm && tt ? merge(bb, mm, tt) : bb ? eq(mm || tt, bb) ? undefined : mm || tt : mm || tt; }).filter(Boolean); // 한쪽이 지웠으면 지우되, 다른 쪽이 고쳤으면 남긴다
    }
    if (Array.isArray(m) && Array.isArray(t) && m.length === t.length && m.every(Array.isArray)) return m.map((x, i) => merge(b?.[i], x, t[i])); return m;
  };
  /* 날짜 사이를 옮긴 장소가 합친 뒤 두 번 나오지 않게 한다 */
  const fold = (b, m, t) => {
    const o = merge(b, m, t); if (!o.plan || !m.plan || !t.plan || !b.plan) return o; const at = (p, id) => p.findIndex(d => d.some(x => x.id === id)), seen = new Map(); o.plan.forEach((d, i) => d.forEach(x => seen.set(x.id, [...(seen.get(x.id) || []), i])));
    seen.forEach((L, id) => { if (L.length < 2) return; const mv = at(m.plan, id) !== at(b.plan, id) ? at(m.plan, id) : at(t.plan, id), keep = L.includes(mv) ? mv : L[0]; let one = false; o.plan = o.plan.map((d, i) => d.filter(x => x.id !== id || i === keep && !one && (one = true))); }); return o;
  };
  /* 이력은 화면에 그대로 나오므로 모양을 맞춘다 */
  const A = a => Array.isArray(a) ? a : [], S = (v, n = 300) => String(v ?? '').slice(0, n), okCh = c => ({ days: A(c?.days).filter(isO).map(d => ({ date: S(d.date, 10), was: +d.was || 0, now: +d.now || 0, l: A(d.l).map(t => S(t)), bad: A(d.bad).map(t => S(t)) })), etc: A(c?.etc).map(t => S(t, 20)) }), okRev = L => A(L).filter(r => isO(r) && r.id).map(r => ({ id: S(r.id, 40), at: +r.at || 0, who: S(r.who, 40), q: S(r.q, 1000), reply: S(r.reply, 1000), ch: okCh(r.ch) })).slice(-80);
  const apply = (T, p) => { try { const ks = Object.keys(p.m).filter(k => KEYS.includes(k)), o = { ...T, ...fold(pick(p.b, ks), pick(p.m, ks), pick(T, ks)) }, ch = p.ch && okCh(p.ch); o.rev = okRev(o.rev); if (ch && (ch.days.length || ch.etc.length) && !o.rev.some(r => r.id === p.id)) o.rev.push({ id: S(p.id, 40), at: +p.at || 0, who: S(p.who, 40), q: '직접 고침', reply: '', ch }); return Fit.load(o) || T; } catch { return T; } };
  /* 압축한 뒤 잠근다. 이슈 본문은 65,536자까지다 */
  const pipe = async (u, s) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer());
  const enc = o => Lock.b64(new TextEncoder().encode(JSON.stringify(o))), dec = t => JSON.parse(new TextDecoder().decode(Lock.un(t.replace(/\s/g, ''))));
  const seal = async (o, c = C) => { const iv = crypto.getRandomValues(new Uint8Array(12)), z = await pipe(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('gzip')); return { lock: 2, it: 600000, salt: c.salt, iv: Lock.b64(iv), data: Lock.b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, c.key, z))) }; };
  const open = async (x, key = C.key) => JSON.parse(new TextDecoder().decode(await pipe(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: Lock.un(x.iv) }, key, Lock.un(x.data))), new DecompressionStream('gzip'))));

  /* C: {o, r, key, salt}, base: 마지막으로 모두와 같았던 상태, T0: 원본, sent: 내가 올렸지만 원본에 아직 없는 조각, wait: 주인이 확인할 조각 */
  let C = null, base = null, T0 = null, sha = '', sent = [], wait = [], busy = false, again = false, timer = 0, loop = 0, last = 0, gen = 0, badTok = '', okd = new Set(), nod = new Set();
  const own = () => { const t = !EMBED && C && typeof Hub !== 'undefined' ? Hub.tok(C.o, C.r) : ''; return t === badTok ? '' : t; }, dev = () => { let d = LS.get('dev'); if (!d) LS.set('dev', d = uid('d')); return d; }, me = () => D.people[meAt()] || '', auto = () => (T0?.share || D.share)?.mode !== 'ask';
  const req = async (path, { tok = '', c = C, ...o } = {}) => { const r = await fetch(`https://api.github.com/repos/${c.o}/${c.r}${path}`, { ...o, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}), ...(o.body ? { 'content-type': 'application/json' } : {}) } }); if (!r.ok) throw Object.assign(Error('GitHub ' + r.status), { status: r.status }); return r.status === 204 ? null : r.json(); };
  const first = async (path, toks) => { let e; for (const tok of [...new Set(toks.filter(Boolean)), '']) try { return await req(path, { tok }); } catch (x) { e = x; if (![401, 403, 404].includes(x.status)) throw x; } throw e; };
  const state = (t, bad) => { const b = $('sync'); if (!b) return; b.hidden = !C; b.textContent = t; b.className = bad ? 'bad' : ''; };
  const dirty = () => !!(base && D) && !eq(pick(D), pick(base)), same = g => { if (g !== gen) throw Object.assign(Error('gone'), { gone: 1 }); };
  const keep = () => { const o = clone({ b: base, s: sent }), id = D.id; if (!EMBED) return LS.set('base:' + id, o); seal(o).then(x => LS.set('xb:' + id, x)); };
  const put = (t, tok, c, s) => seal(t, c).then(b => req('/contents/trip.json', { tok, c, method: 'PUT', body: JSON.stringify({ message: 'Update trip', branch: 'data', ...(s ? { sha: s } : {}), content: enc(b) }) }));
  const shut = n => req('/issues/' + n, { tok: D?.rk, method: 'PATCH', body: JSON.stringify({ state: 'closed' }) }).catch(() => { });
  /* 이슈를 먼저 읽어야 그 사이 원본에 합쳐진 조각을 놓치지 않는다 */
  const pull = async g => {
    const rk = D.rk, P = []; for (let n = 1; n < 20; n++) { const L = await first(`/issues?state=open&per_page=100&direction=asc&page=${n}`, [rk]); same(g); for (const x of L) if (x.title === TITLE) try { const p = await open(JSON.parse(x.body)); if (p.id && isO(p.m) && isO(p.b) && p.trip === D.id) P.push({ ...p, num: x.number }); } catch { } if (L.length < 100) break; }
    const f = await first('/contents/trip.json?ref=data', [own(), rk]), t = await open(dec(f.content)); same(g); if (!T0 || t.n >= T0.n) { T0 = t; sha = f.sha; }
    const done = new Set(T0.done || []), L = P.filter(p => !done.has(p.id)); sent = sent.filter(p => !done.has(p.id)); sent.forEach(p => { const q = L.find(x => x.id === p.id); if (q) p.num = q.num; else L.push(p); }); wait = auto() ? [] : L.filter(p => p.dev !== dev() && !okd.has(p.id) && !nod.has(p.id)); return { L, old: P.filter(p => done.has(p.id)) };
  };
  const view = L => L.filter(p => (auto() || p.dev === dev() || okd.has(p.id)) && !nod.has(p.id)).reduce(apply, Fit.load({ ...T0, rev: okRev(T0.rev) }));
  /* 남이 고친 내용을 내가 고치던 화면에 합친다 */
  const take = t => { D.rk = t.rk; D.share = t.share; if (eq(pick(t), pick(base))) return false; const o = Fit.load({ ...D, ...fold(pick(base), pick(D), pick(t)) }); if (!o) return false; const ch = !eq(pick(o), pick(D)); o.roads = { ...t.roads, ...D.roads }; base = clone(t); if (ch) { D = o; undo = []; calc(); save(true); Roads.later(); } return ch; };
  /* 주인 열쇠가 있으면 원본에 합치고 이슈를 닫는다 */
  const write = async (L, g) => {
    const tok = own(), go = L.filter(p => auto() || p.dev === dev() || okd.has(p.id) || nod.has(p.id)); if (!go.length) return;
    const t = { ...go.filter(p => !nod.has(p.id)).reduce(apply, T0), n: (T0.n || 0) + 1, done: [...(T0.done || []), ...go.map(p => p.id)].slice(-3000) }, r = await put(t, tok, C, sha).catch(e => { if ([401, 403, 404].includes(e.status)) badTok = tok; throw e; });
    same(g); T0 = t; sha = r.content.sha; sent = sent.filter(p => !t.done.includes(p.id)); for (const p of go) if (p.num) await shut(p.num); same(g);
  };
  const now = async () => {
    if (!C) return; if (busy) { again = true; return; } busy = true; clearTimeout(timer); const g = gen; let who = '';
    try {
      for (let n = 0; n < 4; n++) {
        const { L, old } = await pull(g), had = new Set((base.rev || []).map(r => r.id)); if (take(view(L))) { who = (D.rev || []).filter(r => !had.has(r.id) && r.who && r.who !== me()).at(-1)?.who || who; refresh(); }
        if (own()) for (const p of old) await shut(p.num); same(g); const o = own(); if (!o && !D.rk) break;
        if (dirty()) {
          state('저장 중'); const hr = new Set((D.rev || []).map(r => r.id)); D.rev = [...(base.rev || []).filter(r => !hr.has(r.id)), ...(D.rev || []).map(r => r.who ? r : { ...r, who: me() || '' })].sort((a, b) => a.at - b.at).slice(-80); // 되돌리기를 해도 이력은 남긴다
          const m = clone(pick(D)), ks = KEYS.filter(k => !eq(m[k], base[k])), p = { id: uid('p'), trip: D.id, dev: dev(), who: me() || '', at: Date.now(), b: clone(pick(base, ks)), m: pick(m, ks), ...(ks.includes('rev') ? {} : { ch: changes(base, D) }) };
          if (!o && JSON.stringify(await seal(p)).length > 65000) throw Object.assign(Error('big'), { say: '한 번에 고친 양이 너무 많아 올리지 못함' }); same(g);
          const t = apply(base, p), still = eq(pick(D), m); base = clone(t); if (still) Object.assign(D, clone(pick(t))); sent.push(p); L.push(p); calc(); save(true); keep();
        }
        if (!o) { for (const p of sent) if (!p.num) { const r = await req('/issues', { tok: D.rk, method: 'POST', body: JSON.stringify({ title: TITLE, body: JSON.stringify(await seal(p)) }) }); same(g); p.num = r.number; } break; }
        try { await write(L, g); break; } catch (e) { if (![401, 403, 404, 409, 422].includes(e.status)) throw e; }
      }
      last = Date.now(); keep(); const n = own() ? wait.length : 0; state(dirty() ? !own() && !D.rk ? '이 기기에만 저장됨 (보기 전용)' : '저장 대기 중' : n ? `확인할 수정 ${n}건` : badTok && !EMBED ? '배포 열쇠 확인 필요' : sent.length && !auto() ? '주인 확인을 기다리는 중' : '최신 ' + new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }), n || badTok); if (who) toast(`${who} 님이 고친 내용을 반영했습니다.`);
    } catch (e) { if (!e.gone) { console.warn(e); keep(); state(e.say || (e.status === 401 ? '친구 열쇠 기한이 지남' : dirty() || sent.some(p => !p.num) ? '이 기기에만 저장됨, 눌러서 다시' : '연결 안 됨'), true); last = Date.now(); } }
    finally { busy = false; if (again) { again = false; later(500); } else if (g === gen && dirty() && (own() || D.rk)) { clearTimeout(timer); timer = setTimeout(now, 8000); } }
  };
  const refresh = () => { if (!dlg.open && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) hooks.render(true); else { calc(); clearTimeout(refresh.t); refresh.t = setTimeout(refresh, 3000); } };
  const later = (ms = 3000) => { if (!C) return; clearTimeout(timer); if (dirty()) state('저장 대기 중'); timer = setTimeout(now, ms); };
  const stop = () => { gen++; C = null; base = T0 = null; sent = []; wait = []; sha = badTok = ''; okd = new Set(); nod = new Set(); clearTimeout(timer); clearInterval(loop); state(''); };
  /* st: 지난번에 맞춘 상태. 없으면 지금 화면을 기준으로 삼는다 */
  const start = (conf, st) => { stop(); C = conf; base = st?.b || clone(D); sent = st?.s || []; state('확인하는 중'); now(); loop = setInterval(() => { if (!document.hidden && Date.now() - last > 40000) now(); }, 10000); if (!me() && !dlg.open) askMe(); };
  const askMe = () => { show(`<form method="dialog"><h2>누가 쓰는 기기인가요?</h2><p class="sub">고친 사람 이름이 이력에 남습니다. 한 번만 고르면 됩니다.</p>${D.people.map((p, i) => `<button type="button" class="go" data-a="me" data-id="${i}"><b>${esc(p)}</b></button>`).join('')}<div class="bar">${btn('names', '이름 고치기').replace('<button', '<button type="button" data-then="me"')}</div></form>`); };
  hooks.askMe = askMe; act.me = b => { setMe(+b.dataset.id); dlg.close(); };
  act.sync = () => {
    now(); const o = own(); show(`<form method="dialog"><h2>함께 고치기</h2><p>${auto() ? '고치면 몇 초 뒤 모두의 화면에 반영됩니다.' : '친구가 고친 내용은 여행 주인이 확인한 뒤 모두에게 반영됩니다.'} 인터넷이 끊기면 이 기기에 두었다가 연결되면 올립니다.</p>${wait.length ? `<h3>확인할 수정 ${wait.length}건</h3>${wait.map(p => `<div class="box"><b>${esc(p.who || '이름 없음')}, ${stamp(p.at)}</b>${chHtml(p.ch || { days: [], etc: ['여러 항목'] })}${o ? `<div class="bar" style="justify-content:flex-start">${btn('syok', '반영', p.id, 'pri').replace('<button', '<button type="button"')}${btn('syno', '거절', p.id).replace('<button', '<button type="button"')}</div>` : ''}</div>`).join('')}${o ? '' : EMBED ? '' : '<p class="err">반영하려면 저장·공유에서 배포 열쇠를 넣어 주세요.</p>'}` : ''}${!D.rk && EMBED ? '<p>이 페이지는 보기 전용입니다. 여기서 고친 것은 이 기기에만 남습니다.</p>' : ''}
    ${EMBED ? '' : `<label>친구가 고치면<select id="sm" ${o ? '' : 'disabled'}><option value="auto">바로 반영</option><option value="ask" ${auto() ? '' : 'selected'}>내가 확인한 뒤 반영</option></select></label>${o ? '' : '<p class="sub">배포 열쇠를 넣으면 바꿀 수 있습니다.</p>'}`}<p class="sub">이 기기: ${esc(me() || '고르지 않음')}. 누가 무엇을 고쳤는지는 "AI로 고치기" 탭의 이력에 있습니다.</p><div class="bar"><button type="button" id="mew">이름 바꾸기</button><button class="pri">닫기</button></div></form>`, () => { }); $('mew').onclick = askMe;
    if ($('sm')) $('sm').onchange = async e => { try { await meta({ share: { mode: e.target.value } }); toast('바꿨습니다.'); } catch { toast('바꾸지 못했습니다.'); } };
  };
  act.syok = b => { okd.add(b.dataset.id); dlg.close(); now(); }; act.syno = b => { okd.delete(b.dataset.id); nod.add(b.dataset.id); dlg.close(); now(); };
  const meta = async m => { const g = gen; await pull(g); const t = { ...T0, ...m, n: (T0.n || 0) + 1 }, r = await put(t, own(), C, sha); same(g); T0 = t; sha = r.content.sha; Object.assign(D, m); save(true); now(); };
  /* 처음 올리거나 비밀번호를 바꿀 때 원본을 새로 쓴다. 시각을 번호로 써서 예전 원본보다 늘 크게 한다 */
  const seed = async (c, T, tok) => {
    const none = e => { if (e.status !== 404) throw e; return null; };
    if (!await req('/git/ref/heads/data', { tok, c }).catch(none)) { const b = (await req('', { tok, c })).default_branch, h = await req('/git/ref/heads/' + b, { tok, c }); await req('/git/refs', { tok, c, method: 'POST', body: JSON.stringify({ ref: 'refs/heads/data', sha: h.object.sha }) }); }
    const cur = await req('/contents/trip.json?ref=data', { tok, c }).catch(none), t = Fit.load({ ...T, n: Date.now(), done: T0?.done || [] }); ['req', 'warn', 'pub'].forEach(k => delete t[k]); await put(t, tok, c, cur?.sha);
  };
  /* 친구 열쇠 검사: Issues만 되어야 한다. 코드를 고칠 수 있는 열쇠는 받지 않는다 */
  const checkRk = async (o, r, tok) => { const c = { o, r }, json = (path, method, b) => req(path, { tok, c, method, body: JSON.stringify(b) }); try { await json('/git/blobs', 'POST', { content: 'x', encoding: 'utf-8' }); return 'wide'; } catch (e) { if (!e.status) throw e; } try { const x = await json('/issues', 'POST', { title: 'trip key check', body: 'ok' }); await json('/issues/' + x.number, 'PATCH', { state: 'closed' }); return 'ok'; } catch (e) { if (!e.status) throw e; return 'no'; } };
  /* 저장소에 있는 잠긴 원본 */
  const fetchBox = async (o, r) => dec((await req('/contents/trip.json?ref=data', { c: { o, r } })).content);
  const saved = hooks.saved; hooks.saved = () => { saved(); later(); };
  document.addEventListener('visibilitychange', () => { if (C && (!document.hidden || dirty())) now(); }); addEventListener('online', () => now()); addEventListener('beforeunload', e => { if (C && !window.desktop && navigator.onLine && (own() || D.rk) && (busy && sent.some(p => !p.num) || dirty())) e.preventDefault(); });
  /* 이 앱으로 만들지 않은 여행 사이트의 이름 */
  const nameOf = async (o, r) => { try { const t = new TextDecoder().decode(Lock.un((await req('/contents/index.html', { c: { o, r } })).content.replace(/\s/g, ''))).match(/<title>([^<]{1,80})<\/title>/i); return t?.[1].trim() || r; } catch { return r; } };
  return { start, stop, now, meta, seed, checkRk, open, fetchBox, nameOf, merge, fold, apply, get on() { return !!C; }, get waiting() { return wait.length; }, get clean() { return !dirty() && !sent.length; }, idle: async () => { for (let i = 0; i < 80 && busy; i++) await new Promise(r => setTimeout(r, 250)); await now(); } };
})();
