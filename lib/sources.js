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
const { translateFeatures, NAME_I18N } = require('./feat-i18n');
// 复用榜单层的英文描述→中文功能点挖掘（纯本地、不联网），给有原生 desc 的工具补真实能力
const { mineDescFeatures } = require('./github');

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

/* ------------------------------------------------------------------
 * 工具库「看得懂」增强
 * winget / scoop / repology 清单本身没有 description，原 toObsItem 只能
 * 输出「版本 x · 来源 winget 清单」，用户看不出工具是干啥的。这里按包名
 * 关键词 + 分类生成中文介绍、英文介绍、安装命令和四段式解读，让每个工具
 * 都有「是什么 / 适合谁 / 怎么装 / 风险提示」。
 * ------------------------------------------------------------------ */
const TOOL_USES = [
  [/\b(vscode|visual.?studio.?code|vscodium|code)\b/i, '代码编辑器', 'code editor', '程序员、前端与脚本编写者'],
  [/\b(jetbrains|intellij|idea|pycharm|webstorm|goland|clion|rider|phpstorm|datagrip)\b/i, 'JetBrains 系列集成开发环境', 'JetBrains IDE', '专业开发者'],
  [/\b(visual.?studio|vs20\d\d|msvc)\b/i, 'Visual Studio 集成开发环境', 'Visual Studio IDE', 'C++ / .NET 开发者'],
  [/\b(eclipse|netbeans|sublime|atom|brackets|zed|helix)\b/i, '源代码编辑器', 'source-code editor', '程序员'],
  [/\b(vim|neovim|nvim|emacs)\b/i, '终端文本编辑器', 'terminal text editor', '运维与程序员'],
  [/\b(notepad\+\+|notepad2|notepad3|notepad)\b/i, '轻量文本编辑器', 'lightweight text editor', '日常文本处理'],
  [/\b(typora|marktext|obsidian|joplin|logseq|notion|forever.?note)\b/i, '笔记与 Markdown 写作工具', 'note-taking and Markdown tool', '知识管理、写作人群'],
  [/\b(git|github|gitkraken|sourcetree|lazygit|tortoisegit)\b/i, 'Git 版本控制工具', 'Git version control tool', '开发团队协作'],
  [/\b(docker|docker.?desktop|podman|containerd|kubernetes|kubectl|helm|minikube)\b/i, '容器与 Kubernetes 工具', 'container and Kubernetes tool', '运维、后端开发者'],
  [/\b(virtualbox|vmware|vagrant|hyper.?v|qemu|parallels)\b/i, '虚拟机软件', 'virtualization software', '需要多系统环境的用户'],
  [/\b(wsl|windows.?terminal|cmder|conemu|mintty|putty|winscp|termius|pwsh)\b/i, '终端与远程连接工具', 'terminal and remote access tool', '运维、开发人员'],
  [/\b(postman|insomnia|hoppscotch|bruno)\b/i, 'API 调试工具', 'API testing tool', '后端与接口开发者'],
  [/\b(python|python3|pyenv)\b/i, 'Python 编程语言环境', 'Python programming language', 'Python 开发者与数据分析师'],
  [/\b(node|nodejs|npm|yarn|pnpm|bun|deno)\b/i, 'JavaScript 运行时与包管理', 'JavaScript runtime and package manager', '前端与全栈开发者'],
  [/\b(golang|go)\b/i, 'Go 编程语言', 'Go programming language', 'Go 开发者'],
  [/\b(rust|cargo|rustup)\b/i, 'Rust 编程语言', 'Rust programming language', 'Rust 开发者'],
  [/\b(java|jdk|openjdk|maven|gradle)\b/i, 'Java 开发与构建工具', 'Java development and build tool', 'Java 开发者'],
  [/\b(dotnet|\.net|csharp|mono)\b/i, '.NET 开发运行时', '.NET runtime', '.NET 开发者'],
  [/\b(php|composer|laravel)\b/i, 'PHP 开发环境', 'PHP development environment', 'PHP 开发者'],
  [/\b(ruby|gem|rails)\b/i, 'Ruby 开发环境', 'Ruby development environment', 'Ruby 开发者'],
  [/\b(swift|xcode|kotlin|scala|julia|lua|perl|matlab|gcc|clang|llvm|mingw)\b/i, '编程语言与编译器', 'programming language and compiler', '对应语言的开发者'],
  [/\b(ffmpeg|handbrake|mkvtoolnix|avidemux)\b/i, '音视频转码处理工具', 'audio/video transcoding tool', '视频剪辑与格式转换用户'],
  [/\b(vlc|mpv|potplayer|kmplayer|smplayer|kodi|plex|jellyfin)\b/i, '视频播放器', 'media player', '影音爱好者'],
  [/\b(obs|obs.?studio|streamlabs)\b/i, '直播推流与录屏工具', 'live streaming and screen recording tool', '主播、录课用户'],
  [/\b(audacity|reaper|fl.?studio|ableton|wavesurge)\b/i, '音频编辑与音乐制作', 'audio editing and music production', '音乐人、播客作者'],
  [/\b(youtube.?dl|yt.?dlp|downie|jdownloader)\b/i, '在线音视频下载工具', 'online media downloader', '需要保存网络视频的用户'],
  [/\b(spotify|foobar|musicbee|itunes|winamp)\b/i, '音乐播放器', 'music player', '音乐爱好者'],
  [/\b(snipaste|sharex|greenshot|lightshot|picpick|screenshot|flameshot|snag.?it|faststone.?capture|jet.?screenshot|xiaowang.?screenshot|shot.?tracer)\b/i, '截图与屏幕捕获工具', 'screenshot and screen capture tool', '需要截图、录屏标注的用户'],
  [/\b(gimp|photoshop|krita|inkscape|paint.?net|illustrator|corel)\b/i, '图像编辑与设计工具', 'image editing and design tool', '设计师、摄影后期'],
  [/\b(blender|maya|3ds.?max|cinema.?4d|sketchup|fusion.?360)\b/i, '三维建模与渲染工具', '3D modeling and rendering tool', '3D 设计师'],
  [/\b(figma|sketch|canva|drawio|mindmaster|xmind|freemind)\b/i, '界面设计与思维导图工具', 'design and mind-mapping tool', '产品经理、设计师'],
  [/\b(imagemagick|irfanview|fastdstone|xnview)\b/i, '图片批处理与查看器', 'image batch processing tool', '需要处理大量图片的用户'],
  [/\b(7.?zip|winrar|winzip|bandizip|peazip|zip|rar)\b/i, '压缩解压工具', 'file compression tool', '所有需要解压的用户'],
  [/\b(everything|voidtools|wiztree|treesize|spacesniffer)\b/i, '文件搜索与磁盘空间分析', 'file search and disk space analyzer', '需要快速找文件或清理磁盘的用户'],
  [/\b(dupeguru|ccleaner|bleachbit|wise.?care)\b/i, '系统清理与重复文件查找', 'system cleanup and duplicate finder', '想释放磁盘空间的用户'],
  [/\b(office|libreoffice|wps|onlyoffice|openoffice)\b/i, '办公文档套件', 'office document suite', '文档处理用户'],
  [/\b(zoom|teams|slack|discord|telegram|wechat|qq|skype|element)\b/i, '即时通讯与协作工具', 'messaging and collaboration tool', '远程办公与团队沟通'],
  [/\b(chrome|chromium|firefox|edge|brave|opera|vivaldi|safari|tor.?browser)\b/i, '网页浏览器', 'web browser', '所有上网用户'],
  [/\b(keepass|bitwarden|1password|lastpass|passbolt|gpg|pgp|openssl|veracrypt)\b/i, '密码管理与加密工具', 'password manager and encryption tool', '重视账号安全的用户'],
  [/\b(nmap|burp|wireshark|fiddler|metasploit|ghidra|ida.?pro|x64dbg|ollydbg|hashcat|kismet)\b/i, '网络安全与渗透测试工具', 'network security and pentest tool', '安全研究员、渗透测试人员'],
  [/\b(bitdefender|avast|avg|kaspersky|malwarebytes)\b/i, '杀毒与安全防护软件', 'antivirus and security software', '普通电脑用户'],
  [/\b(mysql|postgres|postgresql|sqlite|redis|mongodb|mariadb|oracle|sqlserver|clickhouse|dbeaver|navicat|workbench)\b/i, '数据库与可视化管理工具', 'database and GUI management tool', '数据库开发与运维'],
  [/\b(elasticsearch|meilisearch|algolia|solr|lucene)\b/i, '搜索引擎与全文检索', 'search engine and full-text search', '需要站内搜索的开发者'],
  [/\b(nginx|apache|tomcat|caddy|traefik)\b/i, 'Web 服务器', 'web server', '网站部署与运维人员'],
  [/\b(ollama|llama|llama.cpp|stable.?diffusion|comfyui|automatic1111|whisper|transformers|pytorch|tensorflow)\b/i, '本地大模型与 AI 推理工具', 'local LLM and AI inference tool', 'AI 爱好者与开发者'],
  [/\b(cursor|copilot|claude|chatgpt|gemini|deepseek|qwen|windsurf|aider)\b/i, 'AI 编程助手', 'AI coding assistant', '程序员'],
  [/\b(autohotkey|powertoys|sharpkeys|winaero|process.?explorer|process.?hacker|sysinternals|hwmonitor|cpu.?z|gpu.?z|crystal.?disk)\b/i, 'Windows 系统增强与硬件检测', 'Windows utility and hardware monitor', '进阶 Windows 用户'],
  [/\b(curl|wget|aria2|qbittorrent|transmission|filezilla|netcat|socat|ngrok|frp)\b/i, '网络传输与下载工具', 'network transfer and download tool', '需要高速下载或内网穿透的用户'],
  [/\b(clash|v2ray|shadowsocks|wireguard|openvpn|protonvpn|tailscale|zerotier)\b/i, '网络代理与 VPN 工具', 'proxy and VPN tool', '有跨境网络或组网需求的用户'],
  [/\b(pytest|jest|selenium|playwright|cypress|jmeter)\b/i, '软件测试工具', 'software testing tool', '测试工程师'],
  [/\b(minecraft|steam|emulator|retroarch|godot|unity|unreal)\b/i, '游戏与游戏开发工具', 'game and game development tool', '玩家与游戏开发者'],
  [/\b(hugo|hexo|jekyll|vuepress|mkdocs)\b/i, '静态站点生成器', 'static site generator', '博客作者与文档站点'],
];

