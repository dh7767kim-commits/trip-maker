/* 끼니마다 후보를 비교해 그날 고른다. 후보는 장소의 alts와, 걸어서나 잠깐 타고 갈 만큼 가까운 다른 끼니의 식당과 그 후보다 */
const Pick = (() => {
  const NEAR = 12, meal = s => s.k === 'food' && !s.slot && !Eat.snack(s), held = s => s.st === '예약완료' || !!(D.bk || []).find(b => b.id === 'p:' + s.id);
  const shut = (o, d) => (o.off || []).includes(d.dow) || (o.shut || []).includes(d.date);
  /* 가까운 다른 끼니. 예약한 끼니는 자리를 바꾸지 않는다 */
  const peers = s => !meal(s) ? [] : plan.flatMap((p, i) => p.filter(x => x.id !== s.id && meal(x) && Engine.km(x, s) < NEAR).map(x => ({ s: x, i })));
  const list = s => {
    const L = [], seen = new Set([s.n]), add = (o, at) => { if (!seen.has(o.n)) { seen.add(o.n); L.push({ o, at }); } }, P = peers(s); plan.forEach(p => p.forEach(x => { if (meal(x) && held(x)) seen.add(x.n); }));
    if (!held(s)) P.filter(x => !held(x.s)).forEach(x => add(x.s, x)); (s.alts || []).forEach(o => add(o)); P.forEach(x => (x.s.alts || []).forEach(o => add(o))); return L;
  };
  const bare = o => { const n = { ...o }; ['alts', 'at', 'by', 'via', 'tm', 'line', 'pv', 'd', 'k', 'nt', 'area', 'slot'].forEach(k => delete n[k]); return n; };
  /* 자리에 딸린 것(시각, 머무는 시간)은 두고 장소만 바꾼다 */
  const wear = (s, o) => ({ k: s.k, d: s.d, ...(s.at ? { at: s.at } : {}), ...(s.by ? { by: s.by } : {}), ...(s.out ? { out: 1 } : {}), st: s.k === 'food' ? '확인필요' : '', ...bare(o) });
  const test = (i, s, o) => { const r = Engine.sim(days[i], plan[i].map(x => x.id === s.id ? wear(s, o) : x)), b = sims[i]; return { r, row: r.rows.find(x => x.s.id === o.id), bad: r.bad.filter(x => !b.bad.some(y => y.id === x.id && y.m === x.m)) }; };
  const when = s => [...new Set([plan.findIndex(p => p.some(x => x.id === s.id)), ...peers(s).map(x => x.i)])].sort((a, b) => a - b);
  /* 이날만 되는 곳: 근처에서 먹는 날 가운데 하루만 여는 곳 */
  const only = (o, s, W = when(s)) => { const f = W.filter(i => !shut(o, days[i])); return W.length > 1 && f.length === 1 ? f[0] : -1; };
  const hours = o => [o.open != null ? `${hm(o.open)}~${hm(o.close ?? 1440)}` : '', o.off?.length ? `${[...o.off].sort((a, b) => (a || 7) - (b || 7)).map(w => WK[w]).join('·')} 휴무` : ''].filter(Boolean).join(', ');
  const card = (s, i, W, o, at, t) => {
    const d = days[i], on = !t, no = shut(o, d), u = meal(s) ? only(o, s, W) : -1;
    const msg = on ? '' : no ? `<span class="err">이날(${lab(d)})은 쉽니다</span>` : t.bad.length ? `<span class="err">${esc(t.bad.map(b => ([o.id, '_end'].includes(b.id) ? '' : (plan[i].find(x => x.id === b.id)?.n || '') + ': ') + b.m).join(', '))}</span>` : `<span class="sub">${hm(t.row.st)} 시작, 하루 끝 ${hm(t.r.end)}</span>`;
    return `<div class="al ${on ? 'on' : ''} ${no ? 'sh' : ''}"><div><b>${esc(o.n)}</b>${o.in ? ' <span class="tag">실내</span>' : ''}${u >= 0 ? `<span class="only">${lab(days[u])}만</span>` : ''}</div><span class="sub">${esc([o.menu, o.cost ? cash(o.cost) : '', hours(o), on ? '' : o.note].filter(Boolean).join('. '))}</span>${s.k === 'food' ? Eat.html(o) : ''}
      ${meal(s) && W.length > 1 ? `<span class="dc">${W.map(k => `<span class="${shut(o, days[k]) ? 'x' : ''}">${lab(days[k])} ${shut(o, days[k]) ? '휴무' : '가능'}</span>`).join('')}</span>` : ''}${at ? `<span class="sub">${lab(days[at.i])}에 골라 둔 곳입니다. 고르면 두 끼니가 서로 바뀝니다.</span>` : ''}${msg}<div class="ab">${on ? '<b class="ok">지금 고른 곳</b>' : `<button data-a="alt" data-id="${esc(s.id)}|${esc(o.id)}">${no || t.bad.length ? '그래도 고르기' : '여기로 고르기'}</button>`}${ext(gmap(o), '지도')}</div></div>`;
  };
  const html = s => {
    const i = plan.findIndex(p => p.some(x => x.id === s.id)); if (i < 0 || s.slot) return ''; const W = when(s), L = list(s).map(x => { const t = test(i, s, x.o); return { ...x, t, r: shut(x.o, days[i]) ? 3 : t.bad.length ? 2 : x.at ? 1 : 0 }; }).sort((a, b) => a.r - b.r), m = s.k === 'food'; if (!L.length && !m) return '';
    return `<div class="als"><h3>${m ? '이 끼니에 갈 수 있는 곳' : '이 시간에 갈 수 있는 곳'} ${L.length + 1}곳</h3><p class="sub">그날 컨디션에 맞춰 고르면 이동과 시간을 다시 계산합니다.</p>${card(s, i, W, s)}${L.map(x => card(s, i, W, x.o, x.at, x.t)).join('')}${m ? `<button data-a="more" data-id="${esc(s.id)}">AI로 식당 후보 더 찾기</button>` : ''}</div>`;
  };
  const choose = (sid, oid) => {
    const i = plan.findIndex(p => p.some(x => x.id === sid)), s = plan[i]?.find(x => x.id === sid), hit = s && list(s).find(x => x.o.id === oid); if (!hit) return; const { o, at } = hit, was = bare(s);
    /* 다른 끼니의 후보에서 가져오면 id가 겹치므로 새로 붙인다 */
    const id = !at && plan.flat().some(x => x.id === o.id) ? uid('s') : o.id;
    edit(D => {
      const put = (k, x, n) => { D.plan[k] = D.plan[k].map(y => y.id === x ? n : y); }, L = (s.alts || []).filter(x => x.n !== o.n && x.n !== s.n); Sched.keep?.(sid, id);
      if (!at) return put(i, sid, { ...wear(s, { ...o, id }), alts: [was, ...L].slice(0, 8) });
const A = { ...wear(s, o), st: o.st || '', alts: L }, B = { ...wear(at.s, s), st: s.st || '', alts: (at.s.alts || []).filter(x => x.n !== s.n) }; D.plan = D.plan.map(p => p.map(y => y.id === sid ? A : y.id === o.id ? B : y));
    }, `${lab(days[i])} ${o.n}(으)로 바꿨습니다.${at ? ` ${lab(days[at.i])}은 ${s.n}입니다.` : ''}${held(s) ? ` ${s.n} 예약을 취소했는지 확인하세요.` : ''}`);
  };
  const tag = s => { const n = s.slot || s.k !== 'food' ? 0 : list(s).length; return n ? `<span class="cnt">후보 ${n + 1}곳</span>` : ''; };
  /* 전체 화면에서 끼니를 한눈에 */
  const table = () => {
    const R = plan.flatMap((p, i) => p.filter(s => s.k === 'food' && !s.slot && list(s).length).map(s => ({ s, i }))); if (!R.length) return ''; const once = new Map(); R.filter(x => meal(x.s)).forEach(({ s }) => { const W = when(s); [s, ...list(s).map(x => x.o)].forEach(o => { const u = only(o, s, W); if (u >= 0 && !once.has(o.n)) once.set(o.n, u); }); });
    return `<h3 class="eh">식사 고르기</h3><p class="sub">끼니마다 후보가 있습니다. 눌러서 비교하고 그날 바꾸면 됩니다.</p>${R.map(({ s, i }) => `<button class="em" data-meal="${esc(s.id)}" data-i="${i}" style="--c:${col(i)}"><span>${lab(days[i])}<small>${hm(sims[i].rows.find(r => r.s.id === s.id).st)}</small></span><span><b>${esc(s.n)}</b><small>${esc([s.dish, Eat.short(s), `후보 ${list(s).length + 1}곳`].filter(Boolean).join(', '))}</small></span></button>`).join('')}${once.size ? `<h3 class="eh">그날이 아니면 못 먹는 곳</h3><ul class="eu">${[...once].map(([n, i]) => `<li><b>${lab(days[i])}</b> ${esc(n)} <span class="sub">근처에서 먹는 다른 날은 쉽니다</span></li>`).join('')}</ul>` : ''}`;
  };
  const ask = (s, i) => `여행지에서 갈 식당 후보를 찾아 줘. 웹에서 후기와 영업시간을 확인한다.
끼니: ${days[i].date} (${WK[days[i].dow]}) ${hm(sims[i].rows.find(r => r.s.id === s.id).st)}쯤, ${s.n}(${s.ja || ''}, ${s.la}, ${s.lo}) 대신 갈 곳
조건: ${esc2([D.req?.food && '식사 취향 ' + D.req.food, D.people.length + '명'])}
이미 있는 곳(빼고 찾기): ${[s.n, ...list(s).map(x => x.o.n)].join(', ')}
${EAT}
- 위 위치에서 가깝고 그 날짜와 시각에 여는 곳으로 4곳을 고른다. 음식은 서로 다르게 한다.
- 답은 아래 모양의 JSON 하나만 적는다. 확인하지 못한 값은 비운다.
{"alts":[{"n":"한국어 이름","local":"현지 언어 공식 이름","la":위도,"lo":경도,"open":"HH:MM","close":"HH:MM","off":[쉬는 요일 0=일~6=토],"cost":일행 전체 비용(${D.cur.code} 숫자),"menu":"대표 메뉴와 가격","dish":"음식 종류","rv":[{"t":"tabelog 또는 kakao","s":점수,"n":리뷰 수,"url":"그 식당의 후기 페이지 주소"}],"say":"후기에서 되풀이되는 칭찬과 불만 한 문장","note":"고른 이유 한 문장"}]}`;
  const esc2 = L => L.filter(Boolean).join(', ');
  const more = sid => {
    const i = plan.findIndex(p => p.some(x => x.id === sid)), s = plan[i]?.find(x => x.id === sid), id = D.id; if (!s) return; if (!AI.ready()) return aiForm(() => more(sid));
    consult(ask(s, i), '식당 후보 더 찾기', o => {
      if (D?.id !== id) return; const had = new Set([s.n, ...list(s).map(x => x.o.n)]), L = (Array.isArray(o?.alts) ? o.alts : []).map(x => Fit.alt({ ...x, id: '' })).filter(x => x && !had.has(x.n) && Engine.km(x, s) < 60); if (!L.length) return '답에 새 식당이 없습니다. 다시 해 보세요.';
      edit(D => { const x = D.plan.flat().find(x => x.id === sid); if (x) x.alts = [...(x.alts || []), ...L].slice(0, 12); }, `후보 ${L.length}곳을 더했습니다.`);
    }, { search: true });
  };
  Object.assign(act, { alt: b => choose(...b.dataset.id.split('|')), more: b => more(b.dataset.id) });
  return { list, html, table, tag, shut, choose };
})();
