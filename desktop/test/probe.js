/* 윈도우에서 Codex CLI와 Antigravity CLI의 공식 설치, 위치, 옵션을 본다 */
const cp = require('child_process'); const e = { ...process.env }; Object.keys(e).filter(k => /^psmodulepath$/i.test(k)).forEach(k => delete e[k]);
const ps = (c, t = 240000) => { const r = cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', c], { env: e, encoding: 'utf8', timeout: t, input: '' }); return (r.stdout + '\n[err] ' + r.stderr + '\n[exit] ' + r.status).slice(0, 14000); };
const P = "$env:Path = [Environment]::GetEnvironmentVariable('Path','User') + ';' + $env:Path; ";
console.log(ps('irm https://chatgpt.com/codex/install.ps1 | iex')); console.log(ps(P + '(Get-Command codex -All).Source; codex --version; codex login status'));
console.log(ps('irm https://antigravity.google/cli/install.ps1 | iex')); for (const c of ['(Get-Command agy -All).Source; agy --version', 'agy --help', 'agy login --help', 'agy login --status', "'hi' | agy -p --output-format stream-json", 'Get-ChildItem -Recurse -Depth 2 $env:USERPROFILE/.gemini | % FullName']) console.log('=== ' + c + '\n' + ps(P + c, 60000));
