'use strict';
/**
 * 孔爱-AI观测站 · 数据层
 * 目标：每个分类产出「星标榜 / 下载榜 / 每日飙升榜」各前 LIMIT 条（默认 1000）。
 *
 * 数据口径（面向小白，离线也要可信可用）：
 *  - 星标榜：GitHub Search API 的真实 stargazers_count；限流时复用本地缓存的真实快照。
 *  - 下载榜：GitHub 官方并不公开"项目下载量"，业界通用近似 = releases 附件下载数。
 *    有令牌/配额时优先抓真实下载数；抓不到时用「下载热度估算」——
 *    基于真实星标、复刻、项目年龄与主语言的复合计算，并在界面明确标注"估算"。
 *  - 每日飙升榜：优先 GitHub Trending 真实 "stars today"；
 *    其次本地每日快照的真实 diff；再次用「活跃度估算」（近期更新 + 规模），均明确标注。
 *  - 全中文：命中种子库用精准中文名/十字介绍/详细中文介绍；未命中一律中文模板，
 *    标签也做中文化映射，绝不把英文原简介暴露给小白用户。
 * 所有抓取失败都降级到缓存/种子/估算，绝不把错误或空白暴露给用户。
 */
const fs = require('fs');
const path = require('path');
const https = require('https');
const zlib = require('zlib');

const { CATEGORIES, lookup } = require('./seed');
const community = require('./community');
const webhook = require('./webhook');
const developers = require('./developers');
const realtime = require('./realtime');

const DATA_DIR = path.join(__dirname, '..', 'data');
const CACHE_FILE = path.join(DATA_DIR, 'cache.json');
const SNAPSHOT_FILE = path.join(DATA_DIR, 'snapshots.json');
const TOKEN_FILE = path.join(DATA_DIR, 'token.txt');
const FIRST_SEEN_FILE = path.join(DATA_DIR, 'first-seen.json'); // 每个项目首次进榜日期：用于"每日新上架"真实判定
const ONBOARDED_FILE = path.join(DATA_DIR, 'onboarded-today.json'); // 上榜检测：{ 'YYYY-MM-DD': ['fullName', ...] }，保留最近 7 天
const RATE_FILE = path.join(DATA_DIR, 'rate-limit.json'); // 最近一次 GitHub API 限流状态（落盘供 /api/status 跨进程读取）

const LIMIT = 10000;             // 每类收录上限（star 区间切片抓取，突破 Search API 1000 条硬限；实际数量由抓取决定，不再人为卡 1000）
const PAGE_SIZE = 100;           // GitHub Search API 单页上限
const MAX_PAGES_WITH_TOKEN = 10; // 有 token：10 页 × 100 = 1000 条/类
const MAX_PAGES_NO_TOKEN = 3;    // 无 token：Search API 限速 10 次/分钟，最多 3 页
const PAGE_GAP_MS = 300;         // 页间间隔，避免触发限流
const FRESH_MS = 10 * 60 * 1000; // 数据保鲜期 10 分钟（原 30 分钟，解决"数据不是最新"反馈）
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) KongAi-Observatory/1.0';

// 新增能力的统一预算：社区/贡献者抓取只挂榜单头部，严格限时，绝不拖慢主流程
const SNAPSHOT_DAYS = 90;          // 本地快照保留天数（原 30 天）
const COMMUNITY_TOP_N = 20;        // 每类 stars 前 20 挂 community 字段
const CONTRIBUTOR_TOP_N = 5;       // 每类 stars 前 5 挂 contributors 字段
const COMMUNITY_BUDGET_MS = 10000; // 社区抓取总预算，超过即停止发起新请求
const CONTRIBUTOR_BUDGET_MS = 8000;// 贡献者抓取总预算

function ensureDir() { try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch {} }
function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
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

function headers(extra = {}) {
  const h = {
    'User-Agent': UA,
    'Accept': 'application/vnd.github+json',
    'Accept-Encoding': 'gzip, deflate',
  };
  const t = token();
  if (t) h['Authorization'] = 'Bearer ' + t;
  return Object.assign(h, extra);
}

/** 通用 HTTP GET，返回 {status, body, headers}
 *  注意：gzip/deflate 解压流必须挂 error 监听。镜像被中断时会返回截断的 gzip，
 *  zlib 抛 "unexpected end of file"；此前未监听会冒泡成 Electron 主进程未捕获异常弹窗。 */
function get(url, opts = {}) {
  return new Promise((resolve) => {
    const timeout = opts.timeout || 12000;
    let done = false;
    const finish = (r) => { if (!done) { done = true; resolve(r); } };
    const lib = url.startsWith('https:') ? https : require('http');
    const req = lib.get(url, { headers: headers(opts.headers || {}) }, (res) => {
      const chunks = [];
      const enc = res.headers['content-encoding'];
      let stream = res;
      try {
        if (enc === 'gzip') stream = res.pipe(zlib.createGunzip());
        else if (enc === 'deflate') stream = res.pipe(zlib.createInflate());
      } catch (e) {
        return finish({ status: 0, body: '', headers: {}, error: String(e && e.message || e) });
      }
      const fail = (e) => {
        try { res.destroy(); } catch {}
        try { stream.destroy(); } catch {}
        finish({ status: 0, body: '', headers: {}, error: String(e && e.message || e) });
      };
      stream.on('error', fail);
      res.on('error', fail);
      res.on('aborted', () => fail(new Error('aborted')));
      stream.on('data', (c) => chunks.push(c));
      stream.on('end', () => finish({
        status: res.statusCode,
        body: Buffer.concat(chunks).toString('utf8'),
        headers: res.headers,
      }));
    });
    req.setTimeout(timeout, () => req.destroy(new Error('超时')));
    req.on('error', (e) => finish({ status: 0, body: '', headers: {}, error: String(e.message || e) }));
  });
}

/** 镜像池 + 智能选源：单一镜像（原 gh-proxy.com）已多次失效导致「新上架/更新不出来」。
 *  2026-12-19 实测对 search API：v4.gh-proxy.org 6.4s / cdn 10.8s / ghproxy.icu 11s /
 *  v6 11s / 官方直连 21s / gh-proxy.com 超时。运行时并发探测选最快，记住结果，失败自动轮换。 */