// 分类兜底：未在关键词表命中的工具，按分类给出中文用途/英文用途/适合人群
const CAT_META = {
  ai: ['AI 人工智能工具', 'AI tool', 'AI 爱好者与开发者'],
  llm: ['大语言模型相关工具', 'LLM tool', 'AI 模型开发者'],
  ml: ['机器学习框架与工具', 'machine learning tool', '数据科学家'],
  devtools: ['软件开发工具', 'software development tool', '程序员'],
  web: ['Web 开发框架与工具', 'web development tool', 'Web 开发者'],
  frontend: ['前端 UI 与设计工具', 'frontend UI tool', '前端工程师'],
  database: ['数据库与数据管理工具', 'database tool', '数据库开发与运维'],
  security: ['网络安全工具', 'security tool', '安全研究员'],
  devops: ['DevOps 与运维工具', 'DevOps tool', '运维工程师'],
  productivity: ['效率办公工具', 'productivity tool', '办公人群'],
  game: ['游戏相关工具', 'game tool', '玩家与游戏开发者'],
  viz: ['数据可视化工具', 'data visualization tool', '数据分析师'],
  mobile: ['移动端开发工具', 'mobile development tool', '移动端开发者'],
  desktop: ['桌面应用开发工具', 'desktop application tool', '桌面应用开发者'],
  robotics: ['机器人开发工具', 'robotics tool', '机器人开发者'],
  blockchain: ['区块链与加密货币工具', 'blockchain tool', '区块链开发者'],
  iot: ['物联网与嵌入式工具', 'IoT tool', '嵌入式开发者'],
  compiler: ['编程语言与编译器', 'compiler toolchain', '系统程序员'],
  media: ['音视频处理工具', 'media tool', '影音创作者'],
  image: ['图像与设计工具', 'image tool', '设计师'],
  testing: ['软件测试工具', 'testing tool', '测试工程师'],
  search: ['搜索与信息检索工具', 'search tool', '需要检索能力的用户'],
  network: ['网络与代理工具', 'network tool', '运维与网络用户'],
  education: ['教育与学习工具', 'education tool', '学习者'],
  awesome: ['资源合集与清单', 'curated resource list', '想快速找资料的用户'],
  browser: ['浏览器扩展与插件', 'browser extension', '浏览器重度用户'],
};

