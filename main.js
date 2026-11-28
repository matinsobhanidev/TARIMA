const { app, BrowserWindow, ipcMain, Menu, Tray, dialog, shell, nativeImage, screen, Notification, session } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const Rem = require('./reminders');
require('./src/jalali.js');
const Cal = globalThis.Cal;

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

app.setAppUserModelId('com.matin.jalalicalendar');
const ICON = path.join(__dirname, 'assets', 'icon.png');
const PRELOAD = path.join(__dirname, 'preload.js');
const ALLOWED_LINKS = ['https://www.instagram.com/', 'https://t.me/', 'https://github.com/', 'https://ble.ir/'];

/* فقط صفحه‌های خود برنامه (file://) اجازه‌ی صدا زدن IPC دارند */
const trusted = (e) => { try { return !!e.senderFrame && e.senderFrame.url.startsWith('file://'); } catch { return false; } };
const handle = (ch, fn) => ipcMain.handle(ch, (e, ...a) => (trusted(e) ? fn(e, ...a) : null));
const on = (ch, fn) => ipcMain.on(ch, (e, ...a) => { if (trusted(e)) fn(e, ...a); });

let S, main = null, mainReady = false, pendingDate = null, tray = null, quitting = false, saveTimer = null;
const wins = new Map();

/* ---------- ویجت فقط روی دسکتاپ: پایین‌ترین لایه‌ی پنجره‌ها (ویندوز) ---------- */
const winSetPos = (() => {
  if (process.platform !== 'win32') return null;
  try {
    const koffi = require('koffi');
    return koffi.load('user32.dll').func('bool __stdcall SetWindowPos(uintptr_t hWnd, uintptr_t hWndInsertAfter, int X, int Y, int cx, int cy, uint32_t uFlags)');
  } catch { return null; }
})();
function sendToBottom(win) {
  if (!winSetPos || !win || win.isDestroyed()) return;
  try {
    const b = win.getNativeWindowHandle();
    const h = b.length >= 8 ? b.readBigUInt64LE(0) : BigInt(b.readUInt32LE(0));
    winSetPos(Number(h), 1 /* HWND_BOTTOM */, 0, 0, 0, 0, 0x0213 /* NOSIZE|NOMOVE|NOACTIVATE|NOOWNERZORDER */);
  } catch {}
}

const baseStyle = () => ({
  textColor: '#e8ecf6', accent: '#3fd0c9', bgMode: 'solid',
  bg1: '#0f1420', bg2: '#1a2136', image: '', opacity: 90, radius: 20, scale: 100, decor: 'none',
});

function defaults() {
  const wa = screen.getPrimaryDisplay().workArea, R = wa.x + wa.width;
  const mk = (id, w, h, x, y, enabled) => ({ id, type: id, layout: 'classic', enabled, x, y, w, h, onTop: false, locked: false, style: baseStyle() });
  return {
    autoStart: false, runInBackground: true, digits: 'fa',
    showGregorian: true, showHijri: true, hijriOffset: 0,
    usage: { first: '', last: '', days: 0, snooze: '', never: false },
    widgets: [
      mk('date', 230, 220, R - 260, wa.y + 30, true),
      mk('clock', 260, 130, R - 290, wa.y + 270, false),
      mk('next', 260, 190, R - 290, wa.y + 420, false),
      mk('month', 310, 310, wa.x + 30, wa.y + 30, false),
    ],
  };
}

