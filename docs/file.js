/* 여행 하나를 HTML 파일 하나로 만들기. 앱에서도, 내보낸 페이지에서도 쓴다 */
const CSS_F = ['vendor/leaflet.css', 'vendor/maplibre-gl.css', 'style.css'], JS_F = ['vendor/leaflet.js', 'vendor/maplibre-gl.js', 'vendor/leaflet-maplibre-gl.js', 'engine.js', 'core.js', 'trav.js', 'ai.js', 'look.js', 'check.js', 'pick.js', 'view.js', 'pages.js', 'book.js', 'sync.js', 'file.js'];
const NET = 'https://tiles.openfreemap.org https://routing.openstreetmap.de https://nominatim.openstreetmap.org https://*.wikipedia.org https://commons.wikimedia.org https://api.open-meteo.com https://archive-api.open-meteo.com';
const Page = (() => {
  const own = [...document.querySelectorAll('script:not([type])')].map(s => s.textContent), css0 = [...document.querySelectorAll('style')].map(s => s.textContent);
  const parts = async () => { if (EMBED) return { css: css0[0], js: own }; const g = async u => { const r = await fetch(u); if (!r.ok) throw Error(u); return r.text(); }; const [c, j] = await Promise.all([Promise.all(CSS_F.map(g)), Promise.all(JS_F.map(g))]); return { css: c.join('\n'), js: j }; };
  const safe = s => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--'), sha = async s => Lock.b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))));
  /* hub: 함께 고치는 페이지로 배포할 때 {o, r, key, salt} */
  const make = async (T0, pw, hub) => {
    const T = { ...T0 }; ['req', 'warn', 'pub', 'rk', 'share', 'done', 'n'].forEach(k => delete T[k]); // 질문에 적은 답은 내보내지 않는다
    const P = await parts(), js = P.js.map(safe), box = hub ? await Lock.seal(T, hub.key, hub.salt) : pw ? await (async () => { const salt = Lock.salt(); return Lock.seal(T, await Lock.derive(pw, salt), salt); })() : T, title = pw || hub ? '여행 일정' : T.title;
    const csp = `default-src 'none'; script-src ${(await Promise.all(js.map(sha))).map(h => `'sha256-${h}'`).join(' ')}; style-src 'unsafe-inline'; img-src data: blob: https://tiles.openfreemap.org https://upload.wikimedia.org https://thumb.wikimedia.org; frame-src https://www.google.com; font-src data:; worker-src blob:; child-src blob:; connect-src blob: data: ${NET}${hub ? ' https://api.github.com' : ''}; form-action 'none'; base-uri 'none'`;
    return `<!DOCTYPE html>\n<html lang="ko" data-trip="${esc(T.id)}"${hub ? ` data-hub="${esc(hub.o + '/' + hub.r)}"` : ''}><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>${esc(title)}</title><meta name="generator" content="trip-maker"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><style>${P.css.replace(/<\/style/gi, '<\\/style')}</style></head><body><section id="gate" hidden></section><div id="app" hidden></div><dialog id="dlg"></dialog><div id="toast" role="status" hidden></div><script type="application/json" id="trip">${JSON.stringify(box).replace(/</g, '\\u003c')}</script>${js.map(s => `<script>${s}</script>`).join('')}</body></html>`;
  };
  /* 저장한 HTML이나 JSON에서 여행을 꺼낸다 */
  const read = t => { const m = t.match(/<script type="application\/json" id="trip">([\s\S]*?)<\/script>/); try { return JSON.parse(m ? m[1] : t); } catch { return null; } };
  const name = T => T.title.replace(/[\\/:*?"<>|]/g, ' ').trim() + '.html';
  const save = async (T, pw) => down(name(T), await make(T, pw)); return { make, read, save, name };
})();
const PWF = `<label>비밀번호 (비워 두면 누구나 볼 수 있음)<input id="pw1" type="text" autocomplete="off" placeholder="8자 이상"></label>`, pwOf = () => { const v = $('pw1')?.value.trim() || ''; return v && v.length < 8 ? null : v; };
/* 비밀번호가 걸린 여행 열기 */
const gate = (box, ok, el = $('gate')) => { el.hidden = false; el.innerHTML = '<form id="gf"><h1>여행 일정</h1><label for="pw">비밀번호</label><input id="pw" type="password" autocomplete="current-password" required><button class="pri" id="gb">열기</button><p id="gm" class="err" role="alert"></p></form>'; $('pw').focus(); $('gf').onsubmit = async e => { e.preventDefault(); $('gb').disabled = true; $('gm').textContent = ''; try { const k = await Lock.derive($('pw').value, box.salt, box.it), T = await (box.lock === 2 ? Sync : Lock).open(box, k); el.hidden = true; el.innerHTML = ''; ok(T, k); } catch { $('gm').textContent = '비밀번호가 맞지 않습니다.'; $('gb').disabled = false; } }; };
if (EMBED) {
  const box = Page.read($('trip').textContent);
  const go = async (T0, key) => {
    const T = Fit.load(T0); if (!T) { $('gate').hidden = false; $('gate').innerHTML = '<form><h1>파일이 손상되었습니다</h1></form>'; return; }
    if (key) { Lock.key = key; Lock.sl = box.salt; } let mine = LS.get('x:' + T.id), old = null; if (mine?.lock) try { mine = await Lock.open(mine, key); } catch { mine = null; }
    if (mine && mine.pub !== T.at) { if (mine.at > (mine.pub || 0)) old = mine; mine = null; } const X = mine && Fit.load(mine) || T; X.pub = T.at; document.title = T.title;
    hooks.saved = () => { $('share').textContent = '저장·공유 (고친 내용 있음)'; };
    act.share = () => { show(`<form method="dialog"><h2>저장·공유</h2><p>여기서 고친 내용은 이 기기에만 저장됩니다. 다른 사람에게 주려면 고친 파일을 저장해서 보내거나, 만든 사람이 앱에서 불러와 다시 배포하면 됩니다.</p>${PWF}<p id="fe" class="err"></p><div class="bar">${old ? '<button type="button" id="oldb">이 기기에서 예전에 고친 내용 보기</button>' : ''}<button type="button" data-a="fno">취소</button><button class="pri">고친 파일 저장</button></div></form>`, async () => { const p = pwOf(); if (p === null) return '비밀번호는 8자 이상으로 해 주세요.'; await Page.save(D, p); }); if ($('oldb')) $('oldb').onclick = () => { const o = Fit.load(old); if (o) { o.pub = T.at; dlg.close(); openTrip(o); } }; };
    openTrip(X); if (old) toast('새로 배포된 일정입니다. 예전에 이 기기에서 고친 내용은 저장·공유에서 볼 수 있습니다.');
  };
  /* 함께 고치는 페이지: 저장소의 최신 원본을 열고 계속 맞춘다. 연결이 안 되면 담긴 사본이나 이 기기의 것을 연다 */
  const hub = (document.documentElement.dataset.hub || '').match(/^([\w-]+)\/([\w.-]+)$/);
  const live = async () => {
    const [, o, r] = hub, b = await Promise.race([Sync.fetchBox(o, r).catch(() => null), new Promise(f => setTimeout(f, 6000))]) || box, kk = 'k:' + document.documentElement.dataset.trip;
    const ok = async (T0, key) => {
      Lock.key = key; Lock.sl = b.salt; LS.set(kk, { s: b.salt, k: await Lock.out(key) }); const T = Fit.load(T0); if (!T) return; delete T.done; delete T.n; let X = T, st = null;
      try { const m = LS.get('x:' + T.id), s = LS.get('xb:' + T.id); if (m && s) { const mm = Fit.load(await Lock.open(m, key)); st = await Sync.open(s, key); if (mm && st?.b) X = mm; else st = null; } } catch { st = null; }
      document.title = T.title; act.share = () => { show(`<form method="dialog"><h2>저장·공유</h2><p>이 링크를 받은 사람은 비밀번호를 넣고 같은 일정을 함께 봅니다.</p><button type="button" class="go" id="s-cp"><b>주소 복사</b></button><button type="button" class="go" id="s-f"><b>파일로 저장</b><span class="sub">지금 상태를 담은 보관용 사본입니다. 파일에서 고친 것은 이 페이지에 반영되지 않습니다.</span></button><div class="bar"><button class="pri">닫기</button></div></form>`, () => { }); $('s-cp').onclick = async () => toast(await copy(location.href.split('#')[0]) ? '복사했습니다.' : '복사하지 못했습니다.'); $('s-f').onclick = () => { show(`<form method="dialog"><h2>파일로 저장</h2>${PWF}<p id="fe" class="err"></p><div class="bar"><button type="button" data-a="fno">취소</button><button class="pri">저장</button></div></form>`, async () => { const p = pwOf(); if (p === null) return '비밀번호는 8자 이상으로 해 주세요.'; await Page.save(D, p); }); }; };
      openTrip(X); Sync.start({ o, r, key, salt: b.salt }, st);
    };
    const m = LS.get(kk); if (m?.s === b.salt) try { const key = await Lock.into(m.k); return ok(await (b.lock === 2 ? Sync : Lock).open(b, key), key); } catch { } gate(b, ok);
  };
  hub ? live() : box?.lock ? gate(box, go) : go(box);
}
