'use strict';
/* 验收：新上架与其他榜单是否同为全站口径；打开新上架不跳页 */
const { chromium } = require('playwright-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = process.env.OBS_BASE || 'http://127.0.0.1:18799';
let pass = 0, fail = 0;
function check(n, ok, d) { console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n + (d ? ' :: ' + d : '')); ok ? pass++ : fail++; }
(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => document.querySelectorAll('#rankList .rank-item').length > 20, null, { timeout: 90000 }).catch(() => {});
  const s1 = await page.evaluate(() => ({
    title: document.getElementById('boardTitle').textContent,
    desc: document.getElementById('boardDesc').textContent,
    cats: [...document.querySelectorAll('.cat-item.active')].map((x) => x.dataset.cat),
    scroll: document.getElementById('content').scrollTop,
  }));
  check('默认全站总榜', s1.title.includes('全站') && s1.cats.includes('__all__'), s1.title + ' / ' + s1.cats);
  await page.click('#tabNew');
  await page.waitForTimeout(600);
  const s2 = await page.evaluate(() => ({
    title: document.getElementById('boardTitle').textContent,
    desc: document.getElementById('boardDesc').textContent,
    cats: [...document.querySelectorAll('.cat-item.active')].map((x) => x.dataset.cat),
    scroll: document.getElementById('content').scrollTop,
    rows: document.querySelectorAll('#rankList .rank-item').length,
  }));
  check('新上架标题', /新上架|每日/.test(s2.title), s2.title);
  check('新上架全站口径说明', /全站|所有分类/.test(s2.desc), s2.desc);
  check('新上架不跳页', s2.scroll === 0, 'scrollTop=' + s2.scroll);
  check('新上架有数据', s2.rows > 5, 'rows=' + s2.rows);
  await page.click('.tab[data-board="stars"]');
  await page.waitForTimeout(500);
  const s3 = await page.evaluate(() => ({
    title: document.getElementById('boardTitle').textContent,
    cats: [...document.querySelectorAll('.cat-item.active')].map((x) => x.dataset.cat),
  }));
  check('切回星标榜回全站', s3.title.includes('全站') && s3.cats.includes('__all__'), s3.title + ' / ' + s3.cats);
  console.log('RESULT pass=' + pass + ' fail=' + fail);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(2); });
