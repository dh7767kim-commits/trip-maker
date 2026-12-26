/* 일정 검증. 앱이 직접 셈하는 것(이동 속도, 머무는 시간, 영업·휴무, 날씨, 지연됐을 때)과
   AI가 웹에서 찾아 온 근거(공식 사이트, 방문 후기)를 합쳐 본다. 앱과 내보낸 페이지가 같이 쓴다.
   soft는 고치지 않아도 다닐 수 있는 것, c는 갈래(road stay open wx slack src) */

/* 날씨: Open-Meteo(열쇠 없음, 비상업 무료, CC BY 4.0). 16일 안이면 예보, 더 멀면 지난 5년 같은 때의 기록 */
const Wx = (() => {
  const busy = new Set(), day = (d, k) => new Date(Date.parse(d) + k * 864e5).toISOString().slice(0, 10), r1 = x => (+x).toFixed(1), key = (d, p) => `${d}|${r1(p.la)}|${r1(p.lo)}`, avg = L => L.length ? L.reduce((a, b) => a + b, 0) / L.length : null, nums = L => (L || []).filter(Number.isFinite);
  const spot = (T, i) => { const p = T.plan[i].filter(s => !s.slot && s.k !== 'move'); return p.find(s => s.out) || p[0]; };
  const get = async (h, q) => { const r = await fetch(`https://${h}?` + new URLSearchParams({ timezone: 'auto', ...q })); if (!r.ok) throw r.status; return (await r.json()).daily || {}; };
  const read = (T, i) => { const p = spot(T, i), c = p && LS.get('wx', {})[key(T.days[i].date, p)]; return c && (c.f || Date.parse(T.days[i].date) - Date.now() > 15 * 864e5 || c.at > Date.now() - 864e5) ? c : null; };
  const put = o => { const c = LS.get('wx', {}); Object.assign(c, o); const k = Object.keys(c); if (k.length > 400) k.sort((a, b) => c[a].at - c[b].at).slice(0, 150).forEach(x => delete c[x]); LS.set('wx', c); };
  /* 바뀐 것이 있으면 true */
  const load = async T => {
    if (!navigator.onLine) return false; const near = day(TODAY(), 15), F = new Map(), C = []; let hit = false;
    T.days.forEach((d, i) => { const p = spot(T, i); if (!p || d.air || d.date < TODAY()) return; const c = LS.get('wx', {})[key(d.date, p)], k = key(d.date, p); if (busy.has(k)) return; if (d.date <= near) { if (c?.f && Date.now() - c.at < 3 * 36e5) return; const g = r1(p.la) + '|' + r1(p.lo); (F.get(g) || F.set(g, { p, L: [] }).get(g)).L.push(d.date); busy.add(k); } else if (!c) { C.push([d.date, p]); busy.add(k); } });
    const fore = [...F.values()].map(async ({ p, L }) => { const o = {}; try { const q = await get('api.open-meteo.com/v1/forecast', { latitude: r1(p.la), longitude: r1(p.lo), start_date: L[0], end_date: L.at(-1), daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max' }); L.forEach(d => { const n = (q.time || []).indexOf(d), v = k => { const x = q[k]?.[n]; return Number.isFinite(x) ? x : null; }; if (n >= 0 && v('precipitation_sum') != null) o[key(d, p)] = { f: 1, at: Date.now(), rain: v('precipitation_probability_max'), mm: v('precipitation_sum'), hi: v('temperature_2m_max'), lo: v('temperature_2m_min'), wind: v('wind_speed_10m_max'), code: v('weather_code') }; }); if (Object.keys(o).length) { put(o); hit = true; } } catch (e) { console.warn('weather', e); } L.forEach(d => busy.delete(key(d, p))); });
    const past = async () => { for (const [d, p] of C) { try { const Y = await Promise.all([1, 2, 3, 4, 5].map(n => { const m = `${+TODAY().slice(0, 4) - n}-${d.slice(5).replace('02-29', '02-28')}`; return get('archive-api.open-meteo.com/v1/archive', { latitude: r1(p.la), longitude: r1(p.lo), start_date: day(m, -5), end_date: day(m, 5), daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum' }); })), R = Y.flatMap(q => nums(q.precipitation_sum)); if (R.length > 20) { put({ [key(d, p)]: { f: 0, at: Date.now(), rain: Math.round(R.filter(x => x >= 1).length / R.length * 100), big: Math.round(R.filter(x => x >= 20).length / R.length * 100), hi: avg(Y.flatMap(q => nums(q.temperature_2m_max))), lo: avg(Y.flatMap(q => nums(q.temperature_2m_min))) } }); hit = true; } } catch (e) { console.warn('climate', e); break; } } C.forEach(([d, p]) => busy.delete(key(d, p))); };
    await Promise.all([...fore, past()]); return hit;
  };
  const say = w => `${w.f ? w.code >= 95 ? '뇌우' : w.code >= 71 && w.code <= 77 || w.code === 85 || w.code === 86 ? '눈' : w.mm >= 1 ? '비' : w.code >= 45 ? '흐림' : w.code >= 3 ? '구름 많음' : '맑음' : ''}${w.rain != null ? `${w.f ? ', ' : ''}비 올 확률 ${Math.round(w.rain)}%` : ''}${w.mm >= 1 ? ` (${Math.round(w.mm)}mm)` : ''}${w.lo != null && w.hi != null ? `, ${Math.round(w.lo)}~${Math.round(w.hi)}도` : ''}${w.wind >= 40 ? `, 바람 시속 ${Math.round(w.wind)}km` : ''}`;
  return { load, read, say };
})();

const LIM = { food: [25, 180], sight: [10, 300], culture: [30, 360], act: [30, 900], shop: [15, 300] }, FAST = { walk: 7, car: 105, taxi: 105, transit: 75, bus: 100, train: 300, ferry: 75, flight: 850 };
/* 이동이 25% 길어지고 한 번 놓치면(대중교통 10분) 어디서 어긋나는지 */
const strain = (d, m) => { let t = d.start; for (const r of m.rows) { const L = r.leg, s = r.s, a = t + L.min * 1.25 + (['transit', 'bus', 'train', 'ferry'].includes(L.mode) ? 10 : 0), st = Math.max(a, s.at || 0, s.open || 0), lim = Math.min(s.by ?? 1e4, s.close != null ? s.close - Math.min(s.d, 20) : 1e4, s.at && s.st && s.st !== '확인필요' && s.st !== '예약권장' ? s.at + 10 : 1e4); if (st > lim) return { s, late: Math.round(st - lim) }; t = s.close != null && s.close > st ? Math.min(st + s.d, s.close) : st + s.d; } const e = t + m.last.min * 1.25; return e > d.end + 30 ? { late: Math.round(e - d.end) } : null; };
const audit = T => {
  const v = simOf(T), L = [], seen = new Map(), nm = s => String(s.ja || s.n).toLowerCase().replace(/[\s'’.,&-]/g, '');
  v.days.forEach((d, i) => {
    const m = v.sims[i], add = (c, s, t, soft) => L.push({ i, c, id: s?.id || '', n: s?.n || '', m: t, soft }), w = Wx.read(T, i); m.bad.forEach(b => add(/요일|도착/.test(b.m) ? 'open' : 'road', v.plan[i].find(s => s.id === b.id), b.m)); if (m.move > 420) add('road', null, `하루 이동이 ${dur(m.move)}입니다`); let p = d.from, t = d.start;
    [...m.rows, { s: d.to, leg: m.last, last: 1 }].forEach(r => {
      const s = r.s, a = p, l = r.leg, go = t, way = { id: s.id, n: `${a.n} → ${s.n}` }; p = s; t = r.en; const pub = ['transit', 'bus', 'train', 'ferry'].includes(l.mode); if (pub && !Trav.lineOf(s, a, l.mode)) add('road', way, '탈 노선이 적혀 있지 않습니다', 1);
      const km = Engine.km(a, s), least = km / (FAST[l.mode] || 1e4) * 60; if (km > 3 && l.min < least * .9) add('road', way, `${Math.round(km)}km를 ${dur(l.min)}에 갈 수 없습니다. 적어도 ${dur(Math.ceil(least / 5) * 5)}은 걸립니다`); if (l.mode === 'walk' && km > 3.5) add('road', way, `걸어서 ${dur(l.min)}입니다`, 1); if (pub && l.min && go >= 1410 && l.mode !== 'ferry') add('road', way, `${hm(go)}에 타야 해 막차를 확인해야 합니다`, 1);
      if (r.last || s.slot) return; const f = s.pf, lim = LIM[s.k];
      if ((s.shut || []).includes(d.date)) add('open', s, '이날은 쉽니다 (임시 휴무나 공휴일 휴무)'); else if (d.hol && ['food', 'culture', 'shop', 'act'].includes(s.k) && !(f?.o && f.d === d.date)) add('open', s, `${d.hol}이라 쉬거나 시간이 달라질 수 있습니다`, 1);
      if (s.at && ['예약필요', '예약완료'].includes(s.st) && r.arr > s.at + 10) add('open', s, `${hm(s.at)} 예약에 ${Math.round(r.arr - s.at)}분 늦습니다`);
      if (r.cut >= 15) add('stay', s, `문 닫는 시각 때문에 ${dur(Math.round(r.cut))} 덜 머뭅니다`, r.cut < s.d / 2 ? 1 : 0); if (r.wait > 60) add('stay', s, `${dur(Math.round(r.wait))} 기다려야 합니다`, 1);
      if (f?.lo && s.d < f.lo * .5) add('stay', s, `후기에서는 보통 ${f.lo}~${f.hi}분 머뭅니다. 지금 ${s.d}분은 짧습니다`); else if (f?.lo && (s.d < f.lo * .8 || s.d > f.hi * 1.6)) add('stay', s, `후기에서는 보통 ${f.lo}~${f.hi}분 머뭅니다 (지금 ${s.d}분)`, 1); else if (!f?.lo && lim && (s.d < lim[0] || s.d > lim[1])) add('stay', s, `머무는 시간 ${dur(s.d)}이 보통과 다릅니다`, 1); if (f?.w >= 30) add('stay', s, `줄 서는 시간이 ${f.w}분쯤 됩니다`, 1);
      if (s.k === 'food' && !Eat.snack(s) && s.d >= 40 && r.st >= 885 && r.st < 1010) add('stay', s, `식사 시각이 어중간합니다 (${hm(r.st)})`); if (s.out && d.dark && r.en > d.dark + 20) add('stay', s, `해가 진 뒤(${hm(d.dark)})까지 밖에 있습니다`);
      if (['food', 'culture', 'act', 'shop'].includes(s.k) && s.open == null && !s.all) add('open', s, '영업시간이 없습니다', 1); if (s.st === '확인필요' || f?.v === 'unknown') add('src', s, f?.y || '여는지 확인이 필요합니다', 1); if (s.k !== 'move') { const k = nm(s); if (seen.has(k)) add('road', s, `${lab(v.days[seen.get(k)])}에도 가는 곳입니다`); else seen.set(k, i); }
    });
    if (w) { const O = v.plan[i].filter(s => s.out && !s.slot), bare = O.filter(s => !(s.alts || []).some(x => x.in)), sea = m.rows.filter(r => ['ferry', 'flight'].includes(r.leg.mode)), names = L => L.slice(0, 3).map(s => s.n).join(', ');
      if (w.f && O.length && (w.code >= 95 || w.mm >= 25)) add('wx', null, `${Wx.say(w)} 예보입니다. 야외 일정(${names(O)})을 옮기세요`); else if (w.f && O.length && w.rain >= 60 && w.mm >= 2) add('wx', null, `${Wx.say(w)} 예보입니다. ${bare.length ? `비 올 때 갈 실내 대안이 없는 곳: ${names(bare)}` : '비가 오면 각 장소의 실내 대안으로 바꾸세요'}`, 1); else if (!w.f && w.rain >= 40 && bare.length) add('wx', null, `지난 5년 이맘때 ${w.rain}%의 날에 비가 왔습니다. 실내 대안이 없는 곳: ${names(bare)}`, 1);
      if (w.f && w.wind >= 50 && sea.length) add('wx', null, `바람이 시속 ${Math.round(w.wind)}km입니다. 배나 비행기가 멈출 수 있습니다`, 1); if (w.hi >= 34 && O.length) add('wx', null, `낮 기온이 ${Math.round(w.hi)}도입니다. 한낮 야외를 줄이세요`, 1); if (w.f && w.lo <= -10 && O.length) add('wx', null, `기온이 ${Math.round(w.lo)}도까지 내려갑니다`, 1); }
    if (m.ok && !d.air) { const x = strain(d, m); if (x) add('slack', x.s, x.s ? `이동이 조금만 밀려도(25%) ${x.late}분 늦습니다` : `이동이 조금만 밀려도(25%) 하루가 ${x.late}분 늦게 끝납니다`, 1); }
  });
  Eat.twice(T).forEach(x => L.push({ i: x.i, c: 'eat', id: x.s.id, n: x.s.n, m: x.m, soft: x.soft }));
  T.stays.forEach(s => { if (s.opts.length < 2) L.push({ i: -1, c: 'src', id: s.id, n: s.area, m: '숙소 후보가 한 곳뿐입니다', soft: 1 }); }); if (T.car && T.car.opts.length < 2) L.push({ i: -1, c: 'src', id: '', n: '렌터카', m: '비교할 업체가 부족합니다', soft: 1 }); return L;
};
const auditTxt = L => L.map(x => `${x.i < 0 ? '' : D.days[x.i].date + ' '}${x.n ? x.n + ': ' : ''}${x.m}`);

/* 근거: 장소마다 공식 사이트와 후기를 AI가 찾아 오고, 주소가 있는 것만 인정한다 */
const Proof = (() => {
  const BLOG = /(^|\.)(blog\.naver|cafe\.naver|tistory|brunch|instagram|youtube|youtu|facebook|x|twitter|tiktok|threads|reddit|tripadvisor|tabelog|gurunavi|hotpepper|retty|yelp|klook|kkday|viator|getyourguide|agoda|booking|expedia|trip|triple|myrealtrip|foursquare|medium|wordpress|blogspot|wikipedia|wikivoyage|namu|mangoplate|diningcode|google|naver|kakao)\.[a-z.]{2,6}$/i;
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
  /* 공식이라고 적었어도 블로그, 예약 대행, 후기 사이트면 후기로 친다 */
  const src = v => { const H = new Set(); return (Array.isArray(v) ? v : []).slice(0, 8).map(o => { const u = Trav.url(o?.url), h = host(u); if (!h || H.has(h + (o.t === 'official'))) return null; H.add(h + (o.t === 'official')); return { t: o.t === 'official' && !BLOG.test(h) ? 'o' : 'r', u, s: Trav.S(o.s, 160) }; }).filter(Boolean).slice(0, 5); };
  const need = (T, all) => T.plan.flatMap((p, i) => p.filter(s => !s.slot && s.k !== 'move' && (all || !s.pf || s.pf.d !== T.days[i].date)).map(s => ({ s, i })));
  const prompt = (T, L) => { const v = simOf(T), I = [...new Set(L.map(x => x.i))], G = I.map(i => { let p = v.days[i].from, on = new Set(L.filter(x => x.i === i).map(x => x.s.id)); const S = v.sims[i].rows.map(r => { const a = p; p = r.s; return on.has(r.s.id) ? { id: r.s.id, n: r.s.n, local: r.s.ja, ...(r.s.k === 'food' ? { kind: 'food', menu: r.s.menu || '' } : {}), arrive: hm(r.st), leave: hm(r.en), min: r.s.d, ...(r.s.open != null ? { open: hm(r.s.open), close: hm(r.s.close ?? 1440) } : {}), ...(r.s.off?.length ? { off: r.s.off } : {}), url: r.s.url || '', from: a.n, by: r.leg.mode, travel: r.leg.min, ...(r.s.line ? { line: r.s.line } : {}) } : null; }).filter(Boolean); return { date: T.days[i].date, dow: WK[T.days[i].dow], places: S }; });
    return `너는 여행 일정을 검증하는 사람이야. 아래 일정의 장소를 하나씩 웹에서 찾아 실제로 가능한지 확인해 줘. 일정은 바꾸지 말고 확인한 사실만 적어.

[확인할 일정]
${JSON.stringify(G)}

[장소마다 확인할 것]
1. 공식 사이트나 시설이 직접 올린 공지에서 그 날짜에 여는지, 영업시간, 마지막 입장, 쉬는 요일, 공사·임시 휴무·공휴일 휴무를 본다.
2. 최근 1~2년의 블로그나 후기 사이트 두 곳 이상에서 보통 머무는 시간과 줄 서는 시간을 본다.
3. 공식 사이트와 후기가 다르면 공식 사이트를 따르고 why에 차이를 적는다. 후기끼리 다르면 더 최근 것을 따른다.
4. travel(분)이 실제 노선이나 도로로 가능한지 본다. 다르면 move에 적는다.
5. kind가 food인 곳은 메뉴와 후기를 더 본다. 일본은 타베로그와 구글 리뷰, 한국은 카카오맵과 구글 리뷰를 중심으로 보고, 네이버 블로그·플레이스와 인스타그램은 광고가 많으니 평가의 근거로 쓰지 않는다. dish, menu, rv, say를 적는다. 후기 페이지를 열지 못했으면 rv를 비우고 점수를 짐작하지 않는다.

[출력 형식]
{"places":[{"id":"위의 id 그대로","v":"ok 그대로 가능|change 고쳐야 함|unknown 확인 못 함","open":"HH:MM","close":"HH:MM 마지막 입장이 있으면 그 시각","off":[쉬는 요일 0=일~6=토],"shut":["여행 기간 중 쉬는 날짜 YYYY-MM-DD"],"stay":[짧게 보는 분, 길게 보는 분],"wait":보통 줄 서는 분,"why":"무엇을 확인했고 무엇이 다른지 한 문장","dish":"식당이면 음식 종류 한 단어","menu":"식당이면 대표 메뉴와 가격","rv":[{"t":"tabelog|kakao","s":점수,"n":리뷰 수,"url":"그 식당의 페이지 주소"}],"say":"식당이면 최근 후기에서 여러 번 나온 좋은 점과 아쉬운 점 한 문장","move":{"min":실제 걸리는 분,"line":"노선"},"src":[{"t":"official|review","url":"직접 연 페이지 주소","s":"그 페이지에서 확인한 사실 한 문장"}]}],
"days":[{"date":"YYYY-MM-DD","hol":"그 나라의 공휴일이나 연휴 이름, 아니면 빈 문자열"}]}

지킬 것:
- 웹 검색으로 직접 연 페이지의 주소만 src에 적는다. 주소를 지어내지 않는다. 열어 보지 못했으면 v를 "unknown"으로 적고 src를 비운다.
- 확인하지 못한 값은 적지 않는다. move는 다를 때만 적는다.
- 한국어로 짧게 쓴다. 출력은 JSON 하나만 json 코드 블록으로 쓴다. 생략하지 않고 ${L.length}곳을 모두 적는다.`; };
  /* 답을 일정에 얹는다. 근거 주소가 없는 값은 버린다 */
  const merge = (T0, J, L) => {
    const T = clone(T0), P = new Map((Array.isArray(J?.places) ? J.places : []).map(o => [String(o?.id), o])), D0 = new Set(T.days.map(d => d.date)), int = (v, a, b) => { v = Math.round(+v); return v >= a && v <= b ? v : 0; }, R = { T, n: 0, fix: 0 };
    (Array.isArray(J?.days) ? J.days : []).forEach(o => { const d = T.days.find(d => d.date === o?.date), h = Trav.S(o?.hol, 40); if (d) h && !/^(없음|평일)/.test(h) ? d.hol = h : delete d.hol; }); const v = viewOf(T);
    L.forEach(({ s: { id }, i }) => { const s = T.plan[i]?.find(x => x.id === id), o = P.get(id); if (!s) return; const S = src(o?.src), ok = S.length && ['ok', 'change'].includes(o.v); if (o) R.n++;
      if (ok) { const was = JSON.stringify([s.open, s.close, s.off]); Fit.hours(s, o); if (s.k === 'food') Eat.put(s, o); if (JSON.stringify([s.open, s.close, s.off]) !== was) R.fix++; const X = (Array.isArray(o.shut) ? o.shut : []).filter(d => D0.has(d)); X.length ? s.shut = X : delete s.shut; const k = T.plan[i].indexOf(s), pv = k ? T.plan[i][k - 1].id : v.days[i].from.id, mv = int(o.move?.min, 1, 1500); if (mv && s.via !== 'walk' && s.via !== 'car' && s.via !== 'taxi' && T.mode !== 'car') { s.tm = mv; s.pv = pv; if (o.move.line) s.line = Trav.S(o.move.line, 200); R.fix++; } if (s.st === '확인필요' && S.some(x => x.t === 'o')) s.st = ''; }
      const a = Array.isArray(o?.stay) ? o.stay.map(x => int(x, 5, 900)).filter(Boolean).sort((x, y) => x - y) : []; s.pf = { at: Date.now(), d: T.days[i].date, v: ok ? o.v : 'unknown', y: ok || o?.v === 'unknown' ? Trav.S(o.why, 200) || (ok ? '' : '여는지 확인하지 못했습니다. 직접 확인하세요') : '근거 페이지를 찾지 못했습니다. 직접 확인하세요', o: ok ? S.filter(x => x.t === 'o').length : 0, r: ok ? S.filter(x => x.t === 'r').length : 0, src: S, ...(ok && a.length ? { lo: a[0], hi: a.at(-1) } : {}), ...(ok && int(o.wait, 1, 300) ? { w: int(o.wait, 1, 300) } : {}) }; });
    return R;
  };
  const load = f => f && typeof f === 'object' && /^\d{4}-\d\d-\d\d$/.test(f.d) ? { at: +f.at || 0, d: f.d, v: ['ok', 'change'].includes(f.v) ? f.v : 'unknown', y: Trav.S(f.y, 200), o: +f.o || 0, r: +f.r || 0, src: src((f.src || []).map?.(x => ({ t: x?.t === 'o' ? 'official' : 'review', url: x?.u, s: x?.s }))), ...(+f.lo > 0 && +f.hi > 0 ? { lo: +f.lo, hi: +f.hi } : {}), ...(+f.w > 0 ? { w: +f.w } : {}) } : undefined;
  const of = s => { const f = s.pf; if (!f) return ''; return `<div class="pf"><b class="${f.v === 'unknown' ? 'no' : 'ok'}">${f.v === 'unknown' ? '확인하지 못한 곳' : `공식 ${f.o}곳, 후기 ${f.r}곳으로 확인`}</b>${f.y ? `<p>${esc(f.y)}</p>` : ''}${f.lo ? `<p class="sub">후기 기준 머무는 시간 ${f.lo}~${f.hi}분${f.w ? `, 대기 약 ${f.w}분` : ''}</p>` : ''}${f.src.length ? `<ul class="tips">${f.src.map(x => `<li>${x.t === 'o' ? '공식' : '후기'} ${ext(x.u, esc(host(x.u)))}${x.s ? `: ${esc(x.s)}` : ''}</li>`).join('')}</ul>` : ''}</div>`; };
  const html = () => {
    const Q = audit(D), all = need(D, true), bad = need(D).length, okd = all.filter(x => x.s.pf && x.s.pf.d === D.days[x.i].date && x.s.pf.v !== 'unknown').length, W = days.map((d, i) => [d, Wx.read(D, i)]), wn = W.filter(x => x[1]).length, li = L => `<ul class="tips">${L.map(x => `<li>${x.i < 0 ? '' : lab(days[x.i]) + ' '}${x.n ? `<b>${esc(x.n)}</b> ` : ''}${esc(x.m)}</li>`).join('')}</ul>`;
    const row = (c, t, h, none) => { const A = Q.filter(x => x.c === c), H = A.filter(x => !x.soft), s = none ? 'na' : H.length ? 'bad' : A.length ? 'chk' : 'ok', w = none || (H.length ? `고칠 것 ${H.length}건` : A.length ? `확인할 것 ${A.length}건` : '문제 없음'); return `<details class="vr ${s}" ${H.length ? 'open' : ''}><summary><span><b>${t}</b><small>${h}</small></span><em>${w}</em></summary>${H.length ? li(H) : ''}${A.length > H.length ? li(A.filter(x => x.soft)) : ''}${c === 'wx' && wn ? `<ul class="tips">${W.filter(x => x[1]).map(([d, w]) => `<li>${lab(d)} ${esc(Wx.say(w))} (${w.f ? '예보' : '지난 5년 평균'})</li>`).join('')}</ul><p class="sub">날씨 자료: ${ext('https://open-meteo.com/', 'Open-Meteo')}</p>` : ''}</details>`; };
    const H = Q.filter(x => !x.soft).length; return `<section id="proof"><h2>일정 검증</h2><p class="${H ? 'err' : 'ok'}">${H ? `고쳐야 할 것 ${H}건` : '시간, 휴무, 동선에서 문제를 찾지 못했습니다.'}</p>${row('road', '이동', '거리와 수단에 맞는 시간인지, 노선과 막차')}${row('stay', '머무는 시간', '후기의 평균, 식사 시각, 해 지는 시각, 대기')}${row('eat', '식사', '점심과 저녁, 이어지는 끼니의 음식이 겹치는지')}${row('open', '영업과 휴무', '영업시간, 쉬는 요일, 임시 휴무, 공휴일, 예약 시각')}${row('wx', '날씨', '비, 눈, 바람, 더위와 실내 대안', wn ? '' : '자료 없음')}${row('slack', '지연 여유', '이동이 25% 길어지고 한 번 놓쳐도 되는지')}${row('src', '근거', `공식 사이트와 후기로 확인한 곳 ${okd} / ${all.length}`, bad === all.length && all.length ? '아직 확인 전' : '')}<div class="bar">${hooks.proof && all.length ? btn('proof', bad ? '공식 사이트·후기로 확인하기' : '다시 확인하기', '', bad ? 'pri' : '') : ''}${Q.length ? btn('fix', 'AI로 고치기') : ''}</div><p class="sub">근거는 AI가 웹에서 찾아 온 것입니다. 중요한 예약 전에는 링크를 눌러 직접 확인하세요.</p></section>`;
  };
  return { need, prompt, merge, load, of, html };
})();
