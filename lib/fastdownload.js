'use strict';
/**
 * 孔爱-AI观测站 · 内置超快下载器内核（孔爱独立研发）
 *  - 多镜像实测选源
 *  - 多线程分片 + 断点续传
 *  - 暂停 / 继续 / 删除任务
 *  - 完整性校验（大小 + zip 结构）
 * 只监听本机、下载到用户目录，零外部依赖。
 */
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) KongAI-Observatory/1.0';
const GH_PRESETS = [
  'https://ghproxy.icu/',
  'https://v6.gh-proxy.org/',
  'https://gh-proxy.com/',
  'https://ghproxy.net/',
  'https://v4.gh-proxy.org/',
  'https://gh-proxy.org/',
  'https://cdn.gh-proxy.org/',
];
const LADDER = [512, 384, 256, 192, 128, 96, 64, 32, 16, 8];
const PROBE_BYTES = 32 * 1024;
const PROBE_TIMEOUT_MS = 5000;
const MAX_WORKERS = 16;
const SEG = 256 * 1024;

function applyPrefix(rawUrl, prefix) {
  if (!prefix || !/^https:\/\/github\.com\//i.test(rawUrl)) return rawUrl;
  return prefix + rawUrl;
}
function chooseLib(url) { return url.startsWith('https:') ? https : http; }

/** 单次 Range 拉取。返回 {bytes, code, total}；code=-1 暂停，-2 取消。 */
function pullRange(url, start, len, timeoutMs, onData, capBytes, job) {
  return new Promise((resolve) => {
    const headers = { 'User-Agent': UA, 'Accept': '*/*' };
    if (start != null) headers.Range = 'bytes=' + start + '-' + (start + len - 1);
    let done = false;
    const finish = (r) => { if (!done) { done = true; resolve(r); } };
    const req = chooseLib(url).get(url, { headers, timeout: timeoutMs || 20000 }, (res) => {
      const code = res.statusCode || 0;
      const cr = res.headers['content-range'] || '';
      const total = cr && /\/(\d+)/.test(cr) ? Number(RegExp.$1)
        : Number(res.headers['content-length']) || 0;
      if (code >= 300 && code < 400 && res.headers.location) {
        res.resume();
        const loc = new URL(res.headers.location, url).toString();
        return pullRange(loc, start, len, timeoutMs, onData, capBytes, job).then(finish);
      }
      let got = 0;
      let stopped = false;
      const stop = (r) => {
        if (stopped) return;
        stopped = true;
        try { res.destroy(); } catch {}
        finish(r);
      };
      res.on('data', (c) => {
        if (job && job.canceled) return stop({ bytes: got, code: -2, total });
        if (job && job.paused) return stop({ bytes: got, code: -1, total });
        // 服务端忽略 Range 返回 200 时，只取本次请求需要的字节，绝不把整文件塞进分片
        if (start != null && code === 200 && got + c.length > len) {
          const remain = len - got;
          if (remain > 0) {
            const cut = c.slice(0, remain);
            got += cut.length;
            if (onData) onData(cut, got);
          }
          return stop({ bytes: got, code: 200, total });
        }
        got += c.length;
        if (onData) onData(c, got);
        if (capBytes && got >= capBytes) return stop({ bytes: got, code, total });
        if (start != null && len != null && got >= len) return stop({ bytes: got, code, total });
      });
      res.on('end', () => finish({ bytes: got, code, total }));
      res.on('error', () => finish({ bytes: got, code, total }));
    });
    if (job) job._reqs.add(req);
    const clean = () => { if (job) job._reqs.delete(req); };
    req.on('timeout', () => { req.destroy(new Error('timeout')); clean(); });
    req.on('error', () => { clean(); finish({ bytes: 0, code: 0, total: 0 }); });
    req.on('close', clean);
  });
}

/** 智能选源：并发探测所有镜像，按实测吞吐选最快；全失败返回空前缀（直连）。 */
async function fastest(rawUrl) {
  if (!/^https:\/\/github\.com\//i.test(rawUrl)) return '';
  const probes = GH_PRESETS.map((p) => new Promise((resolve) => {
    const target = applyPrefix(rawUrl, p);
    const t0 = Date.now();
    let got = 0;
    pullRange(target, 0, PROBE_BYTES, PROBE_TIMEOUT_MS, (c, g) => { got = g; }, PROBE_BYTES)
      .then((r) => {
        const ms = Math.max(1, Date.now() - t0);
        const ok = (r.code === 206 || r.code === 200) && got > 0;
        resolve({ p, bps: ok ? got / ms : 0 });
      })
      .catch(() => resolve({ p, bps: 0 }));
  }));
  const rs = await Promise.all(probes);
  rs.sort((a, b) => b.bps - a.bps);
  return rs[0] && rs[0].bps > 0 ? rs[0].p : '';
}

/** 探测总大小与是否支持 Range。 */
function probeMeta(url) {
  return new Promise((resolve) => {
    const req = chooseLib(url).get(url, { headers: { 'User-Agent': UA, Range: 'bytes=0-0' }, timeout: 15000 }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return probeMeta(new URL(res.headers.location, url).toString()).then(resolve);
      }
      const cr = res.headers['content-range'] || '';
      const total = cr && /\/(\d+)/.test(cr) ? Number(RegExp.$1) : Number(res.headers['content-length']) || 0;
      const range = res.statusCode === 206 && !!cr;
      res.resume();
      resolve({ total, range, code: res.statusCode });
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', () => resolve({ total: 0, range: false, code: 0 }));
  });
}

/** 暂停等待：每 200ms 检查一次，取消则抛错。 */
async function waitIfPaused(job) {
  while (job.paused && !job.canceled) await new Promise((r) => setTimeout(r, 200));
  if (job.canceled) throw new Error('已取消');
}

/** 流式下载（不支持 Range 时）：可暂停，恢复时用 Range 续传；服务端不支持 Range 则从头重下。 */
function streamDownload(job, url, outPath, onProgress, startOffset) {
  return new Promise((resolve, reject) => {
    const tmp = outPath + '.part';
    const offset = Number(startOffset) || 0;
    let got = offset, total = 0, lastReport = 0;
    const ws = fs.createWriteStream(tmp, { flags: offset > 0 ? 'a' : 'w' });
    const donePaused = (req) => {
      try { req.destroy(); } catch {}
      try { ws.end(() => resolve({ ok: false, paused: true, offset: got })); }
      catch { resolve({ ok: false, paused: true, offset: got }); }
    };
    const pump = (u) => {
      const headers = { 'User-Agent': UA };
      if (offset > 0) headers.Range = 'bytes=' + offset + '-';
      const req = chooseLib(u).get(u, { headers, timeout: 60000 }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          return pump(new URL(res.headers.location, u).toString());
        }
        if (res.statusCode !== 200 && res.statusCode !== 206) {
          res.resume();
          return reject(new Error('HTTP ' + res.statusCode));
        }
        if (offset > 0 && res.statusCode === 200) {
          // 服务端不支持 Range：通知外层从 0 重下
          try { ws.destroy(); } catch {}
          res.resume();
          return resolve({ ok: false, restart: true });
        }
        total = Number(res.headers['content-length']) || 0;
        if (res.statusCode === 206) {
          const m = /\/(\d+)/.exec(res.headers['content-range'] || '');
          if (m) total = Number(m[1]);
        }
        res.on('data', (c) => {
          if (job.canceled) { try { req.destroy(); } catch {} return; }
          if (job.paused) { donePaused(req); return; }
          got += c.length;
          const now = Date.now();
          if (now - lastReport > 200) { lastReport = now; onProgress(got, total, false); }
        });
        res.on('error', () => {});
        res.pipe(ws, { end: false });
        res.on('end', () => {
          if (job.paused || job.canceled) return;
          ws.end(() => {
            if (job.canceled) return resolve({ ok: false, canceled: true });
            if (total > 0 && got !== total) return reject(new Error('下载不完整：' + got + '/' + total));
            try { fs.renameSync(tmp, outPath); } catch (e) { return reject(e); }
            onProgress(got, got, true);
            resolve({ ok: true, total: got, path: outPath });
          });
        });
      });
      job._reqs.add(req);
      const clean = () => job._reqs.delete(req);
      req.on('timeout', () => { req.destroy(new Error('timeout')); clean(); });
      req.on('error', (e) => {
        clean();
        if (job.canceled) return resolve({ ok: false, canceled: true });
        if (job.paused) return resolve({ ok: false, paused: true, offset: got });
        reject(e);
      });
      req.on('close', clean);
    };
    ws.on('error', reject);
    pump(url);
  });
}

