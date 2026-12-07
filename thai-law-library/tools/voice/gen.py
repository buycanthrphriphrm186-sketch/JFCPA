"""สร้างไฟล์เสียงอ่านตัวบทกฎหมายภาษาไทยทีละมาตรา ด้วย OmniVoice (โคลนเสียงต้นฉบับของเจ้าของเสียง) บน CPU

ตั้งค่าให้เหมาะกับโน้ตบุ๊ก CPU ทั่วไป (เช่น Acer Aspire 3, 4 เธรด):
  - 2 คิวพร้อมกัน (WORKERS=2) แต่ละคิวใช้ 2 เธรด (THREADS=2) → ใช้ CPU ไม่เกิน 4 เธรด เครื่องไม่ค้าง
  - หน่วง 400 ms ระหว่างแต่ละช่วงข้อความ (DELAY_MS=400) ลดความร้อนสะสม
  - ลองใหม่อัตโนมัติ 3 ครั้งต่อมาตรา (เว้นช่วง 5/15/45 วินาที) เมื่อเกิดข้อผิดพลาด
  - ข้ามมาตราที่มีไฟล์สมบูรณ์แล้ว (.mp3 + .mp3.json) → หยุด/รันใหม่ต่อจากเดิมได้เสมอ

ลำดับที่สร้าง (ตามคำสั่ง): ป.อ. → ป.วิ.อ. → ป.พ.พ. → ป.วิ.พ. → รัฐธรรมนูญทุกฉบับ → พระราชบัญญัติทุกฉบับ (ไม่รวมพระราชกำหนด)

ใช้งาน:
  MODEL=<โฟลเดอร์/ชื่อโมเดล OmniVoice> REF_WAV=ref_clean.wav REF_TXT=ref.txt \
  python gen.py --db ../../db --out ./audio [--only K02,K04] [--workers 2]
ไม่มีการเขียน API Token ใด ๆ ในไฟล์นี้
"""
import argparse, gzip, json, os, re, subprocess, sys, time, multiprocessing as mp
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import thai_read as TR

ORDER_CODES = ['K02', 'K04', 'K01', 'K03']   # ป.อ., ป.วิ.อ., ป.พ.พ., ป.วิ.พ.
TH_DIG = str.maketrans('๐๑๒๓๔๕๖๗๘๙', '0123456789')


def fname(no):
    return re.sub(r'[^0-9A-Za-z๐-๙ก-ฮ]+', '-', str(no)).strip('-')


def load_queue(db, only=None):
    """คิวงานเรียงตามลำดับที่กำหนด: [(law_id, title, sec)]"""
    idx = json.load(gzip.open(os.path.join(db, 'index.json.gz')))['laws']
    byid = {l['id']: l for l in idx}
    cons = [l['id'] for l in idx if l['cat'] == 'รัฐธรรมนูญ']
    acts = [l['id'] for l in idx if l['cat'].startswith('พระราชบัญญัติ') and not l['title'].startswith('พระราชกำหนด')]
    order = ORDER_CODES + cons + acts
    if only: order = [x for x in order if x in only]
    shards = {}
    for lid in order: shards.setdefault(byid[lid]['shard'], set()).add(lid)
    secs = {}
    for sh, ids in shards.items():
        for L in json.load(gzip.open(os.path.join(db, 's%03d.json.gz' % sh))):
            if L['id'] in ids: secs[L['id']] = L['s']
    q = []
    for lid in order:
        for s in secs.get(lid, []):
            q.append((lid, byid[lid]['title'], s))
    return q


def split_lines(text):
    """แยกบรรทัดตามอนุมาตรา (๑) (๒) … และย่อหน้า เพื่อเว้นจังหวะหายใจตามโครงสร้างบทบัญญัติ"""
    t = str(text or '').replace('\r', ' ')
    parts = []
    for para in re.split(r'\n{1,}', t):
        para = para.strip()
        if not para: continue
        parts += [p.strip() for p in re.split(r'\s+(?=\([๐-๙0-9]+\))', para) if p.strip()]
    return parts


def chunks(line, lim=180):
    out, cur = [], ''
    for w in line.split(' '):
        if cur and len(cur) + 1 + len(w) > lim: out.append(cur); cur = w
        else: cur = (cur + ' ' + w).strip()
    if cur: out.append(cur)
    res = []
    for c in out:
        while len(c) > lim * 1.6: res.append(c[:lim]); c = c[lim:]
        res.append(c)
    return res


