"""ตรวจคุณภาพไฟล์เสียง → นำขึ้นระบบจริง (เฉพาะไฟล์ที่ผ่าน)
1) ตรวจ: ขนาดไฟล์, ความยาว, จังหวะการอ่าน (ตัวอักษร/วินาที), ระดับเสียงรบกวนช่วงเงียบ, ความเหมือนเสียงต้นฉบับ (ECAPA),
   ถอดเสียงบรรทัดหัวด้วย Whisper แล้วเทียบกับข้อความ (จับอ่านผิด/อ่านรวบ)
   ไม่ผ่าน → ลบไฟล์ทิ้งเพื่อให้ gen.py สร้างมาตรานั้นใหม่โดยอัตโนมัติ (บันทึกสาเหตุใน verify.json)
2) คัดลอกไฟล์ที่ผ่านเข้า repo (thai-law-library/audio/<law>/th/) → commit → push → อัปเดต manifest.json (หน้าเว็บอ่านไฟล์นี้)
3) บันทึก/อัปเดตรายการ voice-file บนระบบหลังบ้าน JFCPA (Strapi) ผูกกับ lawId + เลขมาตรา · ลองใหม่อัตโนมัติเมื่อเน็ตสะดุด/ติด limit
ใช้งาน: STRAPI_URL=https://jfcpa-production.up.railway.app [STRAPI_TOKEN=…จากตัวแปรสภาพแวดล้อมเท่านั้น] python publish.py <audio_dir> <repo_dir>
"""
import json, os, re, sys, glob, time, shutil, subprocess, difflib, statistics, urllib.request, urllib.error, urllib.parse
import numpy as np, soundfile as sf

AUD, REPO = sys.argv[1], sys.argv[2]
DST = os.path.join(REPO, 'thai-law-library', 'audio')
BRANCH = os.environ.get('BRANCH', 'claude/legal-ai-website-system-4h1org')
STRAPI = os.environ.get('STRAPI_URL', 'https://jfcpa-production.up.railway.app').rstrip('/')
TOKEN = os.environ.get('STRAPI_TOKEN', '')
CDN = 'https://cdn.jsdelivr.net/gh/buycanthrphriphrm186-sketch/JFCPA@%s/thai-law-library/audio/%s.mp3'
STATE = os.path.join(AUD, 'verify.json')
state = json.load(open(STATE)) if os.path.exists(STATE) else {}

def log(*a): print(time.strftime('%H:%M:%S'), *a, flush=True)

def norm(t): return re.sub(r'[\s.,“”"]', '', t)