/* ---------- اعتبارسنجی تنظیمات: فقط کلیدهای شناخته‌شده و مقدارهای مجاز ذخیره می‌شوند ---------- */
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const bool = (v, d) => (typeof v === 'boolean' ? v : d);
const int = (v, lo, hi, d) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d);
const oneOf = (v, list, d) => (list.includes(v) ? v : d);
const color = (v, d) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d);
const day = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
const imageUrl = (v) => (typeof v === 'string' && v.length < 2000 && /^file:\/\/\/[^"'()\\\s]*\.(png|jpe?g|webp|gif)$/i.test(v) ? v : '');

function merge(saved) {
  const d = defaults(); saved = isObj(saved) ? saved : {};
  const su = isObj(saved.usage) ? saved.usage : {};
  const out = {
    autoStart: bool(saved.autoStart, d.autoStart),
    runInBackground: bool(saved.runInBackground, d.runInBackground),
    showGregorian: bool(saved.showGregorian, d.showGregorian),
    showHijri: bool(saved.showHijri, d.showHijri),
    digits: oneOf(saved.digits, ['fa', 'en'], d.digits),
    hijriOffset: int(saved.hijriOffset, -2, 2, 0),
    usage: {
      first: day(su.first), last: day(su.last), snooze: day(su.snooze),
      days: int(su.days, 0, 100000, 0), never: bool(su.never, false),
    },
  };
  out.widgets = d.widgets.map((dw) => {
    const sw = (Array.isArray(saved.widgets) ? saved.widgets : []).find((x) => isObj(x) && x.id === dw.id) || {};
    const ss = isObj(sw.style) ? sw.style : {}, ds = dw.style;
    return {
      id: dw.id, type: dw.type,
      layout: typeof sw.layout === 'string' && /^[a-z]{1,12}$/.test(sw.layout) ? sw.layout : dw.layout,
      enabled: bool(sw.enabled, dw.enabled),
      x: int(sw.x, -20000, 20000, dw.x), y: int(sw.y, -20000, 20000, dw.y),
      w: int(sw.w, 100, 2000, dw.w), h: int(sw.h, 50, 2000, dw.h),
      onTop: bool(sw.onTop, false), locked: bool(sw.locked, false),
      style: {
        textColor: color(ss.textColor, ds.textColor), accent: color(ss.accent, ds.accent),
        bgMode: oneOf(ss.bgMode, ['solid', 'gradient', 'image'], 'solid'),
        bg1: color(ss.bg1, ds.bg1), bg2: color(ss.bg2, ds.bg2), image: imageUrl(ss.image),
        opacity: int(ss.opacity, 0, 100, ds.opacity), radius: int(ss.radius, 0, 44, ds.radius),
        scale: int(ss.scale, 70, 160, ds.scale),
        decor: oneOf(ss.decor, ['none', 'side', 'top', 'bottom', 'frame'], 'none'),
      },
    };
  });
  return out;
}

/* نوشتن امن: اول فایل موقت، بعد جایگزینی؛ قطع برق وسط نوشتن فایل را خراب نمی‌کند */
function writeAtomic(file, text) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
function load() {
  let saved = {};
  try { saved = JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); } catch {}
  S = merge(saved);
}
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { writeAtomic(settingsFile(), JSON.stringify(S)); } catch {} }, 250);
}

function applyLogin() {
  if (process.platform === 'linux') return;
  const opts = { openAtLogin: !!S.autoStart, args: ['--hidden'] };
  if (!app.isPackaged) { opts.path = process.execPath; opts.args = [app.getAppPath(), '--hidden']; }
  app.setLoginItemSettings(opts);
}

function broadcast(except) {
  for (const w of [main, ...wins.values()]) {
    if (w && !w.isDestroyed() && w.webContents !== except) w.webContents.send('settings:changed', S);
  }
}

function createMain(show = true) {
  main = new BrowserWindow({
    width: 1200, height: 680, minWidth: 980, minHeight: 560, show: false,
    backgroundColor: '#0a0d14', icon: ICON, autoHideMenuBar: true,
    webPreferences: { preload: PRELOAD, contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, devTools: !app.isPackaged },
  });
  mainReady = false;
  main.loadFile(path.join(__dirname, 'src', 'index.html'));
  main.on('show', markUse);
  main.once('ready-to-show', () => { if (show) main.show(); });
  main.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  main.on('close', (e) => {
    if (quitting) return;
    if (S.runInBackground || hasPending()) { e.preventDefault(); main.hide(); }
    else { quitting = true; app.quit(); }
  });
  main.on('closed', () => { main = null; mainReady = false; });
}

/* ---------- پیام نظرسنجی بعد از چند روز استفاده ---------- */
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
function markUse() {
  const t = Rem.nowTehran().date, u = S.usage;
  if (!u.first) u.first = t;
  if (u.last !== t) { u.last = t; u.days += 1; }
  persist();
}
handle('feedback:should', () => {
  const u = S.usage, t = Rem.nowTehran().date;
  if (u.never || !u.first) return false;
  if (u.days < 3 || daysBetween(u.first, t) < 7) return false;   // حداقل ۳ روز استفاده و ۷ روز از اولین استفاده
  if (u.snooze && t < u.snooze) return false;
  return true;
});
handle('feedback:answer', (e, a) => {
  const t = Rem.nowTehran().date;
  if (a === 'never') S.usage.never = true;
  else if (a === 'later') S.usage.snooze = Rem.addDays(t, 14);
  else if (a === 'shared') S.usage.snooze = Rem.addDays(t, 90);
  persist();
  return true;
});

