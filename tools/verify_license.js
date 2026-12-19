'use strict';
/* 授权声明专项验收：六语种文案 + 官网可点击跳转 + 二维码 */
const { chromium } = require('playwright-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = 'http://127.0.0.1:18799';

(async () => {
  const fail = [];
  const check = (n, c, d) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (d ? ' :: ' + d : '')); if (!c) fail.push(n); };
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
  const errs = []; page.on('pageerror', (e) => errs.push(String(e.message || e)));
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.rank-item', { timeout: 30000 });
  await page.click('#aboutBtn');
  await page.waitForTimeout(250);

  // 六语种授权文案
  const expect = {
    zh: ['使用授权声明', '禁止商用', '鸣谢'],
    en: ['License', 'Commercial use is prohibited', 'credit KongAI'],
    ko: ['라이선스', '상업적 사용은 금지', '콩애'],
    ja: ['ライセンス', '商用利用は禁止', '孔愛'],
    fr: ['Licence', 'usage commercial est interdit', 'KongAI'],
    ru: ['Лицензия', 'Коммерческое использование запрещено', 'KongAI'],
  };
  for (const [lang, keys] of Object.entries(expect)) {
    await page.selectOption('#langSelect', lang);
    await page.waitForTimeout(200);
    const r = await page.evaluate(() => {
      const c = document.querySelector('.license-cell');
      if (!c) return { title: '', body: '', officialHref: '' };
      const oa = Array.from(document.querySelectorAll('#aboutModal .site-card'))
        .find((a) => (a.getAttribute('href') || '') === 'https://kongai.kongshi.vip');
      return {
        title: (c.querySelector('.ac-head b') || {}).textContent || '',
        body: (c.querySelector('.license-body') || {}).textContent || '',
        officialHref: oa ? oa.getAttribute('href') : '',
      };
    });
    const allHit = keys.every((k) => (r.title + r.body).indexOf(k) >= 0);
    check('授权-' + lang + '文案', allHit, r.title + ' | ' + r.body.slice(0, 60));
    check('授权-' + lang + '官网跳转', r.officialHref === 'https://kongai.kongshi.vip', r.officialHref);
  }

  // 公众号二维码
  await page.selectOption('#langSelect', 'zh');
  await page.waitForTimeout(150);
  const qr = await page.evaluate(() => Array.from(document.querySelectorAll('#aboutModal img')).map((i) => ({
    src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0,
  })));
  check('公众号二维码加载', qr.some((x) => x.src && x.src.indexOf('gongzhonghao-qr') >= 0 && x.ok), JSON.stringify(qr));
  check('客服二维码加载', qr.some((x) => x.src && x.src.indexOf('kefu-qr') >= 0 && x.ok), JSON.stringify(qr));

  // 二维码卡片必须能滚动到可见区（防止 overflow:hidden 把卡片裁掉却验收通过）
  const vis = await page.evaluate(() => {
    const card = document.querySelector('.modal-card.about-card');
    const follow = Array.from(document.querySelectorAll('.about-cell'))
      .find((e) => e.querySelector('img[src*="qr"]'));
    if (!card || !follow) return { ok: false, why: 'no-card' };
    const f = follow.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    // 先滚到底再判断
    card.scrollTop = card.scrollHeight;
    const f2 = follow.getBoundingClientRect();
    const c2 = card.getBoundingClientRect();
    return {
      scrollable: card.scrollHeight > card.clientHeight,
      overflowY: getComputedStyle(card).overflowY,
      visibleAfterScroll: f2.top < c2.bottom && f2.bottom > c2.top && f2.height > 0,
      beforeTop: Math.round(f.top), cardBottom: Math.round(c.bottom),
    };
  });
  check('二维码卡片可滚动可见', vis.overflowY === 'auto' && vis.visibleAfterScroll, JSON.stringify(vis));

  await page.screenshot({ path: 'D:/DesktopLink/孔爱/AI观测站/_license_preview.png' });
  check('0页面错误', errs.length === 0, JSON.stringify(errs));
  await browser.close();
  console.log(fail.length === 0 ? 'LICENSE_VERIFY_OK' : 'LICENSE_VERIFY_FAIL :: ' + fail.join(','));
  process.exit(fail.length === 0 ? 0 : 1);
})().catch((e) => { console.log('LICENSE_ERR', e && e.stack || e); process.exit(1); });
