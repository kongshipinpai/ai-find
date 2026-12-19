'use strict';
/* 验收：实时热度弹层 + 六语切换 + GitHub Archive 真实 star 榜 */
const { chromium } = require('playwright-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = process.env.OBS_BASE || 'http://127.0.0.1:18801';

let pass = 0, fail = 0;
function check(name, ok, detail) {
  console.log((ok ? 'OK  ' : 'FAIL') + ' ' + name + (detail ? ' :: ' + detail : ''));
  ok ? pass++ : fail++;
}

async function reopen(page) {
  await page.evaluate(() => { const m = document.getElementById('realtimeModal'); if (m) m.hidden = true; });
  await page.click('#realtimeEntry');
  await page.waitForFunction(() => document.querySelectorAll('#realtimeBody .rt-row').length >= 10, null, { timeout: 20000 }).catch(() => {});
}

(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message)));
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);

  await page.click('#realtimeEntry');
  await page.waitForFunction(() => document.querySelectorAll('#realtimeBody .rt-row').length >= 10, null, { timeout: 20000 }).catch(() => {});
  const zh = await page.evaluate(() => {
    const b = document.getElementById('realtimeBody');
    return {
      hidden: document.getElementById('realtimeModal').hidden,
      text: b ? b.innerText : '',
      rows: document.querySelectorAll('#realtimeBody .rt-row').length,
    };
  });
  check('实时弹层打开', !zh.hidden);
  check('Archive 榜单有行', zh.rows >= 10, '行数=' + zh.rows);
  // 结构性断言：Archive 榜单必须含真实涨星数字，不绑定具体项目/数值（榜单随时变化）
  check('Archive 真实 star 数据', zh.rows >= 10 && /\+[\d,]+/.test(zh.text), zh.text.slice(0, 120));
  check('中文标题', zh.text.includes('最近 1 小时真实涨星'));

  await page.selectOption('#langSelect', 'en');
  await page.waitForTimeout(600);
  await reopen(page);
  const en = await page.evaluate(() => (document.getElementById('realtimeBody') || {}).innerText || '');
  check('英文实时标题', /Real stars in the last hour/.test(en), en.slice(0, 100));
  check('英文 star 单位', /\bstars\b/.test(en));

  const cases = [
    ['ko', '최근 1시간'],
    ['ja', '直近1時間'],
    ['fr', 'Étoiles réelles'],
    ['ru', 'Реальные звёзды'],
  ];
  for (const [lang, expect] of cases) {
    await page.selectOption('#langSelect', lang);
    await page.waitForTimeout(500);
    await reopen(page);
    const txt = await page.evaluate(() => (document.getElementById('realtimeBody') || {}).innerText || '');
    check(lang + ' 实时文案切换', txt.includes(expect), txt.slice(0, 80));
  }

  await page.selectOption('#langSelect', 'zh');
  await page.waitForTimeout(500);
  await reopen(page);
  const back = await page.evaluate(() => (document.getElementById('realtimeBody') || {}).innerText || '');
  check('切回中文还原', back.includes('最近 1 小时真实涨星'));

  const clickable = await page.evaluate(() =>
    [...document.querySelectorAll('#realtimeBody .rt-row')].every((r) => r.style.cursor === 'pointer'));
  check('榜单行可点击跳转', clickable);
  check('无页面错误', errors.length === 0, errors.join(' | '));

  console.log('RESULT pass=' + pass + ' fail=' + fail);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(2); });
