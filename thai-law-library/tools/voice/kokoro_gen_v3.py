"""เครื่องสร้างเสียงอ่านตัวบท รุ่น 3 — Kokoro-Thai เสียง thai_som (Apache-2.0, ไม่โคลนเสียงบุคคล)

แก้จากรุ่น 2:
1) หัวมาตรา "ชื่อประมวล มาตรา N" สังเคราะห์ในการเรียกครั้งเดียว แล้วแทรกช่วงเงียบระหว่างชื่อกับเลขมาตรา
   ณ ขอบคำจริงตามระยะเวลาหน่วยเสียงที่โมเดลคืนมา (รุ่น 2 แยกสังเคราะห์ "มาตรา N" สั้น ๆ ทำให้เกิดพยางค์แปลกปลอมนำหน้า)
2) โครงสร้างมาตราใช้ตรรกะเดียวกับหน้าเว็บ (วรรค / อนุมาตรา / อนุมาตราย่อย) จาก bn/struct3.json
   - มาตราที่มีหลายวรรค อ่านป้าย "วรรคหนึ่ง" "วรรคสอง" … ก่อนแต่ละวรรค
   - อนุมาตรา (๑) อ่าน "อนุมาตรา หนึ่ง" แล้วเว้นจังหวะก่อนเนื้อความ · อนุมาตราย่อย (ก) อ่าน "อนุมาตรา กอ"
   - ป้ายกับเนื้อความสังเคราะห์ในการเรียกเดียวกัน แล้วเว้นช่วงเงียบตามขอบคำ (ไม่สร้างคลิปสั้นแยก)
3) พจนานุกรมการออกเสียงเฉพาะทาง (เช่น อนุมาตรา: ตัวตัดคำเดิมให้ "อะ-นุก-มาด")
4) ข้อความยาวแบ่งเป็นท่อน ≤ MAXC ตัวอักษร ที่ช่องว่าง · เว้นช่วงเงียบสั้นที่ช่องว่างระหว่างวลีเพื่อจังหวะการอ่าน
ใช้: python kgen3.py <worker> <nworkers> K01[,K02…]   (OUT=โฟลเดอร์ผลลัพธ์, ข้ามมาตราที่มีไฟล์แล้ว)"""
import json, os, re, sys, time, subprocess
import numpy as np
os.environ.setdefault('OMP_NUM_THREADS', '2')
sys.path.insert(0, os.environ.get('NORM_DIR', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bn')))
from norm2 import clean, num
from fastthaig2p import TTS
from fastthaig2p.tts import _trim_boundary_tokens  # noqa: F401  (อ้างอิงพฤติกรรมเดิม)

HERE = os.path.dirname(os.path.abspath(__file__))
K = os.path.expanduser('~/.cache/kokoro_th/'); SR = 24000
SPEED = float(os.environ.get('SPEED', '0.7')); HSPEED = float(os.environ.get('HSPEED', '0.66')); MAXC = int(os.environ.get('MAXC', '110'))
OUT = os.environ.get('OUT', os.path.join(HERE, 'kaudio3'))
PRON = {  # คำ → IPA ที่ถูกต้อง (ตรวจแล้วว่าตัวแปลงเดิมให้เสียงผิด)
    'อนุมาตรา': '/ʔa˨˩.nu˦˥.maːt̚˥˩.traː˧/',
}
P = dict(secno=0.12, title=0.42, head=0.95, label=0.38, para=1.15, item=0.8, sub=0.7, piece=0.38, space=0.13, end=0.4)
tts = TTS(K + 'kokoro_thai.onnx', K + 'thai_som.npy', config_path=K + 'config.json', speed=SPEED, intra_op_threads=int(os.environ.get('KTH', '0')))
for w, ipa in PRON.items(): tts._g2p._ipa[w] = ipa
WORDS = ['หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า', 'สิบ']
def ordw(n): return WORDS[n - 1] if 1 <= n <= 10 else num(str(n))
TD = str.maketrans('๐๑๒๓๔๕๖๗๘๙', '0123456789')

def secno_read(no):
    """เลขมาตรา: 193/30 → หนึ่งร้อยเก้าสิบสาม ทับ สามสิบ · 336 ทวิ → สามร้อยสามสิบหก ทวิ"""
    s = str(no).translate(TD).strip()
    s = re.sub(r'(\d+)/(\d+)', lambda m: num(m.group(1)) + ' ทับ ' + num(m.group(2)), s)
    return re.sub(r'\d+', lambda m: num(m.group()), s)

def phon(text):
    return tts._text_to_phonemes(text)

def run(ph, speed=None):
    """เรียกโมเดลด้วยสตริงหน่วยเสียง คืนเสียงดิบ, ระยะเวลาต่อโทเคน, ตำแหน่งโทเคนในสตริง"""
    keep = [i for i, c in enumerate(ph) if c in tts._vocab]
    ids = [tts._vocab[ph[i]] for i in keep]
    ref = np.asarray(tts._voice[len(ph) - 1], dtype=np.float32)
    audio, dur = tts._session.run(None, {'input_ids': np.array([[0, *ids, 0]], dtype=np.int64), 'ref_s': ref,
                                         'speed': np.full(1, speed or SPEED, dtype=np.float32)})
    return np.asarray(audio, dtype=np.float32).reshape(-1), np.asarray(dur).reshape(-1), keep

def trim_idx(audio, durations):
    """ขอบเริ่ม/จบของเสียงจริง (ตรรกะเดียวกับ _trim_boundary_tokens ของไลบรารี แต่คืนเป็นตำแหน่ง)"""
    total = int(durations.sum()); spf = len(audio) / total
    bos_end = int(durations[0] * spf); eos_start = len(audio) - int(durations[-1] * spf)
    win = SR // 100; n = len(audio) // win
    fr = audio[: n * win].reshape(n, win); env = np.sqrt(np.mean(fr ** 2, axis=1)); th = env.max() * 0.1
    lo, hi = SR // 400, SR // 60; cen = fr - fr.mean(axis=1, keepdims=True); sp = np.zeros(n, bool)
    for i in np.flatnonzero(env >= th):
        x = cen[i]; ac = np.correlate(x, x, 'full')[win - 1:]
        if ac[0] > 1e-9 and ac[lo:hi].max() / ac[0] > 0.5: sp[i] = True
    a = min(bos_end // win, n - 1); first = a; gap = 0
    for i in range(a, -1, -1):
        if sp[i]: first = i; gap = 0
        else:
            gap += 1
            if gap > 5: break
    start = max(0, min(first * win, bos_end) - SR // 40)
    a = min(eos_start // win, n - 1); last = a; gap = 0
    for i in range(a, n):
        if sp[i]: last = i; gap = 0
        else:
            gap += 1
            if gap > 5: break
    end = min(len(audio), max(last * win + win, eos_start) + SR // 40)
    return start, end

def fade(a, ms=8):
    k = min(len(a) // 2, SR * ms // 1000)
    if k > 1:
        r = np.linspace(0, 1, k, dtype=np.float32); a = a.copy(); a[:k] *= r; a[-k:] *= r[::-1]
    return a

TAIL = os.environ.get('TAIL', 'อัน')   # ขึ้นต้นด้วยเสียงกักเส้นเสียง: ไม่เปลี่ยนเสียงสระท้ายของคำจริง และไม่เหลือเศษเสียงนาสิก (ทดสอบแล้วดีกว่า ใน/ต่อ/หรือ/ให้)
def utter(parts, space_pause=True, speed=None):
    """สังเคราะห์พร้อมคำต่อท้ายชั่วคราว (TAIL) แล้วตัดทิ้ง: พยางค์สุดท้ายของข้อความจริงจึงไม่อยู่ท้ายประโยคของโมเดล
    (โมเดลออกเสียงพยางค์ท้ายประโยค เช่น “แปด” “เจ็ด” อ่อน/เพี้ยน เมื่อเป็นพยางค์สุดท้ายของการเรียก)"""
    if not TAIL: return utter0(parts, space_pause, speed)
    pp = list(parts) + [(TAIL, 0, False)]
    a, segs = utter0(pp, space_pause, speed, tail=True)
    k = min(len(a) // 3, int(SR * float(os.environ.get('TAILFADE', '0.06'))))   # ปลายเสียงค่อย ๆ จาง (ไม่ตัดห้วนจนฟังเป็นตัวสะกด)
    if k > 1: a = a.copy(); a[-k:] *= np.linspace(1.0, 0.0, k, dtype=np.float32) ** 1.5
    return fade(a, 10), segs[:-1]

def utter0(parts, space_pause=True, speed=None, tail=False):
    """parts = [(ข้อความ, ช่วงเงียบหลังส่วนนี้)] สังเคราะห์ในการเรียกเดียว แล้วแทรกช่วงเงียบที่ขอบส่วน
    และ (ถ้าเปิด) ที่ช่องว่างระหว่างวลีภายในส่วน ให้ช่องว่างแต่ละช่วงยาวอย่างน้อย P['space'] วินาที
    คืน (เสียง, [(ข้อความส่วน, เริ่ม, จบ) เป็นวินาทีภายในเสียงนี้])"""
    # ช่องว่างในหน่วยเสียงคือขอบคำทุกคำ จึงถอดเสียงทีละวลี (ตัดตามช่องว่างจริงในข้อความ) แล้วจดตำแหน่งขอบวลี/ขอบส่วน
    ph = ''; bounds = []                                  # (ตำแหน่งสตริงของช่องว่าง, ดัชนีส่วน หรือ None = ช่องว่างระหว่างวลี)
    for k, part in enumerate(parts):
        t = part[0]; phrs = [x for x in t.split(' ') if x.strip()] if (len(part) < 3 or part[2]) else [t]
        for j, phr in enumerate(phrs):
            if ph: bounds.append((len(ph), (k - 1) if j == 0 else None)); ph += ' '
            ph += phon(phr)
    audio, dur, keep = run(ph, speed)
    spf = len(audio) / float(dur.sum())
    pos = {c: j for j, c in enumerate(keep)}            # ตำแหน่งในสตริง → ลำดับโทเคน (ไม่รวม BOS)
    cum = np.concatenate([[0], np.cumsum(dur)])          # cum[j] = เฟรมก่อนโทเคนลำดับ j (ดัชนี 0 = BOS)
    w5 = SR // 200; nw5 = len(audio) // w5
    rms = np.sqrt(np.mean(audio[: nw5 * w5].reshape(nw5, w5) ** 2, axis=1))
    def mid(ci):                                         # จุดตัดที่ขอบคำ: ช่วง 5 มิลลิวินาทีที่เบาที่สุดภายใน ±60 มิลลิวินาทีรอบกึ่งกลางโทเคนช่องว่าง
        j = pos[ci] + 1; c = int((cum[j] + dur[j] / 2) * spf); r = int(0.06 * SR) // w5; k = c // w5
        lo, hi = max(0, k - r), min(nw5, k + r + 1)
        if hi > lo: c = (lo + int(np.argmin(rms[lo:hi]))) * w5 + w5 // 2
        return c, int(dur[j] * spf)
    cuts = []                                            # (ตำแหน่งตัด, ความยาวช่วงเงียบที่จะแทรก, ดัชนีส่วนที่จบ หรือ None)
    for b, k in bounds:
        if b not in pos: continue
        m, have = mid(b)
        if k is not None: cuts.append((m, max(0.0, parts[k][1] - have / SR), k))
        elif space_pause and P['space'] - have / SR > 0.02: cuts.append((m, P['space'] - have / SR, None))
    s, e = trim_idx(audio, dur)
    if tail:   # ตัดคำต่อท้ายทิ้งที่จุดเริ่มหน่วยเสียงแรกของคำนั้น (+5 มิลลิวินาที = อยู่ในช่วงปิดปากของ /t/ ที่เงียบ)
        bt = next(b for b, k in bounds if k == len(parts) - 2)
        ts = int(cum[pos[bt + 1] + 1] * spf); k0, k1 = max(0, (ts - int(0.12 * SR)) // w5), min(nw5, (ts + int(0.02 * SR)) // w5 + 1)
        if k1 > k0: ts = (k0 + int(np.argmin(rms[k0:k1]))) * w5   # ช่วงที่เงียบที่สุดก่อนคำต่อท้าย (ช่วงปิดปากของ /t/)
        e = min(e, ts)
        cuts = [c for c in cuts if c[2] != len(parts) - 2]
    cuts = sorted((c for c in cuts if s < c[0] < e), key=lambda c: c[0])
    out = []; t = 0.0; seg_start = 0.0; segs = []; last = s; ki = 0
    for m, add, k in cuts:
        piece = fade(audio[last:m], 5); out.append(piece); t += len(piece) / SR
        if k is not None:
            segs.append((parts[ki][0], round(seg_start, 2), round(t, 2))); ki += 1
        out.append(np.zeros(int(SR * add), np.float32)); t += add
        if k is not None: seg_start = t
        last = m
    piece = fade(audio[last:e], 5); out.append(piece); t += len(piece) / SR
    while ki < len(parts):
        segs.append((parts[ki][0], round(seg_start, 2), round(t, 2))); ki += 1; seg_start = t
    return fade(np.concatenate(out)), segs

def rclean(r):
    """เครื่องหมายที่ตัวแปลงเสียงไม่รู้จักจะกลายเป็นสัญลักษณ์แปลกปลอมในหน่วยเสียง: ตัดอัญประกาศ/วงเล็บ/ดอกจัน
    ส่วน , ; : . ให้เป็นช่องว่าง (เว้นจังหวะสั้นแทน)"""
    r = re.sub(r'^[-–]\s*(?=[ก-๙])', 'ถึงมาตรา ', r)        # ช่วงมาตราที่ยกเลิก เช่น มาตรา ๑๒๗๔ "- ๑๒๙๗ (ยกเลิก)"
    r = re.sub(r'[“”"\'‘’()*]', '', r).replace('-', ' ').replace('–', ' ')
    r = re.sub(r'\s*[,;:.]+\s*', ' ', r)
    return re.sub(r'\s{2,}', ' ', r).strip()

REFW = re.compile(r'(มาตรา|อนุมาตรา|วรรค|ข้อ|ทับ)\s*$')
REFN = re.compile(r'\s*(ทวิ|ตรี|จัตวา|เบญจ|ฉ|สัตต|อัฏฐ|นว|ทศ|ทับ)(\s|$)')
def okcut(text, i):
    """ไม่ตัดท่อนระหว่าง "มาตรา/อนุมาตรา/วรรค/ข้อ/ทับ" กับเลขที่ตามมา หรือก่อน ทวิ ตรี … (เลขมาตราต้องอ่านต่อเนื่องในการเรียกเดียว)"""
    return not REFW.search(text[:i]) and not REFN.match(text[i:])

def pieces(text, mx):
    """ตัดเนื้อความยาวเป็นท่อน ≤ mx ตัวอักษร ที่ช่องว่าง (ไม่ตัดหน้า ๆ) ท่อนท้ายสั้นกว่า 25 ตัวอักษรรวมกับท่อนก่อนหน้า"""
    text = text.strip(); out = []
    while len(text) > mx:
        w = text[:mx]; cut = -1
        for pat in (r'\s(?=อนุมาตรา\s)', r'\s(?=วรรค)', r'[;:,]\s', r'\s(?!ๆ)'):
            ms = [m.start() for m in re.finditer(pat, w) if m.start() > mx * 0.45 and okcut(text, m.start())]
            if ms: cut = ms[-1]; break
        if cut < 1:
            from pythainlp.tokenize import word_tokenize
            pos = 0; bs = []
            for tok in word_tokenize(text[:mx + 40], engine='newmm', keep_whitespace=True):
                pos += len(tok); bs.append(pos)
            bs = [b for b in bs if mx * 0.45 < b <= mx and text[b:b + 1] not in ('ๆ', ' ') and okcut(text, b)]
            cut = bs[-1] if bs else mx
        out.append(text[:cut].strip()); text = text[cut:].strip()
    if text:
        if out and len(text) < 25: out[-1] += ' ' + text
        else: out.append(text)
    return out

def note_live(sec, u):
    """หมายเหตุการแก้ไขเพิ่มเติม: อ่านออกเสียงเฉพาะเมื่อถ้อยคำที่แก้ไข (ในเครื่องหมายคำพูด) ยังไม่อยู่ในตัวบทหลัก
    (ฐานข้อมูลบางมาตรายังไม่ได้รวมการแก้ไขเข้าตัวบท ถ้าไม่อ่านหมายเหตุ ผู้ฟังจะได้ยินแต่ข้อความเดิม) · หมายเหตุที่รวมแล้วเป็นเพียงประวัติ ไม่อ่าน"""
    q = re.findall(r'“(.+?)”', u['t'])
    if not q: return False
    nz = lambda t: re.sub(r'[\s“”"]', '', t.translate(TD))
    q = re.sub(r'^มาตรา\s*[๐-๙0-9/]+(\s*(ทวิ|ตรี|จัตวา|เบญจ))?\s*', '', max(q, key=len))
    main = nz(' '.join(x['t'] for x in sec['units'] if x['k'] != 'note'))
    return bool(nz(q)[:80]) and nz(q)[:80] not in main

def plan(title, sec):
    """แผนการอ่านหนึ่งมาตรา → [(บรรทัดที่แสดง, ช่วงเงียบก่อนบรรทัด, [(ข้อความอ่าน, เว้นหลังท่อน)...] ...)]"""
    units = [u for u in sec['units'] if u['k'] != 'note' or note_live(sec, u)]
    multi = sum(1 for u in units if u['k'] == 'p') > 1
    no = sec['no'].translate(TD) if False else sec['no']
    if re.match(r'[ก-ฮ]', no):   # รายการในบัญชีท้ายประมวล (เช่น "บัญชีอัตราอากรแสตมป์ 19") ไม่ใช่มาตรา: อ่านตามป้ายที่แสดง ไม่เติมคำว่า มาตรา
        lab, num_ = (no.rsplit(' ', 1) + [''])[:2] if re.search(r'\s[0-9๐-๙/]+$', no) else (no, '')
        hp = [(title, P['title'], False), (lab, P['secno'], False)] + ([(secno_read(num_), 0, False)] if num_ else [])
        lines = [(title + ' ' + no, 0.0, [hp])]
    else:
        lines = [(title + ' มาตรา ' + no, 0.0, [[(title, P['title'], False), ('มาตรา', P['secno'], False), (secno_read(no), 0, False)]])]
    pi = 0
    for u in units:
        t = u['t']
        if u['k'] == 'p':
            pi += 1; label = ('วรรค' + ordw(pi)) if multi else ''; gap = P['para']; show = (('วรรค ' + str(pi).translate(str.maketrans('0123456789', '๐๑๒๓๔๕๖๗๘๙')) + ' · ') if multi else '') + t
            body = t
        elif u['k'] == 'item':
            m = re.match(r'^\(?\s*([0-9๐-๙]+)\s*\)\s*', t); label = 'อนุมาตรา ' + num(m.group(1).translate(TD)); body = t[m.end():]; gap = P['item']; show = t
        elif u['k'] == 'note':
            label = ''; body = t.replace('[', ' ').replace(']', ' '); gap = P['para']; show = t
        else:
            m = re.match(r'^\(\s*([ก-ฮ])\s*\)\s*', t); label = 'อนุมาตรา ' + m.group(1) + 'อ'; body = t[m.end():]; gap = P['sub']; show = t
        r = rclean(clean(body))
        if re.fullmatch(r'\(?\s*ยกเลิก\s*\)?', body.strip()): r = 'ยกเลิก'
        ps = pieces(r, MAXC) if r else []
        calls = []
        for k, p in enumerate(ps):
            if k == 0 and label: calls.append([(label, P['label'], False), (p, 0)])
            else: calls.append([(p, 0)])
        if not ps and label: calls.append([(label, 0, False)])
        lines.append((show, gap, calls))
    return lines

def synth_section(title, sec):
    lines = plan(title, sec); parts = []; marks = []; cmarks = []; read = []; pos = 0.0; ncall = 0
    for li, (show, gap, calls) in enumerate(lines):
        if li:
            parts.append(np.zeros(int(SR * gap), np.float32)); pos += gap
        marks.append(round(pos, 2)); rl = []
        for ci, call in enumerate(calls):
            if ci:
                parts.append(np.zeros(int(SR * P['piece']), np.float32)); pos += P['piece']
            a, segs = utter(call, space_pause=(li > 0), speed=(HSPEED if li == 0 else None))
            for txt, s0, s1 in segs: cmarks.append([li, round(pos + s0, 2), round(pos + s1, 2), txt, ncall]); rl.append(txt)
            ncall += 1
            parts.append(a); pos += len(a) / SR
        read.append(' '.join(rl))
    parts.append(np.zeros(int(SR * P['end']), np.float32))
    a = np.concatenate(parts); pk = np.abs(a).max()
    if pk > 0: a = a * (0.89 / pk)
    return a, [l[0] for l in lines], read, marks, cmarks

def fname(no): return re.sub(r'[^0-9A-Za-z๐-๙ก-ฮ]+', '-', str(no)).strip('-')

if __name__ == '__main__':
    wid, nw = int(sys.argv[1]), int(sys.argv[2]); only = sys.argv[3].split(',')
    ST = json.load(open(os.environ.get('STRUCT', os.path.join(HERE, 'bn', 'struct3.json'))))
    q = [(law, ST[law]['title'], s) for law in only for s in ST[law]['secs']]
    QI = list(enumerate(q))
    if os.environ.get('REV'): QI = QI[::-1]
    keys = set(os.environ['KEYS'].split(',')) if os.environ.get('KEYS') else None
    for n, (law, title, s) in QI:
        if n % nw != wid: continue
        if keys and law + ':' + s['no'] not in keys: continue
        d = os.path.join(OUT, law, 'th'); os.makedirs(d, exist_ok=True); mp3 = os.path.join(d, fname(s['no']) + '.mp3')
        if os.path.exists(mp3) and os.path.exists(mp3 + '.json'):
            try:
                if json.load(open(mp3 + '.json')).get('tail') == TAIL: continue   # สร้างด้วยวิธีปัจจุบันแล้ว
            except Exception: pass
        t0 = time.time()
        a, shown, read, marks, cmarks = synth_section(title, s)
        pcm = (np.clip(a, -1, 1) * 32767).astype('<i2').tobytes()
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k',
                        '-id3v2_version', '0', mp3 + '.part.mp3'], input=pcm, check=True)
        os.replace(mp3 + '.part.mp3', mp3)
        dur = round(len(a) / SR, 2)
        json.dump({'law': law, 'no': s['no'], 'lang': 'th', 'title': title, 'lines': shown, 'read': read, 'marks': marks, 'cmarks': cmarks,
                   'dur': dur, 'chars': sum(map(len, read)), 'engine': 'kokoro-thai', 'voice': 'thai_som', 'license': 'Apache-2.0',
                   'speed': SPEED, 'reader': 'v3', 'tail': TAIL}, open(mp3 + '.json', 'w'), ensure_ascii=False)
        print(time.strftime('%H:%M:%S'), 'OK', law, s['no'], dur, 's', round(time.time() - t0, 1), 'cpu', flush=True)
    print('END worker', wid, flush=True)
