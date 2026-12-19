'use strict';
/* 验收：六语内容切换 + 全站总榜 + 内置下载按钮 */
const { chromium } = require('playwright-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = process.env.OBS_BASE || 'http://127.0.0.1:18799';

let pass = 0, fail = 0;
function check(name, ok, detail) {
  console.log((ok ? 'OK  ' : 'FAIL') + ' ' + name + (detail ? ' :: ' + detail : ''));
  ok ? pass++ : fail++;
}

(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message)));
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => document.querySelectorAll('#rankList .rank-item').length > 20, null, { timeout: 90000 }).catch(() => {});

  // 1) 全站总榜：默认选中、标题为全站总榜、条数充足
  const allActive = await page.evaluate(() => {
    const el = document.querySelector('.cat-item.cat-all');
    return el ? el.classList.contains('active') : false;
  });
  check('全站总榜默认选中', allActive);
  const titleZh = await page.evaluate(() => (document.getElementById('boardTitle') || {}).textContent || '');
  check('全站标题中文', titleZh.includes('全站'), titleZh);
  const rowCount = await page.evaluate(() => document.querySelectorAll('#rankList .rank-item').length);
  check('榜单有数据', rowCount > 20, '行数=' + rowCount);

  // 2) 打开第一个项目详情，抓介绍/解读
  await page.click('#rankList .rank-item');
  await page.waitForTimeout(600);
  const zhDetail = await page.evaluate(() => ({
    intro: (document.querySelector('.detail-desc') || {}).textContent || '',
    ai: (document.querySelector('.ai-summary') || {}).textContent || '',
    dl: !!document.querySelector('[data-detail-act="download"]'),
  }));
  check('中文介绍非空', zhDetail.intro.length > 20, zhDetail.intro.slice(0, 40));
  check('中文解读非空', zhDetail.ai.length > 20, zhDetail.ai.slice(0, 40));
  check('极速下载按钮存在', zhDetail.dl);

  // 3) 切英文：介绍/解读应变化且为英文
  await page.selectOption('#langSelect', 'en');
  await page.waitForTimeout(800);
  const enDetail = await page.evaluate(() => ({
    intro: (document.querySelector('.detail-desc') || {}).textContent || '',
    ai: (document.querySelector('.ai-summary') || {}).textContent || '',
    dlHint: (document.querySelector('.dl-hint') || {}).textContent || '',
    boardTitle: (document.getElementById('boardTitle') || {}).textContent || '',
    navCat: (document.querySelector('.cat-all .cn') || {}).textContent || '',
  }));
  check('英文介绍已切换', enDetail.intro !== zhDetail.intro && /[A-Za-z]{4}/.test(enDetail.intro), enDetail.intro.slice(0, 60));
  check('英文解读已切换', enDetail.ai !== zhDetail.ai && /What it is|Best for|Learning curve|Risk notes/.test(enDetail.ai), enDetail.ai.slice(0, 60));
  check('英文全站标题', /All Projects/i.test(enDetail.boardTitle), enDetail.boardTitle);
  check('英文侧栏分类', /All Projects/i.test(enDetail.navCat), enDetail.navCat);
  check('英文下载提示', /KongAI|fast/i.test(enDetail.dlHint), enDetail.dlHint);

  // 4) 切韩/日/法/俄，解读标签应各自切换
  const expect = { ko: '소개', ja: '概要', fr: 'Qu’est-ce', ru: 'Что это' };
  for (const lang of ['ko', 'ja', 'fr', 'ru']) {
    await page.selectOption('#langSelect', lang);
    await page.waitForTimeout(500);
    const ai = await page.evaluate(() => (document.querySelector('.ai-summary') || {}).textContent || '');
    check(lang + ' 解读已切换', ai.includes(expect[lang]), ai.slice(0, 50));
  }

  // 5) 切回中文，确认还原
  await page.selectOption('#langSelect', 'zh');
  await page.waitForTimeout(500);
  const back = await page.evaluate(() => (document.querySelector('.ai-summary') || {}).textContent || '');
  check('切回中文还原', back === zhDetail.ai, back.slice(0, 40));

  // 6) 榜单切换：点新上架再点星标，标题应正确且不报错
  await page.evaluate(() => { const m = document.getElementById('modal'); if (m) m.hidden = true; });
  await page.click('#tabNew');
  await page.waitForTimeout(400);
  const newTitle = await page.evaluate(() => (document.getElementById('boardTitle') || {}).textContent || '');
  check('新上架标题', /新上架/.test(newTitle), newTitle);
  const otherTab = await page.evaluate(() => document.querySelector('.tab[data-board="stars"]'));
  await page.click('.tab[data-board="stars"]');
  await page.waitForTimeout(400);
  const starsTitle = await page.evaluate(() => (document.getElementById('boardTitle') || {}).textContent || '');
  check('星标榜回到全站', /全站/.test(starsTitle), starsTitle);

  check('无页面错误', errors.length === 0, errors.join(' | '));
  console.log('RESULT pass=' + pass + ' fail=' + fail);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e.message); process.exit(2); });
