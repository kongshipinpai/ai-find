'use strict';
/**
 * 社区评价 / 替代品发现
 * 数据来源：GitHub 单仓库 API（subscribers_count / network_count / open_issues_count）
 *          + 可选 npm / PyPI 周下载量（homepage 命中时）
 * 所有抓取失败一律降级为空对象，绝不阻塞主构建流程。
 */
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const DATA_DIR = path.join(__dirname, '..', 'data');
const TOKEN_FILE = path.join(DATA_DIR, 'token.txt');
const API_MIRROR = 'https://gh-proxy.com/';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) KongAi-Observatory/1.0';

function token() {
  try { return (fs.readFileSync(TOKEN_FILE, 'utf8') || '').trim(); } catch { return ''; }
}
function headers() {
  const h = { 'User-Agent': UA, 'Accept': 'application/vnd.github+json' };
  const t = token();
  if (t) h.Authorization = 'Bearer ' + t;
  return h;
}

/** 轻量 JSON GET：超时即放弃，绝不抛异常 */
function fetchJSON(url, timeoutMs) {
  return new Promise((resolve) => {
    try {
      const lib = url.startsWith('https:') ? https : http;
      const req = lib.get(url, { headers: headers() }, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          let data = null;
          try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch {}
          resolve({ ok: res.statusCode === 200 && !!data, data, status: res.statusCode });
        });
      });
      req.setTimeout(timeoutMs || 3500, () => req.destroy(new Error('timeout')));
      req.on('error', () => resolve({ ok: false, data: null, status: 0 }));
    } catch {
      resolve({ ok: false, data: null, status: 0 });
    }
  });
}

/** 镜像优先、官方兜底（与 github.js 口径一致） */
async function repoJson(full, timeoutMs) {
  const apiPath = '/repos/' + full;
  for (const u of [API_MIRROR + 'https://api.github.com' + apiPath, 'https://api.github.com' + apiPath]) {
    const r = await fetchJSON(u, timeoutMs);
    if (r.ok) return r.data;
  }
  return null;
}

/** npm / PyPI 周下载量；homepage 未命中直接返回 null，不额外发请求 */
async function weeklyDownloads(homepage, timeoutMs) {
  try {
    const s = String(homepage || '');
    let m = s.match(/npmjs\.com\/package\/([A-Za-z0-9@._-]+)/i);
    if (m) {
      const r = await fetchJSON('https://api.npmjs.org/downloads/point/last-week/' + encodeURIComponent(m[1]), timeoutMs);
      const n = r.data && Number(r.data.downloads);
      return Number.isFinite(n) ? n : null;
    }
    m = s.match(/pypi\.org\/project\/([A-Za-z0-9_.-]+)/i);
    if (m) {
      const r = await fetchJSON('https://pypistats.org/api/packages/' + encodeURIComponent(m[1]) + '/recent', timeoutMs);
      const n = r.data && r.data.data && Number(r.data.data.last_week);
      return Number.isFinite(n) ? n : null;
    }
  } catch {}
  return null;
}

