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
def fname(no): return re.sub(r'[^0-9A-Za-z๐-๙ก-ฮ]+','-',str(no)).strip('-')
def split(t,mx):
    t=t.strip();out=[]
    while len(t)>mx:
        w=t[:mx];cut=-1
        for pat in (r'\s(?=\()',r'[;:]\s',r'\s'):
            ms=[m.start() for m in re.finditer(pat,w) if m.start()>mx*0.4]
            if ms: cut=ms[-1];break
        if cut<1: cut=mx
        out.append(t[:cut].strip());t=t[cut:].strip()
    if t: out.append(t)
    return out
def synth(t,mx=70):   # ท่อนยาว ~180 ตัวอักษรทำให้เสียงเพี้ยน (ตรวจด้วย ASR) จึงสังเคราะห์ทีละท่อนสั้น
    try:
        if len(t)>mx: raise ValueError('long')
        return [tts.generate(t)]
    except ValueError:
        if mx<20: raise
        return [x for p in split(t,max(20,min(mx,len(t))//2 if len(t)<=mx else mx)) for x in synth(p,mx if len(p)<len(t) else mx//2)]
sil=lambda s: np.zeros(int(SR*s),dtype=np.float32)
q=[(law,L[law]['title'],s) for law in only for s in L[law]['secs']]
for n,(law,title,s) in enumerate(q):
    if n%nw!=wid: continue
    d=os.path.join(OUT,law,'th');os.makedirs(d,exist_ok=True);mp3=os.path.join(d,fname(s['no'])+'.mp3')
    if os.path.exists(mp3) and os.path.exists(mp3+'.json'): continue
    t0=time.time();parts=[];marks=[];pos=0
    for li,line in enumerate(s['read']):
        marks.append(round(pos/SR,2))
        segs=synth(line)
        for k,a in enumerate(segs):
            parts.append(a.astype(np.float32));pos+=len(a)
            if k<len(segs)-1: g=sil(0.25);parts.append(g);pos+=len(g)
        g=sil(0.6 if li==0 else (0.3 if li==len(s['read'])-1 else 1.0));parts.append(g);pos+=len(g)
    a=np.concatenate(parts);pk=np.abs(a).max()
    if pk>0: a=a*(0.89/pk)
    pcm=(np.clip(a,-1,1)*32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','40k','-id3v2_version','0',mp3+'.part.mp3'],input=pcm,check=True)
    os.replace(mp3+'.part.mp3',mp3)
    dur=round(len(a)/SR,2)
    json.dump({'law':law,'no':s['no'],'lang':'th','title':title,'lines':s['show'],'read':s['read'],'marks':marks,'dur':dur,'chars':sum(map(len,s['read'])),
               'engine':'kokoro-thai','voice':'thai_som','license':'Apache-2.0','speed':SPEED},open(mp3+'.json','w'),ensure_ascii=False)
    print(time.strftime('%H:%M:%S'),'OK',law,s['no'],dur,'s',round(time.time()-t0,1),'cpu',flush=True)
print('END worker',wid,flush=True)
