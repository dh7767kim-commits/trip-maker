/* 윈도우 설치판. docs/의 웹앱을 창으로 띄우고, 화면에는 정해진 기능만 내준다 */
const { app, BrowserWindow, ipcMain, protocol, net, shell, session, Menu, dialog } = require('electron'), path = require('path'), { pathToFileURL } = require('url'), AI = require('./cli'), C = AI.claude, pick = p => AI[['claude', 'gpt', 'gemini'].includes(p) ? p : 'claude'];
const WEB = app.isPackaged ? path.join(process.resourcesPath, 'web') : path.join(__dirname, '..', 'docs'), ORG = 'app://trip-maker', HOMEPAGE = 'https://github.com/dh7767kim-commits/trip-maker/releases/latest'; let win = null, held = '';
/* 여행 사이트에서 trip-maker://book?d=... 로 예약을 넘긴다. 여기서는 모양만 보고, 내용은 화면이 거른 뒤 사용자에게 묻는다 */
const linkOf = a => { const u = (a || []).find(x => /^trip-maker:\/\/book\/?\?d=[\w-]{8,8000}$/.test(x)); return u ? u.split('?d=')[1] : ''; };
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
const out = u => { try { if (new URL(u).protocol === 'https:') shell.openExternal(u); } catch { } };
if (!app.requestSingleInstanceLock()) app.quit(); else {
  held = linkOf(process.argv); if (app.isPackaged) app.setAsDefaultProtocolClient('trip-maker');
  app.on('second-instance', (_, a) => { const d = linkOf(a); if (win) { if (d) win.webContents.send('link', d); if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('web-contents-created', (_, w) => { w.setWindowOpenHandler(({ url }) => { out(url); return { action: 'deny' }; }); const no = (e, u) => { /* 장소 카드 안의 구글 지도는 스스로 주소를 옮긴다. 갈 수 있는 곳은 CSP가 정한다 */ if (e.isMainFrame === false) return; if (!u.startsWith(ORG + '/')) { e.preventDefault(); out(u); } }; w.on('will-navigate', no); w.on('will-redirect', no); w.on('will-attach-webview', e => e.preventDefault()); });
  app.whenReady().then(() => {
    session.defaultSession.protocol.handle('app', r => { const u = new URL(r.url), f = path.normalize(path.join(WEB, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname))); return u.host === 'trip-maker' && f.startsWith(WEB + path.sep) ? net.fetch(pathToFileURL(f).toString()) : new Response('', { status: 404 }); });
    session.defaultSession.setPermissionRequestHandler((_, p, ok) => ok(p === 'clipboard-sanitized-write' || p === 'clipboard-read'));
    const on = (n, f) => ipcMain.handle(n, (e, ...a) => { if (e.senderFrame?.origin !== ORG && !e.senderFrame?.url.startsWith(ORG + '/')) throw Error('origin'); return f(e, ...a); }), dir = path.join(app.getPath('userData'), 'claude-work');
    ['status', 'login', 'install'].forEach(n => on(n, (_, p) => pick(p)[n]())); on('link', () => { const d = held; held = ''; return d; }); on('version', () => app.getVersion()); on('update', () => U.st === 'ready' ? (up().quitAndInstall(), true) : false); on('updstate', () => U); on('check', () => { check(); }); on('book', (e, t) => typeof t?.id === 'string' && typeof t.text === 'string' && t.text.length < 2e4 && C.book(t.text, path.join(app.getPath('userData'), 'booking'), o => { if (!e.sender.isDestroyed()) e.sender.send('booked', o); })); on('booksay', (_, t) => C.bookSay(t)); on('bookans', (_, id, ok) => C.bookAns(String(id), ok)); on('bookend', () => { C.bookEnd(); }); on('stop', (_, id) => C.stop(String(id)));
    on('ask', (e, id, prompt, o) => typeof prompt === 'string' && prompt.length < 1e6 ? pick(o?.p).ask(String(id), prompt, { model: o?.model, search: !!o?.search }, dir, m => { if (!e.sender.isDestroyed()) e.sender.send('ask:' + id, m); }) : { error: 'fail' });
    const V = (label, role, accelerator) => ({ label, role, accelerator }); Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: '편집', submenu: [V('실행 취소', 'undo'), V('잘라내기', 'cut'), V('복사', 'copy'), V('붙여넣기', 'paste'), V('모두 선택', 'selectAll')] }, { label: '보기', submenu: [V('새로고침', 'reload'), V('크게', 'zoomIn', 'CmdOrCtrl+='), V('작게', 'zoomOut'), V('원래 크기', 'resetZoom'), V('전체 화면', 'togglefullscreen')] }, { label: '도움말', submenu: [{ label: '업데이트 확인', click: () => { check(); } }, { label: '다운로드 페이지', click: () => out(HOMEPAGE) }] }]));
    win = new BrowserWindow({ width: 1360, height: 860, minWidth: 380, minHeight: 560, autoHideMenuBar: true, show: false, icon: path.join(WEB, 'icon-512.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } });
    win.once('ready-to-show', () => win.show()); win.on('closed', () => { win = null; }); win.on('focus', () => check(6e5)); win.loadURL(ORG + '/'); check(); setInterval(() => check(), 36e5);
  });
  app.on('window-all-closed', () => app.quit()); app.on('before-quit', C.stopAll);
}
/* 새 버전은 GitHub Releases에서 받아 두고, 사용자가 누르면 바꾼다. 켤 때, 한 시간마다, 창으로 돌아올 때(10분에 한 번) 확인하고 결과를 첫 화면에 보여 준다 */
const U = { st: 'idle', v: '', pct: 0, msg: '' }; let updater = null, last = 0;
const say = o => { Object.assign(U, o); if (win && !win.isDestroyed()) win.webContents.send('upd', U); };
/* 게시한 뒤 설치 파일이 붙을 때까지 몇 분은 latest.yml이 없다. 고장이 아니므로 따로 알린다 */
const fail = e => { if (U.st === 'ready') return; const m = String(e?.message || e).split('\n')[0].slice(0, 160); say(/Cannot find latest\.yml/.test(m) ? { st: 'soon', msg: '' } : { st: 'error', msg: m }); };
const up = () => { if (!updater) { updater = require('electron-updater').autoUpdater; updater.autoDownload = true; updater.logger = null; updater.on('update-available', i => say({ st: 'load', v: i.version, pct: 0 })); updater.on('download-progress', p => { const pct = Math.floor(p.percent || 0); if (pct !== U.pct) say({ pct }); }); updater.on('update-downloaded', i => say({ st: 'ready', v: i.version })); updater.on('update-not-available', () => say({ st: 'latest', v: '' })); updater.on('error', fail); } return updater; };
const check = async (gap = 0) => { if (!app.isPackaged || ['find', 'load', 'ready'].includes(U.st) || Date.now() - last < gap) return; last = Date.now(); say({ st: 'find', msg: '' }); try { await up().checkForUpdates(); } catch (e) { fail(e); } };
