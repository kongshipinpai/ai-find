'use strict';
/**
 * 外部推送通道：飞书 / 钉钉 / Slack 机器人
 * 配置存 data/webhooks.json：{feishu:'',dingtalk:'',slack:''}
 * 所有网络请求 5s 超时、失败静默（console.warn），绝不抛异常。
 */
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const FILE = path.join(__dirname, '..', 'data', 'webhooks.json');
const UA = 'KongAi-Observatory/1.0';

function ensureDir() {
  try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); } catch {}
}
function loadWebhooks() {
  try {
    const c = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return { feishu: String(c.feishu || ''), dingtalk: String(c.dingtalk || ''), slack: String(c.slack || '') };
  } catch {
    return { feishu: '', dingtalk: '', slack: '' };
  }
}
function saveWebhooks(cfg) {
  const c = cfg && typeof cfg === 'object' ? cfg : {};
  const out = { feishu: String(c.feishu || ''), dingtalk: String(c.dingtalk || ''), slack: String(c.slack || '') };
  ensureDir();
  fs.writeFileSync(FILE, JSON.stringify(out), 'utf8');
  return out;
}

/** 飞书完整 URL 中提取 hook token */
function feishuToken(url) {
  const s = String(url || '');
  const m = s.match(/\/hook\/([A-Za-z0-9_-]+)/);
  const t = m ? m[1] : (s.split('/').filter(Boolean).pop() || '');
  return t && t !== 'hook' ? t : '';
}
/** 从 URL 查询串取指定参数 */
function queryToken(url, key) {
  try {
    return new URL(url).searchParams.get(key) || '';
  } catch {
    const m = String(url || '').match(new RegExp('[?&]' + key + '=([^&]+)'));
    try { return m ? decodeURIComponent(m[1]) : ''; } catch { return ''; }
  }
}

/** 通用 JSON POST：5s 超时，返回是否 2xx */
function postJSON(url, obj) {
  return new Promise((resolve) => {
    try {
      const u = new URL(url);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return resolve(false);
      const body = JSON.stringify(obj);
      const lib = u.protocol === 'http:' ? http : https;
      const req = lib.request(u, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': Buffer.byteLength(body),
          'User-Agent': UA,
        },
      }, (res) => {
        res.resume(); // 消费响应，避免连接挂住
        resolve(res.statusCode >= 200 && res.statusCode < 300);
      });
      req.setTimeout(5000, () => req.destroy(new Error('timeout')));
      req.on('error', () => resolve(false));
      req.end(body);
    } catch {
      resolve(false);
    }
  });
}

/**
 * 新项目上榜提醒：依次向已配置通道推送。
 * items 支持字符串 fullName 或 {fullName, cnName} 对象，最多展示 12 条。
 */
async function sendOnboardAlert(items, title) {
  try {
    const cfg = loadWebhooks();
    const raw = Array.isArray(items) ? items.filter(Boolean) : [];
    const lines = raw.slice(0, 12).map((it) => {
      if (typeof it === 'string') return '- ' + it;
      const full = String((it && it.fullName) || '');
      const cn = String((it && it.cnName) || '');
      return '- ' + (cn ? cn + '（' + full + '）' : full);
    }).filter((s) => s.length > 2);
    if (!lines.length) return { sent: 0 };

    const text = String(title || '孔爱-AI观测站：有新项目上榜') + '\n' +
      lines.join('\n') + '\n（共 ' + raw.length + ' 个，完整数据请打开观测站查看）';

    const jobs = [];
    if (cfg.feishu) {
      const tk = feishuToken(cfg.feishu);
      if (tk) jobs.push(['飞书', 'https://open.feishu.cn/open-apis/bot/v2/hook/' + tk,
        { msg_type: 'text', content: { text } }]);
      else console.warn('[推送] 飞书 webhook URL 无法提取 token，已跳过');
    }
    if (cfg.dingtalk) {
      const tk = queryToken(cfg.dingtalk, 'access_token');
      if (tk) jobs.push(['钉钉', 'https://oapi.dingtalk.com/robot/send?access_token=' + encodeURIComponent(tk),
        { msgtype: 'text', text: { content: text } }]);
      else console.warn('[推送] 钉钉 webhook URL 缺少 access_token，已跳过');
    }
    if (cfg.slack) jobs.push(['Slack', cfg.slack, { text }]);
    if (!jobs.length) return { sent: 0 };

    const results = await Promise.all(jobs.map(async ([name, url, body]) => {
      try {
        const ok = await postJSON(url, body);
        if (!ok) console.warn('[推送] ' + name + ' 发送失败或超时');
        return ok ? 1 : 0;
      } catch (e) {
        console.warn('[推送] ' + name + ' 异常：' + String(e && e.message || e));
        return 0;
      }
    }));
    return { sent: results.reduce((a, b) => a + b, 0) };
  } catch (e) {
    console.warn('[推送] 发送异常：' + String(e && e.message || e));
    return { sent: 0 };
  }
}

module.exports = { loadWebhooks, saveWebhooks, sendOnboardAlert };
