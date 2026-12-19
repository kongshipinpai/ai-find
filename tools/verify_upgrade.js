'use strict';
/* 升级验收：搜索 / 新上架 / 语言筛选 / 收藏 / 导出按钮 / 刷新状态 */
const { chromium } = require('playwright-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = process.env.OBS_BASE || 'http://127.0.0.1:18799';

(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e.message || e)));
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.rank-item', { timeout: 30000 });

  const base = await page.evaluate(() => ({
    cats: document.querySelectorAll('.cat-item').length,
    rows: document.querySelectorAll('.rank-item').length,
    search: !!document.getElementById('searchInput'),
    tabNew: !!document.getElementById('tabNew'),
    langFilter: !!document.getElementById('langFilter'),
    favBtn: !!document.getElementById('favBtn'),
    exportBtn: !!document.getElementById('exportBtn'),
    sideNewDesc: (document.getElementById('sideNewDesc') || {}).textContent,
    sync: (document.getElementById('syncText') || {}).textContent,
  }));
  console.log('BASE', JSON.stringify(base));

  // 搜索：输入 openai，确认结果数变化且标题变"搜索结果"
  await page.fill('#searchInput', 'openai');
  await page.waitForTimeout(400);
  const s = await page.evaluate(() => ({
    title: (document.getElementById('boardTitle') || {}).textContent,
    rows: document.querySelectorAll('.rank-item').length,
    hits: document.querySelectorAll('.hit-cat').length,
  }));
  console.log('SEARCH', JSON.stringify(s));
  await page.screenshot({ path: 'D:/DesktopLink/孔爱/AI观测站/_search_preview.png' });

  // 清搜索，切新上架
  await page.click('#searchClear');
  await page.waitForTimeout(200);
  await page.click('#tabNew');
  await page.waitForTimeout(400);
  const n = await page.evaluate(() => ({
    title: (document.getElementById('boardTitle') || {}).textContent,
    rows: document.querySelectorAll('.rank-item').length,
    ageTags: document.querySelectorAll('.age-tag').length,
    firstLabel: (document.querySelector('.rank-item .metric .mk') || {}).textContent,
  }));
  console.log('NEW', JSON.stringify(n));
  await page.screenshot({ path: 'D:/DesktopLink/孔爱/AI观测站/_new_preview.png' });

  // 收藏：点第一个星标，确认计数变 1
  await page.click('#tabNew'); // 保持新上架
  await page.waitForTimeout(200);
  await page.click('.rank-item .fav-star');
  await page.waitForTimeout(200);
  const fav = await page.evaluate(() => ({
    count: (document.getElementById('favCount') || {}).textContent,
    favs: JSON.parse(localStorage.getItem('kongai_obs_favorites_v1') || '[]').length,
  }));
  console.log('FAV', JSON.stringify(fav));

  // 语言筛选：确认下拉有选项
  const langs = await page.evaluate(() => document.querySelectorAll('#langFilter option').length);
  console.log('LANGS', langs);

  // 主界面截图
  await page.click('.cat-item[data-cat="ai"]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'D:/DesktopLink/孔爱/AI观测站/_upgrade_preview.png' });

  const ok = (base.cats === 26 || base.cats === 27) && base.rows >= 100 && base.search && base.tabNew &&
    base.langFilter && base.favBtn && base.exportBtn &&
    s.title === '搜索结果' && s.rows > 0 && s.hits > 0 &&
    n.title === '每日新上架' && n.rows > 0 && n.ageTags > 0 &&
    fav.count === '1' && fav.favs === 1 && langs > 5 && errs.length === 0;
  console.log('PAGE_ERRORS', JSON.stringify(errs));
  console.log(ok ? 'UPGRADE_VERIFY_OK' : 'UPGRADE_VERIFY_FAIL');
  await browser.close();
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.log('VERIFY_ERR', e && e.stack || e); process.exit(1); });