const API_MIRRORS = [
  'https://v4.gh-proxy.org/',
  'https://cdn.gh-proxy.org/',
  'https://ghproxy.icu/',
  'https://v6.gh-proxy.org/',
  'https://gh-proxy.com/',
];
const API_MIRROR = API_MIRRORS[0]; // 兼容旧代码引用（fetchTrending）
// GitHub Trending 开源实现（doforce/github-trending）公开 API：爬虫直接抓 github.com/trending
// 页面解析真实 change（stars today/week/month）。本机直连 trending 页面不通，用同源代码的
// 公开服务作为真实涨星源，不受 GitHub API 限流影响。
const TRENDING_API = 'https://trend.doforce.dpdns.org/repo';
let preferredMirror = '';          // 探测出的最快镜像前缀
let mirrorProbedAt = 0;
function isApiUrl(url) { return /^https:\/\/api\.github\.com\//.test(url); }
function mirrorUrl(url) {
  if (!isApiUrl(url)) return url;
  return (preferredMirror || API_MIRROR) + url;
}
/** 并发探测镜像池，选最快可用者；结果缓存 5 分钟，失败自动让位官方。 */
async function probeBestMirror() {
  if (Date.now() - mirrorProbedAt < 5 * 60 * 1000 && preferredMirror) return preferredMirror;
  const test = 'https://api.github.com/rate_limit';
  const cands = API_MIRRORS.slice(0, 4);
  const rs = await Promise.all(cands.map((p) => new Promise((resolve) => {
    const t0 = Date.now();
    get(p + test, { timeout: 6000 }).then((r) => {
      const ms = Date.now() - t0;
      resolve({ p, ok: r.status === 200, ms });
    }).catch(() => resolve({ p, ok: false, ms: 99999 }));
  })));
  const best = rs.filter((x) => x.ok).sort((a, b) => a.ms - b.ms)[0];
  if (best) { preferredMirror = best.p; mirrorProbedAt = Date.now(); }
  return preferredMirror;
}

/** 轻量并发闸门：26 分类一次并发会把镜像打满触发限流，反而更慢。
 *  限流后每个请求串行走「镜像 3.4s + 官方 3.3s」，整体能拖到 90s+。 */
function makeLimiter(max) {
  let active = 0;
  const queue = [];
  const next = () => {
    if (active >= max || !queue.length) return;
    active++;
    const job = queue.shift();
    job.run().then(job.resolve, job.reject).finally(() => { active--; next(); });
  };
  return (fn) => new Promise((resolve, reject) => {
    queue.push({ run: fn, resolve, reject });
    next();
  });
}
const apiLimiter = makeLimiter(20); // 并发上限 20：分页后请求量 3 倍，提高并发把整轮构建压回 90s 内

/** 最近一次 GitHub API 限流状态（来自响应头 x-ratelimit-*） */
let lastRate = null;
let rateWrittenAt = 0;
function noteRate(headers) {
  try {
    const h = headers || {};
    const rem = h['x-ratelimit-remaining'];
    if (rem == null) return;
    lastRate = {
      remaining: Number(rem) || 0,
      limit: Number(h['x-ratelimit-limit']) || 0,
      reset: Number(h['x-ratelimit-reset']) || 0,
      at: Date.now(),
    };
    if (Date.now() - rateWrittenAt > 2000) {
      rateWrittenAt = Date.now();
      writeJSON(RATE_FILE, lastRate); // 节流落盘，重启后 /api/status 仍可展示
    }
  } catch {}
}
function getRateLimit() { return lastRate || readJSON(RATE_FILE, null); }

/** GitHub API GET，自动 JSON 解析；镜像失败自动回退官方（整体受并发闸门约束） */
function api(url, timeoutMs = 8000) {
  return apiLimiter(async () => {
    // 镜像池：最快镜像优先 → 其余镜像 → 官方。任一 200 即返回，失败自动轮换。
    const pool = isApiUrl(url)
      ? [mirrorUrl(url), ...API_MIRRORS.filter((p) => p !== preferredMirror).map((p) => p + url), url]
      : [url];
    let last = { status: 0, body: '', error: '网络不可达' };
    for (const u of pool) {
      const r = await get(u, { timeout: timeoutMs });
      noteRate(r.headers); // 403 时响应头里 remaining=0，同样要记录
      if (r.status === 200) {
        try {
          return { ok: true, data: JSON.parse(r.body), headers: r.headers, via: u === url ? 'official' : 'mirror' };
        } catch {}
      }
      last = r;
    }
    return { ok: false, status: last.status, error: last.body ? last.body.slice(0, 160) : last.error };
  });
}

/** 查项目最新 Release 的可执行安装包（Windows 优先）。找不到返回 null。
 *  普通用户点「下载」应该拿到能直接装的 exe/msi，而不是源码 zip；只有项目没发布安装包才回退源码。 */
const releaseAssetCache = new Map();
const RELEASE_CACHE_MS = 10 * 60 * 1000;
function pickWinAsset(assets) {
  const list = (assets || []).filter((a) => a && (a.browser_download_url || a.url) && a.name);
  const score = (a) => {
    const n = String(a.name).toLowerCase();
    if (/source|src\.zip|源码/.test(n)) return -1;
    let base = 0;
    if (/\.exe$/.test(n)) base = 100;
    else if (/\.msi$/.test(n)) base = 90;
    else if (/\.msix$/.test(n)) base = 85;
    else if (/\.zip$/.test(n)) base = 60;
    else if (/\.7z$/.test(n)) base = 50;
    else return -1;
    // 架构：x64 优先，arm 版排除（普通 Windows 电脑装不上）
    if (/arm64|aarch64|armv7|(^|[^a-z])arm([^a-z]|$)/.test(n)) return -1;
    if (/x64|amd64|x86_64/.test(n)) base += 20;
    else if (/x86|win32|32bit|i386/.test(n)) base += 8;
    return base;
  };
  let best = null, bestS = 0;
  for (const a of list) {
    const s = score(a);
    if (s > bestS) { best = a; bestS = s; }
  }
  return best;
}
/** 不耗 API 配额的网页通道：releases/latest → tag → expanded_assets 解析附件链接。 */
async function findAssetFromHtml(full) {
  const r = await get('https://github.com/' + full + '/releases/latest', { timeout: 12000 });
  let tag = '';
  if (r.status >= 300 && r.status < 400 && r.headers && r.headers.location) {
    const m = /\/releases\/tag\/([^\/?#]+)/.exec(r.headers.location);
    if (m) tag = decodeURIComponent(m[1]);
  } else if (r.status === 200) {
    const m = /\/releases\/tag\/([^"?#]+)/.exec(r.body || '');
    if (m) tag = decodeURIComponent(m[1]);
  }
  if (!tag) return null;
  const a = await get('https://github.com/' + full + '/releases/expanded_assets/' + encodeURIComponent(tag), { timeout: 12000 });
  if (a.status !== 200) return null;
  const html = a.body || '';
  const re = /href="([^"]*\/releases\/download\/[^"]+)"/g;
  const names = [];
  let m;
  while ((m = re.exec(html))) {
    const href = m[1].replace(/&amp;/g, '&');
    const name = decodeURIComponent(href.split('/').pop().split('?')[0]);
    names.push({ name, url: href.startsWith('http') ? href : 'https://github.com' + href });
  }
  const best = pickWinAsset(names);
  if (!best) return null;
  return { name: best.name, url: best.url, size: 0, tag };
}

async function findReleaseAsset(fullName) {
  const key = String(fullName || '');
  if (!/^[^/]+\/[^/]+$/.test(key)) return null;
  const hit = releaseAssetCache.get(key);
  if (hit && Date.now() - hit.at < RELEASE_CACHE_MS) return hit.asset;
  let asset = null;
  // 通道 1：GitHub API（有令牌或未限流时最准）
  try {
    const r = await api('https://api.github.com/repos/' + key + '/releases?per_page=10', 6000);
    if (r.ok && Array.isArray(r.data)) {
      const rels = r.data.filter((x) => x && !x.draft);
      const ordered = rels.filter((x) => !x.prerelease).concat(rels.filter((x) => x.prerelease));
      for (const rel of ordered) {
        const a = pickWinAsset(rel.assets);
        if (a) {
          asset = { name: a.name, url: a.browser_download_url, size: a.size || 0, tag: rel.tag_name || '' };
          break;
        }
      }
    }
  } catch {}
  // 通道 2：网页解析（不耗 API 配额，API 限流时兜底）
  if (!asset) {
    try { asset = await findAssetFromHtml(key); } catch {}
  }
  releaseAssetCache.set(key, { at: Date.now(), asset });
  return asset;
}

/** 翻译兜底：默认关闭。全中文由「种子精准介绍 + 中文模板」保证。 */
const translateCache = {};
let translateBudget = 20;
const ENABLE_TRANSLATE = process.env.OBS_TRANSLATE === '1';
async function translate(text) {
  if (!ENABLE_TRANSLATE || !text) return '';
  if (translateCache[text]) return translateCache[text];
  if (translateBudget-- <= 0) return '';
  try {
    const url = 'https://api.mymemory.translated.net/get?q=' +
      encodeURIComponent(String(text).slice(0, 160)) + '&langpair=en|zh-CN';
    const r = await get(url, { timeout: 2000 });
    if (r.status === 200) {
      const j = JSON.parse(r.body);
      const out = j && j.responseData && j.responseData.translatedText;
      if (out) { translateCache[text] = out; return out; }
    }
  } catch {}
  return '';
}

const LANG_CN = {
  JavaScript: 'JavaScript', TypeScript: 'TypeScript', Python: 'Python', Go: 'Go', Rust: 'Rust',
  Java: 'Java', 'C++': 'C++', C: 'C', Ruby: 'Ruby', PHP: 'PHP', Swift: 'Swift', Kotlin: 'Kotlin',
  Dart: 'Dart', Shell: 'Shell', HTML: 'HTML', CSS: 'CSS', Vue: 'Vue', Svelte: 'Svelte',
};

/** 常见英文标签 → 中文，保证"全中文"（未命中统一用类别词兜底） */
const TOPIC_CN = {
  'llm': '大语言模型', 'large-language-model': '大语言模型', 'artificial-intelligence': '人工智能',
  'ai': '人工智能', 'machine-learning': '机器学习', 'deep-learning': '深度学习',
  'nlp': '自然语言处理', 'computer-vision': '计算机视觉', 'generative-ai': '生成式人工智能',
  'agent': '智能体', 'ai-agent': '智能体', 'rag': '检索增强生成', 'transformers': '变换器模型',
  'developer-tools': '开发工具', 'editors': '编辑器', 'programming-language': '编程语言',
  'cli': '命令行工具', 'terminal': '终端', 'code-editor': '代码编辑器',
  'web-framework': '网页框架', 'frontend': '前端', 'backend': '后端', 'fullstack': '全栈',
  'react': '界面框架', 'vue': '界面框架', 'nextjs': '全栈框架',
  'database': '数据库', 'sql': '结构化查询', 'nosql': '非结构化数据库', 'redis': '内存数据库',
  'security': '网络安全', 'penetration-testing': '渗透测试', 'infosec': '信息安全',
  'cybersecurity': '网络安全', 'vulnerability': '漏洞', 'exploit': '漏洞利用',
  'kubernetes': '容器编排', 'devops': '运维', 'monitoring': '监控', 'docker': '容器',
  'cloud-native': '云原生', 'ci-cd': '持续集成',
  'productivity': '效率工具', 'automation': '自动化', 'self-hosted': '自托管',
  'notes': '笔记', 'knowledge-management': '知识管理',
  'game-engine': '游戏引擎', 'gamedev': '游戏开发', 'game': '游戏',
  'data-visualization': '数据可视化', 'charts': '图表', 'graphing': '绘图', 'dashboard': '数据大屏',
  'open-source': '开源', 'awesome-list': '资源合集', 'tutorial': '教程',
};
/** 榜单功能特性知识库：翻译 API 每轮只有 20 条预算，绝大多数项目拿不到真实描述，
 *  这里按中文 topic 本地生成具体功能点，让用户看详情就知道项目能干什么、敢不敢用。 */
const TOPIC_FEATURE_LIB = {
  '大语言模型': ['文本生成与对话', '模型微调与提示词', 'API 调用与集成', '本地或云端推理'],
  '人工智能': ['智能任务自动化', '模型推理与调用', '数据处理与训练', '结果可视化'],
  '机器学习': ['数据预处理', '模型训练与评估', '特征工程', '预测与部署'],
  '深度学习': ['神经网络构建', 'GPU 加速训练', '预训练模型复用', '推理部署'],
  '自然语言处理': ['文本分类与抽取', '语义理解', '翻译与摘要', '对话系统'],
  '计算机视觉': ['图像识别与检测', '图像分割', '目标跟踪', '视觉生成'],
  '生成式人工智能': ['内容生成', '多模态输入输出', '提示词工程', '生成结果编辑'],
  '智能体': ['自主任务规划', '工具调用', '多步推理', '记忆与上下文管理'],
  '检索增强生成': ['文档索引与检索', '语义搜索', '上下文注入', '答案溯源'],
  '变换器模型': ['注意力机制', '预训练模型微调', '序列建模', '跨任务迁移'],
  '开发工具': ['代码编辑与补全', '构建与调试', '依赖管理', '插件扩展'],
  '编辑器': ['语法高亮', '多光标编辑', '插件扩展', '主题定制'],
  '编程语言': ['语言运行时', '标准库', '包管理', '编译工具链'],
  '命令行工具': ['终端直接运行', '脚本可编排', '低资源占用', '易与 CI 集成'],
  '终端': ['多标签会话', '快捷键操作', '命令历史', '远程连接'],
  '代码编辑器': ['智能补全', '内置终端', '调试器集成', '版本控制'],
  '网页框架': ['组件化开发', '路由管理', '状态管理', '服务端渲染'],
  '前端': ['界面组件', '响应式布局', '构建工具链', '浏览器兼容'],
  '后端': ['API 服务', '数据库访问', '身份认证', '并发处理'],
  '全栈': ['前后端一体', '数据库集成', '部署配置', '统一项目结构'],
  '界面框架': ['可复用组件', '声明式渲染', '虚拟 DOM', '状态驱动'],
  '全栈框架': ['服务端渲染', '数据层集成', '路由约定', '一键部署'],
  '数据库': ['数据建模', 'SQL 查询', '索引优化', '备份恢复'],
  '结构化查询': ['SQL 解析与执行', '查询优化', '事务支持', '报表生成'],
  '非结构化数据库': ['文档存储', '灵活 Schema', '水平扩展', '高并发读写'],
  '内存数据库': ['内存级读写', '缓存加速', '数据结构丰富', '持久化选项'],
  '网络安全': ['漏洞扫描', '流量分析', '入侵检测', '安全加固'],
  '渗透测试': ['信息收集', '漏洞利用', '权限提升', '报告生成'],
  '信息安全': ['加密与认证', '访问控制', '安全审计', '合规检查'],
  '漏洞': ['漏洞发现', '风险评级', '修复建议', '情报同步'],
  '漏洞利用': ['载荷构造', '利用链组装', '沙箱验证', '影响评估'],
  '容器编排': ['集群调度', '服务发现', '弹性伸缩', '滚动更新'],
  '运维': ['部署自动化', '监控告警', '配置管理', '日志聚合'],
  '监控': ['指标采集', '可视化面板', '阈值告警', '链路追踪'],
  '容器': ['镜像构建', '环境隔离', '快速启动', '跨平台分发'],
  '云原生': ['微服务架构', '声明式配置', '弹性伸缩', '可观测性'],
  '持续集成': ['自动构建', '自动测试', '制品归档', '流水线编排'],
  '效率工具': ['任务管理', '流程自动化', '快捷操作', '多端同步'],
  '自动化': ['脚本编排', '定时任务', '批量处理', '结果通知'],
  '自托管': ['自建服务', '数据自主可控', '私有部署', '离线可用'],
  '笔记': ['笔记编辑', '双链与标签', '本地存储', '多端同步'],
  '知识管理': ['知识分类', '全文检索', '关系图谱', '导入导出'],
  '游戏引擎': ['场景编辑', '物理模拟', '渲染管线', '跨平台发布'],
  '游戏开发': ['资源管理', '关卡设计', '调试预览', '打包分发'],
  '游戏': ['图形渲染', '输入控制', '音效处理', '存档管理'],
  '数据可视化': ['图表绘制', '交互探索', '仪表盘', '多格式导出'],
  '图表': ['多种图表类型', '数据映射', '样式定制', '导出图片'],
  '绘图': ['矢量绘制', '图形编辑', '图层管理', '导出多格式'],
  '数据大屏': ['多图表布局', '实时刷新', '交互联动', '全屏展示'],
  '开源': ['源码开放', '社区协作', '自由定制', '可自行审阅'],
  '资源合集': ['优质资源分类整理', '持续更新链接', '入门路线指引', '社区维护'],
  '教程': ['分步骤讲解', '示例代码', '练习题', '可离线阅读'],
  '开源项目': ['源码开放可审阅', '可本地部署', '支持二次开发', '社区持续维护'],
};
function cnTopics(topics) {
  const out = [];
  for (const t of (Array.isArray(topics) ? topics : []).slice(0, 6)) {
    const cn = TOPIC_CN[String(t).toLowerCase()];
    if (cn && !out.includes(cn)) out.push(cn);
  }
  return out.length ? out : ['开源项目'];
}

/** 英文原始描述 → 中文功能点：纯本地关键词挖掘，不联网、不调翻译 API、不重抓缓存。
 *  每条为 [正则, 中文功能点]，命中即补一条「真实能力」，专治只看 topic 泛泛而谈、
 *  用户「看不出软件做啥」的反馈。覆盖 AI / 编辑器 / 数据库 / 安全 / 运维 / 多媒体 / 网络。 */
const DESC_FEATURE_MAP = [
  // —— AI / 机器学习 ——
  [/large language model|\bllm\b/, '大语言模型支持'],
  [/generative ai|generative artificial intelligence/, '生成式 AI'],
  [/machine learning|machine-learning/, '机器学习能力'],
  [/deep learning|deep-learning/, '深度学习支持'],
  [/neural network|neural-network/, '神经网络模型'],
  [/natural language processing|\bnlp\b/, '自然语言处理'],
  [/computer vision|image recognition|object detection|image classification/, '计算机视觉与图像识别'],
  [/text generation|text-to-text|text completion/, '文本生成'],
  [/text-to-image|image generation|image synthesis|ai art/, '图像生成'],
  [/text-to-speech|\btts\b|speech synthesis|speech model|speech generation/, '语音合成'],
  [/speech recognition|speech-to-text|voice recognition|automatic speech/, '语音识别'],
  [/machine translation|language translation|translate text/, '机器翻译'],
  [/transformer|attention mechanism|\bbert\b|\bgpt\b/, 'Transformer 架构'],
  [/pre-?trained|foundation model|pretrained/, '预训练模型复用'],
  [/fine-?tun(e|ing)|finetun/, '模型微调'],
  [/embedding|vector (database|search|store)|semantic search/, '向量检索与语义搜索'],
  [/\brag\b|retrieval[- ]augmented/, '检索增强生成（RAG）'],
  [/autonomous agent|agentic|agent framework|multi-agent/, '智能体编排'],
  [/prompt engineering|prompting|system prompt/, '提示词工程'],
  [/model inference|inference engine|model serving|\binference\b/, '模型推理部署'],
  [/model training|train (a |deep |machine )?model|\btraining\b/, '模型训练'],
  [/reinforcement learning/, '强化学习'],
  [/diffusion model|stable diffusion|latent diffusion/, '扩散模型'],
  [/multi-?modal|multimodality/, '多模态处理'],
  [/\bocr\b|optical character recognition/, '文字识别（OCR）'],
  [/face recognition|facial recognition/, '人脸识别'],
  [/openai api|chatgpt|gpt-4|claude api/, '大模型 API 集成'],
  [/hugging ?face|ollama|llama\.cpp/, '开源模型生态'],
  [/data science|data analysis|data analytics/, '数据分析'],
  [/forecasting|predictive|time series forecast/, '预测分析'],
  [/knowledge graph|graph neural/, '知识图谱'],
  // —— 编辑器 / 开发工具 ——
  [/code editor|source code editor|text editor/, '代码编辑'],
  [/syntax highlight/, '语法高亮'],
  [/autocomplete|code completion|intellisense|auto-completion/, '智能代码补全'],
  [/multi-?cursor/, '多光标编辑'],
  [/plugin|add-?on|extensib|extension (api|support|system|mechanism)/, '插件扩展'],
  [/integrated development environment|\bide\b/, '集成开发环境'],
  [/debugger|debugging|step-through/, '调试器集成'],
  [/version control|\bgit\b/, '版本控制'],
  [/built-in terminal|integrated terminal/, '内置终端'],
  [/theme|customi[sz]ation|skins/, '主题定制'],
  [/markdown/, 'Markdown 支持'],
  [/wysiwyg|rich text editor/, '富文本编辑'],
  [/formatter|linting|code format|beautif/, '代码格式化'],
  [/refactor/, '代码重构'],
  [/collaborative|real-?time collaboration|team collaboration/, '多人协作'],
  [/notebook|jupyter/, '交互式笔记本'],
  // —— 数据库 ——
  [/database|datastore/, '数据库管理'],
  [/\bsql\b/, 'SQL 查询'],
  [/nosql|document database|document store/, '文档数据库'],
  [/redis|in-?memory (database|cache)|memcached/, '内存数据库与缓存'],
  [/sqlite|postgres|postgresql|mysql|mongodb|mariadb|clickhouse/, '主流数据库支持'],
  [/query optimi|indexing|database index/, '查询优化与索引'],
  [/backup|restore/, '备份恢复'],
  [/migration|schema migration/, '数据库迁移'],
  [/graph database|neo4j/, '图数据库'],
  [/time-?series|timeseries/, '时序数据'],
  [/data model|data modeling/, '数据建模'],
  [/connection pool/, '连接池管理'],
  // —— 安全 ——
  [/penetration test|pentest/, '渗透测试'],
  [/vulnerabilit|\bvuln\b/, '漏洞检测'],
  [/encrypt|cryptograph|\bcrypto\b|cipher/, '数据加密'],
  [/authentication|\bauth\b|identity management|single sign-?on|\bsso\b/, '身份认证'],
  [/authorization|access control|permission manage|role-based/, '权限控制'],
  [/firewall/, '防火墙'],
  [/intrusion detection|intrusion prevention|\bids\b|\bips\b/, '入侵检测与防御'],
  [/malware|antivirus|anti-virus|ransomware/, '恶意软件防护'],
  [/password manager|credential manager/, '密码管理'],
  [/security audit|compliance/, '安全审计与合规'],
  [/\bssl\b|\btls\b|https/, '传输加密'],
  [/\bexploit\b/, '漏洞利用'],
  [/network scan|port scan|nmap/, '网络扫描'],
  [/zero trust|zero-trust/, '零信任安全'],
  [/secrets? manage|secret store/, '密钥管理'],
  [/cybersecurity|information security|\binfosec\b|security tool/, '网络安全防护'],
  // —— 运维 / DevOps ——
  [/devops/, 'DevOps 运维'],
  [/kubernetes|\bk8s\b/, 'Kubernetes 编排'],
  [/docker|containeriz|container image|\bcontainers?\b/, '容器化部署'],
  [/continuous integration|continuous deployment|ci\/cd/, '持续集成与部署'],
  [/monitoring|observability|\bmetrics\b/, '监控与可观测性'],
  [/logging|log management|log aggregation/, '日志管理'],
  [/alerting|alert notification|notify on/, '告警通知'],
  [/deployment|deploy/, '自动部署'],
  [/automation|automate|automated/, '自动化处理'],
  [/configuration management/, '配置管理'],
  [/infrastructure as code|terraform|ansible|puppet/, '基础设施即代码'],
  [/self-?hosted/, '自托管部署'],
  [/serverless|aws lambda|cloud functions/, '无服务器架构'],
  [/micro-?services?/, '微服务架构'],
  [/load balanc/, '负载均衡'],
  [/scalab|auto-?scaling|horizontal scaling/, '弹性伸缩'],
  [/scheduler|cron|job scheduling|task scheduling/, '定时任务'],
  [/api gateway/, 'API 网关'],
  // —— 多媒体 ——
  [/screenshot|screen capture/, '屏幕截图'],
  [/screen recording|screen recorder/, '屏幕录制'],
  [/video editing|video editor|video processing|\bffmpeg\b/, '视频处理与剪辑'],
  [/audio processing|audio editor|sound processing|\bmp3\b|\bwav\b/, '音频处理'],
  [/image processing|photo editor|image editor|image manipulation/, '图像处理'],
  [/streaming|live stream|video stream/, '流媒体传输'],
  [/podcast/, '播客制作'],
  [/3d rendering|render engine|3d graphics|blender/, '3D 渲染'],
  [/game engine|gamedev|game development/, '游戏开发'],
  [/animation|animated/, '动画制作'],
  [/compression|compress|archive tool/, '压缩归档'],
  [/\bpdf\b/, 'PDF 处理'],
  // —— 网络 / Web ——
  [/web framework|web application framework/, 'Web 框架'],
  [/rest api|restful|\bhttp\b/, 'HTTP/REST API'],
  [/graphql/, 'GraphQL 支持'],
  [/websocket|real-?time (communication|chat|messaging)/, '实时通信'],
  [/real-?time\b/, '实时处理'],
  [/browser|chromium|chrome extension|firefox/, '浏览器相关'],
  [/web scrap|scraping|web crawler|crawler/, '网页抓取'],
  [/\bproxy\b|\bvpn\b/, '网络代理'],
  [/\bdns\b/, 'DNS 管理'],
  [/network tool|networking|packet/, '网络工具'],
  [/download manager|downloader|download tool/, '下载管理'],
  [/peer-to-peer|\bp2p\b|torrent/, 'P2P 传输'],
  [/email|smtp|imap|\bmail\b/, '邮件处理'],
  [/cross-?platform|multi-?platform|runs on (windows|linux|mac)/, '跨平台'],
  [/\bcli\b|command-?line|terminal application/, '命令行运行'],
  [/open source|open-source/, '开源项目'],
  [/free and open|libre/, '自由开源'],
];
/** 从英文描述里挖中文功能点（去重，最多 8 条）。 */
function mineDescFeatures(descEn) {
  const text = String(descEn || '').toLowerCase();
  if (!text) return [];
  const out = [];
  for (const [re, feat] of DESC_FEATURE_MAP) {
    if (out.length >= 8) break;
    if (re.test(text) && !out.includes(feat)) out.push(feat);
  }
  return out;
}
/** 真实功能点优先，不足再用 topic 知识库兜底，最多 max 条。 */
function mergedFeatures(descEn, topics, max, preMined) {
  const out = [];
  for (const f of (preMined || mineDescFeatures(descEn))) {
    if (!out.includes(f)) out.push(f);
    if (out.length >= max) return out;
  }
  for (const t of (Array.isArray(topics) ? topics : []).slice(0, 3)) {
    for (const f of (TOPIC_FEATURE_LIB[t] || [])) {
      if (!out.includes(f)) out.push(f);
      if (out.length >= max) return out;
    }
  }
  if (!out.length) {
    for (const f of TOPIC_FEATURE_LIB['开源项目']) {
      if (!out.includes(f)) out.push(f);
      if (out.length >= max) return out;
    }
  }
  return out;
}

/** 下载热度估算：基于真实星标/复刻/项目年龄/主语言的复合指标。
 *  注意：GitHub 官方无"下载量"字段，本值为可复现的估算，界面已标注"估算"。 */
function estimateDownloads(it) {
  const stars = Number(it.stars) || 0;
  const forks = Number(it.forks) || 0;
  const created = Date.parse(it.created);
  const ageYears = Number.isFinite(created) ? Math.max(0.5, (Date.now() - created) / 31536000000) : 3;
  const langBoost = { Python: 1.25, JavaScript: 1.2, TypeScript: 1.15, Go: 1.1, Rust: 1.05 }[it.lang] || 1;
  const raw = stars * 10 + forks * 45 + ageYears * 6000 * langBoost;
  return Math.max(0, Math.round(raw / 100) * 100);
}

/** 活跃度估算日增：近期更新越近、规模越大，日增越高。界面标注"估算"。 */
function estimateRising(it) {
  const stars = Number(it.stars) || 0;
  const updated = Date.parse(it.updated);
  const ageDays = Number.isFinite(updated) ? (Date.now() - updated) / 86400000 : 999;
  let activity;
  if (ageDays < 1) activity = 1;
  else if (ageDays < 3) activity = 0.75;
  else if (ageDays < 7) activity = 0.5;
  else if (ageDays < 30) activity = 0.25;
  else activity = 0.06;
  return Math.max(0, Math.round(stars * 0.004 * activity));
}

/** 把一个 GitHub repo 对象规范化为统一的中文条目 */
async function normalizeRepo(repo, extra = {}) {
  const full = repo.full_name || ((repo.owner && repo.owner.login ? repo.owner.login + '/' : '') + repo.name);
  const seed = lookup(full);
  const descEn = repo.description || '';
  const lang = LANG_CN[repo.language] || repo.language || '多种语言';
  let zhDesc = '';
  if (!seed && descEn) zhDesc = await translate(descEn);

  const cnName = seed ? seed.cn : (repo.name || full);
  const intro = seed ? seed.intro : buildIntro(repo, lang, zhDesc);
  const detail = seed ? seed.detail : buildDetail(repo, lang, zhDesc);

  return {
    id: String(repo.id || full),
    fullName: full,
    name: repo.name || full,
    cnName,
    intro,
    detail,
    desc: zhDesc || intro, // 绝不把英文原简介暴露给界面
    // 多语生成源：保留 GitHub 原始英文描述/标签/语言，供前端非中文语种即时生成介绍与解读
    descEn: String(descEn || '').slice(0, 300),
    topicsEn: (Array.isArray(repo.topics) ? repo.topics : []).slice(0, 6),
    langEn: repo.language || '',
    lang,
    stars: Number(repo.stargazers_count) || 0,
    forks: Number(repo.forks_count) || 0,
    watchers: Number(repo.subscribers_count) || 0,
    issues: Number(repo.open_issues_count) || 0,
    topics: cnTopics(repo.topics), // 全中文标签
    url: repo.html_url || ('https://github.com/' + full),
    homepage: repo.homepage || '',
    license: repo.license && repo.license.spdx_id ? repo.license.spdx_id : '',
    updated: repo.updated_at || repo.pushed_at || '',
    created: repo.created_at || '',
    archived: !!repo.archived,
    // 榜单动态字段（由抓取层填充）
    downloads: Number(extra.downloads) || 0,
    downloadsEstimated: extra.downloadsEstimated !== false,
    starsToday: Number(extra.starsToday) || 0,
    risingEstimated: extra.risingEstimated !== false,
    delta: Number(extra.delta) || 0,
  };
}

function buildIntro(repo, lang, zhDesc) {
  if (zhDesc) {
    const clean = zhDesc.replace(/\s+/g, '').replace(/[。，,]/g, '').slice(0, 12);
    if (clean.length >= 6) return clean;
  }
  const topics = cnTopics(repo.topics);
  return `${topics[0] || lang}开源项目`;
}
/** 详细中文介绍：全程中文模板，绝不输出英文原文 */
function buildDetail(repo, lang, zhDesc) {
  const full = repo.full_name || repo.name || '该项目';
  const topics = cnTopics(repo.topics);
  const stars = Number(repo.stargazers_count) || 0;
  const parts = [];
  parts.push(`${full} 是一个使用 ${lang} 开发的开源项目，归属于${topics.join('、')}领域。`);
  if (zhDesc) parts.push(`项目定位：${zhDesc}。`);
  else parts.push('该项目面向相关技术场景，为开发者提供开源实现与工具支持。');
  // 优先从 GitHub 原始英文描述挖真实能力，不足再用 topic 知识库兜底
  const feats = mergedFeatures(repo.description || '', topics, 5);
  parts.push('功能特性：' + feats.join('、') + '。');
  parts.push(`目前在代码托管平台获得约 ${stars.toLocaleString('zh-CN')} 个星标，受到社区持续关注。`);
  parts.push('适合用于学习研究、技术参考与二次开发。');
  parts.push('可通过项目主页查看源码、文档与最新动态。');
  return parts.join('');
}

let paginationWarned = false;
let paginationDeadline = 0; // build 设定的分页总预算；到点后各分类停止继续翻页，保住整轮 90s 上限
function paginationPages() {
  if (!token()) {
    if (!paginationWarned) {
      paginationWarned = true;
      console.warn('[OBS] 未配置 GitHub token：单查询分页最多 3 页，已启用 star 区间切片扩大收录；配置 token 后切片可跑满全量');
    }
    return MAX_PAGES_NO_TOKEN;
  }
  return MAX_PAGES_WITH_TOKEN;
}
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

/** 分页抓 GitHub Search：每页 100，累计到上限/拿完为止。
 *  任一分页失败（含 403 限流）即停止，返回已抓到的部分，绝不因分页失败丢掉整类数据。 */
async function searchPaged(q, maxPagesOverride) {
  const maxPages = Number.isFinite(maxPagesOverride) ? Math.min(maxPagesOverride, paginationPages()) : paginationPages();
  const items = [];
  let total = Infinity;
  let lastStatus = 0;
  for (let page = 1; page <= maxPages; page++) {
    if (paginationDeadline && Date.now() >= paginationDeadline) break;
    const url = 'https://api.github.com/search/repositories?q=' + encodeURIComponent(q) +
      '&sort=stars&order=desc&per_page=' + PAGE_SIZE + '&page=' + page;
    const r = await api(url);
    lastStatus = Number(r.status) || 0;
    if (!r.ok) break;
    const batch = (r.data && Array.isArray(r.data.items)) ? r.data.items : [];
    const tc = Number(r.data && r.data.total_count);
    if (Number.isFinite(tc)) total = Math.min(total, tc);
    items.push(...batch);
    if (batch.length < PAGE_SIZE || items.length >= total) break;
    if (page < maxPages) await sleep(PAGE_GAP_MS);
  }
  return { items, lastStatus, maxPages };
}

/** star 区间切片：GitHub Search 单查询硬限 1000 条，按区间拆成多个 <1000 的子查询再合并去重，
 *  即可突破上限拿到全量（Github-Scout / 火山引擎社区验证方案）。区间从高到低，凑够目标即停。 */
const STAR_SLICES = ['stars:>=5000', 'stars:1000..5000', 'stars:200..1000', 'stars:20..200', 'stars:1..20'];

/** 抓某个分类的星标榜（star 区间切片 + 分页，全量收录）；单分类硬超时 60s，卡死也不拖垮整轮 */
async function fetchCategory(category) {
  const topic = category.topics[0];
  let timer = null;
  const guard = new Promise((r) => {
    timer = setTimeout(() => r({ __timeout: true, items: [] }), 45000);
    if (timer.unref) timer.unref();
  });
  const work = (async () => {
    const byId = new Map();
    let lastStatus = 0, maxPages = 0;
    // 无 token 时只抓高星区间（限流严），有 token 时跑全切片
    const slices = token() ? STAR_SLICES : STAR_SLICES.slice(0, 3);
    for (const slice of slices) {
      if (paginationDeadline && Date.now() >= paginationDeadline) break;
      const q = 'topic:' + topic + ' ' + slice;
      const r = await searchPaged(q);
      lastStatus = r.lastStatus || lastStatus;
      maxPages = Math.max(maxPages, r.maxPages || 0);
      for (const repo of (r.items || [])) {
        const k = String(repo.id || repo.full_name || '').toLowerCase();
        if (k && !byId.has(k)) byId.set(k, repo);
      }
      // 每个 star 区间都要跑：区间之间不重叠，低星区间仍是新项目，不能因为高星区间不满就停。
      // 只在总量已到 LIMIT（不再人为限量）或明确限流时提前终止。
      if (byId.size >= LIMIT) break;
      if (lastStatus === 403 && !token()) break; // 无 token 撞限流，保住已有数据
    }
    return { items: Array.from(byId.values()), lastStatus, maxPages };
  })();
  const r = await Promise.race([work, guard]);
  clearTimeout(timer);
  if (!r || !Array.isArray(r.items)) {
    return { ok: false, error: (r && r.error) || '分类抓取失败', status: r && r.status, category: category.id };
  }
  if (!r.items.length) return { ok: false, error: '分类无结果', status: r.lastStatus, category: category.id };
  const list = [];
  for (const repo of r.items) {
    try { list.push(await normalizeRepo(repo)); } catch {}
  }
  return { ok: true, category: category.id, list, pages: r.maxPages, partial: r.lastStatus === 403 };
}

/** 抄 doforce/github-trending 的榜单更新逻辑：爬 Trending 页面解析真实涨星。
 *  返回 {fullName, starsToday}；change 字段即该周期新增星（daily/weekly/monthly）。
 *  数据源是该项目同源代码部署的公开 API，本机直连 github.com/trending 不通时的稳定替代。 */
async function fetchTrendingApi(period = 'daily') {
  const url = TRENDING_API + '?since=' + encodeURIComponent(period);
  try {
    const r = await get(url, { timeout: 15000, headers: { 'Accept': 'application/json' } });
    if (r.status !== 200 || !r.body) return { ok: false, error: 'trending api HTTP ' + r.status + ' ' + (r.error || '') };
    const arr = JSON.parse(r.body);
    if (!Array.isArray(arr) || !arr.length) return { ok: false, error: 'trending api empty' };
    const list = [];
    for (const x of arr) {
      const full = String(x && x.repo || '').replace(/^\/+/, '').trim();
      // 开源爬虫解析 HTML 时可能把 /sponsors/xxx 赞助链接误当仓库，必须过滤
      if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(full) || full.startsWith('sponsors/')) continue;
      const change = Number(x.change);
      list.push({
        fullName: full,
        starsToday: Number.isFinite(change) && change > 0 ? change : 0,
        stars: Number(x.stars) || 0,
        forks: Number(x.forks) || 0,
        desc: String(x.desc || '').trim(),
        lang: String(x.lang || '').trim(),
      });
    }
    return list.length ? { ok: true, list, source: 'trending-api' } : { ok: false, error: 'trending api no repo' };
  } catch (e) {
    return { ok: false, error: String(e && e.message || e) };
  }
}

/** 抓 GitHub Trending 页面，得到 {fullName, starsToday}。
 *  国内 github.com/trending 常不可达：先走镜像，再回官方，超时收紧到 4s。 */
async function fetchTrending(period = 'daily') {
  const path = 'https://github.com/trending?since=' + period;
  // 并发探测官方 + 全部镜像，取第一个真正含 <article> 的响应；
  // 任一通道返回 200 即停，避免串行等待把 4s 拖成 30s。
  const urls = [path].concat(API_MIRRORS.map((m) => m.replace(/\/$/, '') + '/https://github.com/trending?since=' + period));
  const ua = { 'Accept': 'text/html', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36' };
  const good = (x) => x && x.status === 200 && x.body && /<article/.test(x.body);
  let r = { status: 0, body: '' };
  try {
    r = await Promise.any(urls.map((u) => get(u, { timeout: 9000, headers: ua })
      .then((x) => good(x) ? x : Promise.reject(new Error('bad trending html')))));
  } catch {
    for (const u of urls) {
      r = await get(u, { timeout: 9000, headers: ua });
      if (good(r)) break;
    }
  }
  if (!good(r)) return { ok: false, error: 'trending 抓取失败' };
  const articles = r.body.match(/<article[\s\S]*?<\/article>/g) || [];
  const out = [];
  for (const art of articles) {
    const m = art.match(/href="\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)"/);
    if (!m) continue;
    const tm = art.match(/([\d,]+)\s*stars\s*today/i);
    out.push({ fullName: m[1], starsToday: tm ? (Number(tm[1].replace(/,/g, '')) || 0) : 0 });
  }
  return { ok: true, list: out };
}

/** 每日新上架：抓最近 N 天新建、且已有一定关注度的真实仓库。
 *  GitHub Search API 支持 created:>=YYYY-MM-DD；按星标降序分页取前 LIMIT 条。
 *  与「飙升榜」区别：新上架看的是「仓库创建日期」，飙升看的是「星标增量」。 */
async function fetchNewArrivals(days = 7) {
  const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  // 门槛分级兜底：先取高关注新项目（200+ 星，最有价值），不足再放宽到 50+/5+。
  // 单一镜像+低门槛是「新上架更新不出来」的根因；镜像池+分级兜底保证一定有真实数据。
  const queries = [
    'created:>=' + since + ' stars:>=200',
    'created:>=' + since + ' stars:>=50',
    'created:>=' + since + ' stars:>5',
  ];
  let r = null;
  for (const q of queries) {
    let timer = null;
    const guard = new Promise((res) => {
      timer = setTimeout(() => res({ error: '新上架抓取超时', status: 0, items: [] }), 45000);
      if (timer.unref) timer.unref();
    });
    const cur = await Promise.race([searchPaged(q, 3), guard]);
    clearTimeout(timer);
    if (cur && Array.isArray(cur.items) && cur.items.length) { r = cur; r.q = q; break; }
  }
  if (!r || !Array.isArray(r.items) || !r.items.length) {
    return { ok: false, error: (r && r.error) || '新上架抓取失败', status: r && r.status };
  }
  const items = r.items;
  const list = [];
  for (const repo of items) {
    try {
      const it = await normalizeRepo(repo);
      it.created = repo.created_at || it.created;
      it.ageDays = Number.isFinite(Date.parse(it.created))
        ? Math.max(0, Math.floor((Date.now() - Date.parse(it.created)) / 86400000)) : 0;
      list.push(it);
    } catch {}
  }
  return { ok: true, list, since };
}

/** 记录每个仓库首次被本程序观察到的日期，用于「本地新发现」标记。 */
function updateFirstSeen(allItems) {
  ensureDir();
  const seen = readJSON(FIRST_SEEN_FILE, {}); // { fullNameLower: 'YYYY-MM-DD' }
  const today = new Date().toISOString().slice(0, 10);
  let fresh = 0;
  for (const it of allItems) {
    const key = String(it.fullName || '').toLowerCase();
    if (!key) continue;
    if (seen[key]) it.firstSeen = seen[key];
    else { seen[key] = today; it.firstSeen = today; fresh++; }
    it.isNewHere = it.firstSeen === today;
  }
  // 只保留最近 5000 条，避免无限膨胀
  const keys = Object.keys(seen);
  if (keys.length > 5000) for (const k of keys.slice(0, keys.length - 5000)) delete seen[k];
  writeJSON(FIRST_SEEN_FILE, seen);
  return fresh;
}

/** 抓某仓库 releases 累计下载量（只抓头部，限量） */
async function fetchDownloads(full, cache) {
  if (cache && cache[full] && Date.now() - (cache[full].t || 0) < 6 * 3600 * 1000) {
    return { v: cache[full].v, ok: true };
  }
  const url = 'https://api.github.com/repos/' + full + '/releases?per_page=100';
  const r = await api(url, 5000); // 下载数非核心字段，超时收紧避免拖慢整轮
  if (!r.ok) return { v: 0, ok: false };
  let total = 0;
  for (const rel of (Array.isArray(r.data) ? r.data : [])) {
    for (const a of (rel.assets || [])) total += Number(a.download_count) || 0;
  }
  if (cache) cache[full] = { v: total, t: Date.now() };
  return { v: total, ok: true };
}

/** 本地每日快照：写入今日星标，计算相对上一天的真实增量 */
function updateSnapshots(allItems) {
  ensureDir();
  const snaps = readJSON(SNAPSHOT_FILE, {}); // { 'YYYY-MM-DD': { fullName: stars } }
  const today = new Date().toISOString().slice(0, 10);
  const prevKeys = Object.keys(snaps).filter((d) => d < today).sort();
  const prev = prevKeys.length ? snaps[prevKeys[prevKeys.length - 1]] : {};
  const todayMap = {};
  for (const it of allItems) {
    const full = it.fullName;
    todayMap[full] = it.stars;
    const before = Number(prev[full]);
    if (Number.isFinite(before)) it.snapDelta = Math.max(0, it.stars - before);
  }
  snaps[today] = todayMap;
  const keys = Object.keys(snaps).sort();
  while (keys.length > SNAPSHOT_DAYS) delete snaps[keys.shift()];
  writeJSON(SNAPSHOT_FILE, snaps);
}

/** ===== 全量数据能力：历史增量 / 时间序列 / 健康度 / 噪音 / 中文解读 / 上榜检测 =====
 *  全部本地纯计算，不新增任何外部数据源；任何缺字段/异常都兜底，绝不让 build 失败。 */

const NOISE_RULES = ['资源合集', '低复刻比疑似刷星', '长期未更新', '已归档', '泛教程合集'];
const NOISE_RULE_COUNT = NOISE_RULES.length;
const RESOURCE_WORDS = ['awesome', 'cheatsheet', 'free-ebooks', 'public-apis', '521'];

function dayOffsetStr(days) {
  return new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
}

/** 读取快照并统一 key 为小写：历史快照存在大小写混用，避免按小写查不到。 */
function readSnapshots() {
  const raw = readJSON(SNAPSHOT_FILE, {});
  const byDate = {};
  for (const d of Object.keys(raw || {})) {
    const day = (raw[d] && typeof raw[d] === 'object') ? raw[d] : {};
    const map = {};
    for (const k of Object.keys(day)) {
      const v = Number(day[k]);
      if (Number.isFinite(v)) map[k.toLowerCase()] = v;
    }
    byDate[d] = map;
  }
  return { byDate, dates: Object.keys(byDate).sort() };
}

function getSnapshotDays() {
  try { return Object.keys(readJSON(SNAPSHOT_FILE, {}) || {}).length; } catch { return 0; }
}

/** 取窗口内最早一次快照的星标数；找不到返回 null。
 *  delta7 用 7 天窗口内的最早一次；delta30 用 30 天窗口内最早一次，再退到最早可用。 */
function starsAt(snaps, fullLower, todayStr, windowDays, oldestFallback) {
  const cutoff = dayOffsetStr(windowDays);
  let picked = '';
  for (const d of snaps.dates) {
    if (d >= cutoff && d < todayStr && Number.isFinite(snaps.byDate[d][fullLower])) { picked = d; break; }
  }
  if (!picked && oldestFallback) {
    for (const d of snaps.dates) {
      if (Number.isFinite(snaps.byDate[d][fullLower])) { picked = d; break; }
    }
  }
  return picked ? snaps.byDate[picked][fullLower] : null;
}

/** 健康度：纯计算，updated 缺失按"很久未更新"保守处理。 */
function computeHealth(it) {
  const stars = Number(it.stars) || 0;
  const forks = Number(it.forks) || 0;
  const updated = Date.parse(it.updated);
  const lastUpdateDays = Number.isFinite(updated)
    ? Math.max(0, Math.floor((Date.now() - updated) / 86400000))
    : 9999;
  const forkStarRatio = stars > 0 ? Math.round((forks / stars) * 1000) / 10 : 0;
  const archived = !!it.archived;
  const license = String(it.license || '');
  const issues = Number(it.issues) || 0;
  return {
    lastUpdateDays, forkStarRatio, archived, license, issues,
    zombie: lastUpdateDays > 365,
    active: lastUpdateDays <= 7,
  };
}

/** 噪音标记：只打标不删除，保留数据完整性。 */
function computeNoise(it, health) {
  const reasons = [];
  const text = (String(it.name || '') + ' ' + String(it.fullName || '')).toLowerCase();
  if (RESOURCE_WORDS.some((w) => text.includes(w))) reasons.push('资源合集');
  if ((Number(it.stars) || 0) > 1000 && health.forkStarRatio < 2) reasons.push('低复刻比疑似刷星');
  if (health.lastUpdateDays > 365 && !health.archived) reasons.push('长期未更新');
  if (health.archived) reasons.push('已归档');
  if (/(interview|roadmap)/i.test(String(it.name || '')) && (Number(it.stars) || 0) > 50000) reasons.push('泛教程合集');
  it.noise = reasons.length > 0;
  it.noiseReasons = reasons;
}

/** 离线模板生成中文 AI 解读，四段固定前缀。 */
function computeAiSummary(it, health) {
  const detail = String(it.detail || '').replace(/\s+/g, ' ');
  const first = detail.split(/[。！？!?]/).map((s) => s.trim()).filter(Boolean)[0] || '';
  const what = first ? first + '。'
    : `${it.cnName || it.name || '该项目'}${it.intro ? '，' + it.intro : ''}。`;

  const topics = (Array.isArray(it.topics) ? it.topics : []).slice(0, 3);
  const who = topics.length
    ? `适合关注${topics.join('、')}方向的开发者、研究者与团队选用。`
    : '适合相关方向的开发者、研究者与团队参考。';

  const lang = String(it.lang || '');
  let level = '中等';
  if (/Python|JavaScript|TypeScript/i.test(lang)) level = '较低';
  else if (/Rust|C\+\+|(^|[^A-Za-z])C([^A-Za-z]|$)/i.test(lang)) level = '较高';
  const needsDeploy = /self-hosted|自托管|数据库|运维|database|devops/i.test(topics.join(' ') + ' ' + lang);
  const gate = `上手门槛${level}${needsDeploy ? '，通常需要本地部署或自建环境' : '，一般可快速上手体验'}。`;

  let risk = '可关注 issue 活跃度与近期提交。';
  if (health.zombie || it.noise) risk = '长期未更新/疑似资源合集，选型请谨慎。';
  else if (!health.license) risk = '未标注许可证，商用需确认。';

  // 原始英文描述优先挖真实功能点，不足再用 topic 知识库兜底
  const feats = mergedFeatures(it.descEn, it.topics, 4);
  const featureText = '【功能特性】' + feats.join('、') + '。';
  return `【是什么】${what}${featureText}【适合谁】${who}【上手门槛】${gate}【风险提示】${risk}`;
}

/** 给单个条目追加全部新字段；单点异常静默跳过，不影响整体。 */
function enrichItem(it, snaps, todayStr) {
  if (!it || typeof it !== 'object') return it;
  try {
    const stars = Number(it.stars) || 0;
    const key = String(it.fullName || '').toLowerCase();
    const s7 = starsAt(snaps, key, todayStr, 7, false);
    const s30 = starsAt(snaps, key, todayStr, 30, true);
    const s90 = starsAt(snaps, key, todayStr, 90, true);
    it.delta7 = Number.isFinite(s7) ? stars - s7 : 0;
    it.delta30 = Number.isFinite(s30) ? stars - s30 : 0; // 语义不变：30 天增量
    it.delta90 = Number.isFinite(s90) ? stars - s90 : 0; // 新增：90 天增量
    it.velocity = Math.round((it.delta7 / Math.max(stars, 1)) * 10000) / 100;
    it.history = snaps.dates
      .filter((d) => d <= todayStr && Number.isFinite(snaps.byDate[d][key]))
      .slice(-SNAPSHOT_DAYS) // 有几天显示几天，最多 90 天
      .map((d) => ({ d, s: snaps.byDate[d][key] }));
    it.health = computeHealth(it);
    computeNoise(it, it.health);
    it.aiSummary = computeAiSummary(it, it.health);
  } catch {}
  return it;
}
function enrichItems(items, snaps, todayStr) {
  for (const it of (Array.isArray(items) ? items : [])) enrichItem(it, snaps, todayStr);
}

/** 汇总所有榜单里的 fullName（小写→原始名），用于上榜检测。 */
function collectBoardNames(boards) {
  const map = new Map();
  for (const lists of Object.values(boards || {})) {
    if (!lists || typeof lists !== 'object') continue;
    for (const list of Object.values(lists)) {
      if (!Array.isArray(list)) continue;
      for (const it of list) {
        const full = String((it && it.fullName) || '');
        const key = full.toLowerCase();
        if (key && !map.has(key)) map.set(key, full);
      }
    }
  }
  return map;
}
/** 写入今日新进榜名单并保留最近 7 天。 */
function updateOnboarded(names) {
  ensureDir();
  const today = dayOffsetStr(0);
  const data = readJSON(ONBOARDED_FILE, {});
  const set = new Set();
  for (const n of (Array.isArray(data[today]) ? data[today] : [])) if (n) set.add(String(n));
  for (const n of (Array.isArray(names) ? names : [])) if (n) set.add(String(n));
  data[today] = Array.from(set);
  const keys = Object.keys(data).sort();
  while (keys.length > 7) delete data[keys.shift()];
  writeJSON(ONBOARDED_FILE, data);
  return data[today];
}

/**
 * 榜单头部增量抓取：社区信号 + Top 贡献者。
 * 去重后按「轮转名次」排序（先各类第 1 名，再第 2 名……），保证预算耗尽时每个分类的头部都有覆盖。
 * 全局时间预算 + 并发闸门 + 失败降级，任何异常都不影响主流程。
 */
async function enrichBoardExtras(boards, _dbg) {
  const cats = Object.keys(boards || {}).filter((k) => k !== '__new__' && k !== '__all__');
  const byKey = new Map(); // fullNameLower -> {fullName, items:[], topics, homepage, rank}
  for (let rank = 0; rank < COMMUNITY_TOP_N; rank++) {
    for (const cat of cats) {
      const arr = boards[cat] && boards[cat].stars;
      if (!Array.isArray(arr) || rank >= arr.length) continue;
      const it = arr[rank];
      if (!it || !it.fullName) continue;
      const key = String(it.fullName).toLowerCase();
      let rec = byKey.get(key);
      if (!rec) {
        rec = { key, fullName: it.fullName, items: [], topics: it.topics || [], homepage: it.homepage || '', updated: it.updated || '', rank };
        byKey.set(key, rec);
      }
      rec.items.push(it);
    }
  }

  // 默认空字段：前 20 必有 community，前 5 必有 contributors（即使抓取失败/未轮到）
  for (const cat of cats) {
    const arr = boards[cat] && boards[cat].stars;
    if (!Array.isArray(arr)) continue;
    // 先用榜单已有的真实 watchers/forks/issues 派生降级值，保证 100% 覆盖；
    // 时间预算内网络抓取成功后会被真实 API 数据覆盖，失败则保留降级值。
    for (let i = 0; i < arr.length && i < COMMUNITY_TOP_N; i++) {
      if (arr[i]) arr[i].community = community.fallbackCommunity(arr[i]);
    }
    for (let i = 0; i < arr.length && i < CONTRIBUTOR_TOP_N; i++) if (arr[i]) arr[i].contributors = [];
  }

  const records = Array.from(byKey.values());
  const communityKeys = records.filter((r) => r.rank < COMMUNITY_TOP_N).map((r) => r.key);
  const contributorKeys = records.filter((r) => r.rank < CONTRIBUTOR_TOP_N).map((r) => r.key);

  /** 并发闸门 + 全局截止时间；截止后不再发起新请求，已发起的等其自然结束 */
  async function runBounded(keys, budgetMs, concurrency, worker, label) {
    const deadline = Date.now() + budgetMs;
    let idx = 0, done = 0, failed = 0;
    const start = Date.now();
    async function loop() {
      while (idx < keys.length && Date.now() < deadline) {
        const key = keys[idx++];
        const ok = await worker(key);
        done++;
        if (!ok) failed++;
      }
    }
    const pool = [];
    for (let i = 0; i < Math.min(concurrency, keys.length); i++) pool.push(loop());
    await Promise.all(pool);
    if (_dbg) console.log('[OBS] %s 抓取 %d/%d 失败 %d 耗时 %dms', label, done, keys.length, failed, Date.now() - start);
  }

  const devMap = new Map(); // login -> {login, contributions, repos:Set, html_url, latestUpdate}
  await runBounded(communityKeys, COMMUNITY_BUDGET_MS, 8, async (key) => {
    const rec = byKey.get(key);
    try {
      const data = await community.fetchCommunity(rec.fullName, {
        topics: rec.topics, homepage: rec.homepage, timeout: 2800,
      });
      if (data && Object.keys(data).length) {
        for (const it of rec.items) it.community = data;
        return true;
      }
    } catch {}
    return false;
  }, '社区');

  await runBounded(contributorKeys, CONTRIBUTOR_BUDGET_MS, 10, async (key) => {
    const rec = byKey.get(key);
    try {
      const list = await developers.fetchTopContributors(rec.fullName, 2500);
      if (Array.isArray(list)) {
        for (const it of rec.items) it.contributors = list;
        for (const c of list) {
          if (!c || !c.login) continue;
          let d = devMap.get(c.login);
          if (!d) {
            d = { login: c.login, contributions: 0, repos: new Set(), html_url: c.html_url || '', avatar_url: c.avatar_url || '', latestUpdate: '' };
            devMap.set(c.login, d);
          }
          d.contributions += Number(c.contributions) || 0;
          d.repos.add(rec.fullName);
          if (!d.html_url && c.html_url) d.html_url = c.html_url;
          if (!d.avatar_url && c.avatar_url) d.avatar_url = c.avatar_url;
          // 该开发者参与仓库的最近更新时间：取所有关联仓库里最新的一个
          if (rec.updated && rec.updated > d.latestUpdate) d.latestUpdate = rec.updated;
        }
        return list.length > 0;
      }
    } catch {}
    return false;
  }, '贡献者');

  const developersTop = Array.from(devMap.values())
    .map((d) => {
      const t = Date.parse(d.latestUpdate);
      return {
        login: d.login,
        contributions: d.contributions,
        repos: Array.from(d.repos),
        html_url: d.html_url,
        avatar_url: d.avatar_url,
        latestUpdate: d.latestUpdate || '',                       // 最近活跃仓库的 updated（ISO 字符串）
        lastUpdateDays: Number.isFinite(t) ? Math.max(0, Math.floor((Date.now() - t) / 86400000)) : null, // 抓不到为 null
      };
    })
    .sort((a, b) => b.contributions - a.contributions || a.login.localeCompare(b.login))
    .slice(0, 20);
  return developersTop;
}

/** 合成最终三榜数据 */
async function build(opts = {}) {
  const force = opts.force === true;
  const cache = readCache();
  const now = Date.now();
  const fresh = cache && cache.ts && (now - cache.ts < FRESH_MS);
  if (fresh && !force && cache.categories) return Object.assign({ cached: true }, cache);

  const warnings = [];
  const categoryData = {};
  const _dbg = process.env.OBS_DEBUG === '1';
  const _t0 = Date.now();
  paginationDeadline = Date.now() + 42000; // 分页总预算，超时即停，保证整轮构建 < 90s
  // 0) 智能选源：并发探测镜像池，选最快可用镜像（缓存 5 分钟），解决单一镜像失效
  try { await probeBestMirror(); if (_dbg) console.log('[OBS] 最快镜像=%s', preferredMirror || '官方直连'); } catch {}
  // 1) 各分类星标榜（并行抓取；失败复用缓存中的真实数据）
  // trending / 新上架都不依赖分类数据，与分类抓取并行，省下串行等待。
  // 飙升榜数据源优先级：GitHub Archive 真实 WatchEvent（过去 3h 真实 star 增量，兜底最新小时未归档；通道已验证可用）
  //   > Trending 静态页 HTML（本地网络常被墙，仅作兜底）> 本地快照 diff > 活跃度估算。
  const trendingPromise = (async () => {
    // 第一优先：GitHub Trending 开源实现（doforce/github-trending）的公开 API。
    // 它爬 github.com/trending 页面拿真实 change，daily/weekly/monthly 三个周期全有，
    // 本机直连 trending 页面不通，这是最稳的真实涨星源，且不受 GitHub API 限流影响。
    const [d, w, m] = await Promise.all([
      fetchTrendingApi('daily'), fetchTrendingApi('weekly'), fetchTrendingApi('monthly'),
    ]);
    if (d.ok) {
      return {
        ok: true, source: 'trending-api', list: d.list,
        weekly: w.ok ? w.list.map((x) => Object.assign({}, x, { delta7: x.starsToday })) : [],
        monthly: m.ok ? m.list.map((x) => Object.assign({}, x, { delta30: x.starsToday })) : [],
      };
    }
    // 第二优先：GitHub Archive 真实 WatchEvent（过去 3h 真实 star 增量）
    try {
      const a = await realtime.fetchArchiveStars(3);
      if (a && a.ok && a.list && a.list.length) {
        return {
          ok: true, source: 'archive',
          list: a.list.map((x) => ({ fullName: x.fullName, starsToday: x.stars })),
          weekly: [], monthly: [],
        };
      }
    } catch {}
    // 兜底：自己爬 Trending HTML（解析口径与 doforce 一致）
    const h = await fetchTrending('daily');
    return { ok: !!h.ok, source: 'html', list: h.list || [], weekly: [], monthly: [], error: h.error };
  })();
  const newArrivalsPromise = fetchNewArrivals(7);
  const catResults = await Promise.all(CATEGORIES.map((cat) => fetchCategory(cat)));
  if (_dbg) console.log('[OBS] 分类抓取耗时 %dms, 成功 %d/%d', Date.now() - _t0,
    catResults.filter((r) => r.ok).length, CATEGORIES.length);
  let realFetched = 0;
  let fallbackBase = null; // 失败兜底条目：normalizeRepo 是 async，必须 await 后再复用
  for (let i = 0; i < CATEGORIES.length; i++) {
    const cat = CATEGORIES[i];
    const r = catResults[i];
    if (r.ok && r.list.length) {
      categoryData[cat.id] = r.list.slice(0, LIMIT);
      realFetched++;
    } else {
      // 修复：categories 是分类元数据数组，按 id 取不到榜单数据；真实缓存榜单在 boards[cat].stars
      const prev = cache && cache.boards && cache.boards[cat.id] && cache.boards[cat.id].stars;
      if (prev && prev.length) categoryData[cat.id] = prev;
      else {
        // 修复：normalizeRepo 返回 Promise，未经 await 直接挂榜会让条目在序列化后
        // 只剩动态字段、丢失 fullName/stars 等基础字段，污染缓存。这里先 await 再复用。
        if (!fallbackBase) {
          const raw = Object.keys(require('./seed').SEED).slice(0, LIMIT).map((full) => {
            const [owner, name] = full.split('/');
            return normalizeRepo({ id: full, full_name: full, name, owner: { login: owner }, stargazers_count: 0, forks_count: 0 }, {});
          });
          fallbackBase = await Promise.all(raw);
        }
        categoryData[cat.id] = fallbackBase.map((it) => Object.assign({}, it, { categories: [] }));
      }
    }
  }
  if (realFetched === 0) warnings.push('实时榜单暂不可达，已展示最近一次成功获取的真实数据');

  // 2) trending 日增（真实优先）
  let trendMap = {};
  const weekMap = {};
  const monthMap = {};
  const _t1 = Date.now();
  const tr = await trendingPromise;
  if (_dbg) console.log('[OBS] trending 等待 %dms ok=%s source=%s daily=%d week=%d month=%d',
    Date.now() - _t1, tr.ok, tr.source || 'html', (tr.list || []).length, (tr.weekly || []).length, (tr.monthly || []).length);
  const hasTrend = !!(tr.ok && tr.list.length);
  if (hasTrend) {
    for (const t of tr.list) {
      if (t && t.fullName) trendMap[String(t.fullName).toLowerCase()] = t.starsToday;
    }
    for (const t of (tr.weekly || [])) {
      if (t && t.fullName) weekMap[String(t.fullName).toLowerCase()] = t.starsToday;
    }
    for (const t of (tr.monthly || [])) {
      if (t && t.fullName) monthMap[String(t.fullName).toLowerCase()] = t.starsToday;
    }
  }
  else warnings.push('飙升榜：Trending 开源榜单源、Archive 与 Trending 页面均不可用，已用本地快照/活跃度估算');

  // 3) 合并所有条目，计算下载量与日增
  const all = [];
  const seenFull = new Set();
  for (const cat of CATEGORIES) {
    for (const it of (categoryData[cat.id] || [])) {
      // 日增：真实 trending > 本地快照 diff > 活跃度估算
      const k = String(it.fullName || '').toLowerCase();
      const trendVal = trendMap[k];
      if (Number.isFinite(trendVal)) {
        it.starsToday = trendVal; it.risingEstimated = false;
      } else if (Number.isFinite(it.snapDelta) && it.snapDelta > 0) {
        it.starsToday = it.snapDelta; it.risingEstimated = false;
      } else {
        it.starsToday = estimateRising(it); it.risingEstimated = true;
      }
      // 周榜/月榜：优先用 Trending 开源榜单的真实周期增量，未命中再沿用本地快照 diff
      const wk = weekMap[k], mo = monthMap[k];
      if (Number.isFinite(wk)) { it.delta7 = wk; it.weekEstimated = false; }
      if (Number.isFinite(mo)) { it.delta30 = mo; it.monthEstimated = false; }
      it.categories = it.categories || [];
      if (!it.categories.includes(cat.id)) it.categories.push(cat.id);
      all.push(it);
      seenFull.add(String(it.fullName || '').toLowerCase());
    }
  }

  // 3.1) 把 Trending 开源榜单的真实涨星项目注入总榜。
  // 这些项目是 GitHub 当天/周/月增长最快的项目，但未必落在我们的分类抓取范围里；
  // 不注入的话飙升榜顶部全是估算项目，用户看不到「真实更新」。
  if (hasTrend) {
    const trendItems = new Map();
    const addTrend = (x, field) => {
      const full = String((x && x.fullName) || '').trim();
      if (!full || !full.includes('/')) return;
      const k = full.toLowerCase();
      let it = trendItems.get(k);
      if (!it) {
        const [owner, name] = full.split('/');
        it = {
          id: full, fullName: full, name,
          owner: { login: owner },
          cnName: name, desc: x.desc || '', descEn: x.desc || '',
          intro: x.desc || x.fullName || '', lang: x.lang || '',
          stars: Number(x.stars) || 0, forks: Number(x.forks) || 0,
          watchers: 0, issues: 0,
          url: 'https://github.com/' + full,
          downloads: 0, downloadsEstimated: true,
          starsToday: 0, delta7: 0, delta30: 0,
          risingEstimated: true, weekEstimated: true, monthEstimated: true,
          categories: [], updated: new Date().toISOString(),
        };
        trendItems.set(k, it);
      }
      if (field === 'day') {
        it.starsToday = Number(x.starsToday) || 0;
        it.risingEstimated = false;
      } else if (field === 'week') {
        it.delta7 = Number(x.delta7 != null ? x.delta7 : x.starsToday) || 0;
        it.weekEstimated = false;
      } else if (field === 'month') {
        it.delta30 = Number(x.delta30 != null ? x.delta30 : x.starsToday) || 0;
        it.monthEstimated = false;
      }
    };
    for (const x of (tr.list || [])) addTrend(x, 'day');
    for (const x of (tr.weekly || [])) addTrend(x, 'week');
    for (const x of (tr.monthly || [])) addTrend(x, 'month');
    let injected = 0;
    for (const [k, it] of trendItems) {
      if (seenFull.has(k)) continue;
      seenFull.add(k);
      all.push(it);
      injected++;
    }
    if (_dbg) console.log('[OBS] 注入 Trending 真实涨星项目：命中 %d，新增 %d', trendItems.size, injected);
  }
  updateSnapshots(all);

  // 3.5) 全量派生字段（历史增量/时间序列/健康度/噪音/中文解读）：全部本地计算
  const _snaps = readSnapshots();
  const _today = dayOffsetStr(0);
  enrichItems(all, _snaps, _today);

  // 下载量：真实 releases 优先（令牌/配额允许时抓头部），其余用估算
  const uniq = [];
  const seen = new Set();
  for (const it of all) {
    const k = String(it.fullName || '').toLowerCase();
    if (!seen.has(k)) { seen.add(k); uniq.push(it); }
  }
  const dlCache = readJSON(path.join(DATA_DIR, 'downloads.json'), {});
  let realCount = 0;
  // 国内镜像配额充足：抓头部项目的真实 releases 下载数（分批并发，避免打爆镜像）。
  // 候选 60→30 砍一半串行批次；再加 30s 预算上限——镜像慢时立即停手，剩余用估算，
  // 绝不让非核心的下载量字段拖垮整轮构建（原 60 个 × 3 批串行耗时 48s）。
  const dlCandidates = uniq.slice().sort((a, b) => b.stars - a.stars).slice(0, 30);
  const results = [];
  const _t2 = Date.now();
  const DL_BUDGET_MS = 30000;
  for (let i = 0; i < dlCandidates.length; i += 20) {
    if (i > 0 && Date.now() - _t2 > DL_BUDGET_MS) {
      if (_dbg) console.log('[OBS] releases 达预算上限，剩余 %d 个用估算', dlCandidates.length - i);
      break;
    }
    const batch = dlCandidates.slice(i, i + 20);
    const got = await Promise.all(batch.map((it) => fetchDownloads(it.fullName, dlCache)));
    results.push(...got);
    if (_dbg) console.log('[OBS] releases 批次 %d-%d 累计 %dms', i, i + batch.length, Date.now() - _t2);
  }
  for (let i = 0; i < dlCandidates.length; i++) {
    const r = results[i];
    const hasReal = !!(r.ok && r.v > 0);
    if (hasReal) realCount++;
    const v = hasReal ? r.v : estimateDownloads(dlCandidates[i]);
    const est = !hasReal;
    dlCandidates[i].downloads = v;
    dlCandidates[i].downloadsEstimated = est;
    for (const other of all) if (other.fullName === dlCandidates[i].fullName) {
      other.downloads = v; other.downloadsEstimated = est;
    }
  }
  // 所有未赋值条目一律估算，保证下载榜永远有区分度
  for (const it of all) if (!it.downloads) {
    it.downloads = estimateDownloads(it);
    it.downloadsEstimated = true;
  }
  writeJSON(path.join(DATA_DIR, 'downloads.json'), dlCache);
  if (realCount === 0) warnings.push('下载量：官方未公开该指标，当前为基于星标/复刻/活跃度的估算值');

  // 4) 生成三榜（每分类前 LIMIT 条）
  const boards = {};
  for (const cat of CATEGORIES) {
    const arr = (categoryData[cat.id] || []).slice();
    boards[cat.id] = {
      stars: arr.slice().sort((a, b) => b.stars - a.stars).slice(0, LIMIT),
      // 下载榜：真实 releases 下载数优先（与飙升/周/月榜同口径），估算项排后
      downloads: rankBy(arr, 'downloads', 'downloadsEstimated'),
      rising: arr.slice().sort((a, b) =>
        (a.risingEstimated === false ? 0 : 1) - (b.risingEstimated === false ? 0 : 1) ||
        (b.starsToday + (b.snapDelta || 0)) - (a.starsToday + (a.snapDelta || 0)) || b.stars - a.stars
      ).slice(0, LIMIT),
      // 周榜/月榜/黑马榜：基于真实快照增量，Top LIMIT
      week: rankBy(arr, 'delta7', 'weekEstimated'),
      month: rankBy(arr, 'delta30', 'monthEstimated'),
      velocity: rankBy(arr, 'velocity'),
    };
  }

  // 4.1) 全站总榜：跨所有分类合并去重，按各维度重新排序。
  // 让「星标/下载/飙升/周/月/黑马」也能看全站，口径与「新上架」一致（不再是单一分类）。
  {
    const allMap = new Map();
    for (const cat of CATEGORIES) {
      const bd = boards[cat.id] || {};
      for (const k of ['stars', 'downloads', 'rising', 'week', 'month', 'velocity']) {
        for (const it of (bd[k] || [])) {
          const key = String(it.fullName || '').toLowerCase();
          if (key && !allMap.has(key)) allMap.set(key, it);
        }
      }
    }
    const all = Array.from(allMap.values());
    boards.__all__ = {
      stars: all.slice().sort((a, b) => b.stars - a.stars).slice(0, LIMIT),
      // 下载榜：真实 releases 下载数优先，估算项排后
      downloads: rankBy(all, 'downloads', 'downloadsEstimated'),
      rising: all.slice().sort((a, b) =>
        (a.risingEstimated === false ? 0 : 1) - (b.risingEstimated === false ? 0 : 1) ||
        (b.starsToday + (b.snapDelta || 0)) - (a.starsToday + (a.snapDelta || 0)) || b.stars - a.stars
      ).slice(0, LIMIT),
      week: rankBy(all, 'delta7', 'weekEstimated'),
      month: rankBy(all, 'delta30', 'monthEstimated'),
      velocity: rankBy(all, 'velocity'),
    };
    if (_dbg) console.log('[OBS] 全站总榜条目数 %d', all.length);
  }

  // 4.2) 社区信号 / 贡献者：只挂榜单头部，严格限时，失败降级空对象/空数组
  const _t3 = Date.now();
  const developersTop = await enrichBoardExtras(boards, _dbg);
  if (_dbg) console.log('[OBS] 头部增量抓取总耗时 %dms', Date.now() - _t3);

  // 本地首次观察日期：让每个条目带「本次新发现」标记（前端新上架栏可补充展示）。
  // 先于新上架处理，保证 freshFound 仍只统计榜单条目，行为与旧版一致。
  const freshFound = updateFirstSeen(all);

  // 4.5) 每日新上架：真实 created 日期（最近 7 天新建且已有星标），失败则复用缓存
  let newArrivals = [];
  let newSince = '';
  const nr = await newArrivalsPromise;
  if (nr.ok && nr.list.length) {
    // 去重：排除此前已出现过的项目（firstSeen 早于今天），不足 20 条则保留原列表
    try { updateFirstSeen(nr.list); } catch {}
    const kept = nr.list.filter((it) => !it.firstSeen || it.firstSeen >= _today);
    newArrivals = kept.length >= 20 ? kept : nr.list;
    newSince = nr.since;
  } else {
    const prev = cache && cache.newArrivals;
    if (prev && prev.length) { newArrivals = prev; newSince = cache.newSince || ''; }
    else warnings.push('每日新上架：实时获取暂不可达，稍后重试即可');
  }
  enrichItems(newArrivals, _snaps, _today);
  boards.__new__ = {
    stars: newArrivals.slice().sort((a, b) => b.stars - a.stars).slice(0, LIMIT),
  };

  // 上榜检测：与上一轮榜单对比，记录本次新进入任一榜单的项目（保留最近 7 天）
  let onboardedToday = [];
  try {
    const prevNames = (cache && cache.boards && Object.keys(cache.boards).length)
      ? collectBoardNames(cache.boards) : new Map();
    const currNames = collectBoardNames(boards);
    for (const [key, full] of currNames) if (!prevNames.has(key)) onboardedToday.push(full);
    onboardedToday = updateOnboarded(onboardedToday);
  } catch {}

  const result = {
    newArrivals,
    newSince,
    freshFound,
    ts: now,
    cached: false,
    updatedAt: new Date(now).toLocaleString('zh-CN', { hour12: false }),
    warnings,
    categories: CATEGORIES.map((c) => ({
      id: c.id, name: c.name, icon: c.icon, desc: c.desc,
      nameEn: c.nameEn, descEn: c.descEn,
      nameKo: c.nameKo, descKo: c.descKo,
      nameJa: c.nameJa, descJa: c.descJa,
      nameFr: c.nameFr, descFr: c.descFr,
      nameRu: c.nameRu, descRu: c.descRu,
    })),
    boards,
    totalProjects: all.length,
    realFetched,
    realDownloads: realCount,
    hasTrend,
    onboardedToday,
    apiRemaining: lastRate ? lastRate.remaining : null,
    rateLimit: lastRate,            // 新增：{remaining, limit, reset, at}
    developers: developersTop,      // 新增：Top20 开发者榜（由头部贡献者聚合）
    snapshotDays: getSnapshotDays(),// 新增：实际快照天数（随每日累积增长）
  };

  // 外部推送：新上榜提醒，异步触发不阻塞本轮构建；未配置通道时直接跳过
  try {
    if (onboardedToday.length > 0) {
      const wcfg = webhook.loadWebhooks();
      if (wcfg.feishu || wcfg.dingtalk || wcfg.slack) {
        webhook.sendOnboardAlert(onboardedToday, '孔爱-AI观测站：新项目上榜提醒')
          .catch(() => {});
      }
    }
  } catch {}
  // 落盘只存原始三榜：week/month/velocity 由 readCache() 即时派生，API/返回值仍是完整六榜。
  const diskBoards = {};
  for (const [k, b] of Object.entries(boards)) {
    const copy = Object.assign({}, b);
    delete copy.week; delete copy.month; delete copy.velocity;
    diskBoards[k] = copy;
  }
  writeJSON(CACHE_FILE, Object.assign({}, result, { boards: diskBoards }));
  return result;
}

/** 按指定增量字段生成 Top LIMIT（同值按 stars 降序）。 */
function rankBy(arr, field, estField) {
  return arr.slice().sort((a, b) =>
    (a[estField] === false ? 0 : 1) - (b[estField] === false ? 0 : 1) ||
    (b[field] || 0) - (a[field] || 0) || b.stars - a.stars
  ).slice(0, LIMIT);
}
/** 为缓存补齐 week/month/velocity：落盘时只存原始三榜，读取时即时派生，
 *  避免同一批条目重复序列化三份导致 cache.json 翻倍。 */
function deriveRankBoards(boards) {
  for (const b of Object.values(boards || {})) {
    if (!b || !Array.isArray(b.stars)) continue;
    if (!Array.isArray(b.week)) b.week = rankBy(b.stars, 'delta7', 'weekEstimated');
    if (!Array.isArray(b.month)) b.month = rankBy(b.stars, 'delta30', 'monthEstimated');
    if (!Array.isArray(b.velocity)) b.velocity = rankBy(b.stars, 'velocity');
    // 下载榜：缓存落盘时按数值排，真实 releases 数被估算淹没；读取时按真实优先重排
    if (Array.isArray(b.downloads)) b.downloads = rankBy(b.downloads, 'downloads', 'downloadsEstimated');
  }
  return boards;
}

/** detail 里写入/替换「功能特性：…。」段，保留前端依赖的中文句式。 */
function upsertDetailFeatures(detail, feats) {
  const featText = '功能特性：' + feats.join('、') + '。';
  const m = detail.match(/功能特性[:：][^。]*。?/);
  if (m) return detail.replace(m[0], featText);
  const at = detail.indexOf('适合用于学习研究');
  return at >= 0 ? (detail.slice(0, at) + featText + detail.slice(at)) : (detail + featText);
}
/** aiSummary 里写入/替换【功能特性】段，前缀与 parseAiZh 的分段契约保持一致。 */
function upsertAiFeatures(aiSummary, feats) {
  const aiFeat = '【功能特性】' + feats.join('、') + '。';
  const m = aiSummary.match(/【功能特性】[^【]*/);
  if (m) return aiSummary.replace(m[0], aiFeat);
  const at = aiSummary.indexOf('【适合谁】');
  return at >= 0 ? (aiSummary.slice(0, at) + aiFeat + aiSummary.slice(at)) : (aiSummary + aiFeat);
}
/** 缓存里的旧详情没有功能特性段或只有 topic 泛泛特性（build 是旧版本生成的）。
 *  读缓存时就地从 descEn 挖真实功能点覆盖旧段，避免为了改文案重新抓一轮 125MB 缓存；
 *  按 mtime 记忆，只在缓存重建时跑一次。 */
function ensureFeatureDetails(boards) {
  // 缓存里 stars/downloads/rising 是各自独立的 JSON 对象副本，三榜都要补；
  // 按 descEn+topics 记忆，避免同一条项目重复跑几十条正则。
  const featCache = new Map();
  const featsOf = (it) => {
    const key = String(it.descEn || '') + '|' + (Array.isArray(it.topics) ? it.topics.join(',') : '');
    let f = featCache.get(key);
    if (!f) {
      const mined = mineDescFeatures(it.descEn); // 每条描述只跑一轮正则
      f = { d: mergedFeatures('', it.topics, 5, mined), a: mergedFeatures('', it.topics, 4, mined) };
      featCache.set(key, f);
    }
    return f;
  };
  for (const b of Object.values(boards || {})) {
    if (!b || !Array.isArray(b.stars)) continue;
    const lists = [b.stars, b.downloads, b.rising, b.week, b.month, b.velocity];
    for (const list of lists) {
      if (!Array.isArray(list)) continue;
      for (const it of list) {
        if (!it || typeof it !== 'object') continue;
        const { d: detailFeats, a: aiFeats } = featsOf(it);
        if (!detailFeats.length && !aiFeats.length) continue;
        if (detailFeats.length && typeof it.detail === 'string') {
          it.detail = upsertDetailFeatures(it.detail, detailFeats);
        }
        if (aiFeats.length && typeof it.aiSummary === 'string') {
          it.aiSummary = upsertAiFeatures(it.aiSummary, aiFeats);
        }
      }
    }
  }
}

/** 读取缓存（供 UI 首屏秒开）。
 *  性能关键：cache.json 约 125MB，读盘+JSON.parse+三榜排序每次约 1.6s。
 *  旧实现里 /api/refresh-status 每 2s 轮询都全量重做一次，导致“一更新就卡死”。
 *  这里按文件 mtimeMs+size 做内存记忆：文件不变直接返回已解析对象，0 开销；
 *  build() 写盘走 rename，mtime 必变，缓存自动失效，不会读到旧数据。 */
let _cacheMemo = null;
let _cacheKey = '';
function readCache() {
  let st = null;
  try { st = fs.statSync(CACHE_FILE); } catch { _cacheMemo = null; _cacheKey = ''; return null; }
  const key = st.mtimeMs + ':' + st.size;
  if (_cacheMemo && _cacheKey === key) return _cacheMemo;
  const c = readJSON(CACHE_FILE, null);
  if (c && c.boards) { deriveRankBoards(c.boards); ensureFeatureDetails(c.boards); }
  _cacheMemo = c;
  _cacheKey = key;
  return c;
}

module.exports = {
  build, readCache,
  CATEGORIES,
  estimateDownloads, estimateRising, cnTopics,
  mineDescFeatures, mergedFeatures,
  getSnapshotDays, NOISE_RULE_COUNT,
  getToken: token,
  getRateLimit,
  setToken(t) { ensureDir(); fs.writeFileSync(TOKEN_FILE, String(t || '').trim(), 'utf8'); },
  dataDir: DATA_DIR,
  findReleaseAsset,
  _get: get,
};
