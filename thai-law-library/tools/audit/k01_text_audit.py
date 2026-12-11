"""ตรวจความสมบูรณ์ภายในของตัวบท ป.พ.พ. (K01) ในฐานข้อมูลของเว็บ — ไม่แก้ข้อมูล รายงานอย่างเดียว
ตรวจ: ลำดับเลขมาตรา (ช่องว่าง/ซ้ำ), ข้อความว่าง, มาตราที่ยกเลิก, ลำดับอนุมาตรา (๑)(๒)… และ (ก)(ข)… ภายในมาตรา,
อักขระแปลกปลอม (แท็ก HTML, อักษรละติน, อักขระควบคุม), จำนวนวรรค/อนุมาตรา
ใช้: python3 tools/audit/k01_text_audit.py [LAW=K01]  → พิมพ์สรุป JSON"""
import gzip, json, re, sys, collections, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
LAW = sys.argv[1] if len(sys.argv) > 1 else 'K01'
TD = str.maketrans('๐๑๒๓๔๕๖๗๘๙', '0123456789')
idx = json.load(gzip.open(os.path.join(R, 'db', 'index.json.gz')))['laws']
L = next(l for l in idx if l['id'] == LAW)
secs = next(x for x in json.load(gzip.open(os.path.join(R, 'db', 's%03d.json.gz' % L['shard'])))  if x['id'] == LAW)['s']
rep = collections.OrderedDict(law=LAW, title=L['title'], source=L.get('source'), status=L.get('status'), entries=len(secs))
nos = [a[0] for a in secs]
rep['duplicates'] = [n for n, c in collections.Counter(nos).items() if c > 1]
base = sorted({int(re.match(r'\d+', n.translate(TD)).group()) for n in nos if re.match(r'\d+', n.translate(TD))})
rep['first'], rep['last'] = base[0], base[-1]
rep['missing_base_numbers'] = [k for k in range(base[0], base[-1] + 1) if k not in set(base)]
rep['inserted_sections'] = sum(1 for n in nos if not re.fullmatch(r'\d+', n.translate(TD)))
rep['empty_text'] = [a[0] for a in secs if not str(a[2] or '').strip()]
rep['repealed'] = [a[0] for a in secs if re.fullmatch(r'\s*\(?\s*ยกเลิก\s*\)?\s*', str(a[2] or ''))]
odd = collections.defaultdict(list); gaps = []; items = subs = paras = multi = 0
for no, head, text in secs:
    t = str(text or '')
    if re.search(r'<[^>]+>', t): odd['html'].append(no)
    if re.search(r'[A-Za-z]{2,}', t): odd['latin'].append(no)
    if re.search(r'[\x00-\x08\x0b-\x1f�]', t): odd['control'].append(no)
    lines = [x.strip() for x in t.split('\n') if x.strip()]
    p = sum(1 for x in lines if not x.startswith('(') and not x.startswith('['))
    paras += p; multi += p > 1
    ns = [int(m.translate(TD)) for m in re.findall(r'(?:^|\n)\s*\(([0-9๐-๙]+)\)', t)]
    ls = re.findall(r'(?:^|\n)\s*\(([ก-ฮ])\)', t)
    items += len(ns); subs += len(ls)
    if ns and ns != list(range(ns[0], ns[0] + len(ns))):
        # อนุมาตราขึ้นต้นบรรทัดต้องเรียงต่อกัน (อนุญาตเริ่มนับใหม่ที่ ๑ เมื่อมีหลายชุดในมาตราเดียว)
        runs_ok = all(b == a + 1 or b == 1 for a, b in zip(ns, ns[1:]))
        if not runs_ok: gaps.append((no, ns))
rep['line_start_items'] = items; rep['line_start_subitems'] = subs; rep['paragraph_lines'] = paras; rep['multi_paragraph_sections'] = multi
rep['item_sequence_gaps'] = gaps
rep['odd_characters'] = {k: v[:30] for k, v in odd.items()}
print(json.dumps(rep, ensure_ascii=False, indent=1))
