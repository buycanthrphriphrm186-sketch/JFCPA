"""ป.พ.พ. มาตรา ๑๔๙๙ ๑๕๓๘ ๑๕๔๔ ๑๕๔๕: ฐานข้อมูลเก็บตัวบทเดิมเป็นเนื้อหาหลัก และเก็บข้อความที่แก้ไขโดย ป.พ.พ. (ฉบับที่ 24) พ.ศ. 2567
ไว้เพียงในหมายเหตุ "[แก้ไขเพิ่มเติมโดย … ให้ยกเลิกความในวรรคหนึ่งและวรรคสอง … และให้ใช้ความต่อไปนี้แทน “มาตรา … ”]"
สคริปต์นี้ทำตามที่หมายเหตุสั่งทุกตัวอักษร: แทนวรรคหนึ่งและวรรคสองเดิมด้วยข้อความในเครื่องหมายคำพูด (ไม่แต่งถ้อยคำ)
- หาจุดเริ่มวรรคสองใหม่โดยเทียบคำขึ้นต้นของวรรคสองเดิม (ตัวเลขไทย/อารบิกถือว่าเท่ากัน) — ถ้าหาไม่พบหรือพบมากกว่าหนึ่งแห่งจะหยุดไม่แก้
- วรรคที่สามเป็นต้นไปของตัวบทเดิมคงไว้ · หมายเหตุการแก้ไขคงไว้ท้ายมาตราเหมือนเดิม · รันซ้ำได้ (แก้แล้วจะข้าม)"""
import gzip, json, os, re
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'db')
TD = str.maketrans('๐๑๒๓๔๕๖๗๘๙', '0123456789')
fn = os.path.join(R, 's000.json.gz'); shard = json.load(gzip.open(fn)); S = next(x for x in shard if x['id'] == 'K01')['s']
def paras(lines):
    """แบ่งบรรทัดเป็นวรรค: บรรทัดอนุมาตรา (n) / (ก) เป็นส่วนของวรรคก่อนหน้า"""
    out = []
    for ln in lines:
        if out and re.match(r'^\(\s*([0-9๐-๙]+|[ก-ฮ])\s*\)', ln): out[-1].append(ln)
        else: out.append([ln])
    return out
done = []
for no in ['1499', '1538', '1544', '1545']:
    a = next(x for x in S if x[0] == no); lines = a[2].split('\n')
    note = [l for l in lines if l.startswith('[แก้ไขเพิ่มเติมโดย ป.พ.พ. (ฉบับที่ 24) พ.ศ. 2567] ให้ยกเลิกความในวรรคหนึ่งและวรรคสอง')]
    body = [l for l in lines if not l.startswith('[')]
    if len(note) != 1: raise SystemExit(no + ': note not found')
    m = re.search(r'ให้ใช้ความต่อไปนี้แทน “มาตรา [๐-๙]+ (.*)”$', note[0]); assert m, no
    new = m.group(1).strip()
    P = paras(body)
    if new.replace(' ', '').startswith(body[0].replace(' ', '')[:60]):
        print(no, 'already applied'); continue
    start2 = P[1][0]; key = start2.translate(TD).replace(' ', '')[:40]
    flat = new.translate(TD); idxs = [i for i in range(len(flat)) if flat[i:].replace(' ', '').startswith(key) and i > 0 and flat[i - 1] == ' ']
    if len(idxs) != 1: raise SystemExit('%s: second-paragraph anchor ambiguous %s' % (no, idxs))
    p1, p2 = new[:idxs[0]].strip(), new[idxs[0]:].strip()
    rest = [l for p in P[2:] for l in p]
    a[2] = '\n'.join([p1, p2] + rest + note); done.append(no)
    print('##', no, '\nวรรคหนึ่ง:', p1, '\nวรรคสอง:', p2, '\nคงไว้:', rest)
if done:
    with gzip.open(fn, 'wt', encoding='utf-8') as f: json.dump(shard, f, ensure_ascii=False, separators=(',', ':'))
print('applied', done)