function showMain() {
  if (!main) createMain(true);
  else { main.show(); main.focus(); }
}

function makeWidget(w) {
  const win = new BrowserWindow({
    x: w.x, y: w.y, width: w.w, height: w.h, minWidth: 100, minHeight: 50,
    frame: false, transparent: true, resizable: false, hasShadow: false, skipTaskbar: true,
    show: false, focusable: false, alwaysOnTop: !!w.onTop, fullscreenable: false, minimizable: false, maximizable: false,
    webPreferences: { preload: PRELOAD, contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, devTools: !app.isPackaged },
  });
  win.loadFile(path.join(__dirname, 'src', 'widget.html'), { query: { id: w.id } });
  win.once('ready-to-show', () => { win.showInactive(); if (!w.onTop) sendToBottom(win); });
  win.on('closed', () => wins.delete(w.id));
  return win;
}

function syncWidgets() {
  for (const w of S.widgets) {
    let win = wins.get(w.id);
    if (win && win.isDestroyed()) { wins.delete(w.id); win = null; }
    if (w.enabled) {
      if (!win) wins.set(w.id, makeWidget(w));
      else {
        const b = win.getBounds();
        if (b.x !== w.x || b.y !== w.y || b.width !== w.w || b.height !== w.h) win.setBounds({ x: w.x, y: w.y, width: w.w, height: w.h });
        if (win.isAlwaysOnTop() !== !!w.onTop) { win.setAlwaysOnTop(!!w.onTop); if (!w.onTop) sendToBottom(win); }
      }
    } else if (win) { win.destroy(); wins.delete(w.id); }
  }
}

function patchWidget(w, p) {
  Object.assign(w, p); persist(); syncWidgets(); broadcast(null);
}