/** 分片并发下载（支持 Range 时）：断点续传 + 暂停/继续 + 每片大小严格校验。 */
async function chunkedDownload(job, url, outPath, total, onProgress) {
  const partsDir = outPath + '.kongai-parts';
  const metaFile = path.join(partsDir, 'meta.txt');
  const threads = MAX_WORKERS;
  const probe = await pullRange(url, 0, Math.min(SEG, 4096), PROBE_TIMEOUT_MS, null, null, job);
  if (probe.code === -1) return { ok: false, paused: true };
  if (probe.code !== 206) {
    const r = await streamDownload(job, url, outPath, onProgress, 0);
    if (r.ok) return r;
    if (r.paused) return r;
    throw new Error('镜像不支持分片，请重试');
  }
  const sig = 'threads=' + threads + ' total=' + total;
  try {
    if (fs.existsSync(partsDir) && (!fs.existsSync(metaFile) || fs.readFileSync(metaFile, 'utf8').trim() !== sig)) {
      fs.rmSync(partsDir, { recursive: true, force: true });
    }
  } catch {}
  fs.mkdirSync(partsDir, { recursive: true });
  try { fs.writeFileSync(metaFile, sig); } catch {}

  const chunk = Math.ceil(total / threads);
  const partPath = (i) => path.join(partsDir, 'part' + String(i).padStart(3, '0') + '.bin');
  let lastReport = 0;
  const calcDone = () => {
    let s = 0;
    for (let j = 0; j < threads; j++) { try { s += fs.statSync(partPath(j)).size; } catch {} }
    return s;
  };
  const report = (fin) => {
    const now = Date.now();
    if (fin || now - lastReport > 200) {
      lastReport = now;
      onProgress(Math.min(total, calcDone()), total, fin);
    }
  };
  const tasks = [];
  for (let i = 0; i < threads; i++) {
    tasks.push((async () => {
      const start = i * chunk;
      const end = Math.min(total - 1, (i + 1) * chunk - 1);
      const want = end - start + 1;
      const part = partPath(i);
      let have = fs.existsSync(part) ? fs.statSync(part).size : 0;
      if (have > want) { try { fs.unlinkSync(part); } catch {} have = 0; }
      while (have < want) {
        await waitIfPaused(job);
        if (job.canceled) throw new Error('已取消');
        const r = await pullRange(url, start + have, want - have, 30000, (c) => {
          try { fs.appendFileSync(part, c); } catch {}
        }, null, job);
        if (r.code === -1) {
          job.status = 'paused';
          await waitIfPaused(job);
          if (job.status === 'paused') job.status = 'downloading';
          continue;
        }
        if (r.code === -2) throw new Error('已取消');
        try { have = fs.statSync(part).size; } catch {}
        report(false);
        if (r.code !== 206 && r.code !== 200) await new Promise((r2) => setTimeout(r2, 500 * Math.min(4, 1 + Math.floor(Math.random() * 3))));
      }
      if (have !== want) throw new Error('分片 ' + i + ' 不完整：' + have + '/' + want);
    })());
  }
  await Promise.all(tasks);
  if (job.canceled) throw new Error('已取消');
  if (job.paused) return { ok: false, paused: true };

  const ws = fs.createWriteStream(outPath);
  for (let i = 0; i < threads; i++) {
    const part = partPath(i);
    if (!fs.existsSync(part)) throw new Error('分片缺失 part' + i);
    const sz = fs.statSync(part).size;
    const want = Math.min(total - 1, (i + 1) * chunk - 1) - i * chunk + 1;
    if (sz !== want) throw new Error('分片大小不符 part' + i + '：' + sz + '/' + want);
    await new Promise((resolve, reject) => {
      const rs = fs.createReadStream(part);
      rs.on('error', reject);
      rs.on('end', resolve);
      rs.pipe(ws, { end: false });
    });
  }
  await new Promise((resolve) => ws.end(resolve));
  try { fs.rmSync(partsDir, { recursive: true, force: true }); } catch {}
  report(true);
  return { ok: true, total, path: outPath };
}

