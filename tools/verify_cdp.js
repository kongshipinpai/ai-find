'use strict';
/* Electron 实机验证：通过 CDP 连接已启动的窗口，检查界面与详情，并截图 */
const { chromium } = require('playwright-core');
const OUT = 'D:/DesktopLink/孔爱/AI观测站';
const CDP = 'http://127.0.0.1:9222';

async function connectRetry() {
  for (let i = 0; i < 30; i++) {
    try { return await chromium.connectOverCDP(CDP); }
    catch (e) { await new Promise((r) => setTimeout(r, 500)); }
  }
  throw new Error('CDP 连接失败（Electron 未启动？）');
}

(async () => {
  const browser = await connectRetry();
  const ctx = browser.contexts()[0] || (await browser.newContext());
  const pages = ctx.pages();
  console.log('PAGES', pages.length, pages.map((p) => p.url()).join(' | '));
  let page = pages.find((p) => p.url().indexOf('18788') >= 0) || pages[0];
  if (!page) throw new Error('没有可用窗口');

  await page.waitForSelector('.rank-item', { timeout: 20000 });
  const info = await page.evaluate(() => ({
    title: document.title,
    cats: document.querySelectorAll('.cat-item').length,
    rows: document.querySelectorAll('.rank-item').length,
    board: (document.querySelector('#boardTitle') || {}).textContent,
    first: (document.querySelector('.rank-item .rank-name') || {}).textContent,
    firstIntro: (document.querySelector('.rank-item .rank-intro') || {}).textContent,
  }));
  console.log('INFO', JSON.stringify(info));
  await page.screenshot({ path: OUT + '/_electron_preview.png' });

  await page.locator('.rank-item').first().click();
  await page.waitForSelector('#modal:not([hidden])', { timeout: 5000 });
  const detail = await page.evaluate(() => ({
    title: (document.querySelector('#modalBody h2') || {}).textContent,
    sub: (document.querySelector('#modalBody .sub') || {}).textContent,
    descLen: ((document.querySelector('.detail-desc') || {}).textContent || '').length,
    cells: document.querySelectorAll('.detail-grid .dcell').length,
    links: document.querySelectorAll('.detail-links a').length,
  }));
  console.log('DETAIL', JSON.stringify(detail));
  await page.screenshot({ path: OUT + '/_electron_detail.png' });

  // 切到下载榜 / 飙升榜，确认估算标注与数据
  await page.keyboard.press('Escape');
  await page.locator('.tab[data-board="downloads"]').click();
  await page.waitForTimeout(300);
  const dl = await page.evaluate(() => ({
    metric: (document.querySelector('.rank-item .metric .mk') || {}).textContent,
    value: (document.querySelector('.rank-item .metric .mv') || {}).textContent,
    est: document.querySelectorAll('.rank-item .metric .mk .est').length,
  }));
  console.log('DL_BOARD', JSON.stringify(dl));
  await page.locator('.tab[data-board="rising"]').click();
  await page.waitForTimeout(300);
  const rise = await page.evaluate(() => ({
    metric: (document.querySelectorAll('.rank-item .metric .mk')[1] || {}).textContent,
    value: (document.querySelectorAll('.rank-item .metric .mv')[1] || {}).textContent,
    est: document.querySelectorAll('.rank-item .metric .mk .est').length,
  }));
  console.log('RISE_BOARD', JSON.stringify(rise));

  await browser.close();
  console.log('CDP_VERIFY_OK');
})().catch((e) => { console.log('CDP_ERR', e && e.message); process.exit(1); });
