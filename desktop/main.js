'use strict';
/**
 * 孔爱-AI观测站 · Electron 主进程
 * 同进程内嵌本地服务，双击即用，关闭即退，零外部依赖。
 */
const { app, BrowserWindow, shell, Menu, dialog, ipcMain } = require('electron');
const path = require('path');
const net = require('net');

// 远程桌面 / 老显卡环境禁用硬件加速，避免白屏
app.disableHardwareAcceleration();

// 兜底：网络流/镜像异常等非致命错误只记日志，不弹 Electron 崩溃框打断使用
process.on('uncaughtException', (e) => {
  try { console.error('[uncaughtException]', (e && e.stack) || e); } catch {}
});

// 渲染进程隔离，只暴露"打开本地文件/目录"这一个最小能力。
// window.open('file:///...') 会被 setWindowOpenHandler 一律 deny，必须走 IPC + shell.openPath
ipcMain.handle('kongai:open-path', async (_e, p) => {
  try {
    const target = String(p || '');
    if (!target) return { ok: false, error: '空路径' };
    const err = await shell.openPath(target);
    // shell.openPath 返回空字符串表示成功
    return err ? { ok: false, error: err } : { ok: true };
  } catch (e) {
    return { ok: false, error: String(e && e.message || e) };
  }
});

// 选择下载保存目录：必须用 Electron 原生对话框。
// 原先走 PowerShell Write-Output，中文 Windows 下按 OEM/GBK 代码页输出，
// Node 按 UTF-8 解码会把「下载/孔爱观测站」变成乱码；原生 dialog 直接返回 UTF-8 字符串。
ipcMain.handle('kongai:pick-dir', async () => {
  try {
    if (!win) return { ok: false, error: '窗口未就绪' };
    const r = await dialog.showOpenDialog(win, {
      title: '选择下载保存目录',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (r.canceled || !r.filePaths || !r.filePaths.length) return { ok: false, canceled: true };
    return { ok: true, path: r.filePaths[0] };
  } catch (e) {
    return { ok: false, error: String(e && e.message || e) };
  }
});

const BASE_PORT = Number(process.env.OBS_PORT || 18788);
let PORT = BASE_PORT;
let APP_URL = 'http://127.0.0.1:' + PORT;
let win = null;

/** 检测端口是否空闲：能被自己 bind 成功即为可用。
 *  避免残留进程占用时 server.listen 抛 EADDRINUSE 让主进程崩溃。 */
function portFree(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(false));
    srv.once('listening', () => srv.close(() => resolve(true)));
    srv.listen(port, '127.0.0.1');
  });
}

/** 从基础端口起找第一个空闲端口（最多试 20 个），返回实际端口。 */
async function pickPort() {
  if (await portFree(BASE_PORT)) return BASE_PORT;
  for (let p = BASE_PORT + 1; p < BASE_PORT + 20; p++) {
    if (await portFree(p)) return p;
  }
  throw new Error('端口 ' + BASE_PORT + ' 起的 20 个端口都被占用，请关闭其他程序后重试');
}

// 单实例：重复双击只聚焦已有窗口
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });
  app.whenReady().then(boot).catch((e) => {
    dialog.showErrorBox('孔爱-AI观测站', '启动失败：' + ((e && e.message) || e));
    app.quit();
  });
}

async function boot() {
  // 先挑空闲端口，杜绝 EADDRINUSE 主进程崩溃（残留进程/多开会撞 18788）
  PORT = await pickPort();
  APP_URL = 'http://127.0.0.1:' + PORT;
  // 内嵌本地服务（同进程，关窗即退出，不留后台进程）
  process.env.OBS_PORT = String(PORT);
  require('../server');

  Menu.setApplicationMenu(null); // 小白用户无需菜单
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 980,
    minHeight: 620,
    title: '孔爱-AI观测站 · AI Find',
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    backgroundColor: '#f4f7fc',
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      spellcheck: false,
      devTools: false,
    },
  });

  win.loadURL(APP_URL);
  win.once('ready-to-show', () => { win.show(); win.focus(); });

  // 外链一律走系统浏览器，不在应用内打开；本地文件/目录由 preload 的 IPC 处理
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.on('closed', () => { win = null; });
}

app.on('window-all-closed', () => { app.quit(); });
