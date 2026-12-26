/* 예약 대화창(윈도우 앱 전용). 뒤에서 도는 Claude와 메신저처럼 주고받는다. 대화는 저장하지 않는다 */
const Chat = (() => {
  let x = null, say = null, buf = '', busy = false, more = null, alive = false;
  /* Claude의 답은 글로만 다룬다. 굵게, 목록, 표, https 주소만 모양을 살린다 */
  const line = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '$1').replace(/https:\/\/[^\s<>"')\]]+/g, u => { const v = u.replace(/&amp;/g, '&'); let h = v; try { h = new URL(v).host; } catch { } return ext(v, esc(h)); });
  const md = t => { const o = []; let tb = [], li = []; const end = () => { if (tb.length) { const [h, ...r] = tb.filter(c => !c.every(z => /^:?-+:?$/.test(z))); o.push(`<div class="mt"><table><thead><tr>${h.map(c => `<th>${line(c)}</th>`).join('')}</tr></thead><tbody>${r.map(c => `<tr>${c.map(z => `<td>${line(z)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); tb = []; } if (li.length) { o.push(`<ul>${li.map(c => `<li>${line(c)}</li>`).join('')}</ul>`); li = []; } };
    t.replace(/```[\s\S]*?(```|$)/g, '').replace(/\{[^{}]*"status"[^{}]*\}/g, '').split('\n').forEach(l => { l = l.trim(); if (/^\|.*\|$/.test(l)) { if (li.length) end(); tb.push(l.slice(1, -1).split('|').map(c => c.trim())); } else if (/^([-*•]|\d+[.)])\s/.test(l)) { if (tb.length) end(); li.push(l.replace(/^([-*•]|\d+[.)])\s+/, '')); } else { end(); if (l) o.push(`<p>${line(l.replace(/^#+\s*/, ''))}</p>`); } }); end(); return o.join(''); };
  const log = () => $('ch-l'), down = () => { const l = log(); if (l) l.scrollTop = l.scrollHeight; };
  const add = (cls, h) => { const l = log(); if (!l) return null; const e = document.createElement('div'); e.className = 'bb ' + cls; e.innerHTML = h; l.insertBefore(e, $('ch-t')); down(); return e; };
  const state = (b, t = '') => { busy = b; const e = $('ch-t'); if (!e) return; e.hidden = !b; e.querySelector('span').textContent = t; $('ch-s').textContent = b ? t || '생각하는 중' : alive ? '답을 기다리고 있어요' : '대화가 끝났어요'; $('ch-q').hidden = b || !alive; down(); };
  const quick = L => { $('ch-q').innerHTML = L.map(t => `<button type="button" data-ch="${esc(t)}">${esc(t)}</button>`).join(''); };
  const send = async t => { t = t.trim(); if (!t || !alive) return; if (/(?:\d[ -]?){12,19}|[^\s@]+@[^\s@]+\.[a-z]{2,}|\b[A-Z]{1,2}\d{7,8}\b/i.test(t)) return add('sys', '카드 번호, 여권 번호, 이메일은 여기에 적지 마세요. 크롬의 예약 페이지에 직접 넣으면 됩니다.'); add('me', `<p>${esc(t)}</p>`); $('ch-i').value = ''; say = null; state(true, '읽는 중'); if (!await desktop.bookSay(t)) { alive = false; state(false); add('sys', '연결이 끊겼습니다. 예약하기를 다시 눌러 주세요.'); } };
  const shut = () => { const c = $('chat'); if (!c) return; desktop.bookEnd(); alive = false; c.classList.add('out'); setTimeout(() => c.remove(), 220); document.body.classList.remove('chatting'); };
  /* o: {x 예약할 것, text 할 일, paste 완료 페이지를 직접 붙여 넣을 때} */
  const open = async o => {
    $('chat')?.remove(); ({ x, paste: more } = o); say = null; buf = ''; const c = document.createElement('aside'); c.id = 'chat'; c.setAttribute('aria-label', '예약 대화'); document.body.append(c); document.body.classList.add('chatting');
    c.innerHTML = `<header><img src="icon-192.png" alt=""><div><b>예약 도우미</b><span id="ch-s">연결하는 중</span></div><button type="button" class="ed" id="ch-m" aria-label="작게">_</button><button type="button" class="ed" id="ch-x" aria-label="닫기">×</button></header><div id="ch-l" role="log" aria-live="polite"><div class="bb dots" id="ch-t"><i></i><i></i><i></i><span></span></div></div><div id="ch-q"></div><form id="ch-f"><textarea id="ch-i" rows="1" placeholder="메시지 보내기" aria-label="메시지"></textarea><button class="pri" aria-label="보내기">보내기</button></form>`;
    add('ai', `<p><b>${esc(x.n)}</b> 예약을 도와드릴게요.</p>${x.when || x.more ? `<p class="sub">${esc([x.when, x.more].filter(Boolean).join('. '))}</p>` : ''}<p>크롬에서 예약 페이지를 열고 날짜와 인원을 넣고 결제 직전까지 진행할게요. 이름, 여권, 카드는 크롬에 직접 넣어 주세요. 그동안 저는 화면을 보지 않습니다.</p><p>결제한 뒤 [결제를 마쳤어요]를 누르면 금액이 지출에 저절로 들어갑니다.</p>${o.hosts?.length ? `<p class="sub">먼저 여는 곳: ${o.hosts.map(esc).join(', ')}</p>` : ''}${o.self ? '<button type="button" id="ch-d">직접 예약하기</button>' : ''}`); if ($('ch-d')) $('ch-d').onclick = () => { shut(); o.self(); };
    $('ch-x').onclick = shut; $('ch-m').onclick = () => c.classList.toggle('min'); c.querySelector('header').onclick = e => { if (c.classList.contains('min') && !e.target.closest('button')) c.classList.remove('min'); }; $('ch-f').onsubmit = e => { e.preventDefault(); if (!busy) send($('ch-i').value); }; $('ch-i').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!busy) send($('ch-i').value); } };
    $('ch-q').onclick = e => { const b = e.target.closest('[data-ch]'); if (b) send(b.dataset.ch); }; quick(['결제를 마쳤어요', '다른 선택지도 보여 줘', '취소 조건을 알려 줘']); alive = true; state(true, '크롬을 준비하는 중');
    if (!await desktop.book({ id: x.id, text: o.text, hosts: o.hosts || [] })) { alive = false; state(false); add('sys', '예약 도우미를 열지 못했습니다. 직접 예약하기를 써 주세요.'); return false; } $('ch-i').focus(); return true;
  };
  /* 뒤에서 온 소식. 끝난 예약(done)은 book.js가 받는다 */
  const on = m => {
    if (!$('chat')) return; if (m.t === 'new') { say = null; buf = ''; return; }
    if (m.t === 'say') { buf += m.text; const h = md(buf); if (!h) return; if (!say) say = add('ai', ''); say.innerHTML = h; down(); return; }
    if (m.t === 'act') return state(true, m.text);
    if (m.t === 'ask') { state(true, '허용을 기다리는 중'); const H = (m.hosts || []).map(String), e = add('ai card', `<p><b>이 사이트를 열어도 될까요?</b></p><p class="host">${H.map(esc).join('<br>')}</p><p class="sub">주소가 맞는지 확인해 주세요. 이번 예약 동안만 허용됩니다.</p><div class="bar"><button type="button" data-n>아니요</button><button type="button" class="pri" data-y>허용</button></div>`); $('chat').classList.remove('min'); const f = ok => { desktop.bookAns(m.rid, ok); e.querySelector('.bar').outerHTML = `<p class="sub">${ok ? '허용했습니다' : '허용하지 않았습니다'}</p>`; state(true, ok ? '페이지를 여는 중' : '다른 방법을 찾는 중'); }; e.querySelector('[data-y]').onclick = () => f(true); e.querySelector('[data-n]').onclick = () => f(false); return; }
    if (m.t === 'turn') { if (m.error) add('sys', { login: 'Claude에 다시 로그인해 주세요. 첫 화면의 AI 설정에서 할 수 있습니다.', limit: 'Claude 사용 한도에 걸렸습니다. 한도가 풀린 뒤 다시 하거나 직접 예약해 주세요.' }[m.error] || `진행하지 못했습니다. ${esc(m.message || '')}`); else if (/확장 프로그램|extension|연결되지|연결할 수 없/i.test(buf)) add('sys', `크롬에 ${ext('https://claude.ai/chrome', 'Claude 확장 프로그램')}을 설치하고 같은 계정으로 로그인한 뒤 "다시 해 줘"라고 보내 주세요.`); state(false); $('chat').classList.remove('min'); return; }
    if (m.t === 'end') { alive = false; state(false); add('sys', `대화가 끝났습니다.${m.message ? ' ' + esc(m.message) : ''}`); }
  };
  const done = (t, bad) => { if (!$('chat')) return; add(bad ? 'sys' : 'ai card ok2', `<p>${bad ? '' : '<b>예약 완료</b><br>'}${esc(t)}</p>`); if (bad && more) { const e = add('ai', '<button type="button" class="pri">완료 페이지 붙여넣기</button>'); e.querySelector('button').onclick = more; } };
  window.desktop?.onBook?.(m => { if (m?.t && m.t !== 'done') on(m); });
  return { open, done, shut, md };
})();