/** 替代品静态映射表（覆盖 45+ 热门项目；按 fullName 或仓库名匹配） */
const ALT_MAP = {
  'microsoft/vscode': ['Cursor', 'Neovim', 'VSCodium', 'Zed'],
  'facebook/react': ['Vue', 'Svelte', 'Solid', 'Preact'],
  'vuejs/core': ['React', 'Svelte', 'Solid'],
  'sveltejs/svelte': ['React', 'Vue', 'Solid'],
  'mysql/mysql-server': ['PostgreSQL', 'MariaDB', 'SQLite'],
  'postgres/postgres': ['MySQL', 'MariaDB', 'SQLite'],
  'mariadb/mariadb': ['PostgreSQL', 'MySQL', 'SQLite'],
  'redis/redis': ['Valkey', 'KeyDB', 'Memcached'],
  'mongodb/mongodb': ['PostgreSQL', 'CouchDB', 'DynamoDB'],
  'elastic/elasticsearch': ['OpenSearch', 'Meilisearch', 'Typesense'],
  'nginx/nginx': ['Caddy', 'Apache HTTP Server', 'Traefik'],
  'kubernetes/kubernetes': ['Docker Swarm', 'Nomad', 'OpenShift'],
  'docker/compose': ['Podman Compose', 'nerdctl', 'Containerd'],
  'ansible/ansible': ['Puppet', 'Chef', 'SaltStack'],
  'hashicorp/terraform': ['Pulumi', 'OpenTofu', 'Ansible'],
  'grafana/grafana': ['Kibana', 'Netdata', 'Grafana Mimir'],
  'prometheus/prometheus': ['InfluxDB', 'Nagios', 'Thanos'],
  'home-assistant/core': ['OpenHAB', 'Domoticz', 'Node-RED'],
  'nodejs/node': ['Deno', 'Bun', 'Tsx'],
  'denoland/deno': ['Node.js', 'Bun', 'Tsx'],
  'oven-sh/bun': ['Node.js', 'Deno', 'Tsx'],
  'python/cpython': ['PyPy', 'GraalPy', 'Jython'],
  'rust-lang/rust': ['Go', 'Zig', 'Swift'],
  'golang/go': ['Rust', 'Zig', 'Java'],
  'openai/whisper': ['faster-whisper', 'Vosk', 'SpeechRecognition'],
  'ggml-org/llama.cpp': ['Ollama', 'LM Studio', 'vLLM'],
  'ollama/ollama': ['llama.cpp', 'LM Studio', 'vLLM'],
  'langchain-ai/langchain': ['LlamaIndex', 'Haystack', 'AutoGen'],
  'huggingface/transformers': ['PyTorch', 'TensorFlow', 'JAX'],
  'pytorch/pytorch': ['TensorFlow', 'JAX', 'MXNet'],
  'tensorflow/tensorflow': ['PyTorch', 'JAX', 'scikit-learn'],
  'opencv/opencv': ['Pillow', 'scikit-image', 'ImageMagick'],
  'tailwindlabs/tailwindcss': ['Bootstrap', 'Bulma', 'UnoCSS'],
  'vercel/next.js': ['Nuxt', 'SvelteKit', 'Astro'],
  'nuxt/nuxt': ['Next.js', 'SvelteKit', 'Astro'],
  'vitejs/vite': ['Webpack', 'Rollup', 'Parcel'],
  'webpack/webpack': ['Vite', 'Rollup', 'Parcel'],
  'expressjs/express': ['Fastify', 'Koa', 'NestJS'],
  'fastify/fastify': ['Express', 'Koa', 'NestJS'],
  'prisma/prisma': ['Drizzle ORM', 'TypeORM', 'Sequelize'],
  'sequelize/sequelize': ['Prisma', 'TypeORM', 'Drizzle ORM'],
  'axios/axios': ['node-fetch', 'got', 'ky'],
  'lodash/lodash': ['Ramda', 'Immutable.js', '原生 ES 方法'],
  'moment/moment': ['date-fns', 'Day.js', 'Luxon'],
  'jestjs/jest': ['Vitest', 'Mocha', 'AVA'],
  'microsoft/TypeScript': ['Flow', 'Babel', 'Deno'],
  'babel/babel': ['SWC', 'esbuild', 'TypeScript Compiler'],
  'electron/electron': ['Tauri', 'NW.js', 'Wails'],
  'tauri-apps/tauri': ['Electron', 'NW.js', 'Wails'],
};
/** 按 topic 兜底：没命中具体项目时给同类常见替代品 */
const ALT_BY_TOPIC = {
  'database': ['PostgreSQL', 'MariaDB', 'SQLite'],
  'sql': ['PostgreSQL', 'SQLite', 'DuckDB'],
  'nosql': ['MongoDB', 'CouchDB', 'Redis'],
  'editor': ['Neovim', 'Vim', 'Emacs'],
  'code-editor': ['Cursor', 'Neovim', 'Zed'],
  'ai': ['Ollama', 'LM Studio', 'LocalAI'],
  'llm': ['Ollama', 'vLLM', 'LocalAI'],
  'security': ['Nmap', 'Burp Suite', 'Metasploit'],
  'monitoring': ['Grafana', 'Prometheus', 'Netdata'],
  'charts': ['ECharts', 'Chart.js', 'D3.js'],
  'data-visualization': ['ECharts', 'D3.js', 'Plotly'],
  // 榜单条目里的 topics 已经中文化，补中文 key 保证兜底也能命中
  '数据库': ['PostgreSQL', 'MariaDB', 'SQLite'],
  '内存数据库': ['Valkey', 'KeyDB', 'Memcached'],
  '人工智能': ['Ollama', 'LM Studio', 'LocalAI'],
  '大语言模型': ['Ollama', 'vLLM', 'LocalAI'],
  '代码编辑器': ['Cursor', 'Neovim', 'Zed'],
  '网页框架': ['Vue', 'Svelte', 'Solid'],
  '前端': ['Vue', 'Svelte', 'Solid'],
  '监控': ['Grafana', 'Prometheus', 'Netdata'],
  '图表': ['ECharts', 'Chart.js', 'D3.js'],
  '数据可视化': ['ECharts', 'D3.js', 'Plotly'],
  '网络安全': ['Nmap', 'Burp Suite', 'Metasploit'],
};

