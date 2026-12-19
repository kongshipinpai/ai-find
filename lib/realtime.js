'use strict';
/**
 * 孔爱-AI观测站 · 实时热度模块
 * 双轨数据源（调研 GitHub + 全球论坛后落地）：
 *  - 真实增量轨：GitHub Archive（data.githubarchive.org/YYYY-MM-DD-HH.json.gz）
 *    归档全部公开事件，WatchEvent = 一次 star，秒级时间戳。后台每 10 分钟拉最近 1 小时，
 *    聚合出「最近 1 小时真实涨星榜」。单文件约 4.5MB gzip，不阻塞界面。
 *  - 快速热度轨：GitHub Trending 开源实现（doforce/github-trending，MIT）的公开 API，
 *    change 字段即该周期真实新增 star；替代直连静态页，避免 /sponsors/ 链接被误抓成仓库。
 * 结果缓存在内存 + data/realtime.json，接口秒级返回，绝不让用户等 24 秒下载。
 */
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const DATA_DIR = path.join(__dirname, '..', 'data');
const CACHE_FILE = path.join(DATA_DIR, 'realtime.json');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) KongAI-Observatory/1.0';
const REFRESH_MS = 10 * 60 * 1000;   // 后台每 10 分钟刷新一次真实增量榜
const ARCHIVE_MAX_BYTES = 32 * 1024 * 1024; // 单小时 gz 上限 32MB，防异常超大

let cache = null;
let refreshing = false;
let timer = null;

function readCache() {
  if (cache) return cache;
  try { cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch { cache = null; }
  return cache;
}
function writeCache(obj) {
  cache = obj;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(CACHE_FILE + '.tmp', JSON.stringify(obj));
    fs.renameSync(CACHE_FILE + '.tmp', CACHE_FILE);
  } catch {}
}

