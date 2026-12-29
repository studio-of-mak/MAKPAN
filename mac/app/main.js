// 막판(예전 이름 하리꼬미) 맥 앱의 껍데기. 화면과 계산은 index.html과 fonts.js에 있다. 인터넷은 새 버전을 확인하고 받을 때만 쓴다.
const { app, BrowserWindow, Menu, dialog, ipcMain, shell, session, net, safeStorage } = require('electron');
const fs = require('fs/promises'), path = require('path');
// package.json의 productName은 책 자료 폴더와 키체인 항목의 이름이라 ‘Harikomi’ 그대로 둔다. 바꾸면 책이 사라진 것처럼 보인다
if (process.env.HARIKOMI_DATA) app.setPath('userData', process.env.HARIKOMI_DATA);
const REPO = 'https://github.com/studio-of-mak/harikomi', FEED = (!app.isPackaged && process.env.HARIKOMI_FEED) || 'https://raw.githubusercontent.com/studio-of-mak/harikomi/main/';
async function get(url, max) {
  const r = await net.fetch(url, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(180000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const b = Buffer.from(await r.arrayBuffer()); if (b.length > max) throw new Error('size'); return b;
}
const up = require('./update.js')({ data: app.getPath('userData'), bundled: __dirname, feed: FEED, shell: app.getVersion(), get });
const keep = require('./keep.js')({ data: app.getPath('userData'), home: process.env.HARIKOMI_BACKUP || app.getPath('documents') });
let guard = 0;
let win = null, ready = false, waiting = null, lastDir = '';

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
const tell = (what, arg) => { if (!win) create(); win.webContents.send('do', what, arg); };

async function openPath(p) {
  if (!ready) { waiting = p; if (!win && app.isReady()) create(); return; }
  try { tell('file', { name: path.basename(p), bytes: await fs.readFile(p) }); app.addRecentDocument(p); win.show(); }
  catch (e) { dialog.showErrorBox('파일을 열지 못했습니다', e.message); }
}
app.on('open-file', (e, p) => { e.preventDefault(); openPath(p); });

function create() {
  ready = false;
  win = new BrowserWindow({
    width: 1480, height: 940, minWidth: 1020, minHeight: 640, show: false, title: '막판', backgroundColor: '#0c0c0d',
    titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 20, y: 25 },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
  });
  win.once('ready-to-show', () => win.show());
  win.on('enter-full-screen', () => tell('full', true)); win.on('leave-full-screen', () => tell('full', false));
  win.on('closed', () => { clearTimeout(guard); win = null; ready = false; });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.on('render-process-gone', () => { if (!ready) back(); });
  open();
}
/* 새로 받은 화면이 15초 안에 켜지지 않으면 앱에 들어 있던 화면으로 돌아간다 */
async function open() {
  ready = false; const w = win, file = await up.pick(); if (!win || w !== win) return;
  clearTimeout(guard); guard = setTimeout(back, 15000); win.loadFile(file).catch(() => {});
}
async function back() { clearTimeout(guard); if (win && !ready && await up.failed()) open(); }
async function check(asked) {
  try {
    const r = await up.check(); up.pending = r.state;
    if (r.state !== 'none' && win && ready) tell('update', r);
    if (asked && r.state === 'none') dialog.showMessageBox(win, { message: '지금 쓰는 버전이 최신입니다.', detail: `버전 ${up.used}`, buttons: ['확인'] });
  } catch (e) { console.error('update', e.message); if (asked) dialog.showMessageBox(win, { message: '업데이트를 확인하지 못했습니다.', detail: '인터넷 연결을 확인하고 잠시 뒤 다시 눌러 주세요.', buttons: ['확인'] }); }
}
ipcMain.on('apply', e => { if (e.senderFrame !== win?.webContents.mainFrame) return; if (up.pending === 'shell') shell.openExternal(REPO + '/releases'); else open(); });

ipcMain.on('alive', () => clearTimeout(guard));
ipcMain.on('ready', () => { ready = true; clearTimeout(guard); up.worked().catch(() => {}); app.setAboutPanelOptions({ applicationName: '막판', applicationVersion: up.used, version: `앱 ${app.getVersion()}` }); setTimeout(check, 3000); if (waiting) { const p = waiting; waiting = null; openPath(p); } });
ipcMain.handle('save', async (e, name, bytes) => {
  if (e.senderFrame !== win?.webContents.mainFrame) return false;
  const ext = path.extname(name).slice(1) || 'pdf';
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(lastDir || app.getPath('documents'), path.basename(name)), filters: [{ name: ext === 'pdf' ? 'PDF' : ext === 'makpan' ? '막판 책' : ext.toUpperCase(), extensions: [ext] }] });
  if (r.canceled || !r.filePath) return false;
  await fs.writeFile(r.filePath, bytes); lastDir = path.dirname(r.filePath);
  if (ext === 'pdf') shell.showItemInFolder(r.filePath);
  return true;
});

