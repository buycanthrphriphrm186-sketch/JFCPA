# รวมชุดเผยแพร่รุ่น 3: กฎหมายที่ระบุใน NEW → ไฟล์รุ่น 3 (kaudio3) เฉพาะมาตราที่ kverify3 ตรวจผ่านและข้อความตรงแผนการอ่านปัจจุบัน
#                     กฎหมายอื่นที่เผยแพร่อยู่ → คงชุดเดิม (สถานะตรวจเดิมจาก PREV/verify.json)  ใช้: python mkpub3.py K01 pub7 [PREV=pub6]
import json, glob, os, re, sys, shutil
NEW = [x for x in sys.argv[1].split(',') if x]; D = sys.argv[2]; PREV = os.environ.get('PREV', 'pub6')
fn = lambda no: re.sub(r'[^0-9A-Za-z๐-๙ก-ฮ]+', '-', no).strip('-')
ST3 = json.load(open('bn/struct3.json'))
V3L = {}   # ผลตรวจทุกไฟล์สถานะ: เลือกผลที่ VERIFIED และขนาดไฟล์ตรงกับไฟล์ปัจจุบัน
for g in sorted(glob.glob('kverify3.[0-9]*.json')):
    for k, v in json.load(open(g)).items():
        if v.get('status') == 'VERIFIED': V3L.setdefault(k, []).append(v)
class _V(dict):
    def get(self, k, d=None):
        law, no = k.split(':', 1); f = 'kaudio3/%s/th/%s.mp3' % (law, fn(no)); sz = os.path.getsize(f) if os.path.exists(f) else -2
        return next((v for v in V3L.get(k, []) if v.get('size') == sz), d)
V3 = _V()
old = json.load(open(os.path.join(PREV, 'verify.json')))
REPO_AUDIO = os.environ.get('REPO_AUDIO', '/home/user/JFCPA/thai-law-library/audio')
os.makedirs(D, exist_ok=True); m = {}; bad = []
laws = sorted(set(NEW) | {k.split(':')[0] for k in old})
for law in laws:
    p = os.path.join(D, law)
    if os.path.islink(p): os.remove(p)
    elif os.path.isdir(p): shutil.rmtree(p)
    if law in NEW:
        os.symlink(os.path.abspath('kaudio3/' + law), p)
        for s in ST3[law]['secs']:
            k = law + ':' + s['no']; f = 'kaudio3/%s/th/%s.mp3' % (law, fn(s['no'])); sz = os.path.getsize(f) if os.path.exists(f) else -1
            x = V3.get(k)
            if not x or x.get('size') != sz or json.load(open(f + '.json')).get('tail') != os.environ.get('TAIL', 'อัน'): bad.append(k); continue
            m[k] = x
    else:
        # กฎหมายที่ไม่ได้เผยแพร่ใหม่: คัดลอกไฟล์ชุดที่เผยแพร่และตรวจแล้วจาก repo (ไม่ชี้ไปที่ kaudio3 ซึ่งอาจกำลังถูกสร้างใหม่)
        import shutil
        shutil.copytree(os.path.join(REPO_AUDIO, law), p)
        for k, v in old.items():
            if k.split(':')[0] == law: m[k] = v
json.dump(m, open(os.path.join(D, 'verify.json'), 'w'), ensure_ascii=False)
print('laws', laws, 'sections', len(m), 'missing/unverified in NEW', len(bad), bad[:8])
