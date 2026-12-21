'use strict';
/**
 * 孔爱-AI观测站 · 本地 HTTP 服务（Electron 内嵌）
 * 只监听 127.0.0.1，零外部依赖。前端 fetch 本地接口，避免 file:// 跨域。
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const github = require('./lib/github');
const webhook = require('./lib/webhook');
const fastdownload = require('./lib/fastdownload');
const realtime = require('./lib/realtime');
const sources = require('./lib/sources');

let PORT = Number(process.env.OBS_PORT || 18788);
const HOST = '127.0.0.1';
const PUB = path.join(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const SETTINGS_FILE = path.join(__dirname, 'data', 'settings.json');
function readSettings() {
  try { return JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')) || {}; } catch { return {}; }
}
function writeSettings(obj) {
  try {
    fs.mkdirSync(path.dirname(SETTINGS_FILE), { recursive: true });
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(obj, null, 2));
    return true;
  } catch { return false; }
}
function getDownloadDir() {
  const s = readSettings();
  const custom = typeof s.downloadDir === 'string' ? s.downloadDir.trim() : '';
  return custom || path.join(os.homedir(), 'Downloads', '孔爱观测站下载');
}

let building = null;        // 当前构建 Promise，防并发重复抓取
let buildStarted = 0;       // 本轮开始时间
let buildLastError = '';    // 本轮错误（成功为空）
// 整体硬超时：必须容纳完整流水线（分类49s + 下载量48s + 社区贡献者25s ≈ 122s），
// 留足余量到 240s。原来 90s 会在写缓存前掐断，导致"点更新没反应、时间不刷新"。
const BUILD_HARD_TIMEOUT = 240000;

let sourcesBuilding = null; // 多源融合层刷新的 Promise，防并发
let sourcesLastAt = 0;
let sourcesLastError = '';  // 多源刷新最近一次错误（成功为空）
/** 后台刷新多源融合层（winget/scoop/chocolatey/repology/gitee）；失败自动回退缓存。 */
function startSourcesRefresh(force) {
  if (sourcesBuilding) return false;
  sourcesLastError = '';
  sourcesBuilding = sources.refresh({ force: !!force })
    .then((r) => {
      sourcesBuilding = null;
      sourcesLastAt = Date.now();
      if (r && r.ok === false) sourcesLastError = String(r.error || '多源刷新失败');
      return r;
    })
    .catch((e) => {
      sourcesBuilding = null;
      sourcesLastError = String(e && e.message || e);
      return { ok: false, error: sourcesLastError };
    });
  return true;
}

function fallbackData(msg) {
  return Object.assign(
    { ok: true, warnings: [msg || '更新暂不可用，当前展示最近一次成功获取的数据'] },
    github.readCache() || { boards: {}, categories: [] }
  );
}

/** 后台启动一次构建：立即返回，不阻塞 HTTP 请求。已有构建在跑返回 false。 */
function startBackgroundBuild(force) {
  if (building) return false;
  buildLastError = '';
  buildStarted = Date.now();
  let timer = null;
  const hardStop = new Promise((_, rej) => {
    timer = setTimeout(() => rej(new Error('更新超时')), BUILD_HARD_TIMEOUT);
    if (timer.unref) timer.unref();
  });
  building = Promise.race([github.build({ force: !!force }), hardStop])
    .then((data) => { clearTimeout(timer); building = null; return data; })
    .catch((e) => {
      clearTimeout(timer);
      buildLastError = String(e && e.message || e);
      building = null;
      return fallbackData();
    });
  return true;
}

/** 仅首屏完全无缓存时同步等待（罕见），其余一律走后台 */
function safeBuild(force) {
  startBackgroundBuild(force);
  return building;
}

/** 榜单瘦身：每个分类只下发一份去重后的 stars 全量条目，其余榜单由前端按字段重排。
 *  原来 6 榜全发，258MB 响应把首屏和切分类拖死；瘦身后约 30MB。
 *  __all__ 也必须只发 stars：前端 boardList() 已能派生 week/month/velocity/downloads/rising，
 *  再发六榜等于同一批条目重复 6 份（实测 100MB），点更新后重传一次就卡一次。 */
