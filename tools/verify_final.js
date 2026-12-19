'use strict';
/* 打包后最终验收：26 分类 / 星标列去重 / 立即更新不报错 / 真实下载量 */
const { chromium } = require('playwright-core');
const OUT = 'D:/DesktopLink/孔爱/AI观测站';
const CDP = 'http://127.0.0.1:9222';

async function connectRetry() {
  for (let i = 0; i < 40; i++) {
    try { return await chromium.connectOverCDP(CDP); }
    catch (e) { await new Promise((r) => setTimeout(r, 500)); }
  }
  throw new Error('CDP 连接失败');
}

(async () => {
  const browser = await connectRetry();
  const ctx = browser.contexts()[0] || (await browser.newContext());
  const page = ctx.pages().find((p) => p.url().indexOf('18788') >= 0) || ctx.pages()[0];
  if (!page) throw new Error('无可用窗口');
  await page.waitForSelector('.rank-item', { timeout: 30000 });

  const base = await page.evaluate(() => ({
    title: document.title,
    cats: document.querySelectorAll('.cat-item').length,
    rows: document.querySelectorAll('.rank-item').length,
    labels: Array.from(document.querySelectorAll('.rank-item .metric .mk')).slice(0, 2).map((x) => x.textContent),
    first: (document.querySelector('.rank-item .rank-name') || {}).textContent,
  }));
  console.log('BASE', JSON.stringify(base));

  // 切到 download / rising 并读取真实/估算标记
  await page.locator('.tab[data-board="downloads"]').click();
  await page.waitForTimeout(300);
  const dl = await page.evaluate(() => ({
    top: (document.querySelector('.rank-item .rank-metrics .mv') || {}).textContent,
    label: (document.querySelector('.rank-item .rank-metrics .mk') || {}).textContent,
  }));
  console.log('DL', JSON.stringify(dl));

  await page.locator('.tab[data-board="rising"]').click();
  await page.waitForTimeout(300);
  const rise = await page.evaluate(() => ({
    label: (document.querySelectorAll('.rank-item .rank-metrics .mk')[1] || {}).textContent,
    value: (document.querySelectorAll('.rank-item .rank-metrics .mv')[1] || {}).textContent,
  }));
  console.log('RISE', JSON.stringify(rise));

  // 立即更新：确认不出现"连接服务失败"
  await page.locator('#refreshBtn').click();
  let sync = '';
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(1000);
    sync = await page.evaluate(() => (document.querySelector('#syncText') || {}).textContent || '');
    if (sync && sync.indexOf('正在') < 0 && sync.indexOf('加载') < 0) break;
  }
  console.log('REFRESH_SYNC', JSON.stringify(sync));
  await page.screenshot({ path: OUT + '/_final_preview.png' });

  const ok = base.cats === 26 && base.rows === 100 &&
    base.labels[0] !== base.labels[1] &&
    sync.indexOf('连接服务失败') < 0;
  console.log(ok ? 'FINAL_VERIFY_OK' : 'FINAL_VERIFY_FAIL');
  await browser.close();
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.log('FINAL_ERR', e && e.message); process.exit(1); });
