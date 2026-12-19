'use strict';
/**
 * 孔爱-AI观测站 · 多源融合层 (sources.js)
 * ------------------------------------------------------------------
 * 目的：解决「收录不全 + 更新不及时」两大痛点。
 * 原数据层只抓 GitHub Search（26 类 topic + star 切片），收录面窄、依赖单一接口。
 * 本层在不动前端契约的前提下，接入 5 类可批量获取的公开数据源，统一映射为
 * 与 normalizeRepo 兼容的条目结构，并给每条打 source 字段标注来源。
 *
 * 数据源（2026-12-20 实测可达性）：
 *  - winget-pkgs：api.github.com git tree（一次拿全量清单路径），需镜像绕限流
 *  - Scoop：api.github.com git tree（bucket/*.json 清单）
 *  - Chocolatey：OData atom+xml（仅返回 XML，Accept 用通配符）
 *  - Repology：/api/v1/projects/ 全量（544KB，约 85s，必须后台定时+缓存）
 *  - Gitee：api/v5（国内可达，补充中文开源项目）
 *
 * 更新策略（分级 + 缓存优先，绝不阻塞界面）：
 *  - 全源后台抓取间隔可配（默认 6 小时），失败自动回退上次成功缓存
 *  - ETag 条件请求：命中 304 不重写缓存、不触发下游重算
 *  - 每条缓存带 ts，前端读缓存秒开；到期由上层调度静默刷新
 *  - 所有抓取严格限时（单源 12s / Repology 90s），超时即放弃、保住已有数据
 */
const fs = require('fs');
const path = require('path');
const https = require('https');
const zlib = require('zlib');

const DATA_DIR = path.join(__dirname, '..', 'data');
const CACHE_FILE = path.join(DATA_DIR, 'sources-cache.json');
const TOKEN_FILE = path.join(DATA_DIR, 'token.txt');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) KongAi-Observatory/1.0';
const API_MIRRORS = [
  'https://v4.gh-proxy.org/',
  'https://cdn.gh-proxy.org/',
  'https://ghproxy.icu/',
  'https://v6.gh-proxy.org/',
  '',
];
const SOURCE_TYPES = ['winget', 'scoop', 'chocolatey', 'repology', 'gitee'];
const DEFAULT_TTL = 6 * 60 * 60 * 1000; // 6 小时全源刷新
const REPOLOGY_TIMEOUT = 150000;

function ensureDir() { try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch {} }
function readJSON(file, fallback) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; } }
function writeJSON(file, obj) {
  ensureDir();
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj), 'utf8');
  fs.renameSync(tmp, file);
}
function token() {
  try { const e = (process.env.GITHUB_TOKEN || '').trim(); if (e) return e; } catch {}
  try { return (fs.readFileSync(TOKEN_FILE, 'utf8') || '').trim(); } catch { return ''; }
}

