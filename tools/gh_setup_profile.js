// GitHub 账号头像 + 资料一键设置（网页后台）
// 用法: node tools/gh_setup_profile.js
const { chromium } = require('playwright-core');
const path = require('path');
const AVATAR = path.join(__dirname, '..', 'screenshots', 'avatar.png');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true });
  const page = await browser.newPage();

  // 登录（网页通道间歇性超时，重试）
  let loggedIn = false;
  for (let attempt = 1; attempt <= 5 && !loggedIn; attempt++) {
    try {
      await page.goto('https://github.com/login', { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.fill('#login_field', 'kongshipinpai');
      await page.fill('#password', 'kdx131021.0');
      await page.click('input[type=submit]', { noWaitAfter: true });
      await page.waitForTimeout(4500);
      loggedIn = true;
    } catch (e) {
      console.log('LOGIN_RETRY', attempt, e.message.slice(0, 60));
      await page.waitForTimeout(3000);
    }
  }
  if (!loggedIn) { console.log('NETWORK_BLOCKED'); await browser.close(); process.exit(3); }
  const body = await page.locator('body').innerText().catch(() => '');
  if (body.includes('failed attempts') || page.url().includes('/session')) {
    console.log('LOGIN_BLOCKED'); await browser.close(); process.exit(2);
  }
  console.log('LOGIN_OK');

  await page.goto('https://github.com/settings/profile', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(2500);

  // 1) 上传头像文件 → 触发裁剪弹窗
  await page.locator('#avatar_upload').setInputFiles(AVATAR);
  await page.waitForTimeout(6000);
  console.log('FILE_SELECTED');

  // 2) 点裁剪弹窗里的 Set new profile picture（关键最后一步）
  let cropped = false;
  for (let i = 0; i < 10; i++) {
    const btn = page.getByRole('button', { name: 'Set new profile picture' });
    if (await btn.count() > 0) {
      try { await btn.click({ timeout: 5000 }); cropped = true; console.log('CROP_CONFIRMED'); break; }
      catch (e) { console.log('CROP_RETRY', i, e.message.slice(0, 60)); }
    }
    await page.waitForTimeout(1000);
  }
  if (!cropped) console.log('CROP_NOT_FOUND');
  await page.waitForTimeout(4000);

  // 3) 填资料并保存
  try {
    await page.fill('#user_display_name', '孔爱 KONGAI');
    await page.fill('#user_profile_bio', '孔爱 · AI观测站 — 把 15000+ 开源项目装进本地工作台，六语种、离线可用。免费 · 无注册 · 无卡密。');
    await page.fill('#user_profile_blog', 'https://kongai.kongshi.vip');
    await page.fill('#user_profile_location', '中国 徐州');
    await page.getByRole('button', { name: 'Update profile' }).click({ timeout: 8000 });
    console.log('PROFILE_SAVED');
    await page.waitForTimeout(4000);
  } catch (e) { console.log('PROFILE_ERR', e.message.slice(0, 100)); }

  // 4) 刷新验证头像
  await page.goto('https://github.com/settings/profile', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(2500);
  const av = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll('img')].filter(i => i.alt && (i.alt.includes('avatar') || i.alt.includes('kongshipinpai')));
    return imgs.map(i => i.src).slice(0, 3);
  });
  console.log('AVATAR_SRCS', JSON.stringify(av).slice(0, 600));
  await browser.close();
})();
