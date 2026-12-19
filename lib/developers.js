'use strict';
/**
 * 开发者 / 组织维度：抓仓库 Top3 贡献者。
 * GitHub API /repos/{full}/contributors?per_page=3；镜像优先、官方兜底。
 * 失败一律返回 []，绝不阻塞主构建流程。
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
          resolve({ ok: res.statusCode === 200 && !!data, data });
        });
      });
      req.setTimeout(timeoutMs || 3000, () => req.destroy(new Error('timeout')));
      req.on('error', () => resolve({ ok: false, data: null }));
    } catch {
      resolve({ ok: false, data: null });
    }
  });
}

/** 抓 Top3 贡献者；返回 [{login, contributions, html_url}]，失败 [] */
async function fetchTopContributors(fullName, timeoutMs) {
  const name = String(fullName || '');
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(name)) return [];
  try {
    const p = '/repos/' + name + '/contributors?per_page=3';
    const urls = [API_MIRROR + 'https://api.github.com' + p, 'https://api.github.com' + p];
    let list = null;
    for (const u of urls) {
      const r = await fetchJSON(u, Math.max(800, Math.min(6000, Number(timeoutMs) || 3000)));
      if (r.ok && Array.isArray(r.data)) { list = r.data; break; }
    }
    if (!Array.isArray(list)) return [];
    return list.slice(0, 3).map((c) => ({
      login: String((c && c.login) || ''),
      contributions: Number(c && c.contributions) || 0,
      html_url: String((c && c.html_url) || ''),
      avatar_url: String((c && c.avatar_url) || ''), // 追加字段：前端有头像时优先展示
    })).filter((x) => x.login);
  } catch {
    return [];
  }
}

module.exports = { fetchTopContributors };