/** zip 完整性校验：PK 头 + EOCD 尾。 */
function validateZip(outPath) {
  try {
    const fd = fs.openSync(outPath, 'r');
    const size = fs.fstatSync(fd).size;
    const head = Buffer.alloc(4);
    fs.readSync(fd, head, 0, 4, 0);
    const tailLen = Math.min(65557, size);
    const tail = Buffer.alloc(tailLen);
    fs.readSync(fd, tail, 0, tailLen, size - tailLen);
    fs.closeSync(fd);
    if (head.toString('latin1', 0, 2) !== 'PK') return { ok: false, error: '不是有效 zip（缺少 PK 头）' };
    if (tail.indexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])) < 0) return { ok: false, error: 'zip 尾部不完整（缺少 EOCD）' };
    return { ok: true, size };
  } catch (e) {
    return { ok: false, error: String(e && e.message || e) };
  }
}

/* ---------------- 任务表 ---------------- */
const jobs = new Map();
let jobSeq = 0;

async function runJob(job) {
  try {
    await waitIfPaused(job);
    if (job.canceled) return;
    const prefix = await fastest(job.url);
    await waitIfPaused(job);
    if (job.canceled) return;
    job.mirror = prefix || 'direct';
    const url = applyPrefix(job.url, prefix);
    const meta = await probeMeta(url);
    job.total = meta.total || 0;
    job.status = 'downloading';
    const onProgress = (done, total, fin) => {
      const now = Date.now();
      if (job._lastAt && now > job._lastAt) {
        const d = Math.max(0, done - (job._lastBytes || 0));
        job._speed = Math.round(d * 1000 / (now - job._lastAt));
      }
      job._lastAt = now; job._lastBytes = done;
      job.downloaded = done;
      if (total) job.total = total;
      job.pct = job.total ? Math.min(100, Math.round(done * 100 / job.total)) : 0;
      if (fin) { job.status = 'done'; job._speed = 0; }
    };
    if (meta.range && meta.total > 0) {
      let r = await chunkedDownload(job, url, job.outPath, meta.total, onProgress);
      while (r && r.paused) {
        job.status = 'paused';
        await waitIfPaused(job);
        job.status = 'downloading';
        r = await chunkedDownload(job, url, job.outPath, meta.total, onProgress);
      }
    } else {
      let offset = 0;
      for (;;) {
        await waitIfPaused(job);
        if (job.canceled) return;
        const r = await streamDownload(job, url, job.outPath, onProgress, offset);
        if (r.ok) break;
        if (r.canceled) return;
        if (r.paused) {
          job.status = 'paused';
          await waitIfPaused(job);
          job.status = 'downloading';
          offset = r.offset || 0;
          continue;
        }
        if (r.restart) {
          offset = 0;
          try { fs.unlinkSync(job.outPath + '.part'); } catch {}
          continue;
        }
        throw new Error('下载失败');
      }
    }
    if (job.canceled) return;
    // 完整性校验：zip 必须结构完整
    if (/\.zip$/i.test(job.outPath)) {
      const v = validateZip(job.outPath);
      if (!v.ok) {
        try { fs.unlinkSync(job.outPath); } catch {}
        throw new Error('文件不完整：' + v.error);
      }
    }
    job.status = 'done';
    job.pct = 100;
    job.finishedAt = Date.now();
  } catch (e) {
    if (job.canceled) return;
    job.status = 'error';
    job.error = String(e && e.message || e);
    job.finishedAt = Date.now();
  }
}