function get(url, timeoutMs, acceptEncoding) {
  return new Promise((resolve) => {
    const lib = url.startsWith('https:') ? https : http;
    const headers = { 'User-Agent': UA };
    if (acceptEncoding) headers['Accept-Encoding'] = acceptEncoding;
    let done = false;
    const finish = (r) => { if (!done) { done = true; resolve(r); } };
    const req = lib.get(url, { headers, timeout: timeoutMs }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return get(new URL(res.headers.location, url).toString(), timeoutMs, acceptEncoding).then(finish);
      }
      const chunks = [];
      let size = 0;
      res.on('data', (c) => {
        size += c.length;
        if (size > ARCHIVE_MAX_BYTES) { try { res.destroy(); } catch {} return; }
        chunks.push(c);
      });
      res.on('end', () => finish({ status: res.statusCode, buf: Buffer.concat(chunks), headers: res.headers }));
      res.on('error', () => finish({ status: 0, buf: Buffer.alloc(0) }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', () => finish({ status: 0, buf: Buffer.alloc(0) }));
  });
}

/** 拉最近 N 小时的 Archive gz，聚合 WatchEvent 得到真实涨星榜。
 *  默认 3 小时：最新 1 小时归档常未生成（偶发 events=0），往前多兜 2 小时保证有真实数据。 */
async function fetchArchiveStars(hours = 3) {
  const now = new Date();
  const out = new Map(); // fullName -> { stars, lastAt }
  let events = 0, okHours = 0;
  for (let i = 1; i <= hours; i++) {
    const t = new Date(now.getTime() - i * 3600000);
    const stamp = t.toISOString().slice(0, 13).replace('T', '-'); // YYYY-MM-DD-HH
    const url = 'https://data.githubarchive.org/' + stamp + '.json.gz';
    const r = await get(url, 45000);
    if (r.status !== 200 || !r.buf.length) continue;
    let text;
    try { text = zlib.gunzipSync(r.buf).toString('utf8'); } catch { continue; }
    okHours++;
    for (const line of text.split('\n')) {
      if (!line || line.indexOf('"WatchEvent"') < 0) continue;
      try {
        const ev = JSON.parse(line);
        if (ev.type !== 'WatchEvent') continue;
        const name = ev.repo && ev.repo.name;
        if (!name) continue;
        events++;
        const cur = out.get(name) || { stars: 0, lastAt: '' };
        cur.stars++;
        if (ev.created_at > cur.lastAt) cur.lastAt = ev.created_at;
        out.set(name, cur);
      } catch {}
    }
  }
  const list = Array.from(out.entries())
    .map(([fullName, v]) => ({ fullName, stars: v.stars, lastAt: v.lastAt }))
    .sort((a, b) => b.stars - a.stars)
    .slice(0, 100);
  return { ok: okHours > 0, list, events, hours: okHours, window: hours + 'h' };
}

/** 抓 GitHub Trending 榜单：抄 doforce/github-trending 开源实现（MIT）的公开 API，
 *  用 change 字段作为真实新增 star。不再用正则扫 HTML——那会把 /sponsors/ 赞助链接
 *  误当仓库（实测会混进 sponsors/xxx 假项目）。 */
const TRENDING_API = 'https://trend.doforce.dpdns.org/repo';
async function fetchTrending() {
  const r = await get(TRENDING_API + '?since=daily', 15000);
  if (r.status !== 200 || !r.buf.length) return { ok: false, list: [] };
  let arr;
  try { arr = JSON.parse(r.buf.toString('utf8')); } catch { return { ok: false, list: [] }; }
  if (!Array.isArray(arr)) return { ok: false, list: [] };
  const list = [];
  for (const x of arr) {
    const full = String(x && x.repo || '').replace(/^\/+/, '').trim();
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(full) || full.startsWith('sponsors/')) continue;
    const change = Number(x.change);
    list.push({ fullName: full, starsToday: Number.isFinite(change) && change > 0 ? change : 0 });
  }
  return { ok: list.length > 0, list };
}

/** 后台刷新：Trending 每次都刷（快），Archive 每 10 分钟刷一次（慢）。 */
async function refresh(force) {
  if (refreshing) return getStatus();
  refreshing = true;
  const started = Date.now();
  try {
    const trending = await fetchTrending();
    const prev = readCache();
    const archiveFresh = prev && prev.archive && prev.archive.ts && (Date.now() - prev.archive.ts < REFRESH_MS);
    let archive = prev && prev.archive ? prev.archive : { ok: false, list: [], ts: 0 };
    if (force || !archiveFresh) {
      const a = await fetchArchiveStars(3);
      archive = { ok: a.ok, list: a.list, events: a.events, window: a.window, ts: Date.now() };
    }
    writeCache({
      ok: true,
      updatedAt: new Date().toLocaleString('zh-CN', { hour12: false }),
      refreshedAt: Date.now(),
      tookMs: Date.now() - started,
      trending,
      archive,
    });
  } catch (e) {
    // 失败保留上次数据，只在状态里记一笔
    const prev = readCache();
    if (prev) writeCache(Object.assign({}, prev, { lastError: String(e && e.message || e) }));
  } finally {
    refreshing = false;
  }
  return getStatus();
}

function getStatus() {
  const c = readCache();
  if (!c) return { ok: false, message: '实时数据尚未就绪，正在后台获取' };
  return {
    ok: true,
    updatedAt: c.updatedAt,
    refreshedAt: c.refreshedAt,
    tookMs: c.tookMs,
    refreshing,
    trending: c.trending || { ok: false, list: [] },
    archive: c.archive || { ok: false, list: [], ts: 0 },
    lastError: c.lastError || '',
    source: 'GitHub Archive (WatchEvent) + GitHub Trending',
  };
}

/** 启动后台定时刷新：立即拉一次（Trending 快、Archive 后台慢），后续每 10 分钟。 */
function start() {
  if (timer) return;
  refresh(false);
  timer = setInterval(() => refresh(false), REFRESH_MS);
  if (timer.unref) timer.unref();
}

module.exports = { start, refresh, getStatus, fetchArchiveStars, fetchTrending };