handle('settings:get', () => S);
handle('settings:save', (e, incoming) => {
  if (!isObj(incoming)) return false;
  for (const iw of Array.isArray(incoming.widgets) ? incoming.widgets : []) {
    if (!isObj(iw)) continue;
    const cur = S.widgets.find((x) => x.id === iw.id);
    if (cur) { iw.x = cur.x; iw.y = cur.y; }
  }
  const prevAuto = S.autoStart;
  incoming.usage = S.usage; S = merge(incoming); persist(); syncWidgets(); broadcast(e.sender);
  if (S.autoStart !== prevAuto) applyLogin();
  return true;
});
handle('dialog:image', async () => {
  const r = await dialog.showOpenDialog(main, {
    properties: ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }],
  });
  return r.canceled ? null : pathToFileURL(r.filePaths[0]).href;
});
on('widget:drag', (e, id, dx, dy) => {
  const w = S.widgets.find((x) => x.id === id), win = wins.get(id);
  if (!w || !win || win.isDestroyed() || w.locked || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
  w.x += Math.max(-3000, Math.min(3000, Math.round(dx))); w.y += Math.max(-3000, Math.min(3000, Math.round(dy)));
  win.setBounds({ x: w.x, y: w.y, width: w.w, height: w.h });
  persist();
});
on('widget:menu', (e, id) => {
  const w = S.widgets.find((x) => x.id === id), win = wins.get(id);
  if (!w || !win) return;
  win.setFocusable(true);
  Menu.buildFromTemplate([
    { label: w.locked ? 'باز کردن قفل موقعیت' : 'قفل کردن موقعیت', click: () => patchWidget(w, { locked: !w.locked }) },
    { label: 'همیشه روی پنجره‌های دیگر', type: 'checkbox', checked: !!w.onTop, click: () => patchWidget(w, { onTop: !w.onTop }) },
    { type: 'separator' },
    { label: 'تنظیمات ویجت‌ها', click: showMain },
    { label: 'پنهان کردن این ویجت', click: () => patchWidget(w, { enabled: false }) },
  ]).popup({
    window: win,
    // برای بسته شدن درست منو، پنجره موقتاً فوکوس‌پذیر می‌شود و بعد دوباره به پایین می‌رود
    callback: () => { if (!win.isDestroyed()) { win.setFocusable(false); if (!w.onTop) sendToBottom(win); } },
  });
});
on('open:external', (e, url) => {
  if (typeof url === 'string' && ALLOWED_LINKS.some((p) => url.startsWith(p))) shell.openExternal(url);
});

/* ---------- یادآورها ---------- */
let R = [];
const notes = new Set();
const remFile = () => path.join(app.getPath('userData'), 'reminders.json');
function loadRem() {
  try { const a = JSON.parse(fs.readFileSync(remFile(), 'utf8')); R = (Array.isArray(a) ? a : []).map(Rem.clean).filter(Boolean); }
  catch { R = []; }
}
const saveRem = () => { try { writeAtomic(remFile(), JSON.stringify(R)); } catch {} };
const broadcastRem = () => { if (main && !main.isDestroyed()) main.webContents.send('reminders:changed', R); };
function hasPending() { return R.some((r) => !Rem.isPast(r)); }

function openDate(date) {
  showMain();
  // اگر صفحه هنوز آماده نیست، تاریخ نگه داشته می‌شود و بعد از اعلام آماده‌بودن فرستاده می‌شود
  if (mainReady && main && !main.isDestroyed()) main.webContents.send('open:date', date); else pendingDate = date;
}
on('app:ready', (e) => {
  if (!main || main.isDestroyed() || e.sender !== main.webContents) return;
  mainReady = true;
  if (pendingDate) { main.webContents.send('open:date', pendingDate); pendingDate = null; }
});
function notify(title, body, date) {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title, body, silent: false, icon: ICON });
  notes.add(n);
  n.on('click', () => { notes.delete(n); if (date) openDate(date); else showMain(); });
  n.on('close', () => notes.delete(n));
  n.show();
}
function dateText(date) {
  Cal.digits = S.digits;
  const dt = new Date(date + 'T00:00:00Z'), j = Cal.toJ(dt);
  return `${Cal.WD[Cal.wdi(dt)]} ${Cal.N(j.d)} ${Cal.JM[j.m - 1]}`;
}
function tick() {
  const n = Rem.nowTehran();
  let changed = false;
  R = R.map((r) => {
    if (!Rem.isDue(r, n)) return r;
    notify('یادآور: ' + r.title, `${dateText(r.date)}، ساعت ${Cal.N(r.time)}`, r.date);
    changed = true;
    return r.repeat === 'none' ? { ...r, fired: true } : Rem.advance(r, n);
  });
  if (changed) { saveRem(); broadcastRem(); }
}

handle('rem:list', () => R);
handle('rem:add', (e, r) => {
  const c = R.length < 2000 ? Rem.clean({ ...r, id: undefined, done: false, fired: false }) : null;
  if (c) { R.push(c); saveRem(); tick(); }
  return R;
});
handle('rem:update', (e, id, p) => {
  const i = R.findIndex((x) => x.id === id);
  if (i >= 0 && p && typeof p === 'object') {
    const merged = { ...R[i], ...p, id };
    if ('date' in p || 'time' in p) merged.fired = false;
    const c = Rem.clean(merged);
    if (c) { R[i] = c; saveRem(); tick(); }
  }
  return R;
});
handle('rem:delete', (e, id) => { R = R.filter((x) => x.id !== id); saveRem(); return R; });
handle('rem:clearPast', () => { R = R.filter((x) => !Rem.isPast(x)); saveRem(); return R; });
on('rem:test', () => notify('TARIMA', 'اگر این پیام را می‌بینید، یادآورها درست کار می‌کنند.', null));

app.on('web-contents-created', (e, contents) => {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (ev) => ev.preventDefault());
  contents.on('will-attach-webview', (ev) => ev.preventDefault());
});
app.on('second-instance', showMain);
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => {});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  load();
  loadRem();
  applyLogin();

  tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
  tray.setToolTip('TARIMA');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'باز کردن TARIMA', click: showMain },
    { type: 'separator' },
    { label: 'خروج', click: () => { quitting = true; app.quit(); } },
  ]));
  tray.on('click', showMain);

  syncWidgets();
  setTimeout(tick, 3000);
  setInterval(tick, 10000);
  if (!process.argv.includes('--hidden')) createMain(true);
});
