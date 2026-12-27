/* 안드로이드 앱과 휴대폰 알림. 저장된 여행으로 알림 목록을 만들어 앱에 넘긴다. 시각은 여행지의 벽시계 시각으로 넘기고, 앱이 휴대폰의 시간대로 울린다 */
const Droid = (() => {
  const A = window.TripApp || null, AND = /Android/.test(navigator.userAgent) && !A, APK = 'https://dh7767kim-commits.github.io/trip-maker/travel-maker.apk', DAY = 864e5; let tok = '', timer = 0, sent = '', asked = false;
  const conf = () => ({ move: 10, meal: 60, eve: 1260, morn: 60, book: 1, ...LS.get('noti', {}) }), wall = (date, m) => new Date(Date.parse(date + 'T00:00Z') + m * 6e4).toISOString().slice(0, 16), local = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
  const name = (s, t) => Eat.snack(s) ? '간식' : t < 600 ? '아침' : t < 960 ? '점심' : '저녁', stars = o => { const r = Eat.short(o); return r ? ` (${r.replace(/ \(리뷰 [^)]*\)/g, '')})` : ''; };
  /* now보다 앞선 것은 뺀다 */
  const list = (T, cfg, now) => {
    const L = [], tag = T.title, add = (w, kind, title, text, go) => { if (w > now) L.push({ wall: w, kind, title: title.slice(0, 120), text: text.slice(0, 700), go: `#trip.${T.id}.${go}` }); }, r0 = Engine.roads; Engine.roads = T.roads || {}; let v; try { v = simOf(T); } finally { Engine.roads = r0; }
    v.days.forEach((d, i) => {
      const m = v.sims[i], R = m.rows; if (!R.length) return; const off = R.find(r => r.leg.mode !== 'stay'), t0 = off ? off.st - off.leg.min : R[0].st, P = v.plan[i].filter(s => !s.slot && s.k !== 'move'), way = P.map(s => s.n).join(' → '), need = P.filter(s => /예약필요|예약권장|확인필요/.test(s.st || '')), tail = need.length ? `\n예약·확인할 곳: ${need.map(s => s.n).join(', ')}` : '';
      if (cfg.eve) add(wall(d.date, cfg.eve - 1440), 'plan', `내일 ${lab(d)}: ${d.t}`, `${hm(t0)} 출발\n${way}${tail}`, i);
      if (cfg.morn && i) add(wall(d.date, t0 - cfg.morn), 'plan', `오늘 ${hm(t0)} 출발: ${d.t}`, `${way}\n이동 ${dur(m.move)}, 하루 끝 ${hm(m.end)}${tail}`, i);
      R.forEach(r => {
        const s = r.s, lv = r.st - r.leg.min;
        if (cfg.move && r.leg.mode !== 'stay' && r.leg.min >= 5) add(wall(d.date, lv - cfg.move), 'move', `${cfg.move}분 뒤 출발: ${s.n}`, `${hm(lv)} 출발, ${MODE[r.leg.mode]} ${r.leg.est ? '약 ' : ''}${dur(r.leg.min)}, ${hm(r.st)} 도착${s.line && (!s.pv || s.tm) ? '\n' + s.line : ''}${s.note ? '\n' + s.note : ''}`, i);
        if (cfg.meal && s.k === 'food' && !s.slot) { const O = s.alts || [], ok = O.filter(o => !Pick.shut(o, d)), no = O.filter(o => Pick.shut(o, d)); add(wall(d.date, r.st - cfg.meal), 'meal', `${hm(r.st)} ${name(s, r.st)}: ${s.n}`, [[s.dish, Eat.short(s), s.menu].filter(Boolean).join(', '), ok.length ? `다른 후보: ${ok.map(o => o.n + stars(o)).join(', ')}` : '', no.length ? `오늘 쉬는 곳: ${no.map(o => o.n).join(', ')}` : ''].filter(Boolean).join('\n') || '눌러서 일정을 봅니다', i); }
      });
      if (cfg.move && m.last.mode !== 'stay' && m.last.min >= 5) add(wall(d.date, m.end - m.last.min - cfg.move), 'move', `${cfg.move}분 뒤 출발: ${d.to.n}`, `${hm(m.end - m.last.min)} 출발, ${MODE[m.last.mode]} ${dur(m.last.min)}`, i);
    });
    /* 남은 예약: 급한 것은 사흘마다, 날짜가 적힌 것은 전날과 그날, 나머지는 떠나기 열흘 전에 */
    if (cfg.book) {
      const a = T.days[0].date, G = new Map(), put = (w, n) => { if (w > now && w < a + 'T00:00') G.set(w, [...(G.get(w) || []), n]); }, at = Date.parse(a + 'T00:00Z');
      T.book.filter(b => !b.done).forEach(b => {
        const u = b.due || '', m = u.match(/\d{4}-\d\d-\d\d/); if (m) { put(wall(m[0], -300), `${b.n} (${u})`); put(wall(m[0], 600), `${b.n} (${u})`); } else if (/지금|바로|즉시|빨리/.test(u)) { for (let k = Math.floor(Date.parse(now + 'Z') / DAY); k * DAY < at; k++) if (k % 3 === 0) put(wall(new Date(k * DAY).toISOString().slice(0, 10), 1140), b.n); } else put(wall(a, -10 * 1440 + 1140), b.n);
      }); G.forEach((n, w) => add(w, 'book', `${tag}: 남은 예약 ${n.length}건`, n.join(', '), 'book'));
    }
    return L;
  };
  const all = () => { const now = local(), cfg = conf(), day = now.slice(0, 10); return LS.get('list', []).filter(t => t.b >= day).flatMap(t => { try { const T = t.id === D?.id ? D : Fit.load(LS.get('trip:' + t.id)); return T ? list(T, cfg, now) : []; } catch (e) { console.warn(e); return []; } }).sort((a, b) => a.wall < b.wall ? -1 : a.wall > b.wall ? 1 : 0).slice(0, 500); };
  const state = () => { try { return JSON.parse(A.state(tok)); } catch { return {}; } };
  const push = () => { if (!A || !tok) return []; const L = all(), j = JSON.stringify(L); if (j !== sent && A.schedule(tok, j)) sent = j; return L; };
  const sync = () => { if (!A) return; clearTimeout(timer); timer = setTimeout(() => { const L = push(); if (tok && L.length && !asked && !LS.get('noti-ask') && !state().on && !dlg.open && !$('reveal')) { asked = true; LS.set('noti-ask', 1); box(); } }, 1500); };
  const OPT = { move: ['출발 알림', [[0, '끄기'], [5, '5분 전'], [10, '10분 전'], [15, '15분 전'], [30, '30분 전']]], meal: ['식당 후보', [[0, '끄기'], [30, '30분 전'], [60, '1시간 전'], [120, '2시간 전']]], eve: ['내일 일정', [[0, '끄기'], [1200, '전날 20시'], [1260, '전날 21시'], [1320, '전날 22시']]], morn: ['오늘 일정', [[0, '끄기'], [30, '출발 30분 전'], [60, '출발 1시간 전'], [90, '출발 1시간 반 전']]], book: ['남은 예약', [[0, '끄기'], [1, '켜기']]] };
  const box = () => {
    if (!A) return show(`<form method="dialog"><h2>안드로이드 앱 설치하기</h2><p>출발 시각과 식당 후보, 내일 일정을 휴대폰 알림으로 받습니다. 앱을 닫아 두어도 옵니다.</p>${AND ? `<a class="way pri" href="${APK}"><b>앱 받기 (APK)</b><span>1MB 미만, 무료</span></a>` : `<div class="box"><b>안드로이드 휴대폰에서 설치합니다</b><p class="sub">아래 주소를 휴대폰에서 여세요. 아이폰은 아직 되지 않습니다.</p></div><button type="button" class="pri" id="apc2">설치 주소 복사</button>`}<ol class="sub aps"><li>받은 파일을 열고, 처음이면 이 출처 허용을 켭니다.</li><li>갤럭시에서 막히면 설정의 보안 및 개인정보 보호에서 보안 위험 자동 차단을 잠시 끕니다. 설치한 뒤 다시 켜세요.</li><li>앱을 열고 알림을 허용합니다.</li></ol><p class="sub">웹에서 만든 여행은 저절로 옮겨지지 않습니다. 앱의 [링크로 여행 열기]나 [여행 파일 열기]로 여세요.</p><p id="fe" class="err" role="alert"></p><div class="bar"><button type="button" data-a="fno">닫기</button></div></form>`, () => false), $('apc2') && ($('apc2').onclick = async () => { $(await copy(APK) ? 'apc2' : 'fe').textContent = '복사했습니다'; });
    const L = push(), s = state(), c = conf();
    show(`<form method="dialog" data-droid><h2>휴대폰 알림</h2>${s.on ? `<p>${L.length ? `알림 ${L.length}개가 예약되어 있습니다. 다음은 ${esc(L[0].wall.slice(5, 16).replace('-', '/').replace('T', ' '))} "${esc(L[0].title)}"입니다.` : '예약된 알림이 없습니다. 앞으로 떠날 여행이 있으면 저절로 예약합니다.'}</p>` : '<p class="err">알림이 꺼져 있습니다.</p><button type="button" class="pri" data-a="nask">알림 허용하기</button>'}${s.on && !s.exact ? '<p class="err">정확한 시각에 울리지 않을 수 있습니다. 앱 정보에서 알람 및 리마인더를 허용하세요.</p>' : ''}<div class="ff">${Object.entries(OPT).map(([k, [n, o]]) => `<label>${n}<select data-n="${k}">${o.map(([v, t]) => `<option value="${v}" ${+c[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`).join('')}</div><p class="sub">여행지 시각으로 울립니다. 도착하면 휴대폰의 시간대가 자동으로 바뀌는지 확인하세요. 함께 고치는 여행은 앱에서 그 여행을 열 때 바뀐 내용을 받아 알림도 다시 맞춥니다.</p>${s.free ? '' : '<p class="sub">며칠 열지 않으면 휴대폰이 앱을 재울 수 있습니다. 앱 정보의 배터리에서 제한 없음을 고르면 확실합니다.</p>'}<div class="bar"><button type="button" data-a="ntest">시험 알림</button>${s.free ? '' : '<button type="button" data-a="nbat">배터리 설정</button>'}<button type="button" class="pri" data-a="fno">닫기</button></div></form>`);
  };
  Object.assign(act, { droid: box, nask: () => A.ask(tok), ntest: () => state().on ? A.test(tok) : A.ask(tok), nbat: () => A.battery(tok) });
  dlg.addEventListener('change', e => { const k = e.target.dataset?.n; if (!k || !dlg.querySelector('[data-droid]')) return; LS.set('noti', { ...conf(), [k]: +e.target.value }); box(); });
  /* 알림을 누르면 그 여행의 그날을 연다 */
  const goto = h => { const m = h.match(/^#trip\.([\w-]{1,40})\.(\d{1,3}|book)$/); if (!m) return false; const T = D?.id === m[1] ? D : Fit.load(LS.get('trip:' + m[1])); if (!T) { history.replaceState(null, '', location.pathname); return false; } if (dlg.open) dlg.close(); const b = m[2] === 'book'; history.replaceState(null, '', b ? '#book' : '#plan'); if (T !== D || $('app').hidden) { openTrip(T); relink(); } else route(); if (!b) Sched.go(Math.min(+m[2], T.days.length - 1)); return true; };
  addEventListener('hashchange', () => goto(location.hash));
  if (A) { const def = (o, k, v) => { try { Object.defineProperty(o, k, { value: v, configurable: true }); } catch { } }; def(navigator, 'clipboard', { writeText: async t => { if (!tok) throw Error(); A.copy(tok, String(t)); }, readText: async () => { if (!tok) throw Error(); return A.paste(tok); } }); document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); }); }
  return { app: !!A, AND, first: location.hash, list, sync, goto, file: (n, t, y) => !!A && A.file(tok, n, t, y), hello(t) { tok = t; sync(); }, changed() { sync(); if (dlg.open && dlg.querySelector('[data-droid]')) box(); } };
})();
window.Droid = Droid; hooks.kept = Droid.sync;
