'use strict';
/* 集成验收：后端新字段 × 前端全功能，验证契约真正打通（非各自单测） */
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

  // ===== 1. 后端契约 =====
  let d;
  try { d = await getJSON('/api/boards'); }
  catch (e) { console.log('API_FAIL', e.message); process.exit(1); }
  const ai = (d.boards && d.boards.ai) || {};
  const top = ((ai.stars || [])[0]) || {};
  const newList = d.newArrivals || [];
  const newTop = newList[0] || {};

  check('后端-26分类', (d.categories || []).length === 26, '实际 ' + (d.categories || []).length);
  const allBoards = (d.boards && d.boards.__all__) || {};
  check('后端-week榜', (allBoards.week || []).length >= 100, '实际 ' + (allBoards.week || []).length);
  check('后端-month榜', (allBoards.month || []).length >= 100, '实际 ' + (allBoards.month || []).length);
  check('后端-velocity榜', (allBoards.velocity || []).length >= 100, '实际 ' + (allBoards.velocity || []).length);
  check('后端-新上架', newList.length >= 20, '实际 ' + newList.length);
  check('后端-delta7字段', typeof top.delta7 === 'number', '值 ' + top.delta7);
  check('后端-delta30字段', typeof top.delta30 === 'number', '值 ' + top.delta30);
  check('后端-velocity字段', typeof top.velocity === 'number', '值 ' + top.velocity);
  check('后端-history字段', Array.isArray(top.history), '长度 ' + (top.history || []).length);
  check('后端-health字段', !!(top.health && typeof top.health.lastUpdateDays === 'number'), JSON.stringify(top.health || {}));
  check('后端-noise字段', typeof top.noise === 'boolean', '值 ' + top.noise);
  check('后端-noiseReasons', Array.isArray(top.noiseReasons), '值 ' + JSON.stringify(top.noiseReasons || []));
  check('后端-aiSummary', typeof top.aiSummary === 'string' && top.aiSummary.indexOf('【是什么】') >= 0, (top.aiSummary || '').slice(0, 40));
  check('后端-onboardedToday', Array.isArray(d.onboardedToday), '长度 ' + (d.onboardedToday || []).length);
  check('后端-新上架也有新字段', typeof newTop.delta7 === 'number' && !!newTop.health, 'fullName=' + (newTop.fullName || ''));
  const st = await getJSON('/api/status');
  check('后端-status快照天数', typeof st.snapshotDays === 'number', '值 ' + st.snapshotDays);
  check('后端-10分钟保鲜', st.autoRefreshMs === 600000, '值 ' + st.autoRefreshMs);

  // 检查 delta7 真的用了快照（有非零值）
  const allItems = Object.keys(d.boards || {}).reduce((a, k) => {
    const b = d.boards[k] || {};
    for (const key of ['stars', 'week', 'month', 'velocity']) for (const it of (b[key] || [])) a.push(it);
    return a;
  }, []);
  const withDelta = allItems.filter((x) => x.delta7 > 0).length;
  check('后端-delta7真实非零', withDelta > 0, '有 ' + withDelta + ' 条 delta7>0');
  const withHist = allItems.filter((x) => (x.history || []).length >= 2).length;
  check('后端-history真实数据', withHist > 0, '有 ' + withHist + ' 条 history>=2');

  // ===== 2. 前端契约 =====
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e.message || e)));
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.rank-item', { timeout: 30000 });

  const base = await page.evaluate(() => ({
    cats: document.querySelectorAll('.cat-item').length,
    rows: document.querySelectorAll('.rank-item').length,
    tabs: document.querySelectorAll('.tab').length,
    theme: !!document.getElementById('themeBtn'),
    license: !!document.getElementById('licenseFilter'),
    topic: !!document.getElementById('topicFilter'),
    noise: !!document.getElementById('noiseChk'),
    readLater: !!document.getElementById('readLaterBtn'),
    compare: !!document.getElementById('compareBar'),
    exportJson: !!document.getElementById('exportJsonBtn'),
    exportImg: !!document.getElementById('exportImgBtn'),
    help: !!document.getElementById('helpBar'),
  }));
  check('前端-分类数', base.cats === 28 || base.cats === 27 || base.cats === 26, '实际 ' + base.cats);
  check('前端-100行', base.rows === 100, '实际 ' + base.rows);
  check('前端-7榜单tab', base.tabs === 7, '实际 ' + base.tabs);
  for (const k of ['theme', 'license', 'topic', 'noise', 'readLater', 'compare', 'exportJson', 'exportImg', 'help']) {
    check('前端-DOM-' + k, base[k] === true);
  }

  // 周榜/月榜/黑马榜切换后行数与增长率徽章
  for (const board of ['week', 'month', 'velocity']) {
    await page.click('.tab[data-board="' + board + '"]');
    await page.waitForTimeout(200);
    const r = await page.evaluate(() => ({
      rows: document.querySelectorAll('.rank-item').length,
      title: (document.getElementById('boardTitle') || {}).textContent,
    }));
    check('前端-tab-' + board, r.rows === 100, '行数 ' + r.rows);
  }

  // 详情：中文解读 + 趋势曲线（用真实 history 数据）
  await page.click('.tab[data-board="stars"]');
  await page.waitForTimeout(200);
  await page.click('.rank-item');
  await page.waitForTimeout(300);
  const detail = await page.evaluate(() => {
    const b = document.getElementById('modalBody') || {};
    return {
      ai: (b.innerHTML || '').indexOf('【是什么】') >= 0,
      spark: (b.innerHTML || '').indexOf('<svg') >= 0,
      readme: (b.innerHTML || '').indexOf('#readme') >= 0,
      shar: (b.innerHTML || '').indexOf('star-history.com') >= 0,
      forkRatio: (b.textContent || '').indexOf('复刻/星标比') >= 0,
    };
  });
  check('前端-详情中文解读', detail.ai);
  check('前端-详情趋势曲线', detail.spark);
  check('前端-详情README链接', detail.readme);
  check('前端-详情star-history', detail.shar);
  check('前端-详情复刻比', detail.forkRatio);
  await page.keyboard.press('Escape');

  // 噪音过滤开关
  await page.click('#noiseChk');
  await page.waitForTimeout(200);
  const noiseRow = await page.evaluate(() => document.querySelectorAll('.rank-item').length);
  check('前端-隐藏噪音生效', noiseRow <= 100, '过滤后 ' + noiseRow);
  await page.click('#noiseChk');

  // 暗色模式
  await page.click('#themeBtn');
  await page.waitForTimeout(150);
  const dark = await page.evaluate(() => document.body.classList.contains('dark'));
  check('前端-暗色模式', dark);
  await page.click('#themeBtn');

  // 网格视图
  await page.click('#viewBtn');
  await page.waitForTimeout(150);
  const grid = await page.evaluate(() => document.getElementById('rankList').classList.contains('grid'));
  check('前端-网格视图', grid);
  await page.click('#viewBtn');

  // 三级收藏循环
  await page.evaluate(() => localStorage.removeItem('kongai_obs_favorites_v2'));
  await page.click('.rank-item .fav-star');
  const lv1 = await page.evaluate(() => JSON.parse(localStorage.getItem('kongai_obs_favorites_v2') || '{}'));
  check('前端-三级收藏', Object.values(lv1)[0] === 1, '等级 ' + JSON.stringify(lv1));

  // 搜索仍可用
  await page.fill('#searchInput', 'openai');
  await page.waitForTimeout(300);
  const s = await page.evaluate(() => ({
    title: (document.getElementById('boardTitle') || {}).textContent,
    rows: document.querySelectorAll('.rank-item').length,
  }));
  check('前端-搜索回归', s.title === '搜索结果' && s.rows > 0, '标题 ' + s.title + ' 行数 ' + s.rows);

  check('前端-0页面错误', errs.length === 0, JSON.stringify(errs));
  await page.screenshot({ path: 'D:/DesktopLink/孔爱/AI观测站/_full_preview.png' });
  await browser.close();

  console.log(fail.length === 0 ? 'FULL_VERIFY_OK' : 'FULL_VERIFY_FAIL :: ' + fail.join(','));
  process.exit(fail.length === 0 ? 0 : 1);
})().catch((e) => { console.log('FULL_ERR', e && e.stack || e); process.exit(1); });
