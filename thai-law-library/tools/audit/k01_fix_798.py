"""แก้การแยกมาตราผิดพลาดจากแหล่งข้อมูล: ต้นทาง (NitiBench-statute) พิมพ์หัว "มาตร 798" (ขาด า) ตัวแยกมาตราจึงรวม
มาตรา ๗๙๘ ไว้ท้ายมาตรา ๗๙๗ — สคริปต์นี้แยกข้อความเดิมออกเป็นสองมาตราตามหัว "มาตร 798" ที่มีอยู่ในต้นทาง
ไม่เพิ่ม ไม่ลบ ไม่แก้ถ้อยคำ (ข้อความทั้งสองส่วนมาจากต้นทางทุกตัวอักษร) · รันซ้ำได้ (ถ้าแยกแล้วจะไม่ทำอะไร)"""
import gzip, json, os, re
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'db')
idx = json.load(gzip.open(os.path.join(R, 'index.json.gz')))
L = next(l for l in idx['laws'] if l['id'] == 'K01'); fn = os.path.join(R, 's%03d.json.gz' % L['shard'])
shard = json.load(gzip.open(fn)); law = next(x for x in shard if x['id'] == 'K01'); S = law['s']
if any(a[0] == '798' for a in S): print('already split'); raise SystemExit
i = next(k for k, a in enumerate(S) if a[0] == '797'); text = S[i][2]
m = re.search(r'\nมาตร 798 ', text); assert m, 'marker not found'
t797, t798 = text[:m.start()], text[m.end():]
head = t798.split('\n')[0]; head = head[:40] + '…' if len(head) > 40 else head
S[i][2] = t797; S.insert(i + 1, ['798', head, t798])
L['n'] = len(S)
with gzip.open(fn, 'wt', encoding='utf-8') as f: json.dump(shard, f, ensure_ascii=False, separators=(',', ':'))
with gzip.open(os.path.join(R, 'index.json.gz'), 'wt', encoding='utf-8') as f: json.dump(idx, f, ensure_ascii=False, separators=(',', ':'))
print('split 797/798; K01 entries =', L['n']); print('797:', t797); print('798:', t798)
