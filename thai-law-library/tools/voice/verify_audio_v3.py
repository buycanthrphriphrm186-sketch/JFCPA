"""ตรวจไฟล์เสียงรุ่น 3 ทีละมาตรา → kverify3[.WID].json
ขั้นตอนต่อมาตรา: ไฟล์มีจริง → เปิด/ถอดรหัสได้ครบความยาว → ข้อความในไฟล์ข้อมูลตรงกับแผนการอ่านจากตัวบทปัจจุบัน
→ ถอดเสียงทุก "การเรียกโมเดล" (หัวมาตรา, ป้าย+เนื้อความ, ท่อนเนื้อความ) เทียบข้อความที่ต้องอ่าน:
   ความครบ (recall)  = สัดส่วนตัวอักษรที่ต้องอ่านซึ่งได้ยินตามลำดับ      ≥ RTHR (ทุกการเรียก)
   ความไม่เกิน (precision) = สัดส่วนตัวอักษรที่ได้ยินซึ่งตรงกับข้อความ   ≥ PTHR (จับเสียงแปลกปลอม/พยางค์เกิน เช่น "ข้า มาตรา")
   อัตราการอ่าน 4–22 ตัวอักษรต่อวินาที
   ไม่ผ่านด้วย whisper-small → ถอดซ้ำ beam 5 → เทียบตามเสียงอ่าน (อักษรโรมัน) → ถอดด้วย large-v3-turbo เป็นด่านสุดท้าย
สถานะ: VERIFIED / MISSING / INVALID / CONTENT_MISMATCH
ใช้: [OUT=kaudio3] [NW=2 WID=0] python kverify3.py K01[,K02]"""
import json, os, re, sys, subprocess, difflib, time, itertools
import numpy as np
D = os.path.dirname(os.path.abspath(__file__))
AUD = os.environ.get('OUT', os.path.join(D, 'kaudio3'))
ST = os.path.join(D, 'kverify3%s.json' % (('.' + os.environ['WID']) if os.environ.get('WID') else ''))
RTHR = float(os.environ.get('RTHR', '0.70')); PTHR = float(os.environ.get('PTHR', '0.60'))
sys.path.insert(0, os.path.join(D, 'bn'))
from norm2 import num
src = open(os.environ.get('KGEN', os.path.join(D, 'kgen3.py')), encoding='utf-8').read()
src = src.split("if __name__ == '__main__':")[0].replace("tts = TTS(", "tts = None and TTS(").replace("for w, ipa in PRON.items(): tts._g2p._ipa[w] = ipa", "")
G = {'__file__': os.path.join(D, 'kgen3.py')}; exec(src, G)   # ใช้ plan()/fname() ตัวเดียวกับเครื่องสร้าง (ไม่โหลดโมเดลเสียง)
from faster_whisper import WhisperModel
W = WhisperModel(os.environ.get('ASRM', 'small'), device='cpu', compute_type='int8', cpu_threads=int(os.environ.get('ATH', '2')))
_WL = [None]
def big():
    if _WL[0] is None: _WL[0] = WhisperModel('mobiuslabsgmbh/faster-whisper-large-v3-turbo', device='cpu', compute_type='int8', cpu_threads=int(os.environ.get('ATH', '2')))
    return _WL[0]
st = json.load(open(ST)) if os.path.exists(ST) else {}
TD = str.maketrans('๐๑๒๓๔๕๖๗๘๙', '0123456789')
def norm(t):
    t = t.translate(TD)
    t = re.sub(r'(\d+)/(\d+)', lambda m: num(m.group(1)) + 'ทับ' + num(m.group(2)), t)
    t = re.sub(r'\d+', lambda m: num(m.group().replace(',', '')), re.sub(r'(?<=\d),(?=\d{3})', '', t))
    return re.sub(r'[^ก-๙]', '', t)
def match(h, w):
    return sum(x.size for x in difflib.SequenceMatcher(None, h, w, autojunk=False).get_matching_blocks())
def scores(heard, want):
    h, w = norm(heard), norm(want); m = match(h, w)
    return m / max(1, len(w)), m / max(1, len(h))
def rom(t):
    from pythainlp.transliterate import romanize
    from pythainlp.tokenize import word_tokenize
    return ''.join(romanize(x, engine='royin') for x in word_tokenize(norm(t), engine='newmm'))
