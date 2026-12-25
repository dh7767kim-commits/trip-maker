/* PC에 설치된 ChatGPT(Codex CLI)와 Gemini(Antigravity CLI)를 부른다. 회사가 내놓은 프로그램을 고치지 않고 그대로 실행하며,
   로그인 정보는 읽지도 옮기지도 않는다. 웹 검색 말고 명령 실행과 파일 쓰기는 막는다 */
const fs = require('fs'), path = require('path'), os = require('os'), C = require('./claude'), { WIN, run, con, spawn, first } = C;
const LA = () => process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), NOTE = 'Answer the travel planning request below. Do not run commands, read local files or write files. Reply only with what it asks for.\n\n', ps = u => WIN && con(`powershell.exe -NoProfile -ExecutionPolicy Bypass -NoExit -Command "irm ${u} | iex"`), safe = e => !!e && WIN && !/["%&^|<>]/.test(e);
const kind = m => /unexpected argument|unknown (option|flag|feature)|not defined|unrecognized/i.test(m) ? 'old' : /limit|quota|exhausted|\b429\b/i.test(m) ? 'limit' : /log ?in|logged in|sign(ed)?[ -]?in|authenticat|credential|\b401\b/i.test(m) ? 'login' : 'fail';
const ver = async exe => ((await run(exe, ['--version'])).out.match(/\d+\.\d+\.\d+/) || [''])[0];

const gpt = (() => {
  const find = () => { const h = os.homedir(), npm = path.join(process.env.APPDATA || path.join(h, 'AppData', 'Roaming'), 'npm'), T = 'x86_64-pc-windows-msvc'; return first(WIN ? 'codex.exe' : 'codex', WIN ? [path.join(LA(), 'Programs', 'OpenAI', 'Codex', 'bin', 'codex.exe')] : [path.join(h, '.local', 'bin', 'codex')], WIN ? ['bin', 'codex'].flatMap(d => [path.join(npm, 'node_modules', '@openai', 'codex', 'node_modules', '@openai', 'codex-win32-x64', 'vendor', T, d, 'codex.exe'), path.join(npm, 'node_modules', '@openai', 'codex-win32-x64', 'vendor', T, d, 'codex.exe')]) : ['/opt/homebrew/bin/codex', '/usr/local/bin/codex']); };
  const who = async exe => { const s = await run(exe, ['login', 'status']), t = s.out + s.err; return { login: s.ok, console: s.ok && /api.?key|access token/i.test(t) }; };
  /* 쓰지 않을 도구. 버전마다 이름이 달라 있는 것만 끈다. 모르는 이름을 끄면 실행이 멈춘다 */
  const OFF = ['shell_tool', 'unified_exec', 'apps', 'plugins', 'hooks', 'browser_use', 'computer_use', 'image_generation', 'multi_agent', 'view_image', 'goals', 'sleep_tool', 'tool_suggest']; let has = null;
  const args = (o, on) => ['exec', '--json', '--ephemeral', '--skip-git-repo-check', '--ignore-user-config', '--ignore-rules', '-s', 'read-only', '--web-search', o.search ? 'live' : 'disabled', '-c', 'approval_policy="never"', ...OFF.filter(f => on.includes(f)).flatMap(f => ['--disable', f]), '-'];
  const ask = async (id, prompt, o, dir, on) => {
    const exe = find(); if (!exe) return { error: 'none' }; const w = await who(exe); if (!w.login) return { error: 'login' }; if (w.console) return { error: 'key' };
    has ||= (await run(exe, ['features', 'list'])).out.split('\n').filter(l => /\btrue\s*$/.test(l)).map(l => l.trim().split(/\s+/)[0]); let text = '', bad = '', end = false;
    return spawn(id, exe, args(o, has), dir, NOTE + prompt, m => { const i = m.item; if (i?.type === 'agent_message' && m.type === 'item.completed') { text = String(i.text || ''); on({ text }); } else if (/search/.test(i?.type || '')) on({ note: '웹에서 확인하는 중' }); else if (m.type === 'turn.completed') end = true; else if (m.type === 'turn.failed') bad = m.error?.message || '실패'; else if (m.type === 'error') bad ||= m.message || ''; }, er => { if (end && text) return { text, cut: false }; const m = String(bad || er).trim().slice(0, 300); return { error: kind(m), message: m }; });
  };
  return { find, args, ask, status: async () => { const exe = find(); if (!exe) return { found: false }; const [v, w] = await Promise.all([ver(exe), who(exe)]); return { found: true, version: v, plan: '', ...w }; }, login: () => { const e = find(); return safe(e) && con(`"${e}" login`); }, install: () => ps('https://chatgpt.com/codex/install.ps1') };
})();

const gemini = (() => {
  const find = () => first(WIN ? 'agy.exe' : 'agy', WIN ? [path.join(LA(), 'agy', 'bin', 'agy.exe')] : [path.join(os.homedir(), '.local', 'bin', 'agy')], ['/opt/homebrew/bin/agy', '/usr/local/bin/agy']);
  const rules = o => ({ permissions: { allow: o.search ? ['read_url(*)'] : [], deny: ['command(*)', 'write_file(*)', 'execute_url(*)', 'mcp(*)', ...(o.search ? [] : ['read_url(*)'])] } });
  const args = f => ['--input-format', 'stream-json', '--output-format', 'stream-json', '--disable-slash-commands', '--no-server', '--print-timeout', '20m', '--settings', f];
  const ask = async (id, prompt, o, dir, on) => {
    const exe = find(); if (!exe) return { error: 'none' }; if (!(await run(exe, ['login', '--status'])).ok) return { error: 'login' }; fs.mkdirSync(dir, { recursive: true }); const f = path.join(dir, o.search ? 'agy-search.json' : 'agy.json'); fs.writeFileSync(f, JSON.stringify(rules(o))); let res = null;
    return spawn(id, exe, args(f), dir, JSON.stringify({ event: 'user', message: { content: NOTE + prompt } }) + '\n', m => { if (m.event === 'result') res = m.result || {}; else if (/search_web|read_url|web_search/.test(JSON.stringify(m))) on({ note: '웹에서 확인하는 중' }); }, er => { if (res && !res.error && res.response) { on({ text: String(res.response) }); return { text: String(res.response), cut: !/^success$/i.test(res.status || 'success') }; } const m = String(res?.error?.message || res?.error || er).trim().slice(0, 300); return { error: kind(m), message: m }; });
  };
  return { find, args, rules, ask, status: async () => { const exe = find(); if (!exe) return { found: false }; const [v, s] = await Promise.all([ver(exe), run(exe, ['login', '--status'])]); return { found: true, version: v, plan: '', login: s.ok, console: false }; }, login: () => { const e = find(); return safe(e) && con(`"${e}" login`); }, install: () => ps('https://antigravity.google/cli/install.ps1') };
})();
module.exports = { claude: C, gpt, gemini, kind };
