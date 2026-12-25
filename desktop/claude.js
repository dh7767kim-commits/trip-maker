/* PC에 설치된 Claude Code를 찾아 부른다. 로그인 정보는 읽지 않고, Claude Code가 스스로 처리하게 둔다 */
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const WIN = process.platform === 'win32';
/* API 키가 환경 변수에 있으면 구독 대신 크레딧을 쓰게 되므로 넘기지 않는다 */
const env = () => { const e = { ...process.env, CLAUDE_CODE_MAX_OUTPUT_TOKENS: '64000' }; ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ELECTRON_RUN_AS_NODE', 'NODE_OPTIONS'].forEach(k => delete e[k]); /* PowerShell 7에서 물려받은 경로가 있으면 윈도우 기본 PowerShell의 설치 프로그램이 멈춘다 */ if (WIN) Object.keys(e).filter(k => /^psmodulepath$/i.test(k)).forEach(k => delete e[k]); return e; };
const find = () => {
  const h = os.homedir(), P = (process.env.PATH || process.env.Path || '').split(path.delimiter).filter(Boolean), npm = path.join(process.env.APPDATA || path.join(h, 'AppData', 'Roaming'), 'npm'), L = WIN
    ? [path.join(h, '.local', 'bin', 'claude.exe'), ...P.map(d => path.join(d, 'claude.exe')), path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Links', 'claude.exe'), ...[npm, ...P].map(d => path.join(d, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'))]
    : [path.join(h, '.local', 'bin', 'claude'), ...P.map(d => path.join(d, 'claude')), '/opt/homebrew/bin/claude', '/usr/local/bin/claude'];
  return L.find(f => path.isAbsolute(f) && fs.existsSync(f) && fs.statSync(f).isFile()) || null;
};
const run = (exe, args, ms = 30000) => new Promise(r => cp.execFile(exe, args, { env: env(), timeout: ms, windowsHide: true, encoding: 'utf8' }, (e, out, er) => r({ ok: !e, out: out || '', err: er || '' })));
const status = async () => {
  const exe = find(); if (!exe) return { found: false }; const [v, s] = await Promise.all([run(exe, ['--version']), run(exe, ['auth', 'status', '--json'])]); let j = {}; try { j = JSON.parse(s.out.slice(s.out.indexOf('{'))); } catch { }
  return { found: true, version: (v.out.match(/\d+\.\d+\.\d+/) || [''])[0], login: !!j.loggedIn, plan: String(j.subscriptionType || ''), console: /console|api.?key/i.test(j.authMethod || '') };
};
const MODELS = ['sonnet', 'opus', 'haiku'], kids = new Map();
/* 웹 검색 말고는 어떤 도구도 주지 않는다. 질문은 명령줄이 아니라 표준 입력으로 넘긴다 */
const args = o => ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--no-session-persistence', '--strict-mcp-config', '--disable-slash-commands', '--setting-sources', 'local', '--permission-mode', 'dontAsk', '--effort', 'medium', '--model', MODELS.includes(o.model) ? o.model : 'sonnet', '--system-prompt', 'You are a careful travel planner. Follow the output format in the user message exactly and reply only with what it asks for.', ...(o.search ? ['--tools', 'WebSearch', '--allowedTools', 'WebSearch'] : ['--tools', ''])];
const ask = (id, prompt, o, dir, on) => new Promise(done => {
  const exe = find(); if (!exe) return done({ error: 'none' }); fs.mkdirSync(dir, { recursive: true });
  const c = cp.spawn(exe, args(o), { cwd: dir, env: env(), windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }); kids.set(id, c); let buf = '', er = '', text = '', res = null; c.stdout.setEncoding('utf8'); c.stderr.setEncoding('utf8');
  c.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); let m; try { m = JSON.parse(l); } catch { continue; } const e = m.event;
    if (m.type === 'stream_event' && e?.type === 'content_block_delta' && e.delta?.type === 'text_delta') { text += e.delta.text; on({ text: e.delta.text }); } else if (m.type === 'stream_event' && e?.type === 'content_block_start' && /tool_use/.test(e.content_block?.type)) on({ note: '웹에서 확인하는 중' }); else if (m.type === 'result') res = m; } });
  c.stderr.on('data', d => er = (er + d).slice(-2000)); c.stdin.on('error', () => { }); c.on('error', e => { kids.delete(id); done({ error: 'fail', message: e.message }); });
  c.on('close', () => { if (!kids.delete(id)) return done({ error: 'stopped' }); if (res && !res.is_error) return done({ text: text || String(res.result || ''), cut: res.subtype !== 'success' }); const m = String(res?.result || res?.errors?.[0] || er || '').trim().slice(0, 300); done({ error: /log ?in|authenticat|credential|401/i.test(m) ? 'login' : /limit/i.test(m) ? 'limit' : 'fail', message: m }); }); c.stdin.end(prompt, 'utf8');
});
const stop = id => { const c = kids.get(id); if (c) { kids.delete(id); c.kill(); } }, stopAll = () => [...kids.keys()].forEach(stop);
/* 설치와 로그인은 사용자가 볼 수 있는 창에서 한다 */
const con = line => { cp.spawn('cmd.exe', ['/d', '/s', '/c', `"start "Claude Code" ${line}"`], { env: env(), windowsVerbatimArguments: true, windowsHide: true, detached: true, stdio: 'ignore' }).unref(); return true; };
const login = () => { const exe = find(); return !!exe && WIN && !/["%&^|<>]/.test(exe) && con(`"${exe}" auth login --claudeai`); };
const install = () => WIN && con('powershell.exe -NoProfile -ExecutionPolicy Bypass -NoExit -Command "irm https://claude.ai/install.ps1 | iex"');
module.exports = { find, status, ask, args, stop, stopAll, login, install };