def pscores(heard, want):
    a, b = rom(heard), rom(want); m = match(a, b)
    return m / max(1, len(b)), m / max(1, len(a))
_G2P = [None]
def ipa(t):
    """ถอดเป็นหน่วยเสียง (พจนานุกรมเดียวกับเครื่องสร้างเสียง) แล้วตัดวรรณยุกต์/ขอบพยางค์ เทียบ "เสียงที่ได้ยิน" กับ "เสียงที่ควรอ่าน"
    เช่น ASR สะกด มูลนิธิ ว่า "มูลละนิที" ซึ่งออกเสียงเหมือนกัน"""
    if _G2P[0] is None:
        from fastthaig2p.g2p import G2P
        _G2P[0] = G2P()
        for w, x in G.get('PRON', {}).items(): _G2P[0]._ipa[w] = x
    out = []
    for w in re.findall(r'[ก-๙]+', norm(t) and re.sub(r'\d+', lambda m: num(m.group()), t.translate(TD))):
        try: out.append(_G2P[0].convert(w))
        except Exception: out.append(w)
    return re.sub(r'[^a-zɐ-ʯβθʔːɛɔɤɯ]', '', ''.join(out).replace('tɕʰ', 'c').replace('tɕ', 'c'))
def iscores(heard, want):
    a, b = ipa(heard), ipa(want); m = match(a, b)
    return m / max(1, len(b)), m / max(1, len(a))
def tr(model, seg, beam):
    return ''.join(x.text for x in model.transcribe(seg, language='th', beam_size=beam, condition_on_previous_text=False, vad_filter=False)[0])
def judge(seg, want):
    best = (0, 0, '', '')
    for how, fn in (('small', lambda: tr(W, seg, 1)), ('small-b5', lambda: tr(W, seg, 5)), ('turbo', lambda: tr(big(), seg, 5))):
        h = fn(); r, p = scores(h, want)
        if r < RTHR or p < PTHR:
            pr, pp = pscores(h, want)
            if pr >= r and pp >= p: r, p, how = pr, pp, how + '+phon'
        if r < RTHR or p < PTHR:
            ir, ip = iscores(h, want)
            if min(ir, ip) > min(r, p): r, p, how = ir, ip, how.split('+')[0] + '+ipa'
        if (min(r, p) > min(best[0], best[1])): best = (r, p, h, how)
        if r >= RTHR and p >= PTHR: break
    if (best[0] < RTHR <= best[1] or best[1] >= 0.85) and best[0] < RTHR and len(seg) > 16000 * 5:
        # ได้ยินถูกแต่ไม่ครบ (whisper มักตัดข้อความที่ซ้ำกันทิ้ง): ตัดครึ่งที่จุดเงียบที่สุดใกล้กึ่งกลาง แล้วถอดทีละครึ่ง
        w = 320; n = len(seg) // w; e = np.sqrt((seg[: n * w].reshape(n, w) ** 2).mean(1)); lo, hi = int(n * 0.35), int(n * 0.65)
        cut = (lo + int(np.argmin(e[lo:hi]))) * w
        for model, tag in ((W, 'small-split'), (big(), 'turbo-split')):
            h = tr(model, seg[:cut], 5) + ' ' + tr(model, seg[cut:], 5); r, p = scores(h, want)
            if r < RTHR or p < PTHR:
                ir, ip = iscores(h, want)
                if min(ir, ip) > min(r, p): r, p, tag = ir, ip, tag + '+ipa'
            if min(r, p) > min(best[0], best[1]): best = (r, p, h, tag)
            if r >= RTHR and p >= PTHR: break
    return best
