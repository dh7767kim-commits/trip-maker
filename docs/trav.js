/* 항공권, 렌터카, 대중교통: AI에게 묻는 말, 답 검사, 화면. 그리고 일정 자동 검수 */
const TODAY = () => new Date().toLocaleDateString('sv');
const Trav = (() => {
  const S = (v, n = 200) => typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n) : '', O = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, A = v => Array.isArray(v) ? v.filter(x => x != null) : [];
  const num = v => { v = typeof v === 'string' ? parseFloat(v.replace(/[^\d.\-]/g, '')) : v; return Number.isFinite(v) ? Math.min(1e10, Math.max(0, v)) : 0; }, date = v => /^\d{4}-\d\d-\d\d$/.test(S(v, 10)) ? S(v, 10) : '', code = v => /^[A-Z]{3}$/.test(S(v, 3).toUpperCase()) ? S(v, 3).toUpperCase() : '';
  /* AI가 준 주소는 http(s)만 받는다 */
  const url = v => { try { const u = new URL(S(v, 600)); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };
  const id = (o, k) => /^[\w-]{3,40}$/.test(o.id || '') ? o.id : uid(k), list = (L, k, f, n = 12) => A(L).map(O).map(o => { const x = f(o); return x && { id: id(o, k), ...x }; }).filter(Boolean).slice(0, n), sel = (v, L) => L.some(x => x.id === v) ? v : L[0]?.id || '';
  const fly = (v, a, b) => { v = O(v); const opts = list(v.opts || v.options, 'f', o => { const air = S(o.air || o.airline, 80); return air && { air, a: date(o.a || o.depart) || a, b: date(o.b || o.return) || b, out: S(o.out, 160), back: S(o.back, 160), dur: S(o.dur, 60), stops: S(o.stops, 40), cost: num(o.cost), est: o.est ? 1 : 0, bag: S(o.bag, 120), note: S(o.note, 300), url: url(o.url) }; }); return { from: code(v.from), to: code(v.to), home: code(v.home) || code(v.to), note: S(v.note, 400), at: +v.at || Date.now(), opts, sel: sel(v.sel, opts) }; };
  const car = v => { v = O(v); const opts = list(v.opts || v.options, 'r', o => { const n = S(o.n, 80); return n && { n, car: S(o.car, 100), cost: num(o.cost), est: o.est ? 1 : 0, ins: S(o.ins, 200), gear: S(o.gear, 60), seat: S(o.seat, 120), pick: S(o.pick, 160), good: S(o.good, 200), note: S(o.note, 300), url: url(o.url) }; }); return { note: S(v.note, 400), where: S(v.where, 100), at: +v.at || Date.now(), opts, sel: sel(v.sel, opts) }; };
  const tr = v => { v = O(v); return { note: S(v.note, 600), at: +v.at || Date.now(), lines: list(v.lines, 'l', o => { const n = S(o.n, 100); return n && { n, kind: S(o.kind, 20), from: S(o.from, 80), to: S(o.to, 80), min: S(o.min, 40), every: S(o.every, 100), first: S(o.first, 40), last: S(o.last, 40), fare: S(o.fare, 100), note: S(o.note, 300), map: url(o.map), live: url(o.live) }; }, 30), cards: list(v.cards, 'k', o => { const n = S(o.n, 100); return n && { n, cost: S(o.cost, 100), where: S(o.where, 160), good: S(o.good, 240), best: o.best ? 1 : 0, url: url(o.url) }; }), apps: list(v.apps, 'a', o => { const n = S(o.n, 80), u = url(o.url); return n && { n, note: S(o.note, 160), url: u }; }) }; };
  const T = (t, a, b) => { if (t.fly) t.fly = fly(t.fly, a, b); if (t.car) t.car = car(t.car); if (t.tr) t.tr = tr(t.tr); return t; };
  const pick = x => x?.opts?.find(o => o.id === x.sel) || x?.opts?.[0];

  /* ---------- 질문 ---------- */
  const wants = a => ({ fly: !/예약|필요 없|차로/.test(a.tk || ''), car: /렌터카|렌트|알아서/.test(a.move || '') || !a.move });
  const day = (d, k) => new Date(Date.parse(d) + k * 864e5).toISOString().slice(0, 10);
  const prompt = (cond, a, legs) => {
    const w = wants(a), n = +a.n || 1; return `너는 항공권과 현지 교통을 비교해 주는 여행 전문가야. 아래 여행에 필요한 ${[w.fly && '항공권', w.car && '렌터카', '대중교통'].filter(Boolean).join(', ')} 자료를 웹에서 찾아 정리해 줘. 일정은 아직 짜지 마.

[조건]
${cond}

[출력 형식]
{
${w.fly ? ` "fly":{"from":"출발 공항 코드 3글자","to":"도착 공항 코드","home":"돌아올 때 떠나는 공항 코드","note":"고를 때 알아 둘 점","options":[{"air":"항공사","a":"가는 날 YYYY-MM-DD","b":"돌아오는 비행기를 타는 날 YYYY-MM-DD","out":"가는 편. 예: 10:40 ICN → 15:20 LHR → 19:05 EDI","back":"오는 편","dur":"편도 총 소요시간","stops":"직항 또는 경유 횟수와 도시","cost":왕복 1인 요금(원화 숫자),"est":실제로 조회한 요금이 아니면 true,"bag":"위탁 수하물","note":"장단점","url":"확인한 페이지 주소"}]},
` : ''}${w.car ? ` "car":{"where":"빌리는 곳","note":"면허, 나이 제한, 보험에서 알아 둘 점","options":[{"n":"업체 이름","car":"차종과 크기","cost":빌리는 기간 전체 요금(현지 통화 숫자),"est":실제로 조회한 요금이 아니면 true,"gear":"자동 또는 수동","ins":"기본 보험과 자기부담금","seat":"카시트·추가 운전자 요금","pick":"인수 위치(공항 안, 셔틀 등)","good":"이런 사람에게 추천","note":"","url":"업체 공식 페이지"}]},
` : ''} "transit":{"note":"이 여행에서 가장 싸고 편하게 다니는 방법",
  "lines":[{"kind":"지하철|버스|트램|기차|배|비행기","n":"노선 이름이나 번호","from":"타는 곳","to":"내리는 곳","min":"소요시간","every":"배차간격","first":"첫차","last":"막차","fare":"요금","note":"","map":"공식 노선도 주소","live":"실시간 도착·운행 상황 주소"}],
  "cards":[{"n":"교통카드나 일일권 이름","cost":"가격","where":"사는 곳","good":"어떤 경우에 이득인지 계산해서","best":이 여행에 가장 추천하면 true,"url":""}],
  "apps":[{"n":"길찾기·실시간 앱이나 사이트","note":"","url":""}]}${legs?.length ? `,
 "legs":[{"id":"구간 id","line":"노선 번호, 타는 곳과 내리는 곳, 배차간격"}]` : ''}
}
지킬 것:
- 오늘은 ${TODAY()}이다. 웹 검색으로 지금 정보를 확인하고, 확인하지 못한 값은 지어내지 말고 빈 문자열로 둔다. 주소(url, map, live)는 검색에서 직접 본 것만 적는다.
${w.fly ? `- 항공권: 가는 날 ${a.a}, 오는 날 ${a.b} 기준으로 서로 다른 항공사나 경유지 3~5편을 추천 순서로 적는다. 그리고 가는 날 ${[-1, 0, 1].map(k => day(a.a, k)).filter(d => d >= TODAY()).join('/')}, 오는 날 ${[-1, 0, 1].map(k => day(a.b, k)).join('/')}를 섞어 보고 더 싼 날짜가 있으면 그 날짜로 2~4편을 더 적는다. 더 싸지 않으면 적지 않는다. 요금은 1인 왕복이고 ${n}명이 함께 간다.
` : ''}${w.car ? `- 렌터카: 실제로 그곳에서 빌릴 수 있는 업체 3~5곳을 추천 순서로 비교한다. 그 날짜 요금을 조회하지 못하면 같은 차급의 보통 요금으로 어림해 적고 est를 true로 한다. 비워 두지 않는다.
` : ''}- 대중교통: 공항에서 숙소까지, 도시 안, 도시 사이를 모두 넣는다. "버스 이용"처럼 뭉뚱그리지 말고 노선 번호를 적는다. 교통카드와 일일권은 있는 것을 모두 비교하고 하나를 추천한다. 차로만 다니면 공항 이동과 시내 노선만 적는다.
${legs?.length ? `- legs: 아래 구간마다 실제로 탈 노선을 적는다.\n${legs.map(l => `  ${l.id}: ${l.t}`).join('\n')}\n` : ''}- 설명은 한국어 존댓말로 짧게 쓴다. 출력은 JSON 하나만 json 코드 블록으로, 채팅 답 안에 바로 쓴다. 파일이나 아티팩트를 만들지 않는다.`;
  };
  const read = (o, a) => { o = O(o); const w = wants(a), x = { tr: tr(o.transit) }; if (w.fly) x.fly = fly(o.fly, a.a, a.b); if (w.car) x.car = car(o.car); return x; };
  const short = x => { const f = pick(x.fly), c = pick(x.car); return [f && `항공편: ${f.air}. 가는 편 ${f.a} ${f.out}. 오는 편 ${f.b} ${f.back}`, c && `렌터카: ${c.n}, ${c.car}, 인수 ${c.pick}`, x.tr?.lines.length && '대중교통: ' + x.tr.lines.slice(0, 14).map(l => `${l.n}(${l.from}→${l.to}, ${l.every})`).join('; ')].filter(Boolean).join('\n'); };

  /* ---------- 화면 ---------- */
  const ymd = d => d.replace(/-/g, ''), flights = (f, a, b, n) => { const F = f.from, H = f.home || f.to; if (!F || !f.to) return []; return [['구글 항공권', `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from ${F} to ${f.to} on ${a} returning ${b} for ${n} passengers`)}&curr=KRW&hl=ko`], ['네이버 항공권', `https://flight.naver.com/flights/international/${F}-${f.to}-${ymd(a)}/${H}-${F}-${ymd(b)}?adult=${n}&fareType=Y`], ['스카이스캐너', `https://www.skyscanner.co.kr/transport/flights/${F}/${f.to}/${ymd(a).slice(2)}/${ymd(b).slice(2)}/`.toLowerCase()]]; };
  const md = d => `${+d.slice(5, 7)}/${+d.slice(8)}`, rows = L => L.filter(x => x[1]).map(([k, v]) => `<b>${k}</b> ${esc(v)}`).join('<br>');
  /* name: 라디오 묶음 이름, d: 원래 날짜 [a, b], n: 인원 */
  const flyList = (f, name, [a, b], n) => { const min0 = Math.min(...f.opts.filter(o => o.a === a && o.b === b && o.cost).map(o => o.cost)); return f.opts.map(o => { const mv = o.a !== a || o.b !== b, sv = mv && o.cost && Number.isFinite(min0) ? min0 - o.cost : 0; return `<div class="opt ${pick(f) === o ? 'on' : ''}"><input type="radio" name="${name}" id="${name}${esc(o.id)}" value="${esc(o.id)}" data-tv="fly" ${pick(f) === o ? 'checked' : ''}><label for="${name}${esc(o.id)}">${esc(o.air)}${mv ? ` <span class="tag u">${md(o.a)}~${md(o.b)}로 바꾸면</span>` : ''}</label><span class="nu"><b>${o.cost ? won(o.cost) : '요금 확인 필요'}</b>${o.cost ? ' /인' : ''}</span><p class="sub">${sv > 0 ? `<b class="ok">1인 ${won(sv)}, 모두 ${won(sv * n)} 저렴</b><br>` : ''}${rows([['가는 편', `${md(o.a)} ${o.out}`], ['오는 편', `${md(o.b)} ${o.back}`], ['시간', [o.dur, o.stops].filter(Boolean).join(', ')], ['수하물', o.bag]])}${o.note ? '<br>' + esc(o.note) : ''}${o.est ? '<br><span class="err">AI가 어림한 요금입니다</span>' : ''}</p><p class="bar">${flights(f, o.a, o.b, n).map(([t, u]) => ext(u, t)).join(' ')}${o.url ? ' ' + ext(o.url, '출처') : ''}</p></div>`; }).join(''); };
  const grid = (f, [a, b], n) => { const G = [-1, 0, 1], A1 = G.map(k => day(a, k)), B1 = G.map(k => day(b, k)); if (!flights(f, a, b, n).length) return ''; return `<h3>앞뒤 하루 비교</h3><div class="tb"><table><thead><tr><th>가는 날</th>${B1.map(d => `<th class="nu">${md(d)} 귀국</th>`).join('')}</tr></thead><tbody>${A1.filter(d => d >= TODAY()).map(x => `<tr><td class="nw"><b>${md(x)}</b></td>${B1.map(y => { const c = Math.min(...f.opts.filter(o => o.a === x && o.b === y && o.cost).map(o => o.cost)); return `<td class="nu">${Number.isFinite(c) ? won(c) + '<br>' : ''}${x <= y ? ext(flights(f, x, y, n)[0][1], '지금 요금') : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`; };
  const when = t => `<p class="sub">${stamp(t)}에 AI가 찾은 값입니다. 요금은 계속 바뀌니 예약하기 전에 링크에서 확인하세요.</p>`;
  const html = () => {
    const d = [days[0].date, days.at(-1).date], f = D.fly, c = D.car, t = D.tr, n = D.people.length, alt = f?.opts.length && pick(f), off = alt && (alt.a !== d[0] || alt.b !== d[1]);
    return `<div class="bar" style="justify-content:flex-start">${btn('trav', f || c || t ? '교통 자료 다시 찾기' : '항공권·렌터카·노선 자료 찾기', '', f || c || t ? '' : 'pri')}</div>` +
      (f?.opts.length ? `<section><h2>항공권 ${f.opts.length}편 비교</h2>${off ? `<p class="warn">고른 항공권은 ${md(alt.a)}~${md(alt.b)}라서 지금 일정과 날짜가 다릅니다. ${D.req ? btn('redate', '이 날짜로 일정 다시 만들기') : ''}</p>` : ''}${f.note ? `<p>${esc(f.note)}</p>` : ''}${flyList(f, 'fly', d, n)}${grid(f, d, n)}${when(f.at)}</section>` : '') +
      (c?.opts.length ? `<section><h2>렌터카 ${c.opts.length}곳 비교</h2>${c.note ? `<p>${esc(c.note)}</p>` : ''}${c.opts.map((o, i) => { const on = pick(c) === o; return `<div class="opt ${on ? 'on' : ''}"><input type="radio" name="car" id="car${esc(o.id)}" value="${esc(o.id)}" data-tv="car" ${on ? 'checked' : ''}><label for="car${esc(o.id)}">${esc(o.n)}${i ? '' : ' <span class="tag u">추천</span>'}</label><span class="nu"><b>${o.cost ? cash(o.cost) : '요금 확인 필요'}</b></span><p class="sub">${rows([['차', [o.car, o.gear].filter(Boolean).join(', ')], ['인수', o.pick], ['보험', o.ins], ['추가', o.seat], ['추천', o.good]])}${o.note ? '<br>' + esc(o.note) : ''}${o.est && o.cost ? '<br><span class="err">AI가 어림한 요금입니다</span>' : ''}</p><p class="bar">${o.url ? ext(o.url, '업체 페이지') : ''} ${ext('https://www.google.com/search?q=' + encodeURIComponent(`${o.n} ${c.where} car rental`), '요금 찾기')}</p></div>`; }).join('')}<p>${ext('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('car rental ' + (c.where || D.arr.n)), '근처 렌터카 업체 모두 보기')}</p>${when(c.at)}</section>` : '') +
      (t?.lines.length || t?.cards.length ? `<section><h2>대중교통</h2>${t.note ? `<p>${esc(t.note)}</p>` : ''}${t.lines.length ? `<div class="tb"><table><thead><tr><th>노선</th><th>구간</th><th>운행</th><th>요금</th></tr></thead><tbody>${t.lines.map(l => `<tr><td><b>${esc(l.n)}</b><br><span class="sub">${esc(l.kind)}</span></td><td>${esc(l.from)} → ${esc(l.to)}${l.min ? `<br><span class="sub">${esc(l.min)}</span>` : ''}${l.note ? `<br><span class="sub">${esc(l.note)}</span>` : ''}<br>${[l.map && ext(l.map, '노선도'), l.live && ext(l.live, '실시간')].filter(Boolean).join(' · ')}</td><td>${rows([['간격', l.every], ['첫차', l.first], ['막차', l.last]])}</td><td>${esc(l.fare)}</td></tr>`).join('')}</tbody></table></div>` : ''}${t.cards.length ? `<h3>교통카드와 일일권</h3>${t.cards.map(k => `<div class="o ${k.best ? 'best' : ''}"><b>${esc(k.n)}${k.best ? ' <span class="tag u">추천</span>' : ''} <span class="nu">${esc(k.cost)}</span></b><span>${esc(k.good)}</span>${k.where ? `<span class="sub">사는 곳: ${esc(k.where)}</span>` : ''}${k.url ? `<span>${ext(k.url, '공식 안내')}</span>` : ''}</div>`).join('')}` : ''}${t.apps.length ? `<h3>실시간 정보와 길찾기</h3><ul class="tips">${t.apps.map(x => `<li>${x.url ? ext(x.url, esc(x.n)) : `<b>${esc(x.n)}</b>`} ${esc(x.note)}</li>`).join('')}</ul>` : ''}${when(t.at)}</section>` : '');
  };
  const lineOf = (b, a, m) => b.line && ['transit', 'bus', 'train', 'ferry', 'flight'].includes(m) && (!b.pv || b.pv === a.id) ? b.line : '';
  /* 이미 있는 일정에 자료를 채운다. 노선이 빠진 구간도 함께 묻는다 */
  const legsOf = () => days.flatMap((d, i) => { let p = d.from; return [...sims[i].rows, { s: d.to, leg: sims[i].last, back: 1 }].map(r => { const a = p; p = r.s; return ['transit', 'bus', 'train', 'ferry', 'flight'].includes(r.leg.mode) && !lineOf(r.s, a, r.leg.mode) ? { id: r.back ? 'back:' + d.date : r.s.id, t: `${d.date} ${a.ja || a.n} → ${r.s.ja || r.s.n}, ${MODE[r.leg.mode]}` } : null; }).filter(Boolean); }).slice(0, 40);
  const strip = t => { t.costs = t.costs.filter(x => !(t.fly?.opts.length && x.cat === '항공') && !(t.car?.opts.length && /렌터카|렌트카|rental/i.test(x.n) && !/연료|주유|주차/.test(x.n))); };
  act.trav = () => { const q = D.req || {}, a = { where: q.where || D.title, a: days[0].date, b: days.at(-1).date, n: D.people.length, who: q.who, kid: q.kid, home: q.home || '서울', move: q.move || (D.mode === 'car' ? '렌터카' : '대중교통'), tk: q.tk || '' }, legs = legsOf(), go = () => consult(prompt(`- 여행: ${a.where}, 지역: ${[...new Set(days.map(d => d.area).filter(Boolean))].join(' / ')}\n- 날짜: ${a.a} ~ ${a.b}, ${a.n}명${a.who ? ', ' + a.who : ''}${a.kid ? `, 아이 나이 ${a.kid}` : ''}\n- 출발하는 곳: ${a.home}\n- 현지 이동: ${a.move}${D.car || D.mode === 'car' ? `\n- 도착: ${D.arr.n}` : ''}`, a, legs), '교통 자료 찾기', o => { const x = read(o, a); if (!x.tr.lines.length && !x.fly?.opts.length && !x.car?.opts.length) return '답에 교통 자료가 없습니다. 다시 해 보세요.'; edit(D => { if (!D.fly?.opts.length || x.fly?.opts.length) x.fly && (D.fly = x.fly); if (x.car?.opts.length) D.car = x.car; D.tr = x.tr; strip(D); const L = new Map(A(o.legs).map(O).map(l => [S(l.id, 60), S(l.line, 200)])); D.plan.forEach((p, i) => { p.forEach(s => { if (L.get(s.id)) s.line = L.get(s.id); }); const b = L.get('back:' + D.days[i].date); if (b && D.days[i].ret) D.days[i].ret.line = b; }); }, '교통 자료를 넣었습니다.'); }, { search: true }); AI.ready() ? go() : aiForm(go); };
  document.addEventListener('change', e => { const k = e.target.dataset?.tv; if (k && D && !dlg.open) edit(D => D[k].sel = e.target.value, k === 'fly' ? '항공권을 바꿨습니다.' : '렌터카를 바꿨습니다.'); });
  return { S, url, fly, car, tr, T, pick, wants, prompt, read, short, html, flyList, grid, lineOf, strip, when };
})();

/* ---------- 자동 검수: 앱이 직접 셈해서 이상한 곳을 찾는다. soft는 고치지 않아도 다닐 수 있는 것 ---------- */
const audit = T => {
  const v = simOf(T), L = [], seen = new Map(), nm = s => String(s.ja || s.n).toLowerCase().replace(/[\s'’.,&-]/g, '');
  v.days.forEach((d, i) => {
    const m = v.sims[i], add = (s, t, soft) => L.push({ i, id: s?.id || '', n: s?.n || '', m: t, soft }); m.bad.forEach(b => add(v.plan[i].find(s => s.id === b.id), b.m)); if (m.move > 420) add(null, `하루 이동이 ${dur(m.move)}입니다`); let p = d.from;
    [...m.rows, { s: d.to, leg: m.last, last: 1 }].forEach(r => {
      const s = r.s, a = p; p = s; if (['transit', 'bus', 'train', 'ferry'].includes(r.leg.mode) && !Trav.lineOf(s, a, r.leg.mode)) add({ id: s.id, n: `${a.n} → ${s.n}` }, '탈 노선이 적혀 있지 않습니다', 1); if (r.last || s.slot) return;
      if (s.k === 'food' && s.d >= 40 && r.st >= 885 && r.st < 1010) add(s, `식사 시각이 어중간합니다 (${hm(r.st)})`); if (s.out && d.dark && r.en > d.dark + 20) add(s, `해가 진 뒤(${hm(d.dark)})까지 밖에 있습니다`);
      if (['food', 'culture', 'act', 'shop'].includes(s.k) && s.open == null && !s.all) add(s, '영업시간이 없습니다', 1); if (s.st === '확인필요') add(s, '여는지 확인이 필요합니다', 1); if (s.k !== 'move') { const k = nm(s); if (seen.has(k)) add(s, `${lab(v.days[seen.get(k)])}에도 가는 곳입니다`); else seen.set(k, i); }
    });
  });
  T.stays.forEach(s => { if (s.opts.length < 2) L.push({ i: -1, id: s.id, n: s.area, m: '숙소 후보가 한 곳뿐입니다', soft: 1 }); }); if (T.car && T.car.opts.length < 2) L.push({ i: -1, id: '', n: '렌터카', m: '비교할 업체가 부족합니다', soft: 1 }); return L;
};
const auditTxt = L => L.map(x => `${x.i < 0 ? '' : D.days[x.i].date + ' '}${x.n ? x.n + ': ' : ''}${x.m}`);
