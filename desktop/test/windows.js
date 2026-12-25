/* 윈도우에서 설치 버튼과 로그인 버튼이 실제 창을 여는지 본다 */
const C = require('../claude'), cp = require('child_process'), wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  console.log('before', C.find()); if (!C.find()) { if (!C.install()) throw Error('install'); for (let i = 0; i < 60 && !C.find(); i++) await wait(3000); } if (!C.find()) throw Error('Claude Code를 찾지 못함'); await wait(3000);
  const s = await C.status(); console.log('after', C.find(), s); if (!s.found || !s.version || s.login) throw Error('status'); const r = await C.ask('1', '안녕', { model: 'haiku' }, require('path').join(require('os').tmpdir(), 'tm-work'), () => { }); console.log('ask', r); if (r.error !== 'login') throw Error('로그인 안내가 나와야 함');
  if (!C.login()) throw Error('login'); await wait(6000); const t = cp.execFileSync('powershell.exe', ['-NoProfile', '-Command', "Get-CimInstance Win32_Process -Filter \"Name='claude.exe'\" | ForEach-Object CommandLine"], { encoding: 'utf8' }); console.log('login window:', t.trim()); if (!/auth login --claudeai/.test(t)) throw Error('로그인 창이 열리지 않음');
})().then(() => process.exit(0), e => { console.log('FAIL', e.message); process.exit(1); });