def check(law, title, s):
    f = os.path.join(AUD, law, 'th', G['fname'](s['no']) + '.mp3'); r = {'file': os.path.relpath(f, AUD)}
    if not (os.path.exists(f) and os.path.exists(f + '.json')): r['status'] = 'MISSING'; return r
    r['size'] = os.path.getsize(f)
    try: meta = json.load(open(f + '.json', encoding='utf-8'))
    except Exception as e: r.update(status='INVALID', why='meta: ' + str(e)); return r
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], capture_output=True)
    pcm = np.frombuffer(p.stdout, dtype='<i2').astype(np.float32) / 32768; ddur = len(pcm) / 16000
    r.update(dur=round(ddur, 2), meta_dur=meta.get('dur'))
    if p.returncode or p.stderr.strip() or abs(ddur - meta['dur']) > 0.3 or r['size'] < 2000:
        r.update(status='INVALID', why='decode rc=%s dur=%.2f/%.2f' % (p.returncode, ddur, meta['dur'])); return r
    lines = G['plan'](title, s)
    want_read = [' '.join(p[0] for c in calls for p in c) for _, _, calls in lines]
    if meta.get('reader') != 'v3' or meta.get('read') != want_read or meta.get('no') != s['no'] or meta.get('law') != law or meta.get('lines') != [l[0] for l in lines]:
        r.update(status='CONTENT_MISMATCH', why='meta differs from current law text plan'); return r
    bad = []; res = []
    calls = []
    for c, g in itertools.groupby(meta['cmarks'], key=lambda x: x[4]):
        g = list(g); calls.append((c, g[0][1], g[-1][2], ' '.join(x[3] for x in g)))
    for c, a0, a1, want in calls:
        n = len(norm(want)); cps = n / max(0.05, a1 - a0)
        if n >= 12 and not (4 <= cps <= 22): bad.append('call %d rate %.1f c/s' % (c, cps))
    def segof(a0, a1): return pcm[int(max(0, a0 - 0.12) * 16000):int((a1 + 0.12) * 16000)]
    for i, (c, a0, a1, want) in enumerate(calls):
        if len(norm(want)) < 12 and i:   # การเรียกสั้นมาก (เช่น “ยกเลิก”) ASR ไม่มีบริบทพอ → ตรวจรวมกับการเรียกก่อนหน้า
            a0 = calls[i - 1][1]; want = calls[i - 1][3] + ' ' + want
        rc, pc, h, how = judge(segof(a0, a1), want)
        res.append([c, round(rc, 3), round(pc, 3), how])
        if c == 0: r['asr_head'] = h.strip()[:120]
        if rc < RTHR or pc < PTHR: bad.append('call %d recall %.2f precision %.2f [%s] heard: %s' % (c, rc, pc, how, h.strip()[:60]))
    r.update(calls=len(res), checks=res, min_recall=min(x[1] for x in res), min_precision=min(x[2] for x in res))
    r['status'] = 'VERIFIED' if not bad else 'CONTENT_MISMATCH'
    if bad: r['why'] = '; '.join(bad[:4])
    return r
import glob
OTH = [{}, 0]
if __name__ == '__main__':
    ST3 = json.load(open(os.path.join(D, 'bn', os.environ.get('STRUCT', 'struct3.json'))))
    keys = set(os.environ['KEYS'].split(',')) if os.environ.get('KEYS') else None
    for law in sys.argv[1].split(','):
        for j, s in enumerate(ST3[law]['secs']):
            if os.environ.get('NW') and j % int(os.environ['NW']) != int(os.environ['WID']): continue
            k = law + ':' + s['no']
            if keys and k not in keys: continue
            f = os.path.join(AUD, law, 'th', G['fname'](s['no']) + '.mp3')
            if st.get(k, {}).get('status') == 'VERIFIED' and os.path.exists(f) and st[k].get('size') == os.path.getsize(f): continue
            if os.environ.get('SHARE'):   # ตัวตรวจหลายตัว: ข้ามมาตราที่ตัวอื่นตรวจผ่านแล้ว (ไฟล์ขนาดเดียวกัน)
                if not OTH[1] or time.time() - OTH[1] > 120:
                    OTH[0] = {}
                    for g in glob.glob(os.path.join(D, 'kverify3.[0-9].json')):
                        if os.path.abspath(g) == os.path.abspath(ST): continue
                        try: OTH[0].update({kk: vv for kk, vv in json.load(open(g)).items() if vv.get('status') == 'VERIFIED'})
                        except Exception: pass
                    OTH[1] = time.time()
                o = OTH[0].get(k)
                if o and os.path.exists(f) and o.get('size') == os.path.getsize(f): st[k] = o; continue
            if not os.path.exists(f + '.json'): continue      # ยังไม่สร้าง (รอรอบถัดไป)
            r = check(law, ST3[law]['title'], s); r['at'] = time.strftime('%Y-%m-%d %H:%M:%S'); st[k] = r
            print(r['at'], k, r['status'], r.get('min_recall', ''), r.get('min_precision', ''), r.get('why', ''), flush=True)
            json.dump(st, open(ST + '.tmp', 'w'), ensure_ascii=False); os.replace(ST + '.tmp', ST)
    print('END verify', flush=True)
