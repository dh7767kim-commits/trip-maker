/* AI 연결: 자기 API 키로 바로 부르거나, 쓰던 채팅창에 복사해서 붙여넣는다. 키는 이 브라우저에만 있고 고른 AI 회사로만 간다 */
const PROV = {
  claude: { n: 'Claude', chat: 'https://claude.ai/new', keys: 'https://platform.claude.com/settings/keys', hint: 'sk-ant-', pay: 'Claude Pro 구독과 API 요금은 따로입니다. API는 쓴 만큼 냅니다.' },
  gpt: { n: 'ChatGPT', chat: 'https://chatgpt.com/', keys: 'https://platform.openai.com/api-keys', hint: 'sk-', pay: 'ChatGPT Plus 구독과 API 요금은 따로입니다. API는 쓴 만큼 냅니다.' },
  gemini: { n: 'Gemini', chat: 'https://gemini.google.com/app', keys: 'https://aistudio.google.com/apikey', hint: 'AIza', pay: 'Flash 모델은 무료 한도가 있습니다. 한도와 조건은 Google AI Studio에서 확인하세요.' }
};
const AI = (() => {
  const conf = () => LS.get('ai') || {}, key = p => SS.get('key:' + p) || LS.get('key:' + p) || '';
  const setKey = (p, k, keep) => { SS.set('key:' + p, k); LS.set('key:' + p, keep && k ? k : null); };
  const err = (m, o = {}) => Object.assign(Error(m), { say: m }, o);
  const claudeH = k => ({ 'x-api-key': k, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' });
  const call = async (p, url, init) => {
    let r; try { r = await fetch(url, init); } catch (e) { if (e.name === 'AbortError') throw e; throw err(`${PROV[p].n}에 연결하지 못했습니다. 인터넷을 확인하거나 복사·붙여넣기 방식으로 바꿔 보세요.`); }
    if (r.ok) return r; let m = ''; try { const j = await r.json(); m = (Array.isArray(j) ? j[0] : j).error?.message || ''; } catch { }
    const s = r.status, bill = /credit|quota|billing/i.test(m);
    throw err((s === 401 || /api key not valid/i.test(m) ? 'API 키가 맞지 않습니다. 키를 다시 확인해 주세요.' : bill ? 'API 잔액이나 사용 한도가 부족합니다. 충전하거나 복사·붙여넣기 방식으로 바꿔 보세요.' : s === 429 ? '요청이 몰려 잠시 막혔습니다. 1분 뒤 다시 해 보세요.' : s === 403 ? '이 키로는 쓸 수 없습니다. 권한을 확인해 주세요.' : s >= 500 ? `${PROV[p].n} 서버가 바쁩니다. 잠시 뒤 다시 해 보세요.` : 'AI가 요청을 받지 않았습니다.') + (m ? ` (${m.slice(0, 200)})` : ''), { status: s });
  };
  const ver = s => (s.match(/\d+(\.\d+)?/) || [0])[0] * 1;
  /* 키가 맞는지 확인하면서 쓸 수 있는 모델 목록을 받는다 */
  const models = async (p, k) => {
    if (p === 'claude') { const j = await (await call(p, 'https://api.anthropic.com/v1/models?limit=100', { headers: claudeH(k) })).json(); const L = j.data.filter(m => !(m.max_tokens < 64000)).map(m => ({ id: m.id, n: m.display_name || m.id })); return { L, pick: (L.find(m => m.id === 'claude-opus-5-6') || L.find(m => /opus/.test(m.id)) || L[0])?.id }; }
    if (p === 'gpt') { const j = await (await call(p, 'https://api.openai.com/v1/models', { headers: { Authorization: 'Bearer ' + k } })).json(); const L = j.data.map(m => m.id).filter(i => /^gpt-[5-9]/.test(i) && !/audio|realtime|image|search|transcribe|tts|codex|-\d{4}-\d\d-\d\d/.test(i)).sort((a, b) => ver(b) - ver(a) || a.length - b.length).map(id => ({ id, n: id })); return { L, pick: (L.find(m => /^gpt-[\d.]+$/.test(m.id)) || L[0])?.id }; }
    const j = await (await call(p, 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', { headers: { 'x-goog-api-key': k } })).json(); const L = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent') && /gemini-[\d.]+-(pro|flash)/.test(m.name) && !/tts|image|live|audio|embedding|computer|robot/.test(m.name)).map(m => ({ id: m.name.replace('models/', ''), n: m.displayName || m.name })).sort((a, b) => ver(b.id) - ver(a.id) || a.id.length - b.id.length); return { L, pick: (L.find(m => /flash$/.test(m.id)) || L.find(m => /flash/.test(m.id)) || L[0])?.id };
  };
  const sse = async function* (r) { const rd = r.body.getReader(), td = new TextDecoder(); let b = ''; for (; ;) { const { value, done } = await rd.read(); b += done ? td.decode() + '\n\n' : td.decode(value, { stream: true }); let i; while ((i = b.search(/\r?\n\r?\n/)) >= 0) { const d = b.slice(0, i).split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join('\n'); b = b.slice(i).replace(/^\r?\n\r?\n/, ''); if (d && d !== '[DONE]') { let j; try { j = JSON.parse(d); } catch { continue; } yield j; } } if (done) return; } };
  /* 윈도우 설치판: PC의 Claude Code에 묻는다. 대화를 남기지 않으므로 이어 달라고 할 때는 앞의 답을 함께 보낸다 */
  const PCE = { none: 'PC에 Claude Code가 없습니다. AI 연결에서 설치해 주세요.', login: 'Claude Code에 로그인되어 있지 않습니다. AI 연결에서 로그인해 주세요.', limit: '구독 사용 한도에 걸렸습니다. 한도가 풀린 뒤 다시 하거나 다른 방식으로 바꿔 보세요.', fail: 'Claude Code가 답하지 못했습니다. 다시 해 보세요.' };
  const J = { 'content-type': 'application/json' };
  const run = {
    async pc({ msgs, model, search, on, signal }) {
      let out = ''; const p = msgs.length < 2 ? msgs[0].text : `${msgs[0].text}\n\n[네가 지금까지 쓴 답]\n${msgs[1].text}\n\n[이번에 할 일]\n${msgs[2].text}`, t = desktop.ask(p, { model, search }, m => m.note ? on(out, m.note) : on(out += m.text)), no = () => t.stop(); signal?.addEventListener('abort', no);
      try { const r = await t.done; if (signal?.aborted) throw new DOMException('', 'AbortError'); if (r.error) throw err((PCE[r.error] || PCE.fail) + (r.message ? ` (${r.message.slice(0, 200)})` : '')); return { text: r.text, cut: r.cut }; } finally { signal?.removeEventListener('abort', no); }
    },
    async claude({ msgs, model, k, search, on, signal }) {
      const M = msgs.map(m => ({ role: m.role, content: m.text })), modern = /^claude-(opus|sonnet|fable|mythos)-(5|4-[678])/.test(model) || /^claude-haiku-5/.test(model), fb = /^claude-(opus-5|fable-5|sonnet-5-[5-9])/.test(model); let out = '', box;
      for (let n = 0; n < 6; n++) {
        const body = { model, max_tokens: 64000, stream: true, messages: M }; if (/^claude-\w+-5/.test(model)) body.output_config = { effort: 'medium' }; if (fb) body.fallbacks = 'default'; if (box) body.container = box;
        if (search) body.tools = [{ type: modern ? 'web_search_20260318' : 'web_search_20250305', name: 'web_search', max_uses: 12 }];
        const r = await call('claude', 'https://api.anthropic.com/v1/messages', { method: 'POST', signal, headers: { ...J, ...claudeH(k), ...(fb ? { 'anthropic-beta': 'server-side-fallback-2026-07-01' } : {}) }, body: JSON.stringify(body) }), C = []; let stop = '';
        for await (const e of sse(r)) {
          if (e.type === 'error') throw err('AI가 답하다가 멈췄습니다. 다시 해 보세요.' + (e.error?.message ? ` (${e.error.message.slice(0, 160)})` : ''));
          if (e.type === 'message_start') box = e.message?.container?.id || box;
          if (e.type === 'content_block_start') { C[e.index] = { ...e.content_block }; if (/server_tool_use/.test(e.content_block.type)) on(out, '웹에서 확인하는 중'); }
          if (e.type === 'content_block_delta') { const b = C[e.index], d = e.delta; if (d.type === 'text_delta') { b.text = (b.text || '') + d.text; out += d.text; on(out); } else if (d.type === 'input_json_delta') b._j = (b._j || '') + d.partial_json; else if (d.type === 'thinking_delta') b.thinking = (b.thinking || '') + d.thinking; else if (d.type === 'signature_delta') b.signature = (b.signature || '') + d.signature; else if (d.type === 'citations_delta') (b.citations ||= []).push(d.citation); }
          if (e.type === 'content_block_stop') { const b = C[e.index]; if (b?._j !== undefined) { try { b.input = JSON.parse(b._j || '{}'); } catch { } delete b._j; } }
          if (e.type === 'message_delta') { stop = e.delta?.stop_reason || stop; box = e.delta?.container?.id || box; }
        }
        if (stop === 'pause_turn') { M.push({ role: 'assistant', content: C.filter(Boolean) }); continue; }
        if (stop === 'refusal') throw err('AI가 이 요청에는 답하지 않았습니다. 적은 내용을 조금 바꿔 다시 해 보세요.');
        return { text: out, cut: stop !== 'end_turn' && stop !== 'stop_sequence' };
      } return { text: out, cut: true };
    },
    async gpt({ msgs, model, k, search, on, signal }) {
      const r = await call('gpt', 'https://api.openai.com/v1/responses', { method: 'POST', signal, headers: { ...J, Authorization: 'Bearer ' + k }, body: JSON.stringify({ model, store: false, stream: true, max_output_tokens: 64000, input: msgs.map(m => ({ role: m.role, content: m.text })), ...(search ? { tools: [{ type: 'web_search' }] } : {}) }) }); let out = '', end = false;
      for await (const e of sse(r)) { if (e.type === 'response.output_text.delta') on(out += e.delta); else if (/web_search_call\.searching/.test(e.type)) on(out, '웹에서 확인하는 중'); else if (e.type === 'response.completed') end = true; else if (e.type === 'error' || e.type === 'response.failed') throw err('AI가 답하다가 멈췄습니다. 다시 해 보세요. ' + String(e.message || e.response?.error?.message || '').slice(0, 160)); else if (/refusal\.done$/.test(e.type)) throw err('AI가 이 요청에는 답하지 않았습니다.'); }
      return { text: out, cut: !end };
    },
    async gemini({ msgs, model, k, search, on, signal }) {
      const r = await call('gemini', `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, { method: 'POST', signal, headers: { ...J, 'x-goog-api-key': k }, body: JSON.stringify({ contents: msgs.map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] })), generationConfig: { maxOutputTokens: 65536 }, ...(search ? { tools: [{ google_search: {} }] } : {}) }) }); let out = '', fin = '';
      for await (const e of sse(r)) { const c = e.candidates?.[0]; (c?.content?.parts || []).forEach(p => { if (p.text && !p.thought) on(out += p.text); }); fin = c?.finishReason || fin; if (e.promptFeedback?.blockReason) fin = 'SAFETY'; }
      if (['SAFETY', 'RECITATION', 'PROHIBITED_CONTENT', 'BLOCKLIST'].includes(fin)) throw err('AI가 이 요청에는 답하지 않았습니다. 적은 내용을 조금 바꿔 다시 해 보세요.'); return { text: out, cut: fin !== 'STOP' };
    }
  };
  /* 답 안의 JSON을 꺼낸다. 끊겼으면 {cut:1} */
  const scan = t => { const i = t.search(/\{\s*["“]/); if (i < 0) return null; let d = 0, q = false; for (let j = i; j < t.length; j++) { const c = t[j]; if (q) { if (c === '\\') j++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === '{' || c === '[') d++; else if ((c === '}' || c === ']') && !--d) return { s: t.slice(i, j + 1) }; } return { cut: 1, s: t.slice(i) }; };
  const parse = t => { t = String(t || '').replace(/\u00a0/g, ' ').replace(/[\u200b\ufeff]/g, ''); let x = scan(t); if ((!x || x.cut) && /“/.test(t) && !/"/.test(t)) { t = t.replace(/[“”]/g, '"'); x = scan(t); } if (!x) return { none: 1 }; if (x.cut) return { cut: 1 }; for (const f of [s => s, s => s.replace(/,\s*([}\]])/g, '$1'), s => s.replace(/("(?:[^"\\]|\\.)*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '$1').replace(/,\s*([}\]])/g, '$1').replace(/"((?:[^"\\]|\\.)*)"/g, m => m.replace(/\n/g, '\\n').replace(/\t/g, ' '))]) try { const o = JSON.parse(f(x.s)); if (o && typeof o === 'object') return { o }; } catch { } return { bad: 1 }; };
  /* 끊긴 답 뒤에 이어진 답을 붙인다. 겹친 부분은 한 번만 남긴다 */
  const join = (a, b) => { a = a.replace(/\s*```\s*$/, ''); b = b.replace(/^[\s\S]{0,200}?```(?:json)?[ \t]*\n/, ''); for (let n = Math.min(600, a.length, b.length); n > 5; n--) if (a.endsWith(b.slice(0, n))) return a + b.slice(n); return a + b; };
  const MORE = '답이 중간에 끊겼어. 끊긴 바로 그 글자 다음부터 이어서 나머지만 출력해. 처음부터 다시 쓰거나 설명을 붙이지 말고, 앞부분과 이어 붙이면 올바른 JSON 하나가 되게 해.';
  const ask = async (text, { on = () => { }, signal, search } = {}) => {
    const c = conf(), pc = c.mode === 'pc', k = key(c.p); if (!pc && !k) throw err('API 키가 없습니다. AI 연결에서 키를 넣어 주세요.', { nokey: 1 }); let all = '';
    for (let n = 0; n < 4; n++) {
      const r = await run[pc ? 'pc' : c.p]({ model: c.model, k, signal, search: search && !n, msgs: n ? [{ role: 'user', text }, { role: 'assistant', text: all.trimEnd() }, { role: 'user', text: MORE }] : [{ role: 'user', text }], on: (t, w) => on(n ? all + t : t, w) });
      all = n ? join(all, r.text) : r.text; const p = parse(all); if (p.o) return p.o; if (!p.cut || !r.text.trim()) { if (r.cut && !n && r.text.trim()) continue; break; }
    } throw err('AI의 답을 읽지 못했습니다. 다시 해 보거나 다른 모델을 골라 보세요.');
  };
  return { conf, key, setKey, models, ask, parse, join, MORE, ready: () => { const c = conf(); return !!c.p && (c.mode === 'paste' || (c.mode === 'pc' ? !!window.desktop : !!key(c.p))); }, label: () => { const c = conf(); return c.p ? `${PROV[c.p].n}, ${c.mode === 'paste' ? '복사·붙여넣기' : c.mode === 'pc' ? '내 PC 구독' : 'API 키'}` : '연결 안 됨'; } };
})();

/* 연결 화면 */
const aiForm = then => {
  const PC = window.desktop, c = { p: 'claude', mode: 'paste', ...AI.conf() }; let L = null, S = null, poll = 0;
  const draw = () => {
    if (c.mode === 'pc' && (!PC || c.p !== 'claude')) c.mode = 'paste'; const P = PROV[c.p], k = AI.key(c.p);
    show(`<form method="dialog"><h2>어떤 AI로 만들까요?</h2><div class="seg" role="group" aria-label="AI 고르기">${Object.keys(PROV).map(p => `<button type="button" data-p="${p}" aria-pressed="${p === c.p}">${PROV[p].n}</button>`).join('')}</div>
    <label class="kk"><input type="radio" name="md" value="paste" ${c.mode === 'paste' ? 'checked' : ''}><span><b>${P.n} 채팅에 복사·붙여넣기 (기본, 무료 계정 가능)</b><span class="sub">앱이 만든 질문을 ${P.n} 채팅에 보내고, 받은 답을 여기에 붙여 넣습니다. 돈이 들지 않습니다.</span></span></label>
    ${PC && c.p === 'claude' ? `<label class="kk"><input type="radio" name="md" value="pc" ${c.mode === 'pc' ? 'checked' : ''}><span><b>내 PC의 Claude Code로 자동 연결</b><span class="sub">유료 구독이 있을 때 씁니다. API 키 없이 구독 한도로 만듭니다. 처음 한 번 설치와 로그인이 필요합니다.</span></span></label>${c.mode === 'pc' ? `<div class="box" id="pcs">${pcBox()}</div>` : ''}` : ''}
    <label class="kk"><input type="radio" name="md" value="key" ${c.mode === 'key' ? 'checked' : ''}><span><b>API 키로 자동 연결</b><span class="sub">키를 한 번 넣으면 버튼만 눌러 끝납니다. ${P.pay}</span></span></label>
    ${c.mode === 'key' ? `<div class="box"><ol><li>${ext(P.keys, P.n + ' 키 만드는 곳 열기')}에서 로그인하고 새 키를 만드세요.</li><li>키를 복사해 아래에 붙여 넣고 "키 확인"을 누르세요.</li></ol><label>API 키<input id="ak" type="password" autocomplete="off" placeholder="${P.hint}..." value="${esc(k)}"></label><label class="kk"><input id="akeep" type="checkbox" ${LS.get('key:' + c.p) ? 'checked' : ''}><span>이 기기에 키 저장하기<span class="sub">끄면 창을 닫을 때 지워집니다. 같이 쓰는 컴퓨터에서는 끄세요.</span></span></label><div class="bar" style="justify-content:flex-start"><button type="button" id="akc">키 확인</button>${k ? '<button type="button" id="akx">키 지우기</button>' : ''}</div>${L ? `<label>모델<select id="am">${L.map(m => `<option value="${esc(m.id)}" ${m.id === c.model ? 'selected' : ''}>${esc(m.n)}</option>`).join('')}</select></label>` : c.model && k ? `<p class="sub">모델: ${esc(c.model)}</p>` : ''}<p class="sub">키는 이 브라우저에만 두고 ${P.n} 회사 서버로만 보냅니다.</p></div>` : ''}
    <p id="fe" class="err" role="alert"></p><div class="bar"><button type="button" data-a="fno">취소</button><button class="pri">${then ? '다음' : '저장'}</button></div></form>`, async () => {
      if (c.mode === 'pc') { S = await PC.status(); if (!S.found || !S.login) { pcDraw(); return S.found ? '먼저 로그인해 주세요.' : '먼저 Claude Code를 설치해 주세요.'; } c.model = $('pm')?.value || c.model || 'sonnet'; clearInterval(poll); }
      if (c.mode === 'key') { if (!L && !(k && c.model && $('ak').value.trim() === k)) { if (!await check()) return false; } c.model = $('am')?.value || c.model; AI.setKey(c.p, $('ak').value.trim(), $('akeep').checked); if (!c.model) return '쓸 수 있는 모델이 없습니다.'; }
      LS.set('ai', { p: c.p, mode: c.mode, model: c.mode === 'paste' ? undefined : c.model }); if (then) setTimeout(then); else act.airef?.();
    });
    dlg.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { c.p = b.dataset.p; c.model = AI.conf().p === c.p ? AI.conf().model : undefined; L = null; draw(); }); dlg.querySelectorAll('[name=md]').forEach(r => r.onchange = () => { c.mode = r.value; c.model = AI.conf().mode === c.mode ? AI.conf().model : undefined; draw(); }); if (c.mode === 'pc') pcWire();
    if ($('akc')) $('akc').onclick = check; if ($('akx')) $('akx').onclick = () => { AI.setKey(c.p, ''); L = null; c.model = undefined; draw(); };
  };
  /* PC의 Claude Code 상태. 설치나 로그인을 기다리는 동안 3초마다 다시 본다 */
  const PCM = [['sonnet', 'Sonnet (추천, 한도를 적게 씀)'], ['opus', 'Opus (더 꼼꼼함, 한도를 많이 씀)'], ['haiku', 'Haiku (빠름, 정확도 낮음)']];
  const pcBox = () => !S ? '<p>Claude Code를 확인하는 중입니다.</p>' : !S.found ? '<b>1. Claude Code 설치</b><p class="sub">버튼을 누르면 검은 창이 열리고 Anthropic의 공식 설치 프로그램이 실행됩니다. 끝나면 이 화면이 저절로 바뀝니다.</p><button type="button" class="pri" id="pci">설치하기</button>' : !S.login ? '<b>2. Claude 구독 계정으로 로그인</b><p class="sub">버튼을 누르면 브라우저에 로그인 화면이 열립니다. 승인한 뒤 돌아오면 이 화면이 저절로 바뀝니다. 창에서 코드를 물으면 브라우저에 나온 코드를 붙여 넣으세요.</p><button type="button" class="pri" id="pcl">로그인하기</button>' : `<p class="ok">연결됐습니다.${S.plan ? ' 플랜: ' + esc(S.plan) : ''}</p>${S.console ? '<p class="err">구독이 아니라 API 요금으로 로그인되어 있습니다. 구독으로 쓰려면 다시 로그인하세요.</p><button type="button" id="pcl">구독 계정으로 로그인</button>' : ''}<label>모델<select id="pm">${PCM.map(([v, t]) => `<option value="${v}" ${v === c.model ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const pcDraw = () => { const b = $('pcs'); if (!b) return; if ($('pm')) c.model = $('pm').value; b.innerHTML = pcBox(); const go = (id, f, m) => { if ($(id)) $(id).onclick = async () => { $('fe').textContent = await f() ? '' : m; }; }; go('pci', PC.install, '설치 창을 열지 못했습니다.'); go('pcl', PC.login, '로그인 창을 열지 못했습니다.'); };
  const pcWire = () => { clearInterval(poll); let busy = false; const see = async () => { if (!$('pcs') || !dlg.open) return clearInterval(poll); if (busy || S?.login && !S.console) return; busy = true; const o = JSON.stringify(S); try { S = await PC.status(); } catch { } busy = false; if (JSON.stringify(S) !== o) pcDraw(); }; pcDraw(); poll = setInterval(see, 3000); see(); };
  const check = async () => { const k = $('ak').value.trim(), keep = $('akeep').checked; if (!k) { $('fe').textContent = '키를 붙여 넣어 주세요.'; return false; } $('akc').disabled = true; $('fe').textContent = '확인하는 중입니다.'; try { const r = await AI.models(c.p, k); if (!r.L.length) throw { say: '이 키로 쓸 수 있는 모델이 없습니다.' }; AI.setKey(c.p, k, keep); L = r.L; if (!L.some(m => m.id === c.model)) c.model = r.pick; draw(); $('fe').className = 'ok'; $('fe').textContent = '연결됐습니다.'; return true; } catch (e) { $('fe').textContent = e.say || '확인하지 못했습니다.'; $('akc').disabled = false; return false; } };
  draw();
};
act.aiset = () => aiForm(); act.airef = () => { if (D && !$('app').hidden && page === 'ai') paint(true); };

/* 질문을 보내고 답(JSON)을 받아 온다. ok(o)가 문자열을 돌려주면 그 까닭을 보여 준다 */
/* o: {step 진행 표시, intro 안내, search 웹 검색 기본값, auto 묻지 않고 시작, est 예상 요금}. prompt가 여럿이면 자동 연결은 함께 보낸다 */
const consult = (prompt, title, ok, o = {}) => AI.conf().mode !== 'paste' ? direct([].concat(prompt), title, ok, o) : pasted([].concat(prompt)[0], title, ok, o);
const barOf = s => s ? `<div class="prog"><i style="width:${s[0] / s[1] * 100}%"></i></div><p class="sub">${s[0]} / ${s[1]}단계</p>` : '';
const pasted = (prompt, title, ok, o) => {
  const P = PROV[AI.conf().p]; let part = '';
  show(`<form method="dialog">${barOf(o.step)}<h2>${title}</h2>${o.intro ? `<p>${o.intro}</p>` : ''}<ol class="steps"><li><b>질문을 복사하고 ${P.n}를 여세요.</b><div class="bar" style="justify-content:flex-start"><button type="button" class="pri" id="cp">질문 복사하고 ${P.n} 열기</button><button type="button" id="see">질문 보기</button></div><textarea id="pq" readonly hidden></textarea></li><li><b>채팅창에 붙여 넣고 보내세요.</b><p class="sub">${o.step?.[0] > 1 ? '앞에서 쓰던 채팅에 이어 보내도 되고 새 채팅도 됩니다. ' : ''}웹 검색을 켜 두면 요금과 영업시간이 정확해집니다. 몇 분 걸릴 수 있습니다.</p></li><li><b>답 전체를 복사해 여기에 넣으세요.</b><div class="bar" style="justify-content:flex-start"><button type="button" id="clip">복사한 답 붙여넣기</button></div><textarea id="ans" placeholder="여기에 붙여 넣어도 됩니다"></textarea></li></ol>${o.step ? '<p class="sub">무료 한도에 걸리면 창을 닫아도 됩니다. 여기까지 받은 답은 저장되어 첫 화면에서 이어서 할 수 있습니다.</p>' : ''}<p id="fe" class="err" role="alert"></p><div id="more"></div><div class="bar"><button type="button" data-a="fno">${o.step ? '나중에 이어서' : '취소'}</button><button class="pri">${o.step && o.step[0] < o.step[1] ? '다음 단계' : '완성하기'}</button></div></form>`, async () => {
    const t = $('ans').value; if (!t.trim()) return '답을 붙여 넣어 주세요.'; if (t.trim() === prompt.trim()) return '질문이 붙었습니다. 채팅에서 받은 답을 복사해 주세요.'; const all = part ? AI.join(part, t) : t, r = AI.parse(all);
    if (r.cut) { part = all; $('ans').value = ''; $('more').innerHTML = `<div class="box"><b>답이 중간에 끊겼습니다. 받은 부분은 보관했습니다.</b><p class="sub">아래 문장을 같은 채팅에 보내고, 새로 받은 답만 다시 붙여 넣으세요.</p><button type="button" id="cm">이어 달라는 말 복사</button></div>`; $('cm').onclick = async () => $('cm').textContent = await copy(AI.MORE) ? '복사했습니다' : '복사하지 못했습니다'; return '이어지는 답이 더 필요합니다.'; }
    if (!r.o) { part = ''; return '답에서 자료를 찾지 못했습니다. AI의 답을 처음부터 끝까지 복사했는지 확인해 주세요.'; } return ok(r.o);
  });
  $('pq').value = prompt; $('see').onclick = () => $('pq').hidden = !$('pq').hidden; $('clip').onclick = async () => { try { const t = await navigator.clipboard.readText(); $('ans').value = t; $('fe').textContent = t ? '' : '복사한 내용이 없습니다.'; } catch { $('fe').textContent = '아래 칸을 누르고 직접 붙여 넣어 주세요.'; $('ans').focus(); } }; $('cp').onclick = async () => { const w = await copy(prompt); $('cp').textContent = w ? '복사했습니다. 다시 열기' : '복사 실패, 질문 보기에서 직접 복사'; if (w) open(P.chat, '_blank', 'noopener'); };
};
const direct = (Q, title, ok, o) => {
  const P = PROV[AI.conf().p]; let ac = null, left = Q.map((q, i) => i);
  const start = async () => {
    const my = ac = new AbortController(), t0 = Date.now(), N = {}, all = left.length; let what = '생각하는 중', bad = null; const search = $('ws').checked; o.onSearch?.(search); $('gob').disabled = true; $('fe').textContent = '';
    const tick = setInterval(() => { const n = Object.values(N).reduce((a, b) => a + b, 0); if ($('pg') && dlg.open && ac === my) $('pg').textContent = `${n ? '답을 적는 중' : what}, ${Math.round((Date.now() - t0) / 1000)}초${n ? `, ${n.toLocaleString()}자` : ''}${all > 1 ? `. ${all}묶음 중 ${all - left.length}묶음 완료` : ''}`; else my.abort(); }, 500), wait = [...left];
    const work = async () => { while (wait.length && !bad && !my.signal.aborted) { const i = wait.shift(); try { const r = ok(await AI.ask(Q[i], { signal: my.signal, search, on: (t, w) => { N[i] = t.length; if (w) what = w; } }), i); if (typeof r === 'string') throw { say: r }; left = left.filter(x => x !== i); } catch (e) { bad ||= e; } } };
    await Promise.all([work(), work(), work()]); clearInterval(tick); if (my.signal.aborted) return; if (!bad) { dlg.close(); return o.then?.(); }
    if ($('fe')) { console.warn(bad); $('fe').textContent = (bad.say || '답을 처리하지 못했습니다. 다시 해 보세요.') + (all > left.length ? ' 받은 답은 저장했습니다.' : ''); $('gob').disabled = false; $('gob').textContent = '다시 하기'; $('pg').textContent = ''; }
  };
  show(`<form method="dialog">${barOf(o.step)}<h2>${title}</h2><p>${P.n}(${esc(AI.conf().model)})에게 보냅니다.${AI.conf().mode === 'pc' ? ' 구독 한도를 씁니다.' : ''} 몇 분 걸릴 수 있으니 이 화면을 켜 두세요.</p>${o.est ? `<p class="warn">${o.est}</p>` : ''}<label class="kk"><input type="checkbox" id="ws" ${o.search ? 'checked' : ''}><span>웹 검색으로 확인하기<span class="sub">요금, 노선, 영업시간이 정확해지지만 느리고 ${AI.conf().mode === 'pc' ? '한도를 더 씁니다' : '요금이 더 듭니다'}.</span></span></label><p id="pg" class="ok" role="status"></p><p id="fe" class="err" role="alert"></p><div class="bar"><button type="button" id="gox">${o.step ? '나중에 이어서' : '취소'}</button><button class="pri" id="gob">보내기</button></div></form>`, () => { start(); return false; });
  $('gox').onclick = () => { ac?.abort(); dlg.close(); }; if (o.auto) start();
};
dlg.addEventListener('cancel', e => { if ($('gob')?.disabled || $('ans')?.value) e.preventDefault(); });

/* ---------- 질문과 답의 형식 ---------- */
const FMT = `장소 하나의 형식:
{"n":"한국어 이름","local":"현지 언어 공식 이름","la":위도,"lo":경도,"kind":"food|sight|culture|act|shop|stay|move","min":머무는 분,"at":"HH:MM 이 시각 이후 시작(예약·공연처럼 정해진 때만)","open":"HH:MM","close":"HH:MM","off":[쉬는 요일 0=일~6=토],"cost":일행 전체 비용(현지 통화 숫자),"booking":"예약필요|예약권장|확인필요 중 하나이거나 빈 문자열","menu":"식당이면 대표 메뉴","note":"왜 가는지, 알아 둘 점 한 문장","must":꼭 가고 싶다고 한 곳이면 true,"via":"앞 장소에서 오는 수단 walk|car|taxi|transit|train|bus|ferry|flight","tmin":그 이동에 걸리는 분,"line":"대중교통이면 노선 번호, 타는 곳과 내리는 곳, 배차간격","out":야외에서 보내는 곳이면 true,"url":"영업시간을 확인한 페이지","alts":[다른 선택지 {"n":"","local":"","la":0,"lo":0,"cost":0,"open":"","close":"","note":"어떤 점이 다른지"}]}
- alts는 식당마다 2곳, 관광·체험·쇼핑마다 1곳을 근처에서 고른다. 관람 시간과 분위기가 비슷해 서로 바꿔 넣을 수 있어야 한다.
- 하루 종일 열려 있는 곳은 "open":"00:00","close":"24:00"으로 적는다. 야외는 해가 지기 전에 끝낸다.
- {"kind":"stay","which":"in","min":30,"note":"체크인","via":"","tmin":0,"line":""}은 그날 밤 잘 숙소, "which":"out"은 전날 잔 숙소에 들르는 시간이다. 짐을 맡기거나 찾거나 쉴 때만 쓴다.
- 기차역, 공항, 항구처럼 갈아타는 곳은 "kind":"move"로 적는다. 도시 사이를 옮길 때는 출발역과 도착역을 각각 넣고, 도착역의 via와 tmin에 실제 소요 시간을 적는다.
- 차로 다니면 via와 tmin은 비워 둔다(앱이 도로 거리로 계산한다). 기차·버스·배·비행기 구간만 적는다.`;
const RULE = `지킬 것:
- 실제로 있고 지금 영업하는 곳만 쓴다. 확실하지 않으면 빼거나 "booking":"확인필요"로 표시하고 note에 무엇이 불확실한지 적는다. 지어내지 않는다.
- 위도와 경도는 그 장소의 실제 위치를 소수점 4자리 이상으로 적는다.
- 하루 동선은 가까운 곳끼리 묶고, 이동시간과 여는 시각, 쉬는 요일을 지킨다. 그날 마지막에 숙소로 돌아가는 시간까지 더해 end 안에 끝낸다. 점심과 저녁은 매일 구체적인 식당으로 넣고 "at"에 먹을 시각을 적는다(점심 11:30~14:00, 저녁 17:00~20:30).
- "via"는 모든 장소에 적는다. 렌터카로 움직이는 구간은 "car"로 적고, 렌터카를 받는 곳과 돌려주는 곳의 이름에 "렌터카 인수", "렌터카 반납"을 넣는다.
- 숙소는 {"kind":"stay"}로만 적고 이름을 붙인 장소로 만들지 않는다.
- 버스, 지하철, 기차, 배로 가면 "line"에 실제 노선 번호와 타고 내릴 곳을 적는다. "버스 이용"처럼 쓰지 않는다.
- 식당, 관광지, 가게는 여행 날짜에 여는지 웹에서 확인해 open, close, off를 채운다. 그 기간에 쉬는 곳은 넣지 않는다. url은 직접 본 주소만 적는다.
- 자정을 넘기는 시각은 "24:30"처럼 적는다.
- 모든 설명은 한국어 존댓말로 짧게 쓴다.
- 출력은 JSON 하나만 json 코드 블록으로 쓴다. 앞뒤 설명, 주석, 말줄임표, "이하 동일" 같은 생략을 넣지 않는다. 파일, 아티팩트, 캔버스를 만들지 말고 채팅 답 안에 바로 쓴다. 길어도 끝까지 쓴다.`;
const datesOf = a => { const n = Math.round((new Date(a.b) - new Date(a.a)) / 864e5); return Array.from({ length: n + 1 }, (_, i) => new Date(Date.parse(a.a) + i * 864e5).toISOString().slice(0, 10)); }, dw = d => `${d}(${WK[new Date(d + 'T00:00Z').getUTCDay()]})`;
const condOf = a => { const L = datesOf(a), n = L.length - 1; return [['목적지', a.where], ['날짜', `${dw(L[0])}부터 ${dw(L[n])}까지, ${n}박 ${n + 1}일`], ['도착·출발 시각', a.time], ['인원', `${a.n}명${a.who ? ', ' + a.who : ''}${a.kid ? `, 아이 나이 ${a.kid}` : ''}`], ['여행 컨셉', a.mood], ['1인 예산', a.budget ? `${(+a.budget).toLocaleString()}원 (${a.air === '빼고' ? '집에서 여행지까지 오가는 교통비 별도' : '오가는 교통비 포함'})` : '정하지 않음'], ['꼭 가고 싶은 곳', a.must], ['중점사항', a.focus], ['출발하는 곳', a.home], ['오가는 교통편', a.tk], ['현지 이동', a.move], ['숙소', a.stay], ['식사', a.food], ['하루 속도', a.pace]].filter(x => x[1]).map(([k, v]) => `- ${k}: ${v}`).join('\n'); };
/* 큰 틀: 날짜별 지역, 숙소, 비용, 예약. full이면 날짜별 장소까지 한 번에 받는다(짧은 여행) */
const basePrompt = (a, trav, full) => {
  const L = datesOf(a), n = L.length - 1; return `너는 여행 일정을 짜는 전문가야. 아래 조건에 맞는 여행의 ${full ? '일정을' : '큰 틀을'} 만들어 줘.${full ? '' : ' 날짜별 세부 장소는 다음 질문에서 따로 물을 거야.'}

[조건]
${condOf(a)}${trav ? `\n\n[정해진 교통]\n${trav}` : ''}

[출력 형식]
{
 "title":"짧은 여행 이름","summary":"이 일정의 특징 두 문장",
 "mode":"car 또는 transit (현지에서 주로 쓰는 이동 수단)",
 "currency":{"code":"현지 통화 코드","krw":통화 1단위가 몇 원인지},
 "arrival":{"n":"여행지에서 첫날 출발하는 곳(도착 공항·역, 차로 가면 집 근처)","la":위도,"lo":경도},
 "departure":{"n":"마지막 날 끝나는 곳","la":위도,"lo":경도},
 "days":[{"date":"YYYY-MM-DD","title":"그날 주제","area":"지역","start":"HH:MM 움직이기 시작","end":"HH:MM 늦어도 끝","dark":"HH:MM 그날 해 지는 시각","air":첫날 밤을 비행기에서 보내고 다음 날 도착하면 첫날에만 true,${full ? '"stops":[장소...],"back":{"via":"마지막 장소에서 숙소나 끝나는 곳까지 수단","tmin":분,"line":"노선"}' : '"main":["그날 갈 핵심 장소 2~4곳 이름"]'}}],
 "stays":[{"area":"지역","nights":박 수,"options":[{"n":"숙소 이름","local":"현지 이름","la":위도,"lo":경도,"cost":1박 일행 전체 요금(현지 통화),"note":"특징과 추천 이유","url":"공식 페이지나 예약 페이지"}]}],
 "costs":[{"n":"패스, 연료, 주차, 보험, 비자처럼 장소에 속하지 않는 비용(항공권과 렌터카 대여료는 따로 받았으니 뺀다)","cat":"교통|식비|입장·체험|기타","cost":일행 전체(현지 통화),"note":""}],
 "book":[{"n":"예약할 것","when":"이용일","due":"언제까지 예약(YYYY-MM-DD)","note":"방법"}],
 "shop":[{"n":"살 것","where":"파는 곳","cost":일행 전체 예상(현지 통화),"note":""}],
 "wish":[일정에 넣지 못한 추천 장소 6~8곳 {"n":"","local":"","la":0,"lo":0,"kind":"food|sight|culture|act|shop","min":60,"cost":0,"area":"","note":""}],
 "pack":[{"n":"이 여행에 필요한 준비물","note":""}],
 "tips":["교통, 예절, 날씨에서 알아 둘 점"]
}
${full ? FMT + '\n\n' : ''}${RULE}
- 오늘은 ${TODAY()}이다. 예약 기한은 오늘보다 앞이면 안 된다.
- days는 ${L.map(dw).join(', ')} 순서로 ${n + 1}개를 모두 적는다. 첫날 start는 도착해서 움직일 수 있는 시각, 마지막 날 end는 끝나는 곳에 도착해야 하는 시각이다.
- 같은 곳을 되돌아가지 않는 순서로 지역을 잇고, 휴관이나 정비로 닫는 기간을 확인해 그날을 피한다.
- stays의 nights를 모두 더하면 ${n}이 되어야 한다. 첫날이 air이면 기내 1박을 빼고 ${n - 1}이다. air인 날은 장소를 비우고, 둘째 날 start를 공항에서 나와 움직일 수 있는 시각으로 적는다. arrival은 언제나 여행지의 도착 공항·역이다. 숙소 후보는 지역마다 3곳을 가격대가 다르게, 가장 추천하는 순서로 적는다.
- 꼭 가고 싶은 곳은 모두 넣는다. 넣을 수 없으면 wish에 넣고 note에 까닭을 적는다.
- 항공권과 렌터카를 포함해 예산을 넘지 않게 맞춘다. 조건에 없는 것(아이 나이 등)은 짐작하지 말고 tips에 확인할 것으로 적는다.`;
};
/* 날짜별 장소: 큰 틀에서 정한 날 가운데 몇 날만 */
const dayPrompt = (a, base, trav, L, used = []) => `너는 여행 일정을 짜는 전문가야. 큰 틀은 정해졌고, 이번에는 ${L.map(dw).join(', ')} 하루하루를 자세히 짜 줘. 다른 날은 적지 않는다.

[조건]
${condOf(a)}${trav ? `\n\n[정해진 교통]\n${trav}` : ''}

[큰 틀]
${base.days.map((d, i) => { if (!i && d.air) return `${dw(d.date)}: 기내 1박`; let k = base.days[0].air ? 1 : 0, h = null; for (const s of base.stays || []) { k += +s.nights || 0; if (i < k) { h = s; break; } } const o = h?.options?.[0]; return `${dw(d.date)} ${d.area || ''}: ${d.title || ''}. ${d.start || ''}~${d.end || ''}, 해 지는 시각 ${d.dark || '모름'}. 핵심 장소: ${(Array.isArray(d.main) ? d.main : []).join(', ')}${o ? `. 숙박: ${o.local || o.n} (${o.la}, ${o.lo})` : '. 끝나는 곳: ' + (base.departure?.n || '')}`; }).join('\n')}
현지 통화: ${base.currency?.code || ''}, 도착: ${base.arrival?.n || ''}

[출력 형식]
{"days":[{"date":"YYYY-MM-DD","stops":[장소...],"back":{"via":"마지막 장소에서 숙소나 끝나는 곳까지 수단","tmin":분,"line":"노선"}}]}
${FMT}

${RULE}
- 오늘은 ${TODAY()}이다. 큰 틀의 다른 날에 있는 곳은 넣지 않는다.${used.length ? ` 이미 다른 날에 넣은 곳도 넣지 않는다: ${used.join(', ')}.` : ''} 같은 식당을 두 번 넣지 않는다.
- 핵심 장소가 그날 닫으면 빼고 가까운 다른 곳으로 바꾼다.`;
/* only: 이 날짜들만 보낸다 */
const editPrompt = (T, q, only) => {
  const v = simOf(T), C = (s, r) => ({ id: s.id, n: s.n, kind: s.k, la: s.la, lo: s.lo, from: hm(r.st), to: hm(r.en), min: s.d, ...(s.at ? { at: hm(s.at) } : {}), ...(s.open != null ? { open: hm(s.open), close: hm(s.close ?? 1440) } : {}), ...(s.off?.length ? { off: s.off } : {}), ...(s.must ? { must: true } : {}), ...(s.st ? { booking: s.st } : {}) });
  return `아래는 지금 여행 일정이야. 요청에 맞게 고칠 내용을 만들어 줘.

[요청]
${q}

[지금 일정]
${JSON.stringify({ title: T.title, people: T.people.length, budget1: T.budget || undefined, currency: T.cur, days: v.days.map((d, i) => ({ date: d.date, dow: WK[d.dow], title: d.t, start: hm(d.start), end: hm(d.end), from: d.from.n, to: d.to.n, stops: v.sims[i].rows.map(r => C(r.s, r)) })).filter((_, i) => !only || only.has(i)), stays: T.stays.map(s => ({ id: s.id, area: s.area, nights: s.nights, chosen: hotel(s).n })), wish: T.wish.map(w => ({ id: w.id, n: w.n, la: w.la, lo: w.lo })) })}

[출력 형식]
{
 "reply":"무엇을 왜 바꿨는지 두세 문장",
 "days":[{"date":"바꾸는 날만","title":"","start":"HH:MM","end":"HH:MM","stops":[그날의 모든 장소를 순서대로]}],
 "stays":[{"id":"바꿀 숙소 구간 id","options":[새 숙소 후보]}],
 "wish":[새 후보 장소],"shop":[{"n":"","where":"","cost":0,"note":""}]
}
- 오늘은 ${TODAY()}이다.
- 바꾸지 않는 날과 항목은 적지 않는다.
- 이미 있는 장소는 {"id":"기존 id"}만 적으면 그대로 유지된다. 값을 바꿀 때만 그 값을 함께 적는다. 새 장소는 id 없이 아래 형식으로 모두 적는다.
- 빼 달라고 하지 않은 "must":true 장소는 남긴다.
- 숙소 후보: {"n":"","local":"","la":0,"lo":0,"cost":1박 일행 전체,"note":""}
${FMT}

${RULE}`;
};

/* ---------- 답을 검사해서 앱의 형태로 바꾸기 ---------- */
const Fit = (() => {
  const str = (v, n = 300) => typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, n) : '', num = (v, a, b, d = 0) => { v = typeof v === 'string' ? parseFloat(v.replace(/[^\d.\-]/g, '')) : v; return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; }, arr = v => Array.isArray(v) ? v.filter(x => x != null) : [], obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const pos = o => { const la = num(o.la ?? o.lat ?? o.latitude, -90, 90, NaN), lo = num(o.lo ?? o.lng ?? o.lon ?? o.longitude, -180, 180, NaN); return Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 85 && (la || lo) ? { la: +la.toFixed(5), lo: +lo.toFixed(5) } : null; };
  const KI = ['food', 'sight', 'culture', 'act', 'shop', 'move'], VIA = ['walk', 'car', 'taxi', 'transit', 'train', 'bus', 'ferry', 'flight'], ST = ['예약필요', '예약권장', '확인필요', '예약완료'];
  const stop = (o, skip, base) => {
    o = obj(o); if (o.kind === 'stay' || o.slot) { const at = mins(o.at), x = str(o.n, 80) + ' ' + str(o.note); o.which ||= /체크 ?아웃|퇴실|찾/.test(x) ? 'out' : /체크 ?인|맡기/.test(x) ? 'in' : ''; return { id: base?.id || uid('s'), slot: 1, k: 'stay', d: num(o.min, 5, 720, 30), ...(at ? { at } : {}), ...(o.which === 'out' || o.which === 'in' ? { w: o.which } : {}), ...(VIA.includes(o.via) ? { via: o.via } : {}), ...(num(o.tmin, 0, 2000) ? { tm: Math.round(num(o.tmin, 0, 2000)) } : {}), ...(o.line ? { line: str(o.line, 200) } : {}), note: str(o.note) || str(o.n, 80) }; }
    const p = pos(o) || base && { la: base.la, lo: base.lo }, n = str(o.n || o.name, 80) || base?.n; if (!n) return null; if (!p) { skip.push(`위치가 없어 뺐습니다: ${n}`); return null; }
    const s = { ...(base || { id: uid('s'), ja: '', note: '', cost: 0 }), n, ...p }; if (base && (base.la !== p.la || base.lo !== p.lo)) delete s.ok; if (o.local !== undefined) s.ja = str(o.local, 80); if (o.kind !== undefined || !s.k) s.k = KI.includes(o.kind) ? o.kind : 'sight'; if (o.min !== undefined || s.d == null) s.d = Math.round(num(o.min, s.k === 'move' ? 0 : 5, 900, s.k === 'move' ? 5 : 60));
    ['at', 'open', 'close'].forEach(k => { if (o[k] === undefined) return; const t = mins(o[k]); t == null ? delete s[k] : s[k] = t; }); if (s.open != null && s.close != null) { if (s.close <= s.open) s.close += 1440; if (s.close - s.open >= 1430) { delete s.open; delete s.close; s.all = 1; } } if (s.close === 0) delete s.close;
    if (o.off !== undefined) s.off = offs(o.off); if (o.cost !== undefined) s.cost = num(o.cost, 0, 1e10); if (o.booking !== undefined) s.st = ST.includes(o.booking) ? o.booking : ''; if (o.menu !== undefined) s.menu = str(o.menu, 120); if (o.note !== undefined) s.note = str(o.note); if (o.must) s.must = 1;
    if (o.via !== undefined) VIA.includes(o.via) ? s.via = o.via : delete s.via; if (o.tmin !== undefined) { const t = Math.round(num(o.tmin, 0, 2000)); t ? s.tm = t : delete s.tm; } if (o.line !== undefined) s.line = str(o.line, 200); if (o.url !== undefined) s.url = Trav.url(o.url); if (o.out !== undefined) o.out ? s.out = 1 : delete s.out; if (o.alts !== undefined) s.alts = arr(o.alts).slice(0, 4).map(x => alt(x)).filter(Boolean); return s;
  };
  const offs = v => arr(v).map(x => typeof x === 'string' && WK.includes(x[0]) ? WK.indexOf(x[0]) : +x).filter(x => x >= 0 && x < 7);
  const alt = o => { o = obj(o); const p = pos(o), n = str(o.n, 80); if (!p || !n) return null; const a = mins(o.open); let b = mins(o.close); if (a != null && b != null && b <= a) b += 1440; return { id: /^[\w-]{3,40}$/.test(o.id || '') ? o.id : uid('s'), n, ja: str(o.local ?? o.ja, 80), ...p, cost: num(o.cost, 0, 1e10), note: str(o.note), url: Trav.url(o.url), ...(a != null ? { open: a, close: b ?? 1440 } : {}), ...(arr(o.off).length ? { off: offs(o.off) } : {}) }; };
  const opt = (o, skip) => { o = obj(o); const p = pos(o), n = str(o.n || o.name, 80); if (!n) return null; if (!p) { skip.push(`위치가 없어 뺐습니다: ${n}`); return null; } return { id: uid('h'), n, ja: str(o.local, 80), ...p, cost: num(o.cost, 0, 1e10), note: str(o.note), url: Trav.url(o.url) }; };
  const item = (o, k) => { o = typeof o === 'string' ? { n: o } : obj(o); const n = str(o.n || o.name, 120); return n ? { id: uid(k), n, note: str(o.note), done: 0 } : null; };
  /* 앞 장소를 적어 두어, 순서가 바뀌면 AI가 준 이동시간 대신 거리로 다시 어림한다 */
  const tie = (T, only) => { const v = viewOf(T); T.plan.forEach((p, i) => { if (only && !only.has(i)) return; let prev = v.days[i].from.id; p.forEach(s => { if (s.tm || s.line) s.pv = prev; prev = s.id; }); const b = T.days[i].ret; if (b) b.pv = prev; }); };
  const ret = o => { o = obj(o); return VIA.includes(o.via) ? { via: o.via, tm: Math.round(num(o.tmin, 0, 2000)), ...(o.line ? { line: str(o.line, 200) } : {}) } : undefined; };
  /* 렌터카를 빌린 뒤 돌려줄 때까지, 이동 수단을 빠뜨린 구간은 차로 본다 */
  const drive = plan => { let on = false; plan.forEach(p => p.forEach(s => { const t = s.slot ? '' : s.n, get = /렌[터트]카/.test(t) && /인수|빌리|픽업|수령/.test(t), end = /렌[터트]카/.test(t) && /반납/.test(t); if (on && !s.slot && !s.via && !get) s.via = 'car'; if (get) on = true; if (end) on = false; })); return plan; };
  const trip = (J, a) => {
    J = obj(J); if (!arr(J.days).length && obj(J.trip).days) J = J.trip; const warn = [], A = arr(J.days).map(obj), n = Math.round((new Date(a.b) - new Date(a.a)) / 864e5) + 1; if (!A.length) return '답에 날짜별 일정이 없습니다. 다시 만들어 달라고 해 주세요.';
    const days = [], plan = []; for (let i = 0; i < n; i++) { const date = new Date(Date.parse(a.a) + i * 864e5).toISOString().slice(0, 10), d = A.find(x => str(x.date).slice(0, 10) === date) || (A.some(x => /^\d{4}-/.test(str(x.date))) ? null : A[i]); if (!d) warn.push(`${+date.slice(5, 7)}/${+date.slice(8)} 일정이 답에 없어 비워 두었습니다.`); const o = obj(d), st = mins(o.start) ?? 540; let en = mins(o.end) ?? 1290; if (en <= st) en += 1440; days.push({ date, dow: new Date(date + 'T00:00Z').getUTCDay(), t: str(o.title, 60) || `${i + 1}일차`, area: str(o.area, 24), start: st, end: en, ...(!i && n > 1 && o.air === true ? { air: 1 } : {}), ...(mins(o.dark) ? { dark: mins(o.dark) } : {}), ...(ret(o.back) ? { ret: ret(o.back) } : {}) }); plan.push(days[i].air ? [] : arr(o.stops).map(s => stop(s, warn)).filter(Boolean)); if (days[i].air) Object.assign(days[i], { start: 1380, end: 1380, ret: undefined, area: '기내 1박' }); }
    if (J.mode === 'transit') drive(plan); const all = plan.flat().filter(s => !s.slot); if (!all.length) return '답에 위치가 있는 장소가 없습니다. 다시 만들어 달라고 해 주세요.';
    const end = (o, id, f) => { o = obj(o); const p = pos(o); return p ? { id, n: str(o.n, 60) || '출발지', ...p } : { id, n: f.n, la: f.la, lo: f.lo }; };
    let stays = arr(J.stays).map(s => { s = obj(s); const opts = arr(s.options).map(o => opt(o, warn)).filter(Boolean); return opts.length ? { id: uid('n'), area: str(s.area, 40), nights: Math.round(num(s.nights, 1, 60, 1)), sel: opts[0].id, opts } : null; }).filter(Boolean);
    let left = n - 1 - (days[0].air ? 1 : 0); stays = stays.filter(s => { if (left <= 0) return false; s.nights = Math.min(s.nights, left); left -= s.nights; return true; }); if (left > 0) { if (stays.length) { stays.at(-1).nights += left; warn.push(`숙소 박 수가 모자라 마지막 숙소를 ${left}박 늘렸습니다.`); } else if (n > 1) warn.push('숙소 정보가 답에 없습니다. AI로 고치기에서 숙소를 추천해 달라고 해 보세요.'); }
    const cur = obj(J.currency), code = /^[A-Z]{3}$/.test(str(cur.code).toUpperCase()) ? str(cur.code).toUpperCase() : 'KRW', T = { v: 1, id: uid('t'), title: str(J.title, 40) || str(a.where, 40) + ' 여행', sum: str(J.summary, 400), people: a.names?.length ? a.names : Array.from({ length: Math.min(20, Math.max(1, +a.n || 1)) }, (_, i) => '일행 ' + (i + 1)), budget: num(a.budget, 0, 1e9), cur: { code, krw: code === 'KRW' ? 1 : num(cur.krw, 1e-4, 1e5, 1) }, mode: J.mode === 'transit' ? 'transit' : 'car', arr: end(J.arrival, 'arr', all[0]), dep: end(J.departure || J.arrival, 'dep', all.at(-1)), days, plan, stays,
      costs: arr(J.costs).map(o => { const x = item(o, 'c'); return x && { ...x, cat: CAT.includes(o.cat) ? o.cat : '기타', cost: num(o.cost, 0, 1e10) }; }).filter(Boolean), book: arr(J.book).map(o => { const x = item(o, 'b'); return x && { ...x, when: str(o.when, 40), due: late(str(o.due, 60)) }; }).filter(Boolean), shop: arr(J.shop).map(o => shopItem(o)).filter(Boolean), wish: arr(J.wish).map(o => { const s = stop(o, []); return s && !s.slot ? { ...s, area: str(obj(o).area, 40) } : null; }).filter(Boolean), pack: arr(J.pack).map(o => item(o, 'p')).filter(Boolean), tips: arr(J.tips).map(t => str(t)).filter(Boolean), exp: [], rev: [], roads: {}, req: a };
    if (code !== 'KRW' && T.cur.krw === 1) warn.push('환율이 답에 없습니다. 지출·정산에서 환율을 고쳐 주세요.'); tie(T); const m = simOf(T).sims.filter(s => !s.ok).length; if (m) warn.push(`시간이 빠듯한 날이 ${m}일 있습니다. 붉은 글씨를 확인하거나 순서 최적화를 눌러 보세요.`); if (warn.length) T.warn = warn.slice(0, 12); return T;
  };
  /* 이미 지난 기한은 그대로 두지 않는다 */
  const late = t => { const m = t.match(/\d{4}-\d\d-\d\d/); return m && m[0] < TODAY() ? '지금 바로' : t; };
  const shopItem = o => { const x = item(o, 'g'); return x && { ...x, where: str(obj(o).where, 100), cost: num(obj(o).cost, 0, 1e10) }; };
  /* 고칠 내용을 지금 일정에 얹는다. 원본은 건드리지 않는다 */
  const patch = (T0, J, now = Date.now()) => {
    const T = clone(T0), skip = [], old = new Map([...T.wish, ...T.plan.flat()].map(s => [s.id, s])), used = new Set(), hit = new Set(); J = obj(J);
    const given = arr(J.days).map(obj).map(d => [T.days.findIndex(x => x.date === str(d.date).slice(0, 10)), d]).filter(([i, d]) => i >= 0 && Array.isArray(d.stops)); given.forEach(([i]) => hit.add(i)); T.plan.forEach((p, i) => { if (!hit.has(i)) p.forEach(s => used.add(s.id)); });
    given.forEach(([i, d]) => { const L = []; d.stops.map(obj).forEach(o => { const b = old.get(o.id); if (b && used.has(b.id)) return; if (o.id && !b && !o.n && !o.name) { skip.push('AI가 없는 장소를 가리켜 뺐습니다'); return; } let s; if (b?.slot) s = { ...b, d: num(o.min, 5, 720, b.d) }; else { s = stop(o, skip, b); if (s && b) delete s.area; if (s && !b) s.nt = now; } if (s) { used.add(s.id); L.push(s); } }); T.plan[i] = L; if (d.title) T.days[i].t = str(d.title, 60); const a = mins(d.start), b = mins(d.end); if (a != null) T.days[i].start = a; if (b != null) T.days[i].end = b; if (T.days[i].end <= T.days[i].start) T.days[i].end += 1440; if (ret(d.back)) T.days[i].ret = ret(d.back); });
    arr(J.stays).map(obj).forEach(s => { const t = by(T.stays, s.id), o = arr(s.options).map(x => opt(x, skip)).filter(Boolean); if (t && o.length) { t.opts = [...o, ...t.opts.filter(x => !o.some(y => y.n === x.n))]; t.sel = o[0].id; } });
    arr(J.wish).forEach(o => { const s = stop(o, skip); if (s && !s.slot && !T.wish.some(w => w.n === s.n)) T.wish.push({ ...s, area: str(obj(o).area, 40) }); }); arr(J.shop).forEach(o => { const s = shopItem(o); if (s && !T.shop.some(w => w.n === s.n)) T.shop.push(s); });
    const has = new Set(T.plan.flat().map(s => s.id)); T0.plan.flat().filter(s => s.must && !has.has(s.id)).forEach(s => skip.push(`꼭 가고 싶다고 한 곳이 빠집니다: ${s.n}`)); tie(T, hit); return { T, skip, ch: changes(T0, T), reply: str(J.reply, 1000) };
  };
  /* 파일에서 불러온 여행도 같은 검사를 거친다 */
  const load = T => { T = obj(T); if (!T.id || !Array.isArray(T.days) || !Array.isArray(T.plan) || T.days.length !== T.plan.length || !T.days.length || !pos(obj(T.arr)) || !pos(obj(T.dep))) return null; T = clone(T); T.id = str(T.id, 40).replace(/[^\w-]/g, '') || uid('t'); ['stays', 'costs', 'book', 'shop', 'wish', 'pack', 'tips', 'exp', 'rev', 'people'].forEach(k => T[k] = arr(T[k])); if (T.days.some(d => !/^\d{4}-\d\d-\d\d$/.test(d.date)) || T.stays.some(s => !arr(s.opts).length) || !T.people.length || !(obj(T.cur).krw > 0)) return null; if (T.plan.flat().some(s => !s.slot && !pos(s))) return null; [...T.plan.flat(), ...T.wish].forEach(s => { if (s.url) s.url = Trav.url(s.url); if (s.alts) s.alts = arr(s.alts).map(x => ({ ...alt({ ...x, open: undefined, close: undefined }), ...(Number.isFinite(x?.open) ? { open: x.open, close: +x.close || 1440 } : {}) })).filter(x => x.id); }); T.stays.forEach(s => s.opts.forEach(o => { if (o.url) o.url = Trav.url(o.url); })); Trav.T(T, T.days[0].date, T.days.at(-1).date); T.roads = obj(T.roads); T.land = arr(T.land); T.cur.krw = +T.cur.krw; T.budget = num(T.budget, 0, 1e9); T.stays.forEach(s => s.nights = Math.round(num(s.nights, 1, 60, 1))); T.days.forEach(d => { d.start = num(d.start, 0, 2880, 540); d.end = num(d.end, 0, 4320, 1290); d.dow = new Date(d.date + 'T00:00Z').getUTCDay(); }); return T; };
  return { trip, patch, load, pos };
})();
act.ask = () => { const q = $('ask').value.trim(); asked = q; if (!q) return toast('바꾸고 싶은 것을 적어 주세요.'); if (!AI.ready()) return aiForm(act.ask0); act.ask0(); };
act.ask0 = () => { const q = asked; consult(editPrompt(D, q), 'AI에게 시키기', o => { const r = Fit.patch(D, o); if (!r.ch.days.length && !r.ch.etc.length) return 'AI의 답에 바뀐 내용이 없습니다. 더 자세히 적어 다시 해 보세요.' + (r.reply ? ` (${r.reply.slice(0, 120)})` : ''); prop = { ...r, raw: o, q }; propFor = D.id; page = 'ai'; setTimeout(() => { paint(); $('air').scrollIntoView({ block: 'center' }); }); }, { search: /자동 검수/.test(q) }); };
