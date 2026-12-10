"""สร้างเสียงล่วงหน้าด้วย Kokoro-Thai (Apache-2.0, ไม่โคลนเสียงบุคคล) จากข้อความอ่านของระบบเสียงเดิม (v29Lines_)
ข้ามมาตราที่มีไฟล์แล้ว · ใช้ซ้ำได้: python kgen.py <worker> <nworkers> [K04,K03]"""
import json,os,re,sys,time,subprocess,numpy as np
os.environ.setdefault('OMP_NUM_THREADS','2')
from fastthaig2p import TTS
K=os.path.expanduser('~/.cache/kokoro_th/');SR=24000;SPEED=0.7
OUT=os.environ.get('OUT',os.path.join(os.path.dirname(os.path.abspath(__file__)),'kaudio'))
wid,nw=int(sys.argv[1]),int(sys.argv[2]);only=(sys.argv[3] if len(sys.argv)>3 else 'K04,K03').split(',')
L=json.load(open(os.environ.get('LINES','lines.json')))
tts=TTS(K+'kokoro_thai.onnx',K+'thai_som.npy',config_path=K+'config.json',speed=SPEED)
tts_slow=TTS(K+'kokoro_thai.onnx',K+'thai_som.npy',config_path=K+'config.json',speed=float(os.environ.get('NUMSPEED','0.6')))   # อ่านเลขมาตราช้าลง
def fname(no): return re.sub(r'[^0-9A-Za-z๐-๙ก-ฮ]+','-',str(no)).strip('-')
def split(t,mx):
    """ตัดข้อความเป็นท่อนไม่เกิน mx ตัวอักษร ที่ขอบเขตคำเท่านั้น (ช่องว่าง หรือขอบคำจากตัวตัดคำ pythainlp)
    ไม่ตัดหน้า ๆ และไม่ให้มีท่อนสั้นกว่า 15 ตัวอักษร (รวมกับท่อนก่อนหน้า)"""
    from pythainlp.tokenize import word_tokenize
    t=t.strip();out=[];gap=''
    while len(t)>mx:
        w=t[:mx];cut=-1
        for pat in (r'\s(?=อนุมาตรา\s)',r'\s(?=วรรค)',r'\s(?=\()',r'[;:,]\s',r'\s(?!ๆ)'):
            ms=[m.start() for m in re.finditer(pat,w) if m.start()>mx*0.4]
            if ms: cut=ms[-1];break
        if cut<1:
            pos=0;bs=[]
            for tok in word_tokenize(t[:mx+40],engine='newmm',keep_whitespace=True):
                pos+=len(tok);bs.append(pos)
            bs=[b for b in bs if mx*0.4<b<=mx and not t[b:b+1].strip()=='' and t[b:b+1]!='ๆ' and t[b:b+1] not in '่้๊๋ิีึืุูั็์ํะาำ']
            cut=bs[-1] if bs else mx
        gap=' ' if t[cut:cut+1].isspace() else ''
        out.append(t[:cut].strip());t=t[cut:].strip()
    if t:
        if out and len(t)<15: out[-1]=out[-1]+gap+t
        else: out.append(t)
    return out
def synth(t,mx=70):
    """สังเคราะห์ทีละท่อนสั้น (ท่อนจาก split ยาวได้ถึง mx+14 เมื่อรวมท่อนท้ายที่สั้น) · ถ้าหน่วยเสียงเกินขีดจำกัดของโมเดล แบ่งครึ่งซ้ำ"""
    out=[]
    for p in ([t] if len(t)<=mx else split(t,mx)):
        try: out.append((p,tts.generate(p)))
        except ValueError:
            if len(p)<30: raise
            out+=synth(p,len(p)//2)
    return out
sil=lambda s: np.zeros(int(SR*s),dtype=np.float32)
q=[(law,L[law]['title'],s) for law in only for s in L[law]['secs']]
QI=list(enumerate(q))
if os.environ.get('REV'): QI=QI[::-1]
for n,(law,title,s) in QI:
    if n%nw!=wid: continue
    if os.environ.get('KEYS') and law+':'+s['no'] not in os.environ['KEYS'].split(','): continue
    d=os.path.join(OUT,law,'th');os.makedirs(d,exist_ok=True);mp3=os.path.join(d,fname(s['no'])+'.mp3')
    if os.path.exists(mp3) and os.path.exists(mp3+'.json'): continue
    t0=time.time();parts=[];marks=[];cmarks=[];pos=0
    for li,line in enumerate(s['read']):
        marks.append(round(pos/SR,2))
        line=re.sub(r'\s{2,}',' ',line.replace('[',' ').replace(']',' ')).strip()
        if li==0 and ' มาตรา ' in line:   # หัวมาตรา: ชื่อกฎหมาย | เว้น | "มาตรา …" อ่านช้า
            h1,h2=line.rsplit(' มาตรา ',1);segs=[(h1,tts.generate(h1)),('มาตรา '+h2,tts_slow.generate('มาตรา '+h2))];gaps=[0.45]
        else:
            segs=synth(line,int(os.environ.get('MX','70')))
            gaps=[0.55 if re.match(r'(อนุมาตรา|วรรค)',segs[k+1][0]) else 0.3 for k in range(len(segs)-1)]
        for k,(ct,a) in enumerate(segs):
            cmarks.append([li,round(pos/SR,2),round((pos+len(a))/SR,2),ct])   # ท่อน: บรรทัด, เริ่ม, จบ, ข้อความที่สังเคราะห์
            parts.append(a.astype(np.float32));pos+=len(a)
            if k<len(segs)-1: g=sil(gaps[k]);parts.append(g);pos+=len(g)
        g=sil(0.6 if li==0 else (0.3 if li==len(s['read'])-1 else 1.0));parts.append(g);pos+=len(g)
    a=np.concatenate(parts);pk=np.abs(a).max()
    if pk>0: a=a*(0.89/pk)
    pcm=(np.clip(a,-1,1)*32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','40k','-id3v2_version','0',mp3+'.part.mp3'],input=pcm,check=True)
    os.replace(mp3+'.part.mp3',mp3)
    dur=round(len(a)/SR,2)
    json.dump({'law':law,'no':s['no'],'lang':'th','title':title,'lines':s['show'],'read':s['read'],'marks':marks,'cmarks':cmarks,'dur':dur,'chars':sum(map(len,s['read'])),
               'engine':'kokoro-thai','voice':'thai_som','license':'Apache-2.0','speed':SPEED},open(mp3+'.json','w'),ensure_ascii=False)
    print(time.strftime('%H:%M:%S'),'OK',law,s['no'],dur,'s',round(time.time()-t0,1),'cpu',flush=True)
print('END worker',wid,flush=True)