function startJob(rawUrl, outPath, label) {
  const id = 'job' + (++jobSeq);
  const job = {
    id, url: rawUrl, outPath, label: label || '',
    status: 'probing', pct: 0, downloaded: 0, total: 0,
    mirror: '', error: '', startedAt: Date.now(), finishedAt: 0,
    paused: false, canceled: false, _reqs: new Set(),
  };
  jobs.set(id, job);
  runJob(job);
  return job;
}

function pauseJob(id) {
  const job = jobs.get(id);
  if (!job) return null;
  if (['done', 'error', 'deleted'].indexOf(job.status) >= 0) return job;
  job.paused = true;
  job.status = 'paused';
  for (const r of job._reqs) { try { r.destroy(); } catch {} }
  return job;
}

function resumeJob(id) {
  const job = jobs.get(id);
  if (!job) return null;
  if (['done', 'error', 'deleted'].indexOf(job.status) >= 0) return job;
  job.paused = false;
  job._lastAt = 0; job._lastBytes = 0; // 恢复后重新计速，避免把暂停时长算进速度
  if (job.status === 'paused') job.status = 'downloading';
  return job;
}

function deleteJob(id) {
  const job = jobs.get(id);
  if (!job) return { ok: false, error: '任务不存在' };
  job.canceled = true;
  job.paused = false;
  for (const r of job._reqs) { try { r.destroy(); } catch {} }
  try { if (fs.existsSync(job.outPath)) fs.unlinkSync(job.outPath); } catch {}
  try { if (fs.existsSync(job.outPath + '.part')) fs.unlinkSync(job.outPath + '.part'); } catch {}
  try { fs.rmSync(job.outPath + '.kongai-parts', { recursive: true, force: true }); } catch {}
  jobs.delete(id);
  return { ok: true };
}

function getJob(id) { return jobs.get(id) || null; }
function listJobs() { return Array.from(jobs.values()); }

/** 构造 GitHub 源码 zip 直链（HEAD 指向默认分支）。 */
function sourceZipUrl(fullName, branch) {
  const b = branch && /^[A-Za-z0-9._\-\/]+$/.test(branch) ? branch : 'HEAD';
  return 'https://github.com/' + fullName + '/archive/' + encodeURIComponent(b) + '.zip';
}

module.exports = {
  startJob, getJob, listJobs, pauseJob, resumeJob, deleteJob,
  sourceZipUrl, fastest, validateZip, LADDER, MAX_WORKERS,
};