# ---------- 1) ตรวจคุณภาพ ----------
def verify():
    import torch, torchaudio
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import thai_read as TR
    from faster_whisper import WhisperModel
    from speechbrain.inference.speaker import EncoderClassifier
    W = WhisperModel(os.environ.get('ASRM', 'large-v3'), device='cpu', compute_type='int8', cpu_threads=int(os.environ.get('ATH', '1')))
    enc = EncoderClassifier.from_hparams(source='speechbrain/spkrec-ecapa-voxceleb', savedir=os.environ['ECAPA'], run_opts={'device': 'cpu'})
    def emb(w, sr):
        t = torchaudio.functional.resample(torch.from_numpy(w[:sr * 30]), sr, 16000); return enc.encode_batch(t.unsqueeze(0)).squeeze()
    rw, rsr = sf.read(os.environ['REF_WAV'], dtype='float32'); REF = emb(rw, rsr)
    n = 0
    for f in sorted(glob.glob(os.path.join(AUD, '*', 'th', '*.mp3'))):
        if not os.path.exists(f + '.json'): continue
        key = os.path.relpath(f, AUD)[:-4]
        size = os.path.getsize(f)
        if key in state and state[key].get('size') == size and 'ok' in state[key]: continue
        meta = json.load(open(f + '.json', encoding='utf-8'))
        w, sr = sf.read(f, dtype='float32'); dur = len(w) / sr
        why = []; r = {}
        cps = meta['chars'] / dur if dur else 0
        if size < 4096: why.append('size')
        if not (6.0 <= cps <= 12.5): why.append('pace %.1f c/s' % cps)     # เร็วเกิน = อ่านรวบ, ช้าเกิน = ค้าง/วนซ้ำ
        # ระดับเสียงรบกวนช่วงเงียบ (เฟรม 30ms ที่เบาที่สุด 10%)
        k = int(sr * 0.03); fr = w[:len(w) // k * k].reshape(-1, k)
        db = 20 * np.log10(np.sqrt((fr ** 2).mean(1)) + 1e-9); floor = float(np.percentile(db, 10))
        if floor > -55: why.append('noise floor %.0f dB' % floor)
        sim = torch.nn.functional.cosine_similarity(REF, emb(w, sr), dim=0).item()
        if sim < 0.70: why.append('speaker_sim %.2f' % sim)
        end = meta['marks'][1] if len(meta['marks']) > 1 else min(dur, 10)
        seg = torchaudio.functional.resample(torch.from_numpy(w[:int(sr * end)]), sr, 16000).numpy()
        txt = ''.join(x.text for x in W.transcribe(seg, language='th', beam_size=5)[0])
        txt2 = re.sub(r'\d+', lambda m: TR.num(m.group()), txt)
        hs = difflib.SequenceMatcher(None, norm(txt2), norm(meta['read'][0])).ratio()
        if hs < 0.75: why.append('header_asr %.2f' % hs)
        r.update(size=size, dur=round(dur, 2), cps=round(cps, 2), floor=round(floor, 1), spk=round(sim, 3), asr=txt.strip()[:120], hdr_sim=round(hs, 2))
        r['ok'] = not why; r['why'] = why
        if why:   # ลบทิ้ง → gen.py สร้างใหม่รอบถัดไป · เก็บสาเหตุไว้
            r['redo'] = state.get(key, {}).get('redo', 0) + 1
            for x in (f, f + '.json'): os.remove(x)
        state[key] = r; n += 1
        log('VERIFY', key, r)
        json.dump(state, open(STATE, 'w'), ensure_ascii=False, indent=0)
    return n

# ---------- 2) นำเข้า repo + manifest ----------
def git(*a, check=True): return subprocess.run(['git', '-C', REPO] + list(a), check=check, capture_output=True, text=True).stdout.strip()

def publish_repo():
    copied = 0
    for key, r in state.items():
        if not r.get('ok'): continue
        src = os.path.join(AUD, key + '.mp3'); dst = os.path.join(DST, key + '.mp3')
        if not os.path.exists(src): continue
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        for ext in ('.mp3', '.mp3.json'):
            if not os.path.exists(dst[:-4] + ext) or os.path.getsize(src[:-4] + ext) != os.path.getsize(dst[:-4] + ext):
                shutil.copy(src[:-4] + ext, dst[:-4] + ext); copied += 1
    tr = '\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_014RMxicscZrLtb7qmB89Twn'
    git('add', 'thai-law-library/audio'); git('reset', '-q', 'thai-law-library/audio/manifest.json', check=False)
    if subprocess.run(['git', '-C', REPO, 'diff', '--cached', '--quiet']).returncode:
        git('commit', '-q', '-m', 'v39 audio: Thai section audio (verified files only)' + tr)
    sha = git('rev-parse', 'HEAD')
    laws = {}
    for mp3 in glob.glob(os.path.join(DST, '*', 'th', '*.mp3')):
        rel = os.path.relpath(mp3, DST)[:-4]; law, lang, f = rel.split('/')
        if lang == 'th' and os.path.exists(mp3 + '.json'): laws.setdefault(law, {}).setdefault('th', []).append(f)
    man = dict(sha=sha, updated=time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
               engine='OmniVoice (k2-fsa/OmniVoice, Apache-2.0) · local voice clone of the owner-supplied reference recording',
               voice='single cloned voice · Thai only · speed 0.85 · num_step 16 · seed 1234 · denoised', laws=laws,
               counts={l: {'th': len(x['th'])} for l, x in laws.items()})
    json.dump(man, open(os.path.join(DST, 'manifest.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    git('add', 'thai-law-library/audio/manifest.json')
    if subprocess.run(['git', '-C', REPO, 'diff', '--cached', '--quiet']).returncode:
        git('commit', '-q', '-m', 'v39 audio manifest: point voice buttons at verified files' + tr)
    for i in range(4):
        p = subprocess.run(['git', '-C', REPO, 'push', '-q', '-u', 'origin', BRANCH], capture_output=True, text=True)
        if p.returncode == 0: break
        log('push retry', i + 1, p.stderr[-200:]); time.sleep(2 ** (i + 2))
    log('REPO copied', copied, 'sha', sha[:8], {l: c['th'] for l, c in man['counts'].items()})
    return sha, laws

# ---------- 3) ระบบหลังบ้าน Strapi ----------
def http(method, path, body=None):
    for i in range(6):
        try:
            req = urllib.request.Request(STRAPI + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                         headers={'Content-Type': 'application/json', **({'Authorization': 'Bearer ' + TOKEN} if TOKEN else {})})
            with urllib.request.urlopen(req, timeout=40) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504):
                ra = e.headers.get('Retry-After'); time.sleep(float(ra) if ra and ra.isdigit() else 2 ** (i + 1)); continue
            raise RuntimeError('%s %s → %s %s' % (method, path, e.code, e.read()[:200]))
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            time.sleep(2 ** (i + 1))
    raise RuntimeError('network: %s %s' % (method, path))

def publish_strapi(sha, laws):
    have = {}
    page = 1
    while True:
        j = http('GET', '/api/voice-files?fields[0]=key&fields[1]=url&pagination[page]=%d&pagination[pageSize]=100' % page)
        for d in j['data']: have[d['key']] = d
        if page >= j['meta']['pagination']['pageCount']: break
        page += 1
    up = 0; fail = 0
    for law, x in laws.items():
        for f in x['th']:
            key = '%s/th/%s' % (law, f)
            meta = json.load(open(os.path.join(DST, key + '.mp3.json'), encoding='utf-8'))
            url = CDN % (sha, key)
            cur = have.get(key)
            if cur and cur.get('url') == url: continue
            data = dict(key=key, lawId=law, no=meta['no'], lang='th', url=url, duration=meta['dur'], verified=True, marks=meta['marks'], lines=meta['lines'])
            try:
                if cur: http('PUT', '/api/voice-files/' + cur['documentId'], {'data': data})
                else: http('POST', '/api/voice-files', {'data': data})
                up += 1
            except Exception as e:
                fail += 1; log('STRAPI FAIL', key, str(e)[:200])
            time.sleep(0.4)
    total = http('GET', '/api/voice-files?pagination[pageSize]=1')['meta']['pagination']['total']
    log('STRAPI upserted', up, 'failed', fail, 'total records', total)

if __name__ == '__main__':
    if os.environ.get('VERIFY', '1') == '1': verify()
    if os.environ.get('VERIFY_ONLY') == '1': sys.exit(0)   # ตรวจอย่างเดียว ยังไม่นำขึ้นระบบ
    sha, laws = publish_repo()
    if os.environ.get('STRAPI', '1') == '1':
        try: publish_strapi(sha, laws)
        except Exception as e: log('STRAPI ERROR', str(e)[:300])