function slimBoards(data) {
  if (!data || !data.boards) return data || {};
  const boards = {};
  for (const k of Object.keys(data.boards)) {
    const b = data.boards[k] || {};
    boards[k] = { stars: b.stars || [] };
  }
  return Object.assign({}, data, { boards });
}

function sendJSON(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function serveStatic(req, res, urlPath) {
  let rel = decodeURIComponent(urlPath.split('?')[0]);
  if (rel === '/' || rel === '') rel = '/index.html';
  // 防目录穿越
  const safe = path.normalize(rel).replace(/^(\.\.[\/\\])+/, '').replace(/^[\/\\]+/, '');
  let file = path.join(PUB, safe);
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end('forbidden'); }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('未找到页面');
  }
  const ext = path.extname(file).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const urlPath = req.url || '/';
  const pathOnly = urlPath.split('?')[0]; // 查询串不参与路由匹配
  try {
    if (pathOnly === '/api/status') {
      const cached = github.readCache();
      return sendJSON(res, 200, {
        ok: true,
        hasData: !!cached,
        updatedAt: cached && cached.updatedAt,
        totalProjects: cached && cached.totalProjects,
        categories: cached && cached.categories,
        tokenSet: !!github.getToken(),
        apiRemaining: github.getRateLimit() ? github.getRateLimit().remaining : null,
        rateLimit: github.getRateLimit(), // {remaining, limit, reset, at}；无响应头时为 null
        autoRefreshMs: AUTO_REFRESH_MS,
        lastAutoAt: lastAutoAt || undefined,
        newArrivals: (cached && cached.newArrivals || []).length,
        freshFound: (cached && cached.freshFound) || 0,
        snapshotDays: github.getSnapshotDays(),
        noiseRules: github.NOISE_RULE_COUNT,
      });
    }
    if (pathOnly === '/api/sources') {
      // 多源融合层状态：收录量、各源条目数、缓存新鲜度；force=1 后台刷新
      const force = urlPath.indexOf('force=1') >= 0;
      if (force) startSourcesRefresh(true);
      return sendJSON(res, 200, Object.assign({ ok: true, refreshing: !!sourcesBuilding }, sources.status()));
    }
    if (pathOnly === '/api/sources/items') {
      // 融合后的软件工具条目（列表精简版）：只下发名称+短简介，约 5MB。
      // 原来全量下发 16710 条六语长文达 126MB，每次更新完成重传一遍把界面拖死。
      // force=1 时后台触发全源刷新，本次仍先返回缓存（秒开），前端下次轮询拿新数据。
      const force = urlPath.indexOf('force=1') >= 0;
      if (force) startSourcesRefresh(true);
      const m = sources.readSlim();
      return sendJSON(res, 200, Object.assign({ ok: true, refreshing: !!sourcesBuilding, total: m.items.length, ts: m.ts }, m));
    }
    if (pathOnly === '/api/sources/item') {
      // 详情按需接口：点开某个工具才取完整介绍/AI解读/四语种详情，命中内存缓存。
      const m = urlPath.match(/[?&]id=([^&]+)/);
      const id = m ? decodeURIComponent(m[1]) : '';
      const it = sources.getFullItem(id);
      return sendJSON(res, 200, { ok: !!it, item: it });
    }
    if (pathOnly === '/api/realtime') {
      // 实时热度：GitHub Archive 真实 star 事件 + Trending，读缓存秒级返回；force=1 后台刷新
      const force = urlPath.indexOf('force=1') >= 0;
      if (force) { realtime.refresh(true); return sendJSON(res, 200, realtime.getStatus()); }
      return sendJSON(res, 200, realtime.getStatus());
    }
    if (pathOnly === '/api/refresh-status') {
      // 前端轮询：是否还在更新、上轮结果，秒级返回，绝不触发抓取。
      // 必须同时覆盖「GitHub 主榜」与「软件工具库多源」两路，否则用户点了更新
      // 只看到主榜完成就以为全部好了，工具库其实还在后台抓或已经失败。
      const cached = github.readCache();
      return sendJSON(res, 200, {
        ok: true,
        running: !!building,
        startedAt: buildStarted || undefined,
        lastError: buildLastError || undefined,
        sourcesRunning: !!sourcesBuilding,
        sourcesLastAt: sourcesLastAt || undefined,
        sourcesLastError: sourcesLastError || undefined,
        updatedAt: cached && cached.updatedAt,
        warnings: (cached && cached.warnings) || [],
      });
    }
    if (pathOnly === '/api/boards') {
      let data = github.readCache();
      const force = urlPath.indexOf('force=1') >= 0;
      if (force) {
        // 立即用缓存应答 + 后台开抓；前端再轮询 refresh-status 拿完成信号
        startBackgroundBuild(true);
        return sendJSON(res, 200, Object.assign({ ok: true, refreshing: !!building },
          slimBoards(data || { boards: {}, categories: [] })));
      }
      if (!data) data = await safeBuild(false);
      return sendJSON(res, 200, Object.assign({ ok: true, refreshing: !!building }, slimBoards(data)));
    }
    if (pathOnly === '/api/refresh') {
      startBackgroundBuild(true);
      return sendJSON(res, 200, { ok: true, refreshing: !!building,
        updatedAt: (github.readCache() || {}).updatedAt });
    }
    if (pathOnly === '/api/webhooks') {
      // 推送通道配置：GET 只返回是否配置（脱敏，绝不回传 URL），POST 保存完整 URL
      if (req.method === 'GET') {
        const c = webhook.loadWebhooks();
        return sendJSON(res, 200, { ok: true, feishu: !!c.feishu, dingtalk: !!c.dingtalk, slack: !!c.slack });
      }
      if (req.method === 'POST') {
        let body = '';
        req.on('data', (c) => (body += c));
        await new Promise((r) => req.on('end', r));
        let cfg = {};
        try { cfg = JSON.parse(body) || {}; } catch {}
        const saved = webhook.saveWebhooks(cfg);
        return sendJSON(res, 200, { ok: true, feishu: !!saved.feishu, dingtalk: !!saved.dingtalk, slack: !!saved.slack });
      }
    }
    if (pathOnly === '/api/token' && req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      await new Promise((r) => req.on('end', r));
      let t = '';
      try { t = JSON.parse(body).token || ''; } catch {}
      github.setToken(t);
      return sendJSON(res, 200, { ok: true, tokenSet: !!t });
    }
    if (pathOnly === '/api/settings' && req.method === 'GET') {
      const s = readSettings();
      return sendJSON(res, 200, { ok: true, downloadDir: s.downloadDir || '', defaultDir: path.join(os.homedir(), 'Downloads', '孔爱观测站下载') });
    }
    if (pathOnly === '/api/settings' && req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      await new Promise((r) => req.on('end', r));
      let p = {};
      try { p = JSON.parse(body) || {}; } catch {}
      const s = readSettings();
      if (typeof p.downloadDir === 'string') s.downloadDir = p.downloadDir.trim();
      const ok = writeSettings(s);
      return sendJSON(res, 200, { ok, downloadDir: s.downloadDir || '', defaultDir: path.join(os.homedir(), 'Downloads', '孔爱观测站下载') });
    }
    if (pathOnly === '/api/pick-dir' && req.method === 'POST') {
      // PowerShell 5.1 的 Write-Output 按系统 OEM 代码页输出（中文 Windows = GBK），
      // Node 侧按 UTF-8 解码会把中文目录名变成乱码。这里让 PowerShell 直接输出
      // 路径 UTF-8 字节的 Base64，Node 按 base64→utf8 解码，彻底绕开代码页。
      // 浏览器直接访问本应用时走这条兜底；Electron 内优先走原生 dialog IPC。
      const ps = "Add-Type -AssemblyName System.Windows.Forms; $f = New-Object System.Windows.Forms.FolderBrowserDialog; $f.Description = '选择下载保存目录'; if ($f.ShowDialog() -eq 'OK') { Write-Output ([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($f.SelectedPath))) }";
      execFile('powershell.exe', ['-NoProfile', '-STA', '-Command', ps], { timeout: 120000, windowsHide: true, encoding: 'utf8' }, (err, stdout) => {
        let p = String(stdout || '').trim();
        if (/^[A-Za-z0-9+/=\r\n]+$/.test(p) && p.length % 4 === 0) {
          try { p = Buffer.from(p, 'base64').toString('utf8'); } catch {}
        }
        if (err) return sendJSON(res, 200, { ok: false, error: String(err.message || err) });
        if (!p) return sendJSON(res, 200, { ok: false, canceled: true });
        return sendJSON(res, 200, { ok: true, path: p });
      });
      return;
    }
    // 内置极速下载：POST 启动，GET 查进度（智能选源+512路下探+分片续传+校验）
    if (pathOnly === '/api/dl/start' && req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      await new Promise((r) => req.on('end', r));
      let p = {};
      try { p = JSON.parse(body) || {}; } catch {}
      const fullName = String(p.fullName || '').replace(/[^A-Za-z0-9._\-\/]/g, '');
      if (!/^[^/]+\/[^/]+$/.test(fullName)) return sendJSON(res, 400, { ok: false, error: '无效的项目全名' });
      const branch = String(p.branch || 'HEAD');
      const dlDir = getDownloadDir();
      try { fs.mkdirSync(dlDir, { recursive: true }); } catch {}
      let url, outPath, kind = 'source', assetName = '';
      let asset = null;
      try { asset = await github.findReleaseAsset(fullName); } catch {}
      if (asset && asset.url) {
        kind = 'release';
        assetName = asset.name;
        url = asset.url;
        const clean = String(asset.name).replace(/[\\/:*?"<>|]/g, '_');
        outPath = path.join(dlDir, clean);
      } else {
        url = fastdownload.sourceZipUrl(fullName, branch);
        const safeName = fullName.replace(/[\/\\]/g, '_');
        outPath = path.join(dlDir, safeName + '.zip');
      }
      const job = fastdownload.startJob(url, outPath, fullName);
      return sendJSON(res, 200, {
        ok: true, id: job.id, url, outPath, kind, assetName,
        note: kind === 'release' ? '正在下载项目 Release 安装包' : '该项目未发布可执行安装包，已改为下载源码 zip',
      });
    }
    if (pathOnly === '/api/dl/status' && req.method === 'GET') {
      const m = urlPath.match(/[?&]id=([^&]+)/);
      const id = m ? decodeURIComponent(m[1]) : '';
      const job = fastdownload.getJob(id);
      if (!job) return sendJSON(res, 404, { ok: false, error: '任务不存在或已结束' });
      return sendJSON(res, 200, {
        ok: true, id: job.id, status: job.status, pct: job.pct,
        downloaded: job.downloaded, total: job.total, mirror: job.mirror, speed: job._speed || 0,
        error: job.error, outPath: job.outPath, label: job.label,
        paused: job.status === 'paused',
      });
    }
    if (pathOnly === '/api/dl/list' && req.method === 'GET') {
      // 下载中心：一次性返回全部任务，前端统一渲染进度 / 成功 / 失败
      const jobs = fastdownload.listJobs().map((j) => ({
        id: j.id, status: j.status, pct: j.pct, label: j.label,
        downloaded: j.downloaded, total: j.total, mirror: j.mirror, speed: j._speed || 0,
        error: j.error, outPath: j.outPath,
        startedAt: j.startedAt, finishedAt: j.finishedAt,
        paused: j.status === 'paused',
      }));
      return sendJSON(res, 200, { ok: true, jobs });
    }
    if ((pathOnly === '/api/dl/pause' || pathOnly === '/api/dl/resume' || pathOnly === '/api/dl/retry' || pathOnly === '/api/dl/delete') && req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      await new Promise((r) => req.on('end', r));
      let p = {};
      try { p = JSON.parse(body) || {}; } catch {}
      const id = String(p.id || '');
      if (!id) return sendJSON(res, 400, { ok: false, error: '缺少任务 id' });
      if (pathOnly === '/api/dl/pause') {
        const job = fastdownload.pauseJob(id);
        if (!job) return sendJSON(res, 404, { ok: false, error: '任务不存在' });
        return sendJSON(res, 200, { ok: true, id, status: job.status });
      }
      if (pathOnly === '/api/dl/resume') {
        const job = fastdownload.resumeJob(id);
        if (!job) return sendJSON(res, 404, { ok: false, error: '任务不存在' });
        return sendJSON(res, 200, { ok: true, id, status: job.status });
      }
      if (pathOnly === '/api/dl/retry') {
        // 失败重试：先删旧任务（清理残留 .part/.kongai-parts），再复用原 url / 路径 / 名称起新任务。
        // 顺序不能反：新旧任务同 outPath，若先起新任务再删旧任务，删除动作会误删新任务刚写的文件。
        const old = fastdownload.getJob(id);
        if (!old) return sendJSON(res, 404, { ok: false, error: '任务不存在' });
        const url = old.url, outPath = old.outPath, label = old.label;
        fastdownload.deleteJob(id);
        const job = fastdownload.startJob(url, outPath, label);
        return sendJSON(res, 200, { ok: true, id: job.id, outPath: job.outPath });
      }
      const r = fastdownload.deleteJob(id);
      return sendJSON(res, r.ok ? 200 : 404, Object.assign({ id }, r));
    }
    return serveStatic(req, res, urlPath);
  } catch (e) {
    return sendJSON(res, 500, { ok: false, error: String(e && e.message || e) });
  }
});

