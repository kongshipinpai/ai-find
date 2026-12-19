'use strict';
/* 回归：上游返回截断 gzip 时，get() 必须安全返回错误，不得抛未捕获异常 */
const http = require('http');
const zlib = require('zlib');
const github = require('../lib/github');

const srv = http.createServer((req, res) => {
  const gz = zlib.gzipSync(Buffer.from('{"ok":true,"data":"' + 'x'.repeat(2000) + '"}'));
  res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' });
  res.end(gz.slice(0, gz.length - 8));
});
srv.listen(0, '127.0.0.1', async () => {
  const port = srv.address().port;
  const r = await github._get('http://127.0.0.1:' + port + '/');
  console.log('RESULT', JSON.stringify({ status: r.status, error: r.error, bodyLen: (r.body || '').length }));
  const ok = r.status === 0 && /unexpected end of file|aborted|error/i.test(String(r.error || ''));
  console.log(ok ? 'TRUNCATED_GZIP_SAFE' : 'TRUNCATED_GZIP_FAIL');
  srv.close();
  process.exit(ok ? 0 : 1);
});
process.on('uncaughtException', (e) => { console.log('UNCAUGHT', e.message); process.exit(2); });
