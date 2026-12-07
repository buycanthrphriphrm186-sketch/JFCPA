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

# ---------- 1) ตรวจว่าครบ ----------
full, files = [], {}
for law in LAWS:
    secs = L[law]['secs']; ok = [s for s in secs if ST.get(law + ':' + s['no'], {}).get('status') == 'VERIFIED']
    log(law, 'verified', len(ok), '/', len(secs))
    if len(ok) == len(secs): full.append(law)
    files[law] = [fname(s['no']) for s in ok]

# ---------- 2) repo ----------
for law in set(LAWS) | set(REMOVE):
    d = os.path.join(DST, law)
    if os.path.isdir(d): git('rm', '-r', '-q', '--cached', 'thai-law-library/audio/' + law, check=False); shutil.rmtree(d)
if staged(): git('commit', '-q', '-m', 'audio: remove previous section audio (owner-voice clone files and old sets)' + TR); push()
todo = [(law, f) for law in LAWS for f in files[law]]
for b in range(0, len(todo), BATCH):
    for law, f in todo[b:b + BATCH]:
        os.makedirs(os.path.join(DST, law, 'th'), exist_ok=True)
        for ext in ('.mp3', '.mp3.json'): shutil.copy(os.path.join(AUD, law, 'th', f + ext), os.path.join(DST, law, 'th', f + ext))
    git('add', 'thai-law-library/audio')
    git('reset', '-q', 'thai-law-library/audio/manifest.json', check=False)
    if staged(): git('commit', '-q', '-m', 'audio: Kokoro-Thai section audio %d-%d of %d (verified files)' % (b + 1, min(b + BATCH, len(todo)), len(todo)) + TR); push()
    log('pushed', min(b + BATCH, len(todo)), '/', len(todo))
sha = git('rev-parse', 'HEAD')
man = dict(sha=sha, updated=time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), full=full,
           engine='Kokoro-Thai (awslabs/FastThaiG2P v0.3.0, Apache-2.0) · no voice cloning', voice='thai_som · speed 0.7 · Thai only',
           laws={law: {'th': sorted(files[law])} for law in LAWS if files[law]},
           counts={law: {'th': len(files[law]), 'total': len(L[law]['secs'])} for law in LAWS})
json.dump(man, open(os.path.join(DST, 'manifest.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
git('add', 'thai-law-library/audio/manifest.json')
if staged(): git('commit', '-q', '-m', 'audio manifest: %s' % ', '.join('%s %d/%d' % (l, len(files[l]), len(L[l]['secs'])) for l in LAWS) + TR); push()
log('manifest', sha[:8], 'full', full)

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
