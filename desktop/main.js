/* 윈도우 설치판. docs/의 웹앱을 창으로 띄우고, 화면에는 정해진 기능만 내준다 */
const { app, BrowserWindow, ipcMain, protocol, net, shell, session, Menu, dialog } = require('electron'), path = require('path'), { pathToFileURL } = require('url'), AI = require('./cli'), C = AI.claude, pick = p => AI[['claude', 'gpt', 'gemini'].includes(p) ? p : 'claude'];
const WEB = app.isPackaged ? path.join(process.resourcesPath, 'web') : path.join(__dirname, '..', 'docs'), ORG = 'app://trip-maker', HOMEPAGE = 'https://github.com/dh7767kim-commits/trip-maker/releases/latest'; let win = null, ready = '', held = '';
/* 여행 사이트에서 trip-maker://book?d=... 로 예약을 넘긴다. 여기서는 모양만 보고, 내용은 화면이 거른 뒤 사용자에게 묻는다 */
const linkOf = a => { const u = (a || []).find(x => /^trip-maker:\/\/book\/?\?d=[\w-]{8,8000}$/.test(x)); return u ? u.split('?d=')[1] : ''; };
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
const out = u => { try { if (new URL(u).protocol === 'https:') shell.openExternal(u); } catch { } };
if (!app.requestSingleInstanceLock()) app.quit(); else {
  held = linkOf(process.argv); if (app.isPackaged) app.setAsDefaultProtocolClient('trip-maker');
  app.on('second-instance', (_, a) => { const d = linkOf(a); if (win) { if (d) win.webContents.send('link', d); if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('web-contents-created', (_, w) => { w.setWindowOpenHandler(({ url }) => { out(url); return { action: 'deny' }; }); const no = (e, u) => { if (!u.startsWith(ORG + '/')) { e.preventDefault(); out(u); } }; w.on('will-navigate', no); w.on('will-redirect', no); w.on('will-attach-webview', e => e.preventDefault()); });
  app.whenReady().then(() => {
    session.defaultSession.protocol.handle('app', r => { const u = new URL(r.url), f = path.normalize(path.join(WEB, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname))); return u.host === 'trip-maker' && f.startsWith(WEB + path.sep) ? net.fetch(pathToFileURL(f).toString()) : new Response('', { status: 404 }); });
    session.defaultSession.setPermissionRequestHandler((_, p, ok) => ok(p === 'clipboard-sanitized-write' || p === 'clipboard-read'));
    const on = (n, f) => ipcMain.handle(n, (e, ...a) => { if (e.senderFrame?.origin !== ORG && !e.senderFrame?.url.startsWith(ORG + '/')) throw Error('origin'); return f(e, ...a); }), dir = path.join(app.getPath('userData'), 'claude-work');
    ['status', 'login', 'install'].forEach(n => on(n, (_, p) => pick(p)[n]())); on('link', () => { const d = held; held = ''; return d; }); on('version', () => app.getVersion()); on('update', () => ready ? (up().quitAndInstall(), true) : false); on('book', (e, t) => typeof t?.id === 'string' && typeof t.text === 'string' && t.text.length < 2e4 && C.book(t.text, path.join(app.getPath('userData'), 'booking'), o => { if (!e.sender.isDestroyed()) e.sender.send('booked', o); })); on('stop', (_, id) => C.stop(String(id)));
    on('ask', (e, id, prompt, o) => typeof prompt === 'string' && prompt.length < 1e6 ? pick(o?.p).ask(String(id), prompt, { model: o?.model, search: !!o?.search }, dir, m => { if (!e.sender.isDestroyed()) e.sender.send('ask:' + id, m); }) : { error: 'fail' });
    const V = (label, role, accelerator) => ({ label, role, accelerator }); Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: '편집', submenu: [V('실행 취소', 'undo'), V('잘라내기', 'cut'), V('복사', 'copy'), V('붙여넣기', 'paste'), V('모두 선택', 'selectAll')] }, { label: '보기', submenu: [V('새로고침', 'reload'), V('크게', 'zoomIn', 'CmdOrCtrl+='), V('작게', 'zoomOut'), V('원래 크기', 'resetZoom'), V('전체 화면', 'togglefullscreen')] }, { label: '도움말', submenu: [{ label: '업데이트 확인', click: () => check(true) }, { label: '다운로드 페이지', click: () => out(HOMEPAGE) }] }]));
    win = new BrowserWindow({ width: 1360, height: 860, minWidth: 380, minHeight: 560, autoHideMenuBar: true, show: false, icon: path.join(WEB, 'icon-512.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } });
    win.once('ready-to-show', () => win.show()); win.on('closed', () => { win = null; }); win.loadURL(ORG + '/'); check(false);
  });
  app.on('window-all-closed', () => app.quit()); app.on('before-quit', C.stopAll);
}
/* 새 버전은 GitHub Releases에서 받아 두고, 사용자가 누르면 바꾼다 */
let U = null; const up = () => { if (!U) { U = require('electron-updater').autoUpdater; U.autoDownload = true; U.logger = null; U.on('update-downloaded', i => { ready = i.version; win?.webContents.send('updated', ready); }); U.on('error', () => { }); } return U; };
const check = async loud => { if (!app.isPackaged) return; try { const r = await up().checkForUpdates(); if (loud) dialog.showMessageBox(win, { message: r?.isUpdateAvailable ? `새 버전 ${r.updateInfo.version}을 받는 중입니다. 다 받으면 알려 드립니다.` : '최신 버전입니다.' }); } catch { if (loud) dialog.showMessageBox(win, { message: '업데이트를 확인하지 못했습니다. 인터넷 연결을 확인해 주세요.' }); } };
