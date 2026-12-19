# -*- coding: utf-8 -*-
"""清理 Gitee Release 里遗留的临时 _note.txt 附件。"""
import json
import re
import urllib.error
import urllib.request

SRC = r'D:/DesktopLink/孔爱/投屏超级助手/build/deploy_gitee.py'
t = re.search(r'TOKEN\s*=\s*"([^"]+)"', open(SRC, encoding='utf-8').read()).group(1)


def api(path, method='GET', data=None):
    u = 'https://gitee.com/api/v5' + path + (('&' if '?' in path else '?') + 'access_token=' + t)
    r = urllib.request.Request(u, data=data, method=method, headers={'User-Agent': 'KongAi/1.0'})
    try:
        resp = urllib.request.urlopen(r, timeout=60)
        b = resp.read()
        return json.loads(b) if b.strip() else None
    except urllib.error.HTTPError as e:
        print('ERR', e.code, e.read().decode('utf-8', 'replace')[:200])
        return None


rels = api('/repos/kongshipinpai/kongai-trending/releases?per_page=50')
grel = next(r for r in rels if r.get('tag_name') == 'v1.0.0')
rid = grel['id']
for a in (grel.get('assets') or []):
    if a.get('name') != '_note.txt':
        continue
    aid = a.get('id')
    if aid:
        print('DEL_DIRECT', api('/repos/kongshipinpai/kongai-trending/releases/%s/attach_files/%s' % (rid, aid), 'DELETE'))
        continue
    class NR(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            return None
    op = urllib.request.build_opener(NR)
    req = urllib.request.Request(a.get('browser_download_url', ''), method='HEAD')
    req.add_header('User-Agent', 'KongAi/1.0')
    try:
        r = op.open(req, timeout=30)
        loc = r.headers.get('Location', '')
    except urllib.error.HTTPError as e:
        loc = e.headers.get('Location', '') or ''
    mm = re.search(r'/attach_files/(\d+)/download', loc)
    if mm:
        print('DEL_VIA_REDIRECT', api('/repos/kongshipinpai/kongai-trending/releases/%s/attach_files/%s' % (rid, mm.group(1)), 'DELETE'))
    else:
        print('NO_ID_FOUND', a.get('name'), loc[:120])
