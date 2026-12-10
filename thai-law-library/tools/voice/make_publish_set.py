# รวมชุดเผยแพร่: กฎหมายที่ตรวจชุดใหม่ผ่านครบ → kaudio · ที่ยังไม่ครบ → ชุดเดิมที่ทดสอบแล้ว (kaudio_v1) · กฎหมายที่ยังไม่มีชุดผ่านครบ → ไม่ใส่
import json,glob,os,re,sys
NEW=sys.argv[1].split(',');OLD=sys.argv[2].split(',') if len(sys.argv)>2 and sys.argv[2] else [];D=sys.argv[3] if len(sys.argv)>3 else 'pub'
L=json.load(open('bn/lines.json'));fn=lambda no:re.sub(r'[^0-9A-Za-z๐-๙ก-ฮ]+','-',no).strip('-')
S=[json.load(open(g)) for g in sorted(glob.glob('kverify.[0-9]*.json'))];old=json.load(open('kaudio_v1/verify.json'))
os.makedirs(D,exist_ok=True);m={};bad=[]
for law in NEW:
    p=os.path.join(D,law)
    if os.path.lexists(p): os.remove(p)
    os.symlink(os.path.abspath('kaudio/'+law),p)
    for s in L[law]['secs']:
        k=law+':'+s['no'];f='kaudio/%s/th/%s.mp3'%(law,fn(s['no']));sz=os.path.getsize(f) if os.path.exists(f) else -1
        x=next((st[k] for st in S if st.get(k,{}).get('status')=='VERIFIED' and st[k].get('size')==sz),None)
        if not x or json.load(open(f+'.json'))['read']!=s['read']: bad.append(k);continue
        m[k]=x
for law in OLD:
    p=os.path.join(D,law)
    if os.path.lexists(p): os.remove(p)
    os.symlink(os.path.abspath('kaudio_v1/'+law),p)
    for s in L[law]['secs']:
        k=law+':'+s['no'];f='kaudio_v1/%s/th/%s.mp3'%(law,fn(s['no']))
        if old.get(k,{}).get('status')!='VERIFIED' or old[k].get('size')!=os.path.getsize(f): bad.append(k);continue
        m[k]=old[k]
json.dump(m,open(os.path.join(D,'verify.json'),'w'),ensure_ascii=False);print('sections',len(m),'bad',len(bad),bad[:5])