// 功能特性知识库：解决「只说是什么、不说能干啥」——每条给 4~5 个具体功能点。
// 结构：[中文特性数组, 英文特性数组]；韩/日/法/俄详情用英文特性兜底，标签按语种。
const FEATURE_LIB = {
  '代码编辑器': [['语法高亮与智能代码补全', '内置终端与调试器', 'Git 版本控制集成', '扩展市场海量插件', '多标签与分屏编辑'], ['Syntax highlighting and IntelliSense', 'Built-in terminal and debugger', 'Integrated Git version control', 'Large extension marketplace', 'Tabs and split editing']],
  'JetBrains 系列集成开发环境': [['智能补全与一键重构', '内置调试器与测试运行器', '版本控制与数据库工具集成', '框架感知项目向导', '跨平台快捷键统一'], ['Smart completion and refactoring', 'Built-in debugger and test runner', 'VCS and database integration', 'Framework-aware project wizards', 'Consistent cross-platform keymaps']],
  'Visual Studio 集成开发环境': [['C++/.NET 全功能调试', '可视化窗体设计器', 'NuGet 包管理', 'Azure 与测试工具集成', '性能分析器'], ['Full C++/.NET debugging', 'Visual form designer', 'NuGet package management', 'Azure and test tooling', 'Performance profiler']],
  '源代码编辑器': [['轻量快速启动', '语法高亮与代码折叠', '多光标编辑', '插件扩展', '内置文件比较'], ['Fast lightweight startup', 'Syntax highlighting and folding', 'Multi-cursor editing', 'Plugin extensions', 'Built-in file diff']],
  '终端文本编辑器': [['纯键盘高效操作', '分屏与多缓冲区', '宏与脚本扩展', '远程编辑支持', '极低资源占用'], ['Keyboard-driven editing', 'Splits and multiple buffers', 'Macros and scripting', 'Remote editing support', 'Minimal resource usage']],
  '轻量文本编辑器': [['启动快、占用低', '多标签页编辑', '语法高亮 80+ 语言', '宏录制与批量替换', '插件扩展'], ['Fast startup and low footprint', 'Multi-tab editing', 'Syntax highlighting for 80+ languages', 'Macro recording and batch replace', 'Plugin extensions']],
  '笔记与 Markdown 写作工具': [['Markdown 实时预览', '双链与知识图谱', '本地优先存储', '插件与模板扩展', '多端同步'], ['Live Markdown preview', 'Backlinks and knowledge graph', 'Local-first storage', 'Plugins and templates', 'Multi-device sync']],
  'Git 版本控制工具': [['分布式版本库', '分支创建与合并', '提交历史追溯', '远程仓库协作', '冲突可视化解决'], ['Distributed repositories', 'Branching and merging', 'Commit history tracing', 'Remote collaboration', 'Visual conflict resolution']],
  '容器与 Kubernetes 工具': [['容器镜像构建', '本地集群模拟', '编排与部署', '镜像仓库管理', '资源监控'], ['Container image builds', 'Local cluster simulation', 'Orchestration and deployment', 'Registry management', 'Resource monitoring']],
  '虚拟机软件': [['多操作系统并行', '快照与回滚', '虚拟网络配置', '共享文件夹', '硬件资源隔离'], ['Multiple guest OS', 'Snapshots and rollback', 'Virtual networking', 'Shared folders', 'Hardware isolation']],
  '终端与远程连接工具': [['多标签与分屏', 'SSH/SFTP 远程连接', '会话保存与同步', '脚本自动化', '字体与主题自定义'], ['Tabs and splits', 'SSH/SFTP remote access', 'Saved and synced sessions', 'Script automation', 'Fonts and themes']],
  'API 调试工具': [['HTTP 请求构造', '环境变量管理', '响应格式化查看', '自动化测试脚本', 'API 文档生成'], ['HTTP request builder', 'Environment variables', 'Formatted response viewer', 'Automated test scripts', 'API doc generation']],
  'Python 编程语言环境': [['解释器与包管理', '虚拟环境隔离', '海量科学计算库', '交互式 REPL', '跨平台运行'], ['Interpreter and package manager', 'Virtual environments', 'Vast scientific libraries', 'Interactive REPL', 'Cross-platform runtime']],
  'JavaScript 运行时与包管理': [['非阻塞 I/O 运行时', 'npm/yarn/pnpm 包管理', '前后端同语言', '热重载开发', '生态工具链'], ['Non-blocking I/O runtime', 'npm/yarn/pnpm package managers', 'One language for client and server', 'Hot reload development', 'Rich tooling ecosystem']],
  'Go 编程语言': [['静态编译单文件', '内置并发协程', '标准库丰富', '快速编译', '跨平台交叉编译'], ['Static single-binary builds', 'Built-in goroutines', 'Rich standard library', 'Fast compilation', 'Cross-compilation']],
  'Rust 编程语言': [['内存安全无 GC', '零成本抽象', 'Cargo 包管理', '编译期错误检查', '高性能系统编程'], ['Memory safety without GC', 'Zero-cost abstractions', 'Cargo package manager', 'Compile-time error checks', 'High-performance systems programming']],
  'Java 开发与构建工具': [['一次编写到处运行', 'Maven/Gradle 构建', 'JVM 生态库', '垃圾回收与调优', '企业级框架支持'], ['Write once run anywhere', 'Maven/Gradle builds', 'Vast JVM libraries', 'GC and tuning', 'Enterprise framework support']],
  '.NET 开发运行时': [['跨语言运行时', '统一基类库', 'ASP.NET Web 框架', 'Visual Studio 深度集成', '高性能 JIT'], ['Cross-language runtime', 'Unified class library', 'ASP.NET web framework', 'Deep Visual Studio integration', 'High-performance JIT']],
  'PHP 开发环境': [['服务器端脚本', 'Composer 依赖管理', 'Laravel 等框架', '数据库集成', '快速部署'], ['Server-side scripting', 'Composer dependency management', 'Frameworks such as Laravel', 'Database integration', 'Fast deployment']],
  'Ruby 开发环境': [['简洁优雅语法', 'Gem 包管理', 'Rails Web 框架', '元编程能力', '快速原型开发'], ['Concise elegant syntax', 'Gem package manager', 'Rails web framework', 'Metaprogramming', 'Rapid prototyping']],
  '编程语言与编译器': [['源码编译与优化', '静态类型检查', '调试符号支持', '交叉编译', '工具链集成'], ['Source compilation and optimization', 'Static type checking', 'Debug symbol support', 'Cross compilation', 'Toolchain integration']],
  '音视频转码处理工具': [['多格式互转', '批量队列处理', '字幕与音轨处理', '硬件加速编码', '画质与码率调节'], ['Multi-format conversion', 'Batch queue processing', 'Subtitle and audio track handling', 'Hardware-accelerated encoding', 'Quality and bitrate control']],
  '视频播放器': [['多格式解码', '外挂字幕', '播放列表管理', '硬件加速', '投屏与画中画'], ['Multi-format decoding', 'External subtitles', 'Playlist management', 'Hardware acceleration', 'Casting and picture-in-picture']],
  '直播推流与录屏工具': [['多场景切换', '屏幕/摄像头/音频采集', '实时推流平台', '本地录制', '滤镜与转场'], ['Multiple scenes', 'Screen/camera/audio capture', 'Live streaming to platforms', 'Local recording', 'Filters and transitions']],
  '音频编辑与音乐制作': [['多轨剪辑', '效果器与均衡', '录音与降噪', 'MIDI 编辑', '多格式导出'], ['Multitrack editing', 'Effects and EQ', 'Recording and noise reduction', 'MIDI editing', 'Multi-format export']],
  '在线音视频下载工具': [['多站点解析', '画质与格式选择', '批量下载', '字幕抓取', '断点续传'], ['Multi-site parsing', 'Quality and format selection', 'Batch downloads', 'Subtitle fetching', 'Resumable downloads']],
  '音乐播放器': [['多格式播放', '播放列表与歌单', '均衡器', '歌词显示', '流媒体整合'], ['Multi-format playback', 'Playlists', 'Equalizer', 'Lyrics display', 'Streaming integration']],
  '图像编辑与设计工具': [['图层与蒙版', '滤镜与调色', '选区与抠图', '批量处理', '多格式导出'], ['Layers and masks', 'Filters and color grading', 'Selections and cutouts', 'Batch processing', 'Multi-format export']],
  '三维建模与渲染工具': [['多边形建模', '材质与贴图', '光照与渲染', '动画绑定', '模型导出'], ['Polygon modeling', 'Materials and textures', 'Lighting and rendering', 'Animation rigging', 'Model export']],
  '界面设计与思维导图工具': [['矢量绘制', '组件与模板', '思维导图布局', '团队协作', '多格式导出'], ['Vector drawing', 'Components and templates', 'Mind-map layouts', 'Team collaboration', 'Multi-format export']],
  '图片批处理与查看器': [['批量缩放重命名', '格式转换', '快速预览', 'EXIF 元数据', '水印添加'], ['Batch resize and rename', 'Format conversion', 'Fast preview', 'EXIF metadata', 'Watermarking']],
  '截图与屏幕捕获工具': [['区域截图与全屏截屏', '截图后即时标注', '剪贴板直接粘贴', '定时截图', '滚动长截图'], ['Area and full-screen capture', 'In-place annotation', 'Clipboard paste', 'Timed capture', 'Scrolling screenshots']],
  '压缩解压工具': [['多格式支持', '高压缩率', '分卷压缩', 'AES 加密', '右键菜单集成'], ['Multiple formats', 'High compression ratio', 'Split archives', 'AES encryption', 'Shell integration']],
  '文件搜索与磁盘空间分析': [['秒级文件名搜索', '索引更新', '磁盘占用树状图', '大文件定位', '重复文件查找'], ['Instant filename search', 'Index updates', 'Disk usage treemap', 'Large file locator', 'Duplicate finder']],
  '系统清理与重复文件查找': [['垃圾文件清理', '重复文件扫描', '注册表清理', '隐私痕迹清除', '磁盘空间释放'], ['Junk file cleanup', 'Duplicate scanning', 'Registry cleanup', 'Privacy trace removal', 'Disk space recovery']],
  '办公文档套件': [['文字表格演示', 'Office 格式兼容', '多人协作', '模板库', 'PDF 导出'], ['Documents spreadsheets slides', 'Office format compatibility', 'Real-time collaboration', 'Template library', 'PDF export']],
  '即时通讯与协作工具': [['文字语音视频', '文件传输', '群组频道', '屏幕共享', '多端同步'], ['Text voice and video', 'File transfer', 'Group channels', 'Screen sharing', 'Multi-device sync']],
  '网页浏览器': [['多标签浏览', '扩展插件生态', '隐私与广告拦截', '书签同步', '开发者工具'], ['Tabbed browsing', 'Extension ecosystem', 'Privacy and ad blocking', 'Bookmark sync', 'Developer tools']],
  '密码管理与加密工具': [['强密码生成', '加密保险库', '自动填充登录', '多设备同步', '双因素认证'], ['Strong password generation', 'Encrypted vault', 'Auto-fill login', 'Multi-device sync', 'Two-factor authentication']],
  '网络安全与渗透测试工具': [['网络流量抓包', '漏洞扫描', '协议分析', '弱口令检测', '测试报告导出'], ['Traffic capture', 'Vulnerability scanning', 'Protocol analysis', 'Weak credential checks', 'Report export']],
  '杀毒与安全防护软件': [['实时病毒防护', '定期全盘扫描', '恶意网址拦截', '隔离区管理', '低资源占用'], ['Real-time antivirus', 'Scheduled full scans', 'Malicious URL blocking', 'Quarantine management', 'Low resource usage']],
  '数据库与可视化管理工具': [['多数据库连接', 'SQL 编辑器', '数据浏览与编辑', '导入导出', '可视化建表'], ['Multiple database connections', 'SQL editor', 'Data browsing and editing', 'Import and export', 'Visual schema design']],
  '搜索引擎与全文检索': [['倒排索引', '分词与查询', '结果高亮', '分布式检索', '相关性排序'], ['Inverted index', 'Tokenization and query', 'Result highlighting', 'Distributed search', 'Relevance ranking']],
  'Web 服务器': [['反向代理', '负载均衡', '静态文件服务', 'HTTPS 证书', '访问日志'], ['Reverse proxy', 'Load balancing', 'Static file serving', 'HTTPS certificates', 'Access logs']],
  '本地大模型与 AI 推理工具': [['本地运行开源模型', '模型下载与管理', 'GPU 加速推理', 'OpenAI 兼容 API', '离线可用'], ['Run open models locally', 'Model download and management', 'GPU-accelerated inference', 'OpenAI-compatible API', 'Offline capable']],
  'AI 编程助手': [['代码自动补全', '对话式代码修改', '代码解释与注释', '测试用例生成', '多语言支持'], ['Code autocompletion', 'Chat-based code edits', 'Code explanation', 'Test case generation', 'Multi-language support']],
  'Windows 系统增强与硬件检测': [['系统资源监控', '硬件信息检测', '进程管理', '快捷键定制', '系统清理优化'], ['System resource monitoring', 'Hardware info detection', 'Process management', 'Hotkey customization', 'System cleanup']],
  '网络传输与下载工具': [['多线程下载', '断点续传', '种子 BT 支持', '远程传输', '速率限制'], ['Multi-threaded downloads', 'Resumable transfers', 'Torrent support', 'Remote transfer', 'Speed limits']],
  '网络代理与 VPN 工具': [['流量代理转发', '加密隧道', '多节点切换', '规则分流', '局域网组网'], ['Traffic proxying', 'Encrypted tunnels', 'Multi-node switching', 'Rule-based routing', 'LAN networking']],
  '软件测试工具': [['测试用例管理', '自动化脚本', '接口与性能测试', '断言与校验', '测试报告'], ['Test case management', 'Automation scripts', 'API and performance testing', 'Assertions', 'Test reports']],
  '游戏与游戏开发工具': [['游戏引擎', '关卡编辑器', '资源管线', '实时调试', '打包发布'], ['Game engine', 'Level editor', 'Asset pipeline', 'Live debugging', 'Build and publish']],
  '静态站点生成器': [['Markdown 转静态页', '主题模板', '自动构建', '一键部署', '插件扩展'], ['Markdown to static pages', 'Theme templates', 'Automated builds', 'One-click deploy', 'Plugin extensions']],
};
// 分类兜底：未命中关键词表时按分类给通用功能点
const CAT_FEATURES = {
  ai: [['智能任务自动化', '模型调用与编排', '提示词管理', '结果可视化'], ['AI task automation', 'Model calls and orchestration', 'Prompt management', 'Result visualization']],
  llm: [['大模型本地或云端调用', '上下文与会话管理', '模型参数调节', 'API 接入'], ['Local or cloud LLM calls', 'Context and session management', 'Model parameter tuning', 'API integration']],
  ml: [['数据预处理', '模型训练与评估', '特征工程', '结果导出'], ['Data preprocessing', 'Model training and evaluation', 'Feature engineering', 'Result export']],
  devtools: [['代码编辑与调试', '依赖管理', '构建自动化', '版本控制集成'], ['Code editing and debugging', 'Dependency management', 'Build automation', 'VCS integration']],
  web: [['前端框架支持', '热重载开发', '路由与状态管理', '生产构建'], ['Frontend framework support', 'Hot reload development', 'Routing and state management', 'Production builds']],
  frontend: [['组件化开发', '样式与布局工具', '响应式适配', '构建优化'], ['Component-based development', 'Styling and layout tools', 'Responsive adaptation', 'Build optimization']],
  database: [['多数据库连接', 'SQL 查询与编辑', '数据可视化管理', '备份与迁移'], ['Multiple DB connections', 'SQL query and editing', 'Visual data management', 'Backup and migration']],
  security: [['漏洞检测', '流量分析', '权限与合规检查', '安全报告'], ['Vulnerability detection', 'Traffic analysis', 'Permission and compliance checks', 'Security reports']],
  devops: [['持续集成与部署', '容器编排', '监控告警', '配置管理'], ['CI/CD', 'Container orchestration', 'Monitoring and alerts', 'Configuration management']],
  productivity: [['任务与日程管理', '文档协作', '自动化流程', '多端同步'], ['Task and schedule management', 'Document collaboration', 'Automation workflows', 'Multi-device sync']],
  game: [['资源与场景编辑', '调试与预览', '打包发布', '插件扩展'], ['Asset and scene editing', 'Debug and preview', 'Build and publish', 'Plugin extensions']],
  viz: [['图表绘制', '交互式仪表盘', '数据清洗', '多格式导出'], ['Chart drawing', 'Interactive dashboards', 'Data cleaning', 'Multi-format export']],
  mobile: [['跨平台开发', '模拟器调试', '应用打包', '推送与分发'], ['Cross-platform development', 'Emulator debugging', 'App packaging', 'Push and distribution']],
  desktop: [['跨平台界面构建', '系统 API 调用', '自动更新', '安装包制作'], ['Cross-platform UI building', 'System API access', 'Auto updates', 'Installer creation']],
  robotics: [['仿真环境', '传感器数据处理', '路径规划', '硬件通信'], ['Simulation environment', 'Sensor data processing', 'Path planning', 'Hardware communication']],
  blockchain: [['钱包与密钥管理', '智能合约开发', '链上数据查询', '交易签名'], ['Wallet and key management', 'Smart contract development', 'On-chain data query', 'Transaction signing']],
  iot: [['设备连接', '数据采集', '固件烧录', '远程控制'], ['Device connectivity', 'Data collection', 'Firmware flashing', 'Remote control']],
  compiler: [['源码编译', '静态分析', '调试支持', '交叉编译'], ['Source compilation', 'Static analysis', 'Debug support', 'Cross compilation']],
  media: [['格式转换', '批量处理', '剪辑与效果', '导出分享'], ['Format conversion', 'Batch processing', 'Editing and effects', 'Export and sharing']],
  image: [['图像编辑', '批处理', '格式转换', '导出优化'], ['Image editing', 'Batch processing', 'Format conversion', 'Export optimization']],
  testing: [['自动化用例', '断言与报告', '接口测试', '持续集成'], ['Automated cases', 'Assertions and reports', 'API testing', 'Continuous integration']],
  search: [['索引构建', '全文检索', '结果排序', '高亮显示'], ['Index building', 'Full-text search', 'Result ranking', 'Highlighting']],
  network: [['请求构造', '抓包分析', '代理与转发', '连接管理'], ['Request building', 'Packet analysis', 'Proxy and forwarding', 'Connection management']],
  education: [['课程与练习', '进度跟踪', '互动学习', '离线资料'], ['Courses and exercises', 'Progress tracking', 'Interactive learning', 'Offline materials']],
  awesome: [['优质资源分类整理', '持续更新链接', '入门路线指引', '社区维护'], ['Curated resource categories', 'Continuously updated links', 'Getting-started paths', 'Community maintained']],
  browser: [['网页功能增强', '界面定制', '隐私防护', '快捷操作'], ['Web page enhancement', 'UI customization', 'Privacy protection', 'Quick actions']],
};
const FEAT_LABEL_I18N = {
  ko: '기능 특징', ja: '機能特長', fr: 'Fonctionnalités', ru: 'Возможности',
};
// 通用功能关键词表：覆盖词表缺口，让「搜任何软件的功能或名字都能搜出来」。
// 每项 = [中文功能词, 英文别名, 命中正则, ko, ja, fr, ru]；正则用词边界避免误匹配
// （如 Chromaprint 不算打印、KeyRemapper 不算地图、AMDSoftwareCloudEdition 不算云盘）。
const FUNC_KEYWORDS = [
  ['翻译', 'translate', /translat|deepl|lingva|youdao|有道/i, '번역', '翻訳', 'traduction', 'перевод'],
  ['邮件', 'mail', /\bmail|thunderbird|outlook|foxmail|postbird/i, '메일', 'メール', 'courriel', 'почта'],
  ['日历', 'calendar', /calendar|calendre/i, '캘린더', 'カレンダー', 'calendrier', 'календарь'],
  ['流程图', 'flowchart', /flowchart|flow.?chart|mermaid|draw\.?io/i, '흐름도', 'フローチャート', 'organigramme', 'блок-схема'],
  ['远程桌面', 'remote desktop', /remote.?desktop|\brdp\b|\bvnc\b|teamviewer|anydesk|rustdesk|parsec/i, '원격 데스크톱', 'リモートデスクトップ', 'bureau à distance', 'удалённый рабочий стол'],
  ['正则', 'regex', /regex|regular.?expression/i, '정규식', '正規表現', 'expression régulière', 'регулярное выражение'],
  ['绘图', 'drawing', /\bdraw|drawing|paint|sketch|illustration|inkscape|krita|gimp/i, '그리기', '描画', 'dessin', 'рисование'],
  ['批量重命名', 'batch rename', /renamer|rename|bulk.?rename/i, '일괄 이름 바꾸기', '一括リネーム', 'renommage en masse', 'пакетное переименование'],
  ['文件管理', 'file manager', /file.?manager|explorer|finder|nautilus|ranger|doublecmd/i, '파일 관리자', 'ファイルマネージャー', 'gestionnaire de fichiers', 'диспетчер файлов'],
  ['云盘', 'cloud drive', /\bcloud\b|nextcloud|owncloud|dropbox|onedrive|syncthing/i, '클라우드 드라이브', 'クラウドドライブ', 'disque cloud', 'облачный диск'],
  ['哈希', 'hash', /\bhash|md5|sha1|sha256|checksum/i, '해시', 'ハッシュ', 'hachage', 'хеш'],
  ['网络测速', 'speedtest', /speedtest|speed.?test|iperf|net.?speed/i, '인터넷 속도 측정', 'ネットワーク速度測定', 'test de vitesse', 'проверка скорости'],
  ['防火墙', 'firewall', /firewall|\bufw\b|iptables/i, '방화벽', 'ファイアウォール', 'pare-feu', 'брандмауэр'],
  ['系统监控', 'system monitor', /monitor|htop|glances|netdata/i, '시스템 모니터', 'システムモニター', 'moniteur système', 'системный монитор'],
  ['磁盘清理', 'disk cleaner', /cleaner|disk.?clean|ccleaner|bleachbit|space.?sniff/i, '디스크 정리', 'ディスククリーナー', 'nettoyeur de disque', 'очистка диска'],
  ['卸载', 'uninstaller', /uninstall|revo.?uninstaller|gear.?uninstaller/i, '제거 프로그램', 'アンインストーラー', 'désinstallateur', 'деинсталлятор'],
  ['驱动', 'driver', /driver|snappy.?driver/i, '드라이버', 'ドライバー', 'pilote', 'драйвер'],
  ['刻录', 'burn', /\bburn|burner|imgburn|cdburnerxp/i, '굽기', '書き込み', 'gravure', 'запись'],
  ['打印', 'print', /\bprint(er|ing)?\b/i, '인쇄', '印刷', 'impression', 'печать'],
  ['记账', 'accounting', /accounting|bookkeeping|\bbudget|ledger|finance/i, '회계', '家計簿', 'comptabilité', 'учёт'],
  ['看图', 'image viewer', /image.?viewer|photo.?viewer|irfanview|xnview|honeyview/i, '이미지 뷰어', '画像ビューア', "visionneuse d'images", 'просмотр изображений'],
  ['修图', 'photo editor', /photo.?edit|image.?edit|retouch|photoshop|paint\.net/i, '사진 편집', '写真編集', 'éditeur photo', 'редактор фото'],
  ['阅读', 'reader', /\bread(er|ing)?\b|ebook|epub|calibre/i, '리더', 'リーダー', 'lecteur', 'ридер'],
  ['字典', 'dictionary', /dictionar|word.?book|lexicon/i, '사전', '辞書', 'dictionnaire', 'словарь'],
  ['词典', 'dictionary', /dictionar|glossary|lexicon/i, '사전', '辞書', 'dictionnaire', 'словарь'],
  ['地图', 'map', /\bmap(s|ping)?\b|openstreetmap|qgis|\bosm\b/i, '지도', '地図', 'carte', 'карта'],
  ['天气', 'weather', /weather|forecast/i, '날씨', '天気', 'météo', 'погода'],
  ['闹钟', 'alarm clock', /\balarm\b|\bclock\b|\btimer\b/i, '알람', 'アラーム', 'réveil', 'будильник'],
  ['计算器', 'calculator', /calculator|\bcalc\b/i, '계산기', '電卓', 'calculatrice', 'калькулятор'],
];
// 六语用途对照：中文用途名 → [韩, 日, 法, 俄]。关键词表与分类兜底共用。
const USE_I18N_BY_ZH = {
  '代码编辑器': ['코드 편집기', 'コードエディター', 'éditeur de code', 'редактор кода'],
  'JetBrains 系列集成开发环境': ['JetBrains 통합 개발 환경', 'JetBrains 統合開発環境', 'IDE JetBrains', 'интегрированная среда JetBrains'],
  'Visual Studio 集成开发环境': ['Visual Studio 통합 개발 환경', 'Visual Studio 統合開発環境', 'IDE Visual Studio', 'интегрированная среда Visual Studio'],
  '源代码编辑器': ['소스 코드 편집기', 'ソースコードエディター', 'éditeur de code source', 'редактор исходного кода'],
  '终端文本编辑器': ['터미널 텍스트 편집기', 'ターミナルテキストエディター', 'éditeur de texte en terminal', 'терминальный текстовый редактор'],
  '轻量文本编辑器': ['가벼운 텍스트 편집기', '軽量テキストエディター', 'éditeur de texte léger', 'лёгкий текстовый редактор'],
  '笔记与 Markdown 写作工具': ['노트 및 Markdown 작성 도구', 'ノート・Markdown 作成ツール', 'outil de notes et Markdown', 'инструмент для заметок и Markdown'],
  'Git 版本控制工具': ['Git 버전 관리 도구', 'Git バージョン管理ツール', 'outil de gestion de versions Git', 'инструмент контроля версий Git'],
  '容器与 Kubernetes 工具': ['컨테이너 및 Kubernetes 도구', 'コンテナ・Kubernetes ツール', 'outil de conteneurs et Kubernetes', 'инструмент контейнеров и Kubernetes'],
  '虚拟机软件': ['가상 머신 소프트웨어', '仮想マシンソフトウェア', 'logiciel de machine virtuelle', 'программа виртуальной машины'],
  '终端与远程连接工具': ['터미널 및 원격 연결 도구', 'ターミナル・リモート接続ツール', 'outil de terminal et connexion distante', 'инструмент терминала и удалённого доступа'],
  'API 调试工具': ['API 디버깅 도구', 'API デバッグツール', 'outil de débogage API', 'инструмент отладки API'],
  'Python 编程语言环境': ['Python 프로그래밍 환경', 'Python プログラミング環境', 'environnement de programmation Python', 'среда программирования Python'],
  'JavaScript 运行时与包管理': ['JavaScript 런타임 및 패키지 관리', 'JavaScript ランタイムとパッケージ管理', 'environnement JavaScript et gestion de paquets', 'среда JavaScript и управление пакетами'],
  'Go 编程语言': ['Go 프로그래밍 언어', 'Go プログラミング言語', 'langage Go', 'язык программирования Go'],
  'Rust 编程语言': ['Rust 프로그래밍 언어', 'Rust プログラミング言語', 'langage Rust', 'язык программирования Rust'],
  'Java 开发与构建工具': ['Java 개발 및 빌드 도구', 'Java 開発・ビルドツール', 'outil de développement et build Java', 'инструмент разработки и сборки Java'],
  '.NET 开发运行时': ['.NET 개발 런타임', '.NET 開発ランタイム', 'environnement .NET', 'среда выполнения .NET'],
  'PHP 开发环境': ['PHP 개발 환경', 'PHP 開発環境', 'environnement PHP', 'среда разработки PHP'],
  'Ruby 开发环境': ['Ruby 개발 환경', 'Ruby 開発環境', 'environnement Ruby', 'среда разработки Ruby'],
  '编程语言与编译器': ['프로그래밍 언어 및 컴파일러', 'プログラミング言語とコンパイラ', 'langage et compilateur', 'язык программирования и компилятор'],
  '音视频转码处理工具': ['오디오·비디오 변환 도구', '音声・動画変換ツール', 'outil de transcode audio/vidéo', 'инструмент перекодирования аудио и видео'],
  '视频播放器': ['비디오 플레이어', '動画プレーヤー', 'lecteur vidéo', 'видеоплеер'],
  '直播推流与录屏工具': ['라이브 스트리밍 및 화면 녹화 도구', 'ライブ配信・画面録画ツール', 'outil de streaming et enregistrement d\'écran', 'инструмент стриминга и записи экрана'],
  '音频编辑与音乐制作': ['오디오 편집 및 음악 제작', '音声編集・音楽制作', 'édition audio et production musicale', 'редактирование аудио и создание музыки'],
  '在线音视频下载工具': ['온라인 미디어 다운로더', 'オンラインメディアダウンローダー', 'téléchargeur de médias en ligne', 'загрузчик онлайн-медиа'],
  '音乐播放器': ['음악 플레이어', '音楽プレーヤー', 'lecteur de musique', 'музыкальный плеер'],
  '图像编辑与设计工具': ['이미지 편집 및 디자인 도구', '画像編集・デザインツール', 'outil d\'édition d\'images et de design', 'инструмент редактирования изображений и дизайна'],
  '三维建模与渲染工具': ['3D 모델링 및 렌더링 도구', '3D モデリング・レンダリングツール', 'outil de modélisation 3D et rendu', 'инструмент 3D-моделирования и рендеринга'],
  '界面设计与思维导图工具': ['UI 디자인 및 마인드맵 도구', 'UI デザイン・マインドマップツール', 'outil de design d\'interface et cartes mentales', 'инструмент дизайна интерфейсов и ментальных карт'],
  '图片批处理与查看器': ['이미지 일괄 처리 및 뷰어', '画像一括処理・ビューア', 'outil de traitement par lots d\'images', 'инструмент пакетной обработки изображений'],
  '截图与屏幕捕获工具': ['스크린샷 및 화면 캡처 도구', 'スクリーンショット・画面キャプチャツール', 'outil de capture d\'écran', 'инструмент для снимков экрана'],
  '压缩解压工具': ['압축 및 압축 해제 도구', '圧縮・解凍ツール', 'outil de compression et décompression', 'инструмент сжатия и распаковки'],
  '文件搜索与磁盘空间分析': ['파일 검색 및 디스크 공간 분석', 'ファイル検索・ディスク領域分析', 'recherche de fichiers et analyse disque', 'поиск файлов и анализ диска'],
  '系统清理与重复文件查找': ['시스템 정리 및 중복 파일 찾기', 'システムクリーンアップ・重複ファイル検索', 'nettoyage système et recherche de doublons', 'очистка системы и поиск дубликатов'],
  '办公文档套件': ['오피스 문서 도구', 'オフィス文書スイート', 'suite bureautique', 'офисный пакет'],
  '即时通讯与协作工具': ['인스턴트 메신저 및 협업 도구', 'インスタントメッセージ・コラボレーションツール', 'messagerie et outil collaboratif', 'мессенджер и инструмент совместной работы'],
  '网页浏览器': ['웹 브라우저', 'ウェブブラウザ', 'navigateur web', 'веб-браузер'],
  '密码管理与加密工具': ['비밀번호 관리 및 암호화 도구', 'パスワード管理・暗号化ツール', 'gestionnaire de mots de passe et chiffrement', 'менеджер паролей и шифрование'],
  '网络安全与渗透测试工具': ['네트워크 보안 및 침투 테스트 도구', 'ネットワークセキュリティ・ペネトレーションテストツール', 'outil de sécurité réseau et pentest', 'инструмент сетевой безопасности и пентеста'],
  '杀毒与安全防护软件': ['백신 및 보안 소프트웨어', 'アンチウイルス・セキュリティソフト', 'logiciel antivirus et de sécurité', 'антивирус и средство защиты'],
  '数据库与可视化管理工具': ['데이터베이스 및 시각적 관리 도구', 'データベース・可視化管理ツール', 'base de données et outil de gestion visuelle', 'база данных и инструмент визуального управления'],
  '搜索引擎与全文检索': ['검색 엔진 및 전문 검색', '検索エンジン・全文検索', 'moteur de recherche et recherche plein texte', 'поисковый двигатель и полнотекстовый поиск'],
  'Web 服务器': ['웹 서버', 'ウェブサーバー', 'serveur web', 'веб-сервер'],
  '本地大模型与 AI 推理工具': ['로컬 대규모 언어 모델 및 AI 추론 도구', 'ローカル大規模言語モデル・AI推論ツール', 'outil LLM local et inférence IA', 'локальная LLM и инструмент ИИ-вывода'],
  'AI 编程助手': ['AI 프로그래밍 어시스턴트', 'AI プログラミングアシスタント', 'assistant de programmation IA', 'ИИ-помощник по программированию'],
  'Windows 系统增强与硬件检测': ['Windows 시스템 강화 및 하드웨어 검사', 'Windows システム強化・ハードウェア検査', 'amélioration Windows et diagnostic matériel', 'расширение Windows и диагностика оборудования'],
  '网络传输与下载工具': ['네트워크 전송 및 다운로드 도구', 'ネットワーク転送・ダウンロードツール', 'outil de transfert réseau et téléchargement', 'инструмент сетевой передачи и загрузки'],
  '网络代理与 VPN 工具': ['네트워크 프록시 및 VPN 도구', 'ネットワークプロキシ・VPNツール', 'outil de proxy réseau et VPN', 'инструмент сетевого прокси и VPN'],
  '软件测试工具': ['소프트웨어 테스트 도구', 'ソフトウェアテストツール', 'outil de test logiciel', 'инструмент тестирования ПО'],
  '游戏与游戏开发工具': ['게임 및 게임 개발 도구', 'ゲーム・ゲーム開発ツール', 'jeu et outil de développement de jeux', 'игры и инструмент разработки игр'],
  '静态站点生成器': ['정적 사이트 생성기', '静的サイトジェネレーター', 'générateur de site statique', 'генератор статических сайтов'],
  // 分类兜底（CAT_META）
  'AI 人工智能工具': ['AI 인공지능 도구', 'AI 人工知能ツール', 'outil d\'IA', 'инструмент ИИ'],
  '大语言模型相关工具': ['대규모 언어 모델 도구', '大規模言語モデルツール', 'outil LLM', 'инструмент LLM'],
  '机器学习框架与工具': ['머신러닝 프레임워크 및 도구', '機械学習フレームワークとツール', 'framework de machine learning', 'платформа машинного обучения'],
  '软件开发工具': ['소프트웨어 개발 도구', 'ソフトウェア開発ツール', 'outil de développement logiciel', 'инструмент разработки ПО'],
  'Web 开发框架与工具': ['웹 개발 프레임워크 및 도구', 'ウェブ開発フレームワークとツール', 'framework de développement web', 'платформа веб-разработки'],
  '前端 UI 与设计工具': ['프론트엔드 UI 및 디자인 도구', 'フロントエンド UI・デザインツール', 'outil UI frontend et design', 'инструмент фронтенд UI и дизайна'],
  '网络安全工具': ['네트워크 보안 도구', 'ネットワークセキュリティツール', 'outil de sécurité réseau', 'инструмент сетевой безопасности'],
  'DevOps 与运维工具': ['DevOps 및 운영 도구', 'DevOps・運用ツール', 'outil DevOps et exploitation', 'инструмент DevOps и эксплуатации'],
  '效率办公工具': ['생산성 및 오피스 도구', '生産性・オフィスツール', 'outil de productivité', 'инструмент продуктивности'],
  '数据可视化工具': ['데이터 시각화 도구', 'データ可視化ツール', 'outil de visualisation de données', 'инструмент визуализации данных'],
  '移动端开发工具': ['모바일 개발 도구', 'モバイル開発ツール', 'outil de développement mobile', 'инструмент мобильной разработки'],
  '桌面应用开发工具': ['데스크톱 앱 개발 도구', 'デスクトップアプリ開発ツール', 'outil de développement d\'applications desktop', 'инструмент разработки десктопных приложений'],
  '机器人开发工具': ['로봇 개발 도구', 'ロボット開発ツール', 'outil de robotique', 'инструмент робототехники'],
  '区块链与加密货币工具': ['블록체인 및 암호화폐 도구', 'ブロックチェーン・暗号通貨ツール', 'outil blockchain et crypto', 'инструмент блокчейна и криптовалют'],
  '物联网与嵌入式工具': ['IoT 및 임베디드 도구', 'IoT・組み込みツール', 'outil IoT et embarqué', 'инструмент IoT и встраиваемых систем'],
  '教育与学习工具': ['교육 및 학습 도구', '教育・学習ツール', 'outil éducatif', 'учебный инструмент'],
  '资源合集与清单': ['리소스 모음 및 목록', 'リソース集・リスト', 'collection de ressources', 'подборка ресурсов'],
  '浏览器扩展与插件': ['브라우저 확장 및 플러그인', 'ブラウザ拡張・プラグイン', 'extension de navigateur', 'расширение браузера'],
  '实用软件工具': ['유용한 소프트웨어 도구', '便利なソフトウェアツール', 'utilitaire logiciel', 'полезная программа'],
};
const LABELS_I18N = {
  ko: ['정의', '대상', '설치 방법', '주의사항'],
  ja: ['概要', '対象', 'インストール', '注意点'],
  fr: ['Qu\'est-ce que c\'est', 'Pour qui', 'Installation', 'Risques'],
  ru: ['Что это', 'Для кого', 'Установка', 'Риски'],
};
const WHO_I18N = {
  ko: '개발자 및 일반 사용자',
  ja: '開発者や一般ユーザー',
  fr: 'développeurs et utilisateurs généraux',
  ru: 'разработчики и пользователи',
};
/** 生成单语种介绍（韩/日/法/俄）：随条目下发，前端按语种直接取用 */
function makeDoc(lang, name, use, who, pub, version, label, cmd, feats) {
  const L = LABELS_I18N[lang];
  const ico = ['📌', '🎯', '🪜', '⚠️'];
  const v = version ? String(version) : '';
  let parts, tail;
  if (lang === 'ko') {
    const meta = [pub ? ('게시자 ' + pub) : '', v ? ('버전 ' + v) : '', '출처 ' + label].filter(Boolean).join(', ');
    parts = [name + ' 은(는) ' + use + '입니다. ' + meta + '.', who + '에게 적합합니다.', cmd + ' 명령으로 설치할 수 있습니다.', '서드파티 소스이므로 설치 전 게시자와 버전을 확인하세요.'];
    tail = (v ? '버전 ' + v : '') + ' · ' + label;
  } else if (lang === 'ja') {
    const meta = [pub ? ('公開者 ' + pub) : '', v ? ('バージョン ' + v) : '', '出典 ' + label].filter(Boolean).join('、');
    parts = [name + ' は' + use + 'です。' + meta + '。', who + 'に適しています。', cmd + ' でインストールできます。', 'サードパーティ製のため、インストール前に公開者とバージョンを確認してください。'];
    tail = (v ? 'バージョン ' + v : '') + ' · ' + label;
  } else if (lang === 'fr') {
    const meta = [pub ? ('éditeur ' + pub) : '', v ? ('version ' + v) : '', 'source ' + label].filter(Boolean).join(', ');
    parts = [name + ' est un ' + use + '. ' + meta + '.', 'Convient aux ' + who + '.', 'Installation : ' + cmd + '.', 'Vérifiez l\'éditeur et la version avant l\'installation (source tierce).'];
    tail = (v ? 'version ' + v : '') + ' · ' + label;
  } else {
    const meta = [pub ? ('издатель ' + pub) : '', v ? ('версия ' + v) : '', 'источник ' + label].filter(Boolean).join(', ');
    parts = [name + ' — ' + use + '. ' + meta + '.', 'Подходит: ' + who + '.', 'Установка: ' + cmd + '.', 'Проверьте издателя и версию перед установкой (сторонний источник).'];
    tail = (v ? 'версия ' + v : '') + ' · ' + label;
  }
  const featText = (feats && feats.length) ? translateFeatures(feats, lang).join('；') : '';
  const featLabel = FEAT_LABEL_I18N[lang] || 'Features';
  const allParts = [parts[0]];
  if (featText) allParts.push(featText);
  allParts.push(parts[1], parts[2], parts[3]);
  const allLabels = [L[0]];
  if (featText) allLabels.push(featLabel);
  allLabels.push(L[1], L[2], L[3]);
  const allIcos = featText ? ['📌', '⚙️', '🎯', '🪜', '⚠️'] : ['📌', '🎯', '🪜', '⚠️'];
  return {
    intro: name + ' — ' + use + '（' + tail + '）',
    detail: allParts.map((p, i) => '【' + allLabels[i] + '】' + p).join(''),
    aiParts: allParts.map((p, i) => ({ ico: allIcos[i], label: allLabels[i], content: p })),
  };
}