function alternativesFor(fullName, topics) {
  const key = String(fullName || '').toLowerCase();
  const name = key.split('/').pop();
  if (ALT_MAP[key]) return ALT_MAP[key].slice();
  if (ALT_MAP[name]) return ALT_MAP[name].slice();
  for (const t of (Array.isArray(topics) ? topics : [])) {
    const a = ALT_BY_TOPIC[String(t).toLowerCase()];
    if (a) return a.slice();
  }
  return [];
}

/**
 * 社区活跃分（0-100）：log10 压缩头部项目，避免超大仓库垄断满分。
 *   score = 10*log10(1+watchers) + 9*log10(1+networkForks)
 *         + 7*log10(1+openIssues) + 6*log10(1+weeklyDownloads)
 * 权重含义：关注数(10) > 复刻网络(9) > issue 活跃(7) > 包下载(6)；
 * 四项均用 log10 平滑后求和，超过 100 截断为 100。
 */
function communityScore(watchers, networkForks, openIssues, weeklyDownloads) {
  const w = Number(watchers) || 0;
  const f = Number(networkForks) || 0;
  const i = Number(openIssues) || 0;
  const d = Number(weeklyDownloads) || 0;
  const raw = 10 * Math.log10(1 + w) + 9 * Math.log10(1 + f) +
    7 * Math.log10(1 + i) + 6 * Math.log10(1 + d);
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

/** 抓单个仓库的社区信号；任何异常返回空结构 */
async function fetchCommunity(fullName, opts = {}) {
  const empty = { watchers: 0, networkForks: 0, openIssues: 0, weeklyDownloads: 0, communityScore: 0, alternatives: [] };
  const name = String(fullName || '');
  // 白名单校验，避免把外部输入拼进 URL
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(name)) return empty;
  try {
    const timeout = Math.max(800, Math.min(6000, Number(opts.timeout) || 3500));
    const repo = await repoJson(name, timeout);
    const w = (repo && Number(repo.subscribers_count)) || 0;
    const f = (repo && Number(repo.network_count)) || 0;
    const i = (repo && Number(repo.open_issues_count)) || 0;
    let d = 0;
    if (repo && /npmjs\.com|pypi\.org/i.test(String(repo.homepage || ''))) {
      const v = await weeklyDownloads(repo.homepage, Math.min(timeout, 2500));
      d = Number.isFinite(v) ? v : 0;
    }
    return {
      watchers: w,
      networkForks: f,
      openIssues: i,
      weeklyDownloads: d,
      communityScore: communityScore(w, f, i, d),
      alternatives: alternativesFor(name, opts.topics || []),
    };
  } catch {
    return empty;
  }
}

/**
 * 离线降级：直接用榜单已有的真实 watchers/forks/issues 派生社区分与替代品。
 * 与 fetchCommunity 的字段结构完全一致，保证每个头部条目都有可用数据，
 * 网络抓取失败或超出时间预算时保留此值，绝不抛异常。
 */
function fallbackCommunity(it) {
  const w = Number(it && it.watchers) || 0;
  const f = Number(it && it.forks) || 0;
  const i = Number(it && it.issues) || 0;
  return {
    watchers: w,
    networkForks: f,
    openIssues: i,
    weeklyDownloads: 0,
    communityScore: communityScore(w, f, i, 0),
    alternatives: alternativesFor(it && it.fullName, (it && it.topics) || []),
  };
}

module.exports = { fetchCommunity, communityScore, alternativesFor, fallbackCommunity };
