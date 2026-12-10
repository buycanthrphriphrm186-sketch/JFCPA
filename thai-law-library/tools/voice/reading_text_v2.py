"""ข้อความอ่านรุ่น 2 (สำหรับเสียงที่ฝัง) — ปรับเฉพาะ "ข้อความที่ใช้อ่าน" ไม่แตะตัวบทที่แสดงบนเว็บ
แก้จุดที่ข้อความอ่านเดิมทำไม่ครบ:
- ตัวเลขทุกตัว (อารบิก/ไทย) → คำอ่านไทย (เดิมแปลงเฉพาะตัวแรกหลังคำว่า มาตรา)
- (1) (2/1) (3 ทวิ) กลางบรรทัด → "อนุมาตรา …" พร้อมเว้นจังหวะ · (ก) (ข) → "ข้อ ก"
- วรรค 2 → วรรคสอง · ฉบับที่ 30 → ฉบับที่ สามสิบ · 13/1 → สิบสามทับหนึ่ง
- อักษรย่อมีจุด (ป.ป.ส. พ.ศ. ฯลฯ) → คำอ่าน · ๆ ติดคำถัดไป → เว้นวรรค
- เศษแท็ก HTML, ชื่อภาษาอังกฤษในวงเล็บต่อท้ายคำไทย → ไม่อ่าน
ใช้: python3 norm2.py lines_all.json lines.json"""
import json, re, sys
N = ['ศูนย์','หนึ่ง','สอง','สาม','สี่','ห้า','หก','เจ็ด','แปด','เก้า']; U = ['','สิบ','ร้อย','พัน','หมื่น','แสน']
def num(s):
    n = int(s)
    if n == 0: return 'ศูนย์'
    if n >= 10**6: return num(str(n // 10**6)) + 'ล้าน' + (num(str(n % 10**6)) if n % 10**6 else '')
    s = str(n); o = ''
    for i, c in enumerate(s):
        d = int(c); p = len(s) - i - 1
        if not d: continue
        o += 'สิบ' if (p == 1 and d == 1) else 'ยี่สิบ' if (p == 1 and d == 2) else 'เอ็ด' if (p == 0 and d == 1 and len(s) > 1) else N[d] + U[p]
    return o
ABBR = {'พ.ศ.': 'พุทธศักราช', 'ค.ศ.': 'คริสต์ศักราช', 'ร.ศ.': 'รัตนโกสินทร์ศก', 'จ.ศ.': 'จุลศักราช',
        'ป.ป.ส.': 'ปอปอสอ', 'ป.ป.ช.': 'ปอปอชอ', 'ป.พ.พ.': 'ประมวลกฎหมายแพ่งและพาณิชย์', 'ป.อ.': 'ประมวลกฎหมายอาญา',
        'ป.วิ.อ.': 'ประมวลกฎหมายวิธีพิจารณาความอาญา', 'ป.วิ.พ.': 'ประมวลกฎหมายวิธีพิจารณาความแพ่ง',
        'ฯลฯ': 'และอื่น ๆ', 'ฯพณฯ': 'พะนะท่าน', 'ม.': 'มาตรา'}
def nums(t):
    t = t.translate(str.maketrans('๐๑๒๓๔๕๖๗๘๙', '0123456789'))
    t = re.sub(r'(\d+)\.(\d+)', lambda m: num(m.group(1)) + 'จุด' + ''.join(N[int(c)] for c in m.group(2)), t)
    t = re.sub(r'(\d+)/(\d+)', lambda m: num(m.group(1)) + 'ทับ' + num(m.group(2)), t)
    t = re.sub(r'\d+', lambda m: num(m.group()), t)
    return t
def clean(r):
    r = re.sub(r'<[^>]*>', '', r).replace('[', ' ').replace(']', ' ')
    r = re.sub(r'\s*\((?=[^()]*[A-Za-z])[A-Za-z0-9 .,\-]+\)', '', r)
    for k in sorted(ABBR, key=len, reverse=True):
        if k == 'ม.': r = re.sub(r'(?<![ก-๙])ม\.\s*(?=[0-9๐-๙])', 'มาตรา ', r)
        else: r = r.replace(k, ' ' + ABBR[k] + ' ')
    r = re.sub(r'((?:[ก-ฮ]\.){2,})', lambda m: ' ' + ''.join(c + 'อ' for c in m.group(1) if c != '.') + ' ', r)   # อักษรย่ออื่น ๆ
    r = re.sub(r'วรรค\s*([0-9๐-๙]+)', lambda m: 'วรรค' + num(m.group(1).translate(str.maketrans('๐๑๒๓๔๕๖๗๘๙', '0123456789'))), r)
    # อนุมาตราในวงเล็บ: (1) (2/1) (3 ทวิ) (2 หรือ 3) (2, 3 หรือ 4)
    def sub(m):
        inner = m.group(1).strip()
        if re.fullmatch(r'[ก-ฮ]', inner): return ' ข้อ ' + inner + ' '
        if re.fullmatch(r'[0-9๐-๙/ ,]+(?:\s*(?:ทวิ|ตรี|จัตวา|เบญจ|ฉ|สัตต|อัฏฐ|นว|ทศ))?(?:\s*(?:หรือ|และ)\s*[0-9๐-๙/ ]+)?', inner):
            return ' อนุมาตรา ' + nums(inner) + ' '
        return m.group(0)
    r = re.sub(r'\(([^()]{1,24})\)', sub, r)
    r = re.sub(r'ฉบับที่\s*', 'ฉบับที่ ', r)
    r = nums(r)
    r = re.sub(r'ๆ(?=[ก-ฮเแโใไ])', 'ๆ ', r)
    r = re.sub(r'\s*,\s*', ', ', r)
    return re.sub(r'\s{2,}', ' ', r).strip()
if __name__ == '__main__':
    A = json.load(open(sys.argv[1]))
    for law in A:
        for s in A[law]['secs']:
            s['read'] = [clean(r) for r in s['read']]
    json.dump(A, open(sys.argv[2], 'w'), ensure_ascii=False)
    import collections
    left = collections.Counter(ch for law in A for s in A[law]['secs'] for r in s['read'] for ch in re.findall(r'[0-9๐-๙A-Za-z<>\[\]]', r))
    print('left non-Thai chars', dict(left.most_common(12)))
