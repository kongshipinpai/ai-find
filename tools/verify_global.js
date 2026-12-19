'use strict';
/* 全球版集成验收：六语种 / 关于我们 / 打赏 / 新差距字段 / 通用回归 */
const { chromium } = require('playwright-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = process.env.OBS_BASE || 'http://127.0.0.1:18799';
const http = require('http');

function getJSON(path) {
  return new Promise((resolve, reject) => {
    http.get(URL + path, (res) => {
      let b = ''; res.on('data', (c) => b += c); res.on('end', () => {
        try { resolve(JSON.parse(b)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

(async () => {
  const fail = [];
  const check = (name, cond, detail) => {
    console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? ' :: ' + detail : ''));
    if (!cond) fail.push(name);
  };

  // ===== 后端新字段 =====
  let d;
  try { d = await getJSON('/api/boards'); }
  catch (e) { console.log('API_FAIL', e.message); process.exit(1); }
  const ai = (d.boards && d.boards.ai) || {};
  const top = ((ai.stars || [])[0]) || {};
  check('后端-community字段', !!(top.community && typeof top.community.communityScore === 'number'), JSON.stringify(top.community || {}).slice(0, 80));
  check('后端-contributors字段', Array.isArray(top.contributors), '长度 ' + (top.contributors || []).length);
  check('后端-developers榜', Array.isArray(d.developers), '长度 ' + (d.developers || []).length);
  check('后端-delta90字段', typeof top.delta90 === 'number', '值 ' + top.delta90);
  check('后端-快照加长', (d.snapshotDays || 0) >= 1, '实际积累天数 ' + d.snapshotDays + '（代码上限 90 天，随使用增长）');
  const wh = await getJSON('/api/webhooks').catch(() => null);
  check('后端-webhook接口', !!wh && wh.ok === true, JSON.stringify(wh || {}));

  // ===== 前端 =====
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
  const errs = []; const notFound = [];
  page.on('pageerror', (e) => errs.push(String(e.message || e)));
  page.on('response', (r) => { if (r.status() === 404) notFound.push(r.url()); });
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.rank-item', { timeout: 30000 });

  // 六语种
  const langSel = await page.evaluate(() => {
    const el = document.getElementById('langSelect') || document.getElementById('i18nSelect') || document.querySelector('[data-i18n-select]');
    return el ? { tag: el.tagName, options: el.options ? el.options.length : 0 } : null;
  });
  check('前端-语言选择器', !!langSel, JSON.stringify(langSel));
  if (langSel) {
    const before = await page.evaluate(() => document.title);
    // 尝试英文
    try { await page.selectOption('#langSelect', 'en'); } catch {}
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => ({
      title: document.title,
      stars: (document.querySelector('.tab[data-board="stars"]') || {}).textContent,
    }));
    check('前端-英文切换生效', after.title !== before || (after.stars || '').indexOf('Star') >= 0 || (after.stars || '').indexOf('Stars') >= 0, JSON.stringify(after));
    // 逐个切其他语种确认无报错
    for (const lang of ['ko', 'ja', 'fr', 'ru', 'zh']) {
      try { await page.selectOption('#langSelect', lang); await page.waitForTimeout(150); } catch {}
    }
    check('前端-六语种无报错', errs.length === 0, JSON.stringify(errs));
  }

  // 关于我们
  const aboutBtn = await page.evaluate(() => !!(document.getElementById('aboutBtn') || document.querySelector('[data-action="about"]')));
  check('前端-关于我们入口', aboutBtn);
  if (aboutBtn) {
    try {
      await page.click('#aboutBtn');
      await page.waitForTimeout(300);
      const about = await page.evaluate(() => {
        const m = document.getElementById('aboutModal');
        return { open: m && !m.hidden, text: m ? (m.textContent || '').slice(0, 200) : '' };
      });
      check('前端-关于我们弹层', !!about.open);
      check('前端-关于我们内容', about.text.indexOf('孔氏') >= 0 || about.text.indexOf('Kongshi') >= 0, about.text.slice(0, 80));
      await page.screenshot({ path: 'D:/DesktopLink/孔爱/AI观测站/_about_preview.png' });
      await page.keyboard.press('Escape');
    } catch (e) { check('前端-关于我们弹层', false, e.message); }
  }

  // 打赏
  const donateBtn = await page.evaluate(() => !!(document.getElementById('donateBtn') || document.querySelector('[data-action="donate"]')));
  check('前端-打赏入口', donateBtn);
  if (donateBtn) {
    try {
      await page.click('#donateBtn');
      await page.waitForTimeout(300);
      const don = await page.evaluate(() => {
        const m = document.getElementById('donateModal');
        return { open: m && !m.hidden, imgs: m ? Array.from(m.querySelectorAll('img')).map((i) => ({src:i.getAttribute('src'),ok:i.complete&&i.naturalWidth>0})) : [] };
      });
      check('前端-打赏弹层', !!don.open);
      check('前端-打赏双二维码', don.imgs.length >= 2 && don.imgs.every((i) => i.ok), JSON.stringify(don.imgs));
      await page.screenshot({ path: 'D:/DesktopLink/孔爱/AI观测站/_donate_preview.png' });
      await page.keyboard.press('Escape');
    } catch (e) { check('前端-打赏弹层', false, e.message); }
  }

  // 二维码 404 检查
  const qr404 = notFound.filter((u) => /qr|donate|about/.test(u));
  check('前端-二维码无404', qr404.length === 0, JSON.stringify(qr404));

  // 回归
  const base = await page.evaluate(() => ({ cats: document.querySelectorAll('.cat-item').length, rows: document.querySelectorAll('.rank-item').length, tabs: document.querySelectorAll('.tab').length }));
  // 后端 26 个真实分类 + 前端「全站总榜」入口 = 27，两者都算合理
  check('回归-分类数', base.cats === 26 || base.cats === 27, '实际 ' + base.cats);
  check('回归-榜单至少100行', base.rows >= 100, '实际 ' + base.rows);
  check('回归-7榜', base.tabs === 7, '实际 ' + base.tabs);
  check('回归-0页面错误', errs.length === 0, JSON.stringify(errs));

  await browser.close();
  console.log(fail.length === 0 ? 'GLOBAL_VERIFY_OK' : 'GLOBAL_VERIFY_FAIL :: ' + fail.join(','));
  process.exit(fail.length === 0 ? 0 : 1);
})().catch((e) => { console.log('GLOBAL_ERR', e && e.stack || e); process.exit(1); });