/* 화면이 부르는 일. 우리 창에서 온 것만 받는다 */
const serve = (name, f) => ipcMain.handle(name, (e, ...a) => { if (!win || e.senderFrame !== win.webContents.mainFrame) throw new Error('sender'); return f(...a); });
serve('backup', (id, title, bytes) => keep.write(String(id), String(title), bytes));
serve('backup-info', () => keep.info());
serve('backup-open', async () => { const { dir } = await keep.info(); await fs.mkdir(dir, { recursive: true }); return shell.openPath(dir); });
serve('backup-move', async () => { const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], buttonLabel: '여기에 저장', defaultPath: (await keep.info()).dir }); if (r.canceled || !r.filePaths[0]) return false; await keep.move(r.filePaths[0]); return true; });
const graphic = require('./graphic.js')({ data: app.getPath('userData'), out: ['하리꼬미 그래픽', '막판 그래픽'].map(n => path.join(process.env.HARIKOMI_BACKUP || app.getPath('pictures'), n)).find((p, i) => i || require('fs').existsSync(p)), lock: safeStorage, fetch: (...a) => net.fetch(...a), ...(!app.isPackaged && process.env.HARIKOMI_API ? { base: process.env.HARIKOMI_API, every: 100 } : {}) });
for (const k of ['state', 'setKey', 'clearKey', 'estimate', 'run', 'resume']) serve('graphic-' + k, graphic[k]);
serve('graphic-open', async () => { const { value } = await graphic.state(); await fs.mkdir(value.out, { recursive: true }); return shell.openPath(value.out); });
const fonts = require('./fontdir.js')({ home: app.getPath('home'), ...(!app.isPackaged && process.env.HARIKOMI_FONTS ? { dirs: [process.env.HARIKOMI_FONTS] } : {}) });
const swatches = require('./swatch.js')({ from: !app.isPackaged && process.env.HARIKOMI_SWATCHES || path.join(process.resourcesPath, 'swatches'), data: app.getPath('userData') });
serve('swatches-list', () => swatches.list()); serve('swatches-file', name => swatches.file(String(name)));
serve('fonts-list', () => fonts.list()); serve('font-read', id => fonts.read(String(id)));
const LINKS = /^(https:\/\/((www\.)?instagram\.com|([a-z0-9-]+\.)?higgsfield\.ai|github\.com\/studio-of-mak|(www\.|m\.)?doosungpaper\.co\.kr|(www\.)?vineextracolor\.com|(www\.|support\.)?pantone\.com|helpx\.adobe\.com|noonnu\.cc|fonts\.google\.com)(\/|$)|mailto:)/;
serve('link', url => { if (typeof url !== 'string' || url.length > 20000 || !LINKS.test(url)) return false; return shell.openExternal(url).then(() => true); });

const item = (label, accelerator, what) => ({ label, accelerator, click: () => tell(what) });
app.whenReady().then(() => {
  session.defaultSession.setSpellCheckerEnabled(false);
  session.defaultSession.setPermissionRequestHandler((_, __, done) => done(false));
  setInterval(() => { if (win && ready) check(); }, 6 * 3600e3);
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: '막판', submenu: [{ role: 'about', label: '막판에 관하여' }, { label: '업데이트 확인…', click: () => check(true) }, { type: 'separator' }, { role: 'hide', label: '막판 가리기' }, { role: 'hideOthers', label: '기타 가리기' }, { role: 'unhide', label: '모두 보기' }, { type: 'separator' }, { role: 'quit', label: '막판 종료' }] },
    { label: '파일', submenu: [item('열기…', 'CmdOrCtrl+O', 'open'), item('저장', 'CmdOrCtrl+S', 'work'), item('인쇄판 PDF 저장…', undefined, 'save'), item('내보내기…', 'CmdOrCtrl+Shift+E', 'export'), { type: 'separator' }, { role: 'close', label: '윈도우 닫기' }] },
    { label: '편집', submenu: [item('되돌리기', 'CmdOrCtrl+Z', 'undo'), { type: 'separator' }, { role: 'cut', label: '오려두기' }, { role: 'copy', label: '복사하기' }, { role: 'paste', label: '붙여넣기' }, { role: 'selectAll', label: '전체 선택' }] },
    { label: '보기', submenu: [{ role: 'zoomIn', label: '확대' }, { role: 'zoomOut', label: '축소' }, { role: 'resetZoom', label: '실제 크기' }, { type: 'separator' }, { role: 'togglefullscreen', label: '전체 화면' }] },
    { label: '윈도우', submenu: [{ role: 'minimize', label: '최소화' }, { role: 'zoom', label: '확대/축소' }] },
    { label: '도움말', submenu: [item('쓰는 법', '', 'help')] },
  ]));
  if (!win) create();
  app.on('activate', () => { if (!win) create(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