const AUTO_REFRESH_MS = 10 * 60 * 1000; // 每 10 分钟静默自动更新一次（对齐缓存新鲜度，解决"数据不新鲜"反馈）
let lastAutoAt = 0;

/** 定时自动刷新：只更新数据、不推送前端，用户切回来或下次打开即为最新。
 *  已有手动/其他构建在跑时跳过本轮，绝不并发重复抓取。 */
function scheduleAutoRefresh() {
  const timer = setInterval(() => {
    const cached = github.readCache();
    const stale = !cached || !cached.ts || (Date.now() - cached.ts >= AUTO_REFRESH_MS);
    if (!stale) return;           // 数据还新鲜，跳过
    if (startBackgroundBuild(false)) {
      lastAutoAt = Date.now();
      console.log('[自动更新] 后台静默刷新已触发', new Date().toLocaleString('zh-CN'));
    }
  }, AUTO_REFRESH_MS);
  if (timer.unref) timer.unref();
}

server.listen(PORT, HOST, () => {
  console.log(`孔爱-AI观测站服务已启动 http://${HOST}:${PORT}`);
  // 实时热度后台预热（Trending 快 + Archive 真实 star 事件），不阻塞首屏
  try { realtime.start(); } catch {}
  // 启动后台预热：不阻塞首屏
  if (!github.readCache()) startBackgroundBuild(false);
  // 开机若缓存已过期（超过 30 分钟），立即静默补一次，保证「打开即最新」
  const cached = github.readCache();
  if (cached && cached.ts && (Date.now() - cached.ts >= AUTO_REFRESH_MS)) {
    if (startBackgroundBuild(false)) {
      lastAutoAt = Date.now();
      console.log('[自动更新] 检测到缓存过期，启动即刷新', new Date().toLocaleString('zh-CN'));
    }
  }
  scheduleAutoRefresh();
  // 多源融合层：缓存过期即后台静默刷新（默认 6h），不阻塞首屏
  try {
    const ss = sources.status();
    if (ss.stale) { startSourcesRefresh(false); console.log('[多源融合] 启动即刷新全源', new Date().toLocaleString('zh-CN')); }
  } catch {}
  // 分级调度：多源清单 6h 一次；GitHub 榜单沿用 10min
  const sourcesTimer = setInterval(() => {
    try { if (sources.status().stale) startSourcesRefresh(false); } catch {}
  }, sources.DEFAULT_TTL);
  if (sourcesTimer.unref) sourcesTimer.unref();
});

/** 端口竞态兜底：即使启动前探测过，仍可能在这瞬间被别的进程抢占。
 *  这里捕获 EADDRINUSE 并自动往后找一个空闲端口重启，绝不抛未捕获异常弹英文崩溃框。 */
server.on('error', (e) => {
  if (e && e.code === 'EADDRINUSE') {
    const next = Number(PORT) + 1;
    console.warn('[端口占用] ' + PORT + ' 被占用，自动切换到 ' + next);
    PORT = next;
    process.env.OBS_PORT = String(PORT);
    server.listen(PORT, HOST);
  } else {
    console.error('[服务错误]', e && e.message || e);
  }
});
