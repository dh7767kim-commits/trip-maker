/* 장소 카드: 실제 사진(위키백과·위키미디어 공용), 구글 지도(평점), 로드뷰. 앱과 내보낸 페이지가 같이 쓴다.
   구글 평점과 사진은 구글 화면 안에서만 보여 준다. 값을 읽어 오거나 저장하지 않는다 */
const Look = (() => {
  const busy = {}, K = { 1: 'photo', 2: 'map', 3: 'road' }; let tab = LS.get('look') || 'photo', now = null, turn = 0;
  const get = async (h, q) => { const r = await fetch(`https://${h}/w/api.php?` + new URLSearchParams({ origin: '*', format: 'json', formatversion: 2, action: 'query', ...q })); if (!r.ok) throw r.status; return (await r.json()).query || {}; };
  const norm = s => String(s || '').toLowerCase().replace(/\(.*?\)|（.*?）/g, '').replace(/(산책|구경|관람|방문|체험|야경|점심|저녁|아침|둘러보기|전망)$/g, '').replace(/[\s·'’".,\-_]/g, '');
  const same = (t, names) => { t = norm(t); return t.length > 1 && names.some(n => n.length > 1 && (t === n || t.includes(n) || n.includes(t) && t.length >= n.length * .6)); };
  const lang = s => /[\u3040-\u30ff]/.test(s) ? 'ja' : /[\u4e00-\u9fff]/.test(s) ? (['TWD', 'CNY', 'HKD', 'MOP'].includes(D.cur.code) ? 'zh' : 'ja') : /[\u0e00-\u0e7f]/.test(s) ? 'th' : /[\u0400-\u04ff]/.test(s) ? 'ru' : /[\u0370-\u03ff]/.test(s) ? 'el' : /[\u0600-\u06ff]/.test(s) ? 'ar' : ({ VND: 'vi', TRY: 'tr', CZK: 'cs', HUF: 'hu', PLN: 'pl', IDR: 'id' }[D.cur.code] || 'en');
  const txt = h => new DOMParser().parseFromString(String(h || ''), 'text/html').body.textContent.trim().replace(/\s+/g, ' ').slice(0, 80);
  const pic = p => { const i = p.imageinfo?.[0], m = i?.extmetadata || {}, u = i?.thumburl || i?.url; if (!/^https:\/\/upload\.wikimedia\.org\//.test(u || '') || !/\.(jpe?g|png|webp)/i.test(u) || i.width < 500 || !m.LicenseShortName) return null; return { u, w: i.width, h: i.height, by: txt(m.Artist?.value) || '작가 미상', lic: txt(m.LicenseShortName.value), pg: /^https:\/\/commons\.wikimedia\.org\//.test(i.descriptionurl || '') ? i.descriptionurl : 'https://commons.wikimedia.org/' }; };
  const INFO = { prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: 960, iiextmetadatafilter: 'Artist|LicenseShortName' };
  /* 가까이 있고 이름이 맞는 문서의 대표 사진을 먼저, 그다음 그 자리에서 찍힌 사진. 다른 곳의 사진을 보여 주느니 비워 둔다 */
  const find = s => {
    const key = [norm(s.ja || s.n), (+s.la).toFixed(3), (+s.lo).toFixed(3)].join('|'), c = LS.get('ph', {}); if (c[key] && Date.now() - c[key].at < 30 * 864e5) return Promise.resolve(c[key].L);
    return busy[key] ||= (async () => {
      const names = [norm(s.ja), norm(s.n)].filter(Boolean), H = [...new Set([lang(s.ja || ''), 'ko', 'en'])]; let bad = 0; const no = () => { bad++; return {}; };
      const [near, ...W] = await Promise.all([get('commons.wikimedia.org', { generator: 'search', gsrnamespace: 6, gsrlimit: 6, gsrsearch: `"${(s.ja || s.n).replace(/["():]/g, ' ').trim()}" nearcoord:2km,${+s.la},${+s.lo} filetype:bitmap`, ...INFO }).catch(no), ...H.map(l => get(l + '.wikipedia.org', { generator: 'geosearch', ggscoord: `${+s.la}|${+s.lo}`, ggsradius: 1500, ggslimit: 50, prop: 'pageimages', piprop: 'name', pilimit: 50 }).catch(no))]);
      const f = W.map(q => (q.pages || []).filter(p => p.pageimage && same(p.title, names)).sort((a, b) => names.includes(norm(b.title)) - names.includes(norm(a.title)) || a.index - b.index)[0]?.pageimage).find(Boolean); let L = [];
      if (f) L = ((await get('commons.wikimedia.org', { titles: 'File:' + f, ...INFO }).catch(no)).pages || []).map(pic); L = [...L, ...(near.pages || []).sort((a, b) => a.index - b.index).map(pic)].filter(Boolean).filter((p, i, A) => A.findIndex(y => y.u === p.u) === i).slice(0, 4);
      delete busy[key]; if (!bad || L.length) { const C = LS.get('ph', {}); C[key] = { at: Date.now(), L }; const k = Object.keys(C); if (k.length > 300) k.sort((a, b) => C[a].at - C[b].at).slice(0, 100).forEach(x => delete C[x]); LS.set('ph', C); } else if (bad === H.length + 1) return null; return L;
    })();
  };
  const frame = u => `<iframe title="구글 지도" src="${esc(u)}" loading="eager" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" allow="fullscreen"></iframe>`;
  const mapU = s => `https://www.google.com/maps?${new URLSearchParams({ q: [s.ja || s.n, s.addr].filter(Boolean).join(' '), ll: `${+s.la},${+s.lo}`, z: 16, hl: 'ko', output: 'embed' })}`, roadU = s => `https://www.google.com/maps?${new URLSearchParams({ layer: 'c', cbll: `${+s.la},${+s.lo}`, cbp: '11,0,0,0,0', hl: 'ko', output: 'svembed' })}`;
  const roadL = s => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${+s.la},${+s.lo}`;
  const media = async () => {
    const s = now, my = ++turn, m = $('lk-m'); if (!s || !m) return; document.querySelectorAll('#card [data-look]').forEach(b => b.setAttribute('aria-pressed', b.dataset.look === tab)); const cap = t => { if ($('lk-c')) $('lk-c').innerHTML = t; };
    if (!navigator.onLine) { m.innerHTML = '<p class="nil">인터넷에 연결되면 사진과 지도가 나옵니다.</p>'; return cap(''); }
    if (tab === 'map') { m.innerHTML = frame(mapU(s)); return cap(`평점과 후기는 구글 지도 화면입니다. ${ext(gmap(s), '크게 보기')}`); } if (tab === 'road') { m.innerHTML = frame(roadU(s)); return cap(`이 위치에서 가장 가까운 로드뷰입니다. ${ext(roadL(s), '크게 보기')}`); }
    m.innerHTML = '<div class="shim"></div>'; cap('사진을 찾는 중입니다.'); const L = await find(s).catch(() => null); if (my !== turn || !$('lk-m')) return;
    if (!L?.length) { m.innerHTML = frame(mapU(s)); return cap(`${L ? '공개된 사진이 없어' : '사진을 불러오지 못해'} 구글 지도를 보여 드립니다. ${ext(gmap(s), '크게 보기')}`); }
    m.innerHTML = L.map((p, i) => `<img src="${esc(p.u)}" alt="${esc(s.n)}" class="${i ? '' : 'on'}" referrerpolicy="no-referrer">`).join(''); let i = 0; const put = () => cap(`사진: ${ext(L[i].pg, esc(L[i].by))}, ${esc(L[i].lic)}, 위키미디어 공용`); put();
    const I = [...m.children]; I.forEach((e, n) => e.onerror = () => { e.dataset.bad = 1; if (n === i) step(); }); const step = () => { if (my !== turn) return; const g = I.map((_, n) => (i + 1 + n) % I.length).find(n => !I[n].dataset.bad); if (g === undefined) { m.innerHTML = '<p class="nil">사진을 불러오지 못했습니다.</p>'; return; } I[i].classList.remove('on'); i = g; I[i].classList.add('on'); put(); };
    if (L.length > 1) { const t = setInterval(() => my === turn && m.isConnected ? step() : clearInterval(t), 3200); }
  };
  const hide = () => { now = null; turn++; const c = $('card'); if (c && !c.hidden) { c.hidden = true; c.innerHTML = ''; } };
  const open = (s, head) => { const c = $('card'); if (!c) return; if (now && now.id === s.id && now.la === s.la && !c.hidden) return; now = s; c.hidden = false;
    c.innerHTML = `<div id="lk-m"></div><div class="lkb"><p class="lkh">${esc(head || '')}</p><h3>${esc(s.n)}</h3>${s.ja && s.ja !== s.n ? `<p class="sub">${esc(s.ja)}</p>` : ''}${s.menu || s.note ? `<p class="lkn">${esc([s.menu, s.note].filter(Boolean).join('. '))}</p>` : ''}<div class="lkt" role="group" aria-label="보기 고르기"><button data-look="photo">사진</button><button data-look="map">지도·평점</button><button data-look="road">로드뷰</button></div><p class="sub" id="lk-c"></p></div><button id="lk-x" data-a="lookx" aria-label="닫기">×</button>`; media(); };
  /* 여행 화면의 배경 사진. 그날(또는 여행 전체) 가는 곳에서 가로로 큰 사진을 차례로 보여 준다 */
  const BG = { key: '', L: [], i: 0, t: 0, n: 0 }, big = p => { const W = innerWidth * Math.min(2, devicePixelRatio || 1) > 1300 ? 1920 : 1280; return p.w > W ? p.u.replace(/\/960px-(?=[^/]+$)/, `/${W}px-`) : p.u; };
  const cap = () => { const x = BG.L[BG.i], h = x && x.on ? `<b>${esc(x.s.n)}</b> 사진: ${ext(x.p.pg, esc(x.p.by))}, ${esc(x.p.lic)}` : ''; document.querySelectorAll('.bgc').forEach(e => { if (e.innerHTML !== h) e.innerHTML = h; }); document.querySelectorAll('.bgp').forEach(e => { e.hidden = !h; e.style.backgroundImage = h ? `url("${x.p.u.replace(/["\\]/g, encodeURIComponent)}")` : ''; }); };
  const swap = async i => { const x = BG.L[i], my = ++BG.n, k = BG.key; if (!x || !$('bg')) return; const load = u => new Promise((y, n) => { const m = new Image(); m.referrerPolicy = 'no-referrer'; m.alt = ''; m.onload = () => y(m); m.onerror = n; m.src = u; }); let m; try { m = await load(big(x.p)).catch(() => load(x.p.u)); } catch { x.bad = 1; const g = BG.L.findIndex(y => !y.bad); return my === BG.n && g >= 0 ? swap(g) : undefined; }
    if (my !== BG.n || k !== BG.key || !$('bg')) return; BG.i = i; x.on = 1; const old = [...$('bg').children]; $('bg').append(m); void m.offsetWidth; m.className = 'on'; setTimeout(() => old.forEach(e => e.remove()), 1500); cap(); };
  const bg = (S, from = 0) => {
    const w = s => (s.out ? 2 : 0) + ({ sight: 2, culture: 2, act: 1 }[s.k] || 0), C = S.filter(s => !s.slot && s.k !== 'move' && s.k !== 'food' && Number.isFinite(s.la)).map((s, i) => [s, i]).sort((a, b) => w(b[0]) - w(a[0]) || a[1] - b[1]).map(x => x[0]).slice(0, 8), key = C.map(s => s.n + s.la).join('|'); cap();
    if (!key || !navigator.onLine) return; if (key === BG.key) { const n = BG.L.length; if (from !== BG.from && n > 1) { BG.from = from; swap(from % n); } return; }
    Object.assign(BG, { key, from, L: [], i: 0 }); clearInterval(BG.t); BG.n++;
    (async () => { for (const s of C) { const L = await find(s).catch(() => null); if (BG.key !== key) return; const p = (L || []).find(p => p.w >= 1200 && p.w > p.h * 1.15); if (p) { BG.L.push({ s, p }); if (BG.L.length === 1) swap(0); } } if (from && BG.L.length > 1) swap(from % BG.L.length); })();
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) BG.t = setInterval(() => { if (document.hidden || $('app').hidden || BG.L.length < 2) return; for (let k = 1; k < BG.L.length; k++) { const g = (BG.i + k) % BG.L.length; if (!BG.L[g].bad) return swap(g); } }, 16000);
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-look]'); if (!b) return; tab = b.dataset.look; LS.set('look', tab); media(); }); act.lookx = hide;
  return { open, hide, find, bg, get tab() { return tab; }, get on() { return !!now; } };
})();
