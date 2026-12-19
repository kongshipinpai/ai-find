'use strict';
/* Webhook 实证：起本地接收器 -> 配置 -> 调 sendOnboardAlert -> 验证收到 POST */
const http = require('http');
const webhook = require('../lib/webhook');
const fs = require('fs');
const path = require('path');
const CFG = path.join(__dirname, '..', 'data', 'webhooks.json');

(async () => {
  const got = [];
  const srv = http.createServer((req, res) => {
    let b = '';
    req.on('data', (c) => b += c);
    req.on('end', () => {
      got.push({ method: req.method, body: b });
      res.writeHead(200); res.end('ok');
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const url = 'http://127.0.0.1:' + port + '/hook';

  // 备份原配置
  let backup = null;
  try { backup = fs.readFileSync(CFG, 'utf8'); } catch {}

  webhook.saveWebhooks({ slack: url, feishu: '', dingtalk: '' });
  const result = await webhook.sendOnboardAlert(
    [{ fullName: 'test/repo', cnName: '测试项目' }],
    '孔爱-AI观测站：验证推送'
  );

  // 还原配置
  if (backup) fs.writeFileSync(CFG, backup, 'utf8');
  else { try { fs.unlinkSync(CFG); } catch {} }
  srv.close();

  const ok = result.sent === 1 && got.length === 1 && got[0].body.indexOf('test/repo') >= 0;
  console.log('WEBHOOK_RESULT', JSON.stringify(result));
  console.log('RECEIVED', JSON.stringify(got));
  console.log(ok ? 'WEBHOOK_VERIFY_OK' : 'WEBHOOK_VERIFY_FAIL');
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.error('WEBHOOK_ERR', e.message); process.exit(1); });
