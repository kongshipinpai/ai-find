'use strict';
/* 验收：分页/下载按钮/设置/搜索自己/去新上架/切分类耗时/暂停继续删除 */
const fs = require('fs');
const { chromium } = require('playwright-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = process.env.OBS_BASE || 'http://127.0.0.1:18802';
let pass = 0, fail = 0;
function check(n, ok, d) { console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n + (d ? ' :: ' + d : '')); ok ? pass++ : fail++; }
function zipOk(p) {
  try {
    const fd = fs.openSync(p, 'r'); const size = fs.fstatSync(fd).size;
    const head = Buffer.alloc(4); fs.readSync(fd, head, 0, 4, 0);
    const tail = Buffer.alloc(Math.min(65557, size)); fs.readSync(fd, tail, 0, tail.length, size - tail.length);
    fs.closeSync(fd);
    return head.toString('latin1', 0, 2) === 'PK' && tail.indexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])) >= 0;
  } catch { return false; }
}
(async () => {
  const browser = await chromium.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message)));
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => document.querySelectorAll('#rankList .rank-item').length > 0, null, { timeout: 90000 }).catch(() => {});

  const first = await page.evaluate(() => ({
    rows: document.querySelectorAll('#rankList .rank-item').length,
    loadMore: !!document.getElementById('loadMore'),
    hasTabNew: !!document.getElementById('tabNew'),
    hasSideNew: !!document.getElementById('sideNew'),
    firstSide: document.querySelector('.sidebar').firstElementChild.id,
    tokenBtn: (document.getElementById('tokenBtn') || {}).textContent || '',
    dlMini: document.querySelectorAll('#rankList .dl-mini').length,
  }));
  check('默认只渲染100条', first.rows === 100, 'rows=' + first.rows);
  check('有加载更多按钮', first.loadMore);
  check('侧栏重复的新上架入口已去掉', !first.hasSideNew && first.hasTabNew);
  check('实时热度置顶', first.firstSide === 'realtimeEntry', first.firstSide);
  check('设置按钮改名', /设置/.test(first.tokenBtn) && !/接口/.test(first.tokenBtn), first.tokenBtn);
  check('列表下载按钮存在', first.dlMini > 0, 'count=' + first.dlMini);

  await page.click('#loadMore');
  await page.waitForTimeout(400);
  const rows2 = await page.evaluate(() => document.querySelectorAll('#rankList .rank-item').length);
  check('加载更多后200条', rows2 === 200, 'rows=' + rows2);

  // 新上架排序：默认时间倒序，切星标后 stars 倒序
  await page.click('#tabNew');
  await page.waitForTimeout(600);
  const ns = await page.evaluate(() => {
    const box = document.getElementById('newSortBox');
    return {
      hidden: box ? box.hidden : true,
      active: box && box.querySelector('.ns-btn.active') ? box.querySelector('.ns-btn.active').dataset.newSort : '',
      desc: document.getElementById('boardDesc').textContent,
      rows: curViewList.slice(0, 20).map((x) => ({ c: String(x.created || ''), s: Number(x.stars) || 0 })),
    };
  });
  const timeSorted = ns.rows.every((x, i) => i === 0 || ns.rows[i - 1].c >= x.c);
  check('新上架排序控件显示', !ns.hidden && ns.active === 'time', 'active=' + ns.active);
  check('新上架默认按时间倒序', timeSorted, ns.rows[0].c + ' -> ' + ns.rows[1].c);
  await page.click('#newSortBox .ns-btn[data-new-sort="stars"]');
  await page.waitForTimeout(500);
  const ns2 = await page.evaluate(() => ({
    active: (document.querySelector('#newSortBox .ns-btn.active') || {}).dataset.newSort || '',
    desc: document.getElementById('boardDesc').textContent,
    rows: curViewList.slice(0, 20).map((x) => Number(x.stars) || 0),
  }));
  const starSorted = ns2.rows.every((x, i) => i === 0 || ns2.rows[i - 1] >= x);
  check('新上架按星标排序', ns2.active === 'stars' && starSorted && /星标/.test(ns2.desc), 'active=' + ns2.active);
  await page.click('.tab[data-board="stars"]');
  await page.waitForTimeout(400);

  await page.click('#tokenBtn');
  await page.waitForTimeout(1000);
  const st = await page.evaluate(() => ({
    hidden: document.getElementById('tokenModal').hidden,
    hasPath: !!document.getElementById('downloadPathInput'),
    title: (document.querySelector('#tokenModal h2') || {}).textContent || '',
    val: (document.getElementById('downloadPathInput') || {}).value || '',
  }));
  check('设置弹层打开', !st.hidden);
  check('设置含下载保存路径', st.hasPath);
  check('设置标题为设置', /设置/.test(st.title), st.title);
  await page.evaluate(() => { document.getElementById('tokenModal').hidden = true; });

  await page.fill('#searchInput', '孔爱');
  await page.waitForTimeout(700);
  const sr = await page.evaluate(() => ({
    text: (document.querySelector('#rankList .rank-item') || {}).innerText || '',
    rows: document.querySelectorAll('#rankList .rank-item').length,
  }));
  check('搜索孔爱命中本软件', /孔爱-AI观测站/.test(sr.text), sr.text.slice(0, 60).replace(/\n/g, ' '));
  await page.fill('#searchInput', '');
  await page.waitForTimeout(500);

  const timing = await page.evaluate(async () => {
    const t0 = performance.now();
    document.querySelector('.cat-item[data-cat="ai"]').click();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return {
      ms: Math.round(performance.now() - t0),
      title: document.getElementById('boardTitle').textContent,
      rows: document.querySelectorAll('#rankList .rank-item').length,
    };
  });
  check('切分类响应<500ms', timing.ms < 500, timing.ms + 'ms');
  check('切分类只渲染100条', timing.rows <= 100, 'rows=' + timing.rows);

  // 下载：启动 -> 暂停 -> 继续 -> 完成校验 -> 再启动 -> 删除
  const dl = await page.evaluate(async () => {
    const post = async (u, b) => (await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) })).json();
    const r = await post('/api/dl/start', { fullName: 'sindresorhus/slugify' });
    if (!r.ok) return { err: r.error || 'start failed' };
    const id = r.id;
    await new Promise((res) => setTimeout(res, 1200));
    await post('/api/dl/pause', { id });
    await new Promise((res) => setTimeout(res, 900));
    const s1 = await (await fetch('/api/dl/status?id=' + id)).json();
    await post('/api/dl/resume', { id });
    let s2 = null;
    for (let i = 0; i < 150; i++) {
      await new Promise((res) => setTimeout(res, 1000));
      s2 = await (await fetch('/api/dl/status?id=' + id)).json();
      if (s2.status === 'done' || s2.status === 'error') break;
    }
    return { id, pausedStatus: s1.status, final: s2.status, pct: s2.pct, outPath: s2.outPath, err: s2.error };
  });
  check('下载启动成功', !!dl.id, dl.err || '');
  check('下载暂停生效', dl.pausedStatus === 'paused', 'status=' + dl.pausedStatus);
  check('下载继续并完成', dl.final === 'done', 'status=' + dl.final + ' pct=' + dl.pct + ' err=' + (dl.err || ''));
  check('下载 zip 完整', !!(dl.outPath && fs.existsSync(dl.outPath) && zipOk(dl.outPath)), dl.outPath || '');

  // 删除测试：重新下一个小项目，暂停后删除，文件应被清理
  const del = await page.evaluate(async () => {
    const post = async (u, b) => (await fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) })).json();
    const r = await post('/api/dl/start', { fullName: 'sindresorhus/slugify' });
    if (!r.ok) return { err: r.error || 'start failed' };
    await new Promise((res) => setTimeout(res, 800));
    await post('/api/dl/pause', { id: r.id });
    await new Promise((res) => setTimeout(res, 400));
    const d = await post('/api/dl/delete', { id: r.id });
    const st = await (await fetch('/api/dl/status?id=' + r.id)).json();
    return { ok: d.ok, status: st.status || '', outPath: r.outPath };
  });
  check('下载任务可删除', del.ok === true, 'status=' + (del.status || ''));
  check('删除后文件已清理', !(del.outPath && fs.existsSync(del.outPath)), del.outPath || '');
  check('无页面错误', errors.length === 0, errors.join(' | '));

  console.log('RESULT pass=' + pass + ' fail=' + fail);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(2); });