function get(url, opts = {}) {
  return new Promise((resolve) => {
    const timeout = opts.timeout || 12000;
    let done = false;
    const finish = (r) => { if (!done) { done = true; resolve(r); } };
    const lib = url.startsWith('https:') ? https : require('http');
    const h = Object.assign({ 'User-Agent': UA, 'Accept': opts.accept || 'application/json, */*', 'Accept-Encoding': 'gzip, deflate' }, opts.headers || {});
    const t = token();
    if (t && /api\.github\.com/.test(url)) h.Authorization = 'Bearer ' + t;
    if (opts.etag) h['If-None-Match'] = opts.etag;
    const req = lib.get(url, { headers: h }, (res) => {
      const chunks = [];
      const enc = res.headers['content-encoding'];
      let stream = res;
      try {
        if (enc === 'gzip') stream = res.pipe(zlib.createGunzip());
        else if (enc === 'deflate') stream = res.pipe(zlib.createInflate());
      } catch (e) { return finish({ status: 0, body: '', headers: {}, error: String(e && e.message || e) }); }
      const fail = (e) => { try { res.destroy(); } catch {} try { stream.destroy(); } catch {} finish({ status: 0, body: '', headers: {}, error: String(e && e.message || e) }); };
      stream.on('error', fail); res.on('error', fail); res.on('aborted', () => fail(new Error('aborted')));
      stream.on('data', (c) => chunks.push(c));
      stream.on('end', () => finish({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8'), headers: res.headers }));
    });
    req.setTimeout(timeout, () => req.destroy(new Error('超时')));
    req.on('error', (e) => finish({ status: 0, body: '', headers: {}, error: String(e.message || e) }));
  });
}

/** GitHub API 走镜像池+官方，任一 200 即返回；带 token 优先官方（配额足）。
 *  并发所有通道，首个 200 立刻 resolve（Promise.any 语义），不串行等待慢镜像。 */
async function getGithub(url, timeout) {
  const t = token();
  const urls = t ? [url].concat(API_MIRRORS.filter(Boolean).map((m) => m + url)) : API_MIRRORS.map((m) => (m ? m + url : url));
  let settled = 0;
  return Promise.any(urls.map((u) => get(u, { timeout: timeout || 12000 }).then((r) => {
    if (r.status === 200) return r;
    throw new Error('status ' + r.status);
  }))).catch(async () => {
    // 全部非 200：返回第一个有响应体的（诊断用），否则空
    for (const u of urls) { const r = await get(u, { timeout: 6000 }); if (r.status) return r; }
    return { status: 0, body: '', headers: {} };
  });
}

function parseWingetTree(body, prefix) {
  const root = JSON.parse(body);
  const items = Array.isArray(root.tree) ? root.tree : [];
  const apps = new Map();
  const pre = prefix ? String(prefix).replace(/\/$/, '') + '/' : '';
  for (const it of items) {
    if (it.type !== 'blob') continue;
    const p = pre + String(it.path || '');
    if (!/^manifests\//.test(p)) continue;
    // 全量树：manifests/<首字母>/<发布者>/<包名>/<版本>/<文件>.yaml
    // 子树(prefix=manifests/<ch>)：<发布者>/<包名>/<版本>/<文件>.yaml
    const seg = p.split('/');
    if (seg.length < 5) continue;
    const publisher = seg[2];
    const name = seg[3];
    const version = seg[4];
    const key = (publisher + '/' + name).toLowerCase();
    if (!apps.has(key)) apps.set(key, { id: 'winget:' + publisher + '.' + name, fullName: publisher + '/' + name, name, publisher, version, source: 'winget', url: 'https://winget.tech/' });
  }
  return Array.from(apps.values());
}
function parseScoopTree(body) {
  const root = JSON.parse(body);
  const items = Array.isArray(root.tree) ? root.tree : [];
  const apps = [];
  for (const it of items) {
    if (it.type !== 'blob') continue;
    const p = String(it.path || '');
    if (!/^bucket\/.+\.json$/.test(p)) continue;
    let name = p.slice(7, -5);
    if (!name) continue;
    apps.push({ id: 'scoop:' + name, fullName: name, name, source: 'scoop', url: 'https://scoop.sh/#/apps?q=' + encodeURIComponent(name) });
  }
  return apps;
}
function parseChocoXml(body) {
  const apps = new Map();
  const entries = body.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  const strip = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
  for (const e of entries) {
    const pick = (tag) => {
      const m = e.match(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>', 'i'));
      return m ? strip(m[1]) : '';
    };
    const id = pick('title') || pick('d:Title'); // <title type="text">包名</title>
    if (!id || /^https?:\/\//.test(id)) continue;
    const version = pick('d:Version') || pick('Version');
    const downloads = Number(pick('d:DownloadCount') || pick('DownloadCount')) || 0;
    const prev = apps.get(id.toLowerCase());
    if (prev && (Number(prev.downloads) || 0) >= downloads) continue; // 同包多版本只留下载最高（最新）
    apps.set(id.toLowerCase(), {
      id: 'chocolatey:' + id, fullName: id, name: id,
      publisher: pick('author') || pick('name'),
      version, desc: pick('summary').slice(0, 300), downloads,
      source: 'chocolatey', url: 'https://community.chocolatey.org/packages/' + encodeURIComponent(id),
    });
  }
  return Array.from(apps.values());
}
function dedupeById(arr) {
  const m = new Map();
  for (const it of arr) { const k = String(it.id || it.fullName).toLowerCase(); if (!m.has(k)) m.set(k, it); }
  return Array.from(m.values());
}
function parseRepology(body) {
  const root = JSON.parse(body);
  const apps = [];
  for (const name of Object.keys(root)) {
    const rows = Array.isArray(root[name]) ? root[name] : [];
    if (!rows.length) continue;
    const win = rows.find((r) => /^(winget|chocolatey|scoop|homebrew|vcpkg|nuget)$/.test(r.repo)) || rows[0];
    apps.push({ id: 'repology:' + name, fullName: name, name: name, version: win.version || '', source: 'repology', repo: win.repo || '', url: 'https://repology.org/project/' + encodeURIComponent(name) + '/versions' });
  }
  return apps;
}
function parseGitee(body) {
  const root = JSON.parse(body);
  const arr = Array.isArray(root) ? root : [];
  return arr.filter((r) => r && r.full_name).map((r) => ({
    id: 'gitee:' + r.full_name,
    fullName: r.full_name,
    name: r.name || r.full_name,
    desc: String(r.description || '').slice(0, 300),
    stars: Number(r.stargazers_count) || 0,
    source: 'gitee',
    url: r.html_url || ('https://gitee.com/' + r.full_name),
    updated: r.pushed_at || r.updated_at || '',
  }));
}

/** 把多源软件按名称关键词映射到现有 26 类；未命中归入 devtools。 */
const CATEGORY_HINTS = {
  ai: ['ai', 'gpt', 'llm', 'agent', 'chatbot', 'copilot', 'diffusion', 'stable-diffusion', 'comfyui'],
  llm: ['llama', 'ollama', 'transformers', 'openai', 'claude', 'gemini', 'qwen', 'deepseek'],
  ml: ['pytorch', 'tensorflow', 'scikit', 'numpy', 'pandas', 'xgboost', 'jax'],
  devtools: ['git', 'vscode', 'vim', 'neovim', 'terminal', 'shell', 'debug', 'ide', 'editor', 'cli'],
  web: ['react', 'vue', 'angular', 'django', 'flask', 'spring', 'express', 'next', 'nuxt'],
  frontend: ['css', 'tailwind', 'bootstrap', 'ui', 'component', 'design', 'icon', 'font'],
  database: ['mysql', 'postgres', 'redis', 'mongodb', 'sqlite', 'clickhouse', 'elasticsearch', 'db'],
  security: ['security', 'scan', 'vuln', 'pentest', 'firewall', 'encrypt', 'password', 'nmap', 'burp'],
  devops: ['docker', 'kubernetes', 'k8s', 'helm', 'terraform', 'nginx', 'ansible', 'jenkins', 'ci'],
  productivity: ['note', 'todo', 'office', 'pdf', 'markdown', 'obsidian', 'notion', 'task'],
  game: ['game', 'minecraft', 'unity', 'godot', 'steam', 'emulator'],
  viz: ['chart', 'graph', 'plot', 'dashboard', 'grafana', 'kibana', 'tableau'],
  mobile: ['android', 'ios', 'flutter', 'react-native', 'apk', 'mobile'],
  desktop: ['desktop', 'electron', 'wpf', 'qt', 'tauri', 'winform', ' tray'],
  robotics: ['robot', 'ros', 'drone', 'slam'],
  blockchain: ['blockchain', 'bitcoin', 'ethereum', 'web3', 'crypto', 'solana'],
  iot: ['iot', 'mqtt', 'embedded', 'arduino', 'raspberry', 'esp32'],
  compiler: ['compiler', 'rust', 'go', 'python', 'java', 'kotlin', 'gcc', 'clang', 'llvm', 'node'],
  media: ['video', 'audio', 'ffmpeg', 'stream', 'music', 'podcast', 'youtube', 'bilibili'],
  image: ['image', 'photo', 'gimp', 'opencv', 'ocr', 'screenshot', 'png', 'jpg'],
  testing: ['test', 'pytest', 'jest', 'selenium', 'playwright', 'cypress', 'benchmark'],
  search: ['search', 'elasticsearch', 'meilisearch', 'algolia', 'solr', 'lucene'],
  network: ['proxy', 'vpn', 'network', 'dns', 'curl', 'wget', 'download', 'clash', 'v2ray'],
  education: ['learn', 'course', 'tutorial', 'book', 'education', 'school'],
  awesome: ['awesome', 'list', 'resources', 'collection', 'cheatsheet'],
  browser: ['browser', 'chrome', 'firefox', 'extension', 'plugin', 'userscript', 'tampermonkey'],
};
function mapCategory(app) {
  const s = ((app.name || '') + ' ' + (app.desc || '') + ' ' + (app.publisher || '')).toLowerCase();
  let best = 'devtools', score = 0;
  for (const [cat, words] of Object.entries(CATEGORY_HINTS)) {
    const n = words.reduce((a, w) => a + (s.includes(w) ? 1 : 0), 0);
    if (n > score) { score = n; best = cat; }
  }
  return best;
}

const SOURCE_META = {
  winget: { label: 'winget 清单', home: 'https://winget.tech/' },
  scoop: { label: 'Scoop 清单', home: 'https://scoop.sh/' },
  chocolatey: { label: 'Chocolatey', home: 'https://community.chocolatey.org/' },
  repology: { label: 'Repology', home: 'https://repology.org/' },
  gitee: { label: 'Gitee', home: 'https://gitee.com/' },
};

async function fetchSource(type, old) {
  const prev = old && old.sources && old.sources[type] ? old.sources[type] : null;
  const etag = prev && prev.etag;
  let r;
  switch (type) {
    case 'winget': {
      // 全量递归树 10MB+ 在弱网必超时（实测只拿到旧缓存的 1089 条）。
      // 直接按首字母取子树（每份 ~500KB），分批并发；与旧缓存合并去重，只增不减。
      const letters = '0123456789abcdefghijklmnopqrstuvwxyz'.split('');
      const all = [];
      const fetchBatch = (batch) => Promise.all(batch.map((ch) =>
        getGithub('https://api.github.com/repos/microsoft/winget-pkgs/git/trees/master:manifests/' + ch + '?recursive=1', 25000)));
      for (let i = 0; i < letters.length; i += 6) {
        const batch = letters.slice(i, i + 6);
        let rs = await fetchBatch(batch);
        if (!rs.some((rr) => rr.status === 200)) rs = await fetchBatch(batch); // 整批失败重试一次
        for (let j = 0; j < rs.length; j++) {
          const rr = rs[j];
          if (rr.status !== 200) continue;
          try { all.push(...parseWingetTree(rr.body, 'manifests/' + batch[j])); } catch {}
        }
      }
      const seen = new Set(); const uniq = [];
      const oldItems = prev && Array.isArray(prev.items) ? prev.items : [];
      for (const it of oldItems.concat(all)) { if (!seen.has(it.id)) { seen.add(it.id); uniq.push(it); } }
      if (uniq.length) return { items: uniq, ts: Date.now(), tree: 'per-letter', new: all.length };
      return prev || { items: [], ts: 0, error: 'winget per-letter failed' };
    }
    case 'scoop':
      r = await getGithub('https://api.github.com/repos/ScoopInstaller/Main/git/trees/master?recursive=1', 20000);
      if (r.status !== 200) return prev || { items: [], ts: 0, error: 'scoop tree ' + r.status };
      return { items: parseScoopTree(r.body), ts: Date.now() };
    case 'chocolatey': {
      // OData Atom feed 每页硬上限 40 条（$top 更大无效），$skip 有效；
      // 抓 25 页 ≈ 1000 包。按原始 entry 数判断翻页，不能按去重后的 batch 数，
      // 否则同包多版本去重后 <40 会误判为末页提前退出。
      const all = [];
      const seenIds = new Set();
      for (let page = 0; page < 25; page++) {
        const skip = page * 40;
        const rr = await get('https://community.chocolatey.org/api/v2/Packages()?$orderby=Id&$skip=' + skip + '&$top=40', { accept: '*/*', timeout: 20000 });
        if (rr.status !== 200 || !/<entry>/.test(rr.body)) break;
        const entryCount = (rr.body.match(/<entry>/g) || []).length;
        const batch = parseChocoXml(rr.body);
        for (const it of batch) { if (!seenIds.has(it.id)) { seenIds.add(it.id); all.push(it); } }
        if (entryCount < 40) break;
      }
      return all.length ? { items: all, ts: Date.now() } : (prev || { items: [], ts: 0, error: 'choco empty' });
    }
    case 'repology': {
      // 全量约 540KB，慢网络易超时；失败重试 1 次，仍失败则回退上次缓存
      let rr = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        rr = await get('https://repology.org/api/v1/projects/', { accept: 'application/json', timeout: REPOLOGY_TIMEOUT, etag });
        if (rr.status === 200 || rr.status === 304) break;
      }
      const r = rr || { status: 0, body: '' };
      if (r.status === 304 && prev) return Object.assign({}, prev, { checkedAt: Date.now() });
      if (r.status !== 200) return prev || { items: [], ts: 0, error: 'repology ' + r.status };
      try { return { items: parseRepology(r.body), ts: Date.now(), etag: r.headers && r.headers.etag }; }
      catch (e) { return prev || { items: [], ts: 0, error: 'repology parse ' + String(e && e.message || e) }; }
    }
    case 'gitee':
      // Gitee 搜索 API 无 token 返回空数组（实测），仅配置 GITEE_TOKEN 时启用；
      // 否则降级跳过，避免每次空跑浪费配额。可作为种子库补充的预留通道。
      if (!process.env.GITEE_TOKEN) return prev || { items: [], ts: 0, error: 'gitee 需 GITEE_TOKEN（默认跳过）' };
      r = await get('https://gitee.com/api/v5/search/repositories?q=' + encodeURIComponent(process.env.GITEE_QUERY || 'ai') + '&per_page=100&access_token=' + process.env.GITEE_TOKEN, { timeout: 15000 });
      if (r.status !== 200) return prev || { items: [], ts: 0, error: 'gitee ' + r.status };
      return { items: parseGitee(r.body), ts: Date.now() };
    default:
      return null;
  }
}

function toObsItem(app) {
  const cat = mapCategory(app);
  const name = String(app.name || app.fullName || '').slice(0, 60);
  return {
    id: app.id,
    fullName: app.fullName,
    name: name,
    cnName: name,
    intro: app.desc || (app.version ? ('版本 ' + app.version + ' · 来源 ' + (SOURCE_META[app.source] || {}).label) : ('来源 ' + (SOURCE_META[app.source] || {}).label)),
    detail: app.desc || (app.publisher ? ('发布者：' + app.publisher) : ''),
    desc: app.desc || '',
    descEn: String(app.desc || '').slice(0, 300),
    topicsEn: [],
    langEn: '',
    lang: '多平台',
    stars: Number(app.stars) || 0,
    forks: 0,
    watchers: 0,
    issues: 0,
    topics: [(SOURCE_META[app.source] || {}).label || app.source],
    url: app.url || '',
    homepage: '',
    license: '',
    updated: app.updated || '',
    created: '',
    archived: false,
    downloads: Number(app.downloads) || 0,
    downloadsEstimated: false,
    starsToday: 0,
    risingEstimated: true,
    delta: 0,
    source: app.source,
    sourceLabel: (SOURCE_META[app.source] || {}).label || app.source,
    version: app.version || '',
    categories: [cat],
  };
}

/** 读取融合后的条目：缓存优先，返回 {items, byCategory, meta} */
function readMerged() {
  const cache = readJSON(CACHE_FILE, null);
  const byCat = {};
  const items = [];
  const seen = new Set();
  if (cache && cache.sources) {
    for (const type of SOURCE_TYPES) {
      const s = cache.sources[type];
      if (!s || !Array.isArray(s.items)) continue;
      for (const app of s.items) {
        const key = String(app.id || app.fullName).toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        const it = toObsItem(app);
        items.push(it);
        for (const c of it.categories) (byCat[c] = byCat[c] || []).push(it);
      }
    }
  }
  return { items, byCategory: byCat, meta: cache ? cache.meta || {} : {}, ts: cache && cache.ts || 0 };
}

/** 后台抓取全部数据源；失败源回退上次缓存；成功则原子写回。
 *  Repology 全量约 85-150s，独立后台跑（不阻塞主流程），完成后单独合并写回。 */
const FAST_TYPES = ['winget', 'scoop', 'chocolatey', 'gitee'];
let repologyRunning = false;
function writeMergedCache(sources) {
  const out = { ts: Date.now(), sources, meta: { total: 0, bySource: {} } };
  const seen = new Set(); let n = 0;
  for (const type of SOURCE_TYPES) {
    const s = sources[type];
    if (!s || !Array.isArray(s.items)) continue;
    out.meta.bySource[type] = s.items.length;
    for (const it of s.items) { const k = String(it.id || it.fullName).toLowerCase(); if (!seen.has(k)) { seen.add(k); n++; } }
  }
  out.meta.total = n;
  writeJSON(CACHE_FILE, out);
  return n;
}
function refreshRepologyAsync(old) {
  if (repologyRunning) return;
  repologyRunning = true;
  fetchSource('repology', old).then((r) => {
    if (!r) return;
    const c = readJSON(CACHE_FILE, null) || { sources: {} };
    c.sources = c.sources || {};
    c.sources.repology = r;
    writeMergedCache(c.sources);
  }).catch(() => {}).finally(() => { repologyRunning = false; });
}
async function refresh(opts = {}) {
  const force = opts.force === true;
  const old = readJSON(CACHE_FILE, null);
  if (!force && old && old.ts && (Date.now() - old.ts < DEFAULT_TTL)) return { cached: true, ts: old.ts };
  const sources = Object.assign({}, old && old.sources ? old.sources : {});
  const results = [];
  for (const type of FAST_TYPES) {
    try {
      const r = await fetchSource(type, old);
      if (r) { sources[type] = r; results.push(type + ':' + (Array.isArray(r.items) ? r.items.length : 'cached')); }
    } catch (e) { results.push(type + ':ERR ' + String(e && e.message || e).slice(0, 30)); }
  }
  const merged = writeMergedCache(sources);
  // Repology 独立后台补抓（首启或过期时），不阻塞本次返回
  const repStale = !old || !old.sources || !old.sources.repology || !old.sources.repology.ts || (Date.now() - old.sources.repology.ts >= DEFAULT_TTL);
  if (force || repStale) { refreshRepologyAsync(old); results.push('repology:后台抓取中'); }
  else results.push('repology:缓存');
  return { cached: false, ts: Date.now(), total: merged, results };
}

function status() {
  const c = readJSON(CACHE_FILE, null);
  return {
    ok: true,
    ts: c && c.ts || 0,
    ageMs: c && c.ts ? Date.now() - c.ts : null,
    ttlMs: DEFAULT_TTL,
    stale: !c || !c.ts || (Date.now() - c.ts >= DEFAULT_TTL),
    total: c && c.meta && c.meta.total || 0,
    bySource: (c && c.meta && c.meta.bySource) || {},
    sources: SOURCE_TYPES.map((t) => ({ type: t, label: (SOURCE_META[t] || {}).label || t, count: c && c.sources && c.sources[t] && Array.isArray(c.sources[t].items) ? c.sources[t].items.length : 0, ts: c && c.sources && c.sources[t] ? c.sources[t].ts : 0 })),
  };
}

module.exports = { readMerged, refresh, status, SOURCE_TYPES, CATEGORY_HINTS, SOURCE_META, CACHE_FILE, DEFAULT_TTL };
