/* 윈도우에서 배포한 예전 버전을 깔고, 앱 안에서 새 버전으로 바뀌는지 본다: node test/update.js 예전설치파일 새버전 */
const { _electron } = require('playwright-core'), cp = require('child_process'), fs = require('fs'), path = require('path'), wait = ms => new Promise(r => setTimeout(r, ms));
const [, , setup, want] = process.argv, dir = path.join(process.env.LOCALAPPDATA, 'Programs', 'trip-maker'), exe = path.join(dir, 'Trip Maker.exe'), tmp = path.join(process.env.LOCALAPPDATA, 'trip-maker-updater');
const ver = () => cp.execFileSync('powershell.exe', ['-NoProfile', '-Command', `(Get-Item '${exe}').VersionInfo.ProductVersion`], { encoding: 'utf8' }).trim(), tree = d => fs.existsSync(d) ? fs.readdirSync(d, { recursive: true }).map(f => f + ':' + fs.statSync(path.join(d, f)).size) : 'none';
(async () => {
  cp.execFileSync(setup, ['/S']); for (let i = 0; i < 30 && !fs.existsSync(exe); i++) await wait(1000); await wait(3000); console.log('installed', ver(), fs.readFileSync(path.join(dir, 'resources', 'app-update.yml'), 'utf8'));
  const a = await _electron.launch({ executablePath: exe, timeout: 40000 }), p = await a.firstWindow(); await p.waitForSelector('[data-a=demo]'); const t0 = Date.now();
  for (let i = 0; i < 60 && !await p.locator('[data-a=update]').count(); i++) await wait(2000); const got = await p.locator('[data-a=update]').count(); console.log('offered', !!got, Math.round((Date.now() - t0) / 1000) + 's', tree(tmp)); if (!got) { console.log(await p.innerText('#home')); throw Error('업데이트 안내가 나오지 않음'); }
  p.click('[data-a=update]').catch(() => { }); let v = ''; for (let i = 0; i < 45; i++) { await wait(2000); try { v = ver(); } catch { } if (v.startsWith(want)) break; } console.log('now', v, tree(tmp)); if (!v.startsWith(want)) throw Error('새 버전으로 바뀌지 않음');
  await wait(8000); console.log('running', cp.execFileSync('tasklist', ['/FI', 'IMAGENAME eq Trip Maker.exe'], { encoding: 'utf8' }));
})().then(() => process.exit(0), e => { console.log('FAIL', e.message); process.exit(1); });