def worker(wid, nworkers, q, out, a):
    import numpy as np, soundfile as sf, torch
    from omnivoice.models.omnivoice import OmniVoice, OmniVoiceGenerationConfig
    import clean_audio
    torch.set_num_threads(a.threads)
    m = OmniVoice.from_pretrained(a.model, device_map='cpu', dtype=torch.float32); SR = m.sampling_rate
    prompt = m.create_voice_clone_prompt(a.ref_wav, open(a.ref_txt, encoding='utf-8').read().strip())
    cfg = OmniVoiceGenerationConfig(num_step=a.num_step)
    voice = dict(voice_clone_prompt=prompt, speed=a.speed, seed=1234)

    def synth(text):
        w = m.generate(text=text, language='th', generation_config=cfg, **voice)[0]
        return (w.squeeze().cpu().numpy() if hasattr(w, 'cpu') else np.asarray(w)).astype(np.float32)

    def sil(s): return np.zeros(int(SR * s), dtype=np.float32)

    for i, (lid, title, s) in enumerate(q):
        if i % nworkers != wid: continue
        no = str(s[0]).translate(TH_DIG)
        d = os.path.join(out, lid, 'th'); os.makedirs(d, exist_ok=True)
        f = os.path.join(d, fname(no) + '.mp3')
        if os.path.exists(f) and os.path.exists(f + '.json'): continue
        show = [title + ' มาตรา ' + no] + split_lines(s[2])
        read = [TR.header(title, no)] + [TR.read(x) for x in show[1:]]
        for attempt in range(3):
            try:
                t0 = time.time(); parts = []; marks = []; n = 0
                for li, line in enumerate(read):
                    marks.append(round(n / SR, 2))
                    cs = [c if re.search(r'[.,]$', c) else c + '.' for c in chunks(line)]
                    for j, c in enumerate(cs):
                        w = synth(c); parts.append(w); n += len(w)
                        p = sil(0.35 if j < len(cs) - 1 else (0.9 if li == 0 else 0.6)); parts.append(p); n += len(p)
                        time.sleep(a.delay_ms / 1000.0)
                w = np.concatenate(parts); raw = f + '.raw.wav'; cln = f + '.cln.wav'
                sf.write(raw, w, SR)
                clean_audio.clean(raw, cln, 1.0, sr_out=24000)          # ตัดเสียงรบกวน + EQ ให้ใส + ความดังมาตรฐาน
                subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', cln, '-ac', '1', '-ar', '24000', '-b:a', '48k', f], check=True)
                for x in (raw, cln): os.remove(x)
                meta = dict(law=lid, no=no, lang='th', chars=sum(len(x) for x in read), dur=round(len(w) / SR, 2), marks=marks,
                            lines=show, read=read, voice='clone:' + os.path.basename(a.ref_wav), speed=a.speed, num_step=a.num_step,
                            engine='OmniVoice k2-fsa/OmniVoice', post='spectral-gate + EQ + loudnorm -18 LUFS')
                json.dump(meta, open(f + '.json', 'w', encoding='utf-8'), ensure_ascii=False)
                print('OK', wid, lid, no, meta['chars'], meta['dur'], round(time.time() - t0, 1), flush=True)
                break
            except Exception as e:
                print('RETRY', wid, lid, no, attempt + 1, repr(e)[:200], flush=True)
                for x in (f, f + '.json', f + '.raw.wav', f + '.cln.wav'):
                    if os.path.exists(x): os.remove(x)
                time.sleep([5, 15, 45][attempt])
        else:
            print('FAIL', wid, lid, no, flush=True)
    print('WORKER_DONE', wid, flush=True)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--db', required=True); ap.add_argument('--out', required=True)
    ap.add_argument('--only', default=''); ap.add_argument('--redo', default='', help='law ids to regenerate (old voice settings)')
    ap.add_argument('--workers', type=int, default=int(os.environ.get('WORKERS', 2)))
    ap.add_argument('--threads', type=int, default=int(os.environ.get('THREADS', 2)))
    ap.add_argument('--delay-ms', dest='delay_ms', type=int, default=int(os.environ.get('DELAY_MS', 400)))
    ap.add_argument('--speed', type=float, default=float(os.environ.get('SPEED', 0.85)))
    ap.add_argument('--num-step', dest='num_step', type=int, default=int(os.environ.get('NUMSTEP', 16)))
    ap.add_argument('--model', default=os.environ.get('MODEL', 'k2-fsa/OmniVoice'))
    ap.add_argument('--ref-wav', dest='ref_wav', default=os.environ.get('REF_WAV'))
    ap.add_argument('--ref-txt', dest='ref_txt', default=os.environ.get('REF_TXT'))
    ap.add_argument('--list', action='store_true', help='print queue size only')
    a = ap.parse_args()
    q = load_queue(a.db, set(a.only.split(',')) if a.only else None)
    if a.list:
        done = sum(1 for lid, _, s in q if os.path.exists(os.path.join(a.out, lid, 'th', fname(str(s[0]).translate(TH_DIG)) + '.mp3.json')))
        print('queue', len(q), 'done', done); sys.exit(0)
    ps = [mp.Process(target=worker, args=(i, a.workers, q, a.out, a)) for i in range(a.workers)]
    for p in ps: p.start()
    for p in ps: p.join()