/** 按来源给出可直接复制的安装命令，让用户看完就知道怎么装 */
function installHint(app) {
  switch (app.source) {
    case 'winget':
      return 'winget install --id ' + String(app.fullName || '').replace('/', '.');
    case 'scoop':
      return 'scoop install ' + String(app.name || app.fullName || '');
    case 'chocolatey':
      return 'choco install ' + String(app.name || app.fullName || '') + ' -y';
    case 'gitee':
      return 'git clone ' + (app.url || '项目地址');
    default:
      // repology 只给项目页，中英文壳由 toolDocs 分别包装
      return app.url || 'https://repology.org/';
  }
}

/** 生成工具介绍：名称关键词优先，未命中按分类兜底；原生 desc 由调用方保留 */
function toolDocs(app, cat) {
  const name = String(app.name || app.fullName || '工具').slice(0, 60);
  const key = name + ' ' + String(app.publisher || '');
  let hit = null;
  for (const row of TOOL_USES) { if (row[0].test(key)) { hit = row; break; } }
  const cm = CAT_META[cat] || ['实用软件工具', 'utility software', '普通电脑用户'];
  const zhUse = hit ? hit[1] : cm[0];
  const enUse = hit ? hit[2] : cm[1];
  const who = hit ? hit[3] : cm[2];
  const ver = app.version ? ('，版本 ' + app.version) : '';
  const pub = app.publisher ? ('，发布者 ' + app.publisher) : '';
  const cmd = installHint(app);
  const label = (SOURCE_META[app.source] || {}).label || app.source || '软件源';
  const enLabel = ({ winget: 'winget', scoop: 'Scoop', chocolatey: 'Chocolatey', repology: 'Repology', gitee: 'Gitee' })[app.source] || app.source || 'package registry';
  const cmdZh = app.source === 'repology' ? ('访问 ' + cmd + ' 查看安装说明') : cmd;
  const cmdEn = app.source === 'repology' ? ('visit ' + cmd + ' for install instructions') : cmd;
  const feat = FEATURE_LIB[zhUse] || CAT_FEATURES[cat] || [
    ['提供该类别的核心功能', '可与同类工具配合使用', '详见项目主页'],
    ['Core features of this category', 'Works with related tools', 'See project page'],
  ];
  // 有原生英文描述（如 chocolatey）时先挖真实能力，再与分类特性合并；winget/scoop 无描述走原逻辑
  const nativeFeats = mineDescFeatures(app.desc);
  let zhFeats = feat[0].slice();
  if (nativeFeats.length) {
    const merged = [];
    for (const f of nativeFeats.concat(zhFeats)) {
      if (!merged.includes(f)) merged.push(f);
      if (merged.length >= 5) break;
    }
    zhFeats = merged;
  }
  const enFeats = feat[1];
  const intro = name + ' — ' + zhUse + '（' + label + ver + '）';
  const detail = '【是什么】' + name + ' 是一款' + zhUse + pub + ver + '，收录于 ' + label + '。'
    + '【功能特性】' + zhFeats.join('；') + '。'
    + '【适合谁】' + who + '。'
    + '【怎么安装】' + cmdZh + '。'
    + '【风险提示】来自第三方软件源，安装前请核对发布者与版本号，建议先看官网说明。';
  const aiSummary = '【是什么】' + name + ' 是一款' + zhUse + '，来自 ' + label + ver + '。'
    + '【功能特性】' + zhFeats.join('；') + '。'
    + '【适合谁】' + who + '。'
    + '【上手门槛】' + cmdZh + '。'
    + '【风险提示】第三方软件源，请核对发布者与版本。';
  const descEn = name + ' is a ' + enUse + ' listed in ' + enLabel
    + (app.version ? ', version ' + app.version : '') + '. Key features: ' + enFeats.join('; ') + '. Install: ' + cmdEn + '.';
  const row = USE_I18N_BY_ZH[zhUse] || ['유틸리티 소프트웨어', 'ユーティリティソフト', 'utilitaire logiciel', ' служебная программа'];
  const i18n = {};
  ['ko', 'ja', 'fr', 'ru'].forEach((lang, i) => {
    i18n[lang] = makeDoc(lang, name, row[i], WHO_I18N[lang], app.publisher || '', app.version || '', enLabel, cmd, enFeats);
  });
  return { intro, detail, aiSummary, descEn, zhUse, enUse, who, cmd, i18n, feats: zhFeats };
}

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
  const docs = toolDocs(app, cat);
  const native = String(app.desc || '').trim();
  // 有原生简介时保留原文；无论有无都补上结构化解读与安装命令
  const intro = (native && !/[\u4e00-\u9fff]/.test(native)) ? native.slice(0, 160) : docs.intro;
  const detail = native ? (docs.detail + '【原始简介】' + native) : docs.detail;
  const descEn = (native && !/[\u4e00-\u9fff]/.test(native)) ? native.slice(0, 300) : docs.descEn;
  const nameHit = NAME_I18N[name.trim().toLowerCase()];
  const nameI18n = nameHit || { en: name };
  const cnName = nameHit ? nameHit.zh : name;
  // 轻量多语搜索字段：中文用途/特性/分类名/发布者/安装命令 + 英文用途 + 软件名五语 + 四语用途简介，
  // 供跨分类、跨语言按功能检索；上限 600 字符，16734 条全量下发体积可控。大小写转换交给前端。
  const catZh = (CAT_META[cat] || [])[0] || '';
  const zhPart = [docs.zhUse, (docs.feats || []).join(' '), catZh,
    app.publisher || '', docs.cmd || ''].filter(Boolean).join(' ');
  // 通用功能词：扫描名称/全名/原简介，命中正则的词把六语写法一并纳入搜索素材
  const kwScan = name + ' ' + String(app.fullName || '') + ' ' + String(app.desc || '');
  const kwPart = FUNC_KEYWORDS.filter((row) => row[2].test(kwScan))
    .map((row) => [row[0], row[1], row[3], row[4], row[5], row[6]].join(' ')).join(' ');
  // 四语 intro 取前 40 字符即可覆盖「名称 + 本地化用途」，省去版本号/来源等无用尾巴
  const i18nPart = ['ko', 'ja', 'fr', 'ru']
    .map((l) => ((docs.i18n[l] || {}).intro || '').slice(0, 40)).filter(Boolean).join(' ');
  const _search = [zhPart, kwPart, docs.enUse, Object.values(nameI18n || {}).join(' '), i18nPart]
    .filter(Boolean).join(' ').slice(0, 800);
  return {
    id: app.id,
    _search: _search,
    fullName: app.fullName,
    name: name,
    nameI18n: nameI18n,
    cnName: cnName,
    intro: intro,
    detail: detail,
    desc: intro,
    descEn: descEn,
    aiSummary: docs.aiSummary,
    i18n: docs.i18n,
    topicsEn: [],
    langEn: '',
    lang: '多平台',
    stars: Number(app.stars) || 0,
    forks: 0,
    watchers: 0,
    issues: 0,
    topics: [docs.zhUse, (SOURCE_META[app.source] || {}).label || app.source],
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

/** 读取融合后的条目：缓存优先，返回 {items, byCategory, meta}。
 *  性能关键：16710 条 × 六语介绍对象每次现算约 0.9s，且 /api/sources/items
 *  每次请求都会调到这里。按 sources-cache.json 的 mtimeMs+size 做内存记忆，
 *  文件不变直接复用，切分类/搜索/轮询全部秒开；refresh 写盘走 rename 自动失效。 */
let _mergedMemo = null;
let _mergedKey = '';
function readMerged() {
  let st = null;
  try { st = fs.statSync(CACHE_FILE); } catch { _mergedMemo = null; _mergedKey = ''; return { items: [], byCategory: {}, meta: {}, ts: 0 }; }
  const key = st.mtimeMs + ':' + st.size;
  if (_mergedMemo && _mergedKey === key) return _mergedMemo;
  const cache = readJSON(CACHE_FILE, null);
  const byCat = {};
  const items = [];
  const seen = new Set();
  if (cache && cache.sources) {
    for (const type of SOURCE_TYPES) {
      const s = cache.sources[type];
      if (!s || !Array.isArray(s.items)) continue;
      for (const app of s.items) {
        const k = String(app.id || app.fullName).toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        const it = toObsItem(app);
        items.push(it);
        for (const c of it.categories) (byCat[c] = byCat[c] || []).push(it);
      }
    }
  }
  _mergedMemo = { items, byCategory: byCat, meta: cache ? cache.meta || {} : {}, ts: cache && cache.ts || 0 };
  _mergedKey = key;
  return _mergedMemo;
}

/** 列表视图用精简条目：完整版每条带 detail/aiSummary/四语种四段解读，
 *  16710 条全量下发高达 126MB，每次更新完成都要重传一遍，界面卡死。
 *  列表只需名称+短简介，详情在用户点开时按 id 单独取（见 getFullItem）。 */
function slimItem(it) {
  const out = Object.assign({}, it);
  delete out.detail;
  delete out.aiSummary;
  // _search 为轻量功能检索字段（<200 字符），随精简条目下发，务必保留
  if (it.i18n) {
    const si = {};
    for (const k of Object.keys(it.i18n)) {
      const d = it.i18n[k] || {};
      si[k] = { intro: d.intro || '' };
    }
    out.i18n = si;
  }
  out.__slim = true;
  return out;
}
let _slimMemo = null;
let _slimKey = '';
function readSlim() {
  let st = null;
  try { st = fs.statSync(CACHE_FILE); } catch { _slimMemo = null; _slimKey = ''; return { items: [], byCategory: {}, meta: {}, ts: 0 }; }
  const key = st.mtimeMs + ':' + st.size;
  if (_slimMemo && _slimKey === key) return _slimMemo;
  const full = readMerged();
  const items = full.items.map(slimItem);
  const byCat = {};
  for (const it of items) for (const c of it.categories) (byCat[c] = byCat[c] || []).push(it);
  _slimMemo = { items, byCategory: byCat, meta: full.meta, ts: full.ts };
  _slimKey = key;
  return _slimMemo;
}
/** 详情按需取：按 id 从完整版缓存里找，命中内存，零读盘 */
function getFullItem(id) {
  const key = String(id || '').toLowerCase();
  return readMerged().items.find((it) => String(it.id || '').toLowerCase() === key) || null;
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

module.exports = { readMerged, readSlim, getFullItem, refresh, status, SOURCE_TYPES, CATEGORY_HINTS, SOURCE_META, CACHE_FILE, DEFAULT_TTL };
