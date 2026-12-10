"""นำไฟล์เสียงที่ผ่านการตรวจ (verify.json = VERIFIED) ขึ้นระบบ: repo → manifest → Strapi
- ลบไฟล์เสียงชุดเก่าของกฎหมายที่ระบุ (รวมไฟล์เสียงโคลนเดิมของ K02/K03) ออกจาก repo ก่อน แล้วคัดลอกชุดใหม่เข้าแทน
- commit/push เป็นชุด ๆ (ชุดละไม่เกิน BATCH ไฟล์) ลองใหม่อัตโนมัติเมื่อเน็ตสะดุด
- manifest.full = กฎหมายที่ทุกมาตราผ่านการตรวจครบ (หน้าเว็บจะไม่เรียกบริการสร้างเสียงสำหรับกฎหมายเหล่านี้)
- Strapi: ลบรายการ voice-file เก่าที่ไม่อยู่ในชุดใหม่ แล้วบันทึก/อัปเดตรายการใหม่ทุกมาตรา
ใช้งาน: OUT=<audio_dir> LINES=lines.json python publish_audio.py <repo_dir> [K04,K03] [--remove K02]
ไม่มี Token ในไฟล์นี้ (ระบบเครือข่ายใส่ให้เอง หรืออ่านจากตัวแปร STRAPI_TOKEN)"""
import json, os, re, sys, glob, time, shutil, subprocess, urllib.request, urllib.error

REPO = sys.argv[1]
LAWS = (sys.argv[2] if len(sys.argv) > 2 and not sys.argv[2].startswith('--') else 'K04,K03').split(',')
REMOVE = sys.argv[sys.argv.index('--remove') + 1].split(',') if '--remove' in sys.argv else []
AUD = os.environ['OUT']; L = json.load(open(os.environ.get('LINES', 'lines.json')))
ST = json.load(open(os.path.join(AUD, 'verify.json')))
DST = os.path.join(REPO, 'thai-law-library', 'audio')
BRANCH = os.environ.get('BRANCH', 'claude/legal-ai-website-system-4h1org'); BATCH = int(os.environ.get('BATCH', '150'))
STRAPI = os.environ.get('STRAPI_URL', 'https://jfcpa-production.up.railway.app').rstrip('/'); TOKEN = os.environ.get('STRAPI_TOKEN', '')
CDN = 'https://cdn.jsdelivr.net/gh/buycanthrphriphrm186-sketch/JFCPA@%s/thai-law-library/audio/%s.mp3'
TR = '\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_014RMxicscZrLtb7qmB89Twn'

def log(*a): print(time.strftime('%H:%M:%S'), *a, flush=True)
def fname(no): return re.sub(r'[^0-9A-Za-z๐-๙ก-ฮ]+', '-', str(no)).strip('-')
def git(*a, check=True): return subprocess.run(['git', '-C', REPO] + list(a), check=check, capture_output=True, text=True).stdout.strip()
def staged(): return subprocess.run(['git', '-C', REPO, 'diff', '--cached', '--quiet']).returncode != 0
def push():
    for i in range(5):
        p = subprocess.run(['git', '-C', REPO, 'push', '-q', '-u', 'origin', BRANCH], capture_output=True, text=True)
        if p.returncode == 0: return
        log('push retry', i + 1, p.stderr[-300:]); time.sleep(2 ** (i + 2))
    raise SystemExit('push failed')


man=json.load(open(os.path.join(DST,'manifest.json')));sha=man['sha'];full=man['full']
files={law:man['laws'][law]['th'] for law in LAWS}
# ---------- 3) Strapi ----------
def http(method, path, body=None):
    for i in range(6):
        try:
            req = urllib.request.Request(STRAPI + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                         headers={'Content-Type': 'application/json', **({'Authorization': 'Bearer ' + TOKEN} if TOKEN else {})})
            with urllib.request.urlopen(req, timeout=40) as r:
                t = r.read(); return json.loads(t) if t else {}
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504):
                ra = e.headers.get('Retry-After'); time.sleep(float(ra) if ra and ra.isdigit() else 2 ** (i + 1)); continue
            raise RuntimeError('%s %s → %s %s' % (method, path, e.code, e.read()[:200]))
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            time.sleep(2 ** (i + 1))
    raise RuntimeError('network: %s %s' % (method, path))
if os.environ.get('STRAPI', '1') == '1':
    have, page = {}, 1
    while True:
        j = http('GET', '/api/voice-files?fields[0]=key&fields[1]=url&pagination[page]=%d&pagination[pageSize]=100' % page)
        for d in j['data']: have[d['key']] = d
        if page >= j['meta']['pagination']['pageCount']: break
        page += 1
    want = {'%s/th/%s' % (law, f) for law in LAWS for f in files[law]}
    dele = [k for k in have if k.split('/')[0] in set(LAWS) | set(REMOVE) and k not in want]
    for k in dele: http('DELETE', '/api/voice-files/' + have[k]['documentId']); time.sleep(0.2)
    up = fail = 0
    for law in LAWS:
        for f in files[law]:
            key = '%s/th/%s' % (law, f); meta = json.load(open(os.path.join(DST, key + '.mp3.json'), encoding='utf-8'))
            url = CDN % (sha, key); cur = have.get(key)
            if cur and cur.get('url') == url: continue
            data = dict(key=key, lawId=law, no=meta['no'], lang='th', url=url, duration=meta['dur'], verified=True, marks=meta['marks'], lines=meta['lines'])
            try:
                if cur: http('PUT', '/api/voice-files/' + cur['documentId'], {'data': data})
                else: http('POST', '/api/voice-files', {'data': data})
                up += 1
            except Exception as e: fail += 1; log('STRAPI FAIL', key, str(e)[:200])
            time.sleep(0.25)
    total = http('GET', '/api/voice-files?pagination[pageSize]=1')['meta']['pagination']['total']
    log('STRAPI deleted', len(dele), 'upserted', up, 'failed', fail, 'total records', total)
