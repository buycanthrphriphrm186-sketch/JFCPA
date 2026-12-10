"""ตรวจไฟล์เสียงทีละมาตรา ตามลำดับ (ไฟล์มีจริง → เปิดได้ → เนื้อหาตรง → เล่นจนจบ) แล้วบันทึกผลลง kverify.json
สถานะ: VERIFIED / MISSING / INVALID / CONTENT_MISMATCH / PENDING"""
import json,os,re,sys,subprocess,difflib,time,numpy as np
from faster_whisper import WhisperModel
D=os.path.dirname(os.path.abspath(__file__));AUD=os.environ.get('OUT',os.path.join(D,'kaudio'));ST=os.path.join(AUD,'verify%s.json'%(('.'+os.environ['WID']) if os.environ.get('WID') else ''))
L=json.load(open(os.environ.get('LINES','lines.json')))
st=json.load(open(ST)) if os.path.exists(ST) else {}
THR=float(os.environ.get('THR','0.70'))
W=WhisperModel(os.environ.get('ASRM','small'),device='cpu',compute_type='int8',cpu_threads=int(os.environ.get('ATH','2')))
N=['ศูนย์','หนึ่ง','สอง','สาม','สี่','ห้า','หก','เจ็ด','แปด','เก้า'];U=['','สิบ','ร้อย','พัน','หมื่น','แสน']
def num(s):
    n=int(s)
    if n==0: return 'ศูนย์'
    if n>=10**6: return num(str(n//10**6))+'ล้าน'+(num(str(n%10**6)) if n%10**6 else '')
    s=str(n);o=''
    for i,c in enumerate(s):
        d=int(c);p=len(s)-i-1
        if not d: continue
        o+= 'สิบ' if (p==1 and d==1) else 'ยี่สิบ' if (p==1 and d==2) else 'เอ็ด' if (p==0 and d==1 and len(s)>1) else N[d]+U[p]
    return o
def norm(t): return re.sub(r'[^ก-๙]','',re.sub(r'\d+',lambda m:num(m.group()),t.translate(str.maketrans('๐๑๒๓๔๕๖๗๘๙','0123456789'))))
def asr(seg,maxw=8.0):
    """ถอดเสียงทีละช่วงสั้น (ตัดที่ช่วงเงียบระหว่างท่อนที่สร้าง) เพราะ whisper ถอดช่วงยาวเกิน ~30 วินาทีแล้วหยุด/เพี้ยน"""
    fr=320;n=len(seg)//fr
    if n==0: return ''
    rms=np.sqrt((seg[:n*fr].reshape(n,fr)**2).mean(1));quiet=rms<max(0.01,float(np.median(rms))*0.08)
    cuts=[];run=0
    for i,q in enumerate(quiet):
        run=run+1 if q else 0
        if run==9: cuts.append(i-4)            # กลางช่วงเงียบ ≥ 0.18 วินาที
    pts=[0];last=0
    for c in cuts+[n]:
        if (c-last)*fr/16000>maxw and pts[-1]!=last: pts.append(last)
        last=c
    pts.append(n);out=[]
    for a,b in zip(pts,pts[1:]):
        piece=seg[a*fr:b*fr]
        if len(piece)<1600: continue
        out.append(''.join(x.text for x in W.transcribe(piece,language='th',beam_size=1,condition_on_previous_text=False,vad_filter=False)[0]))
    return ' '.join(out)
def fname(no): return re.sub(r'[^0-9A-Za-z๐-๙ก-ฮ]+','-',str(no)).strip('-')
def phon(heard,want):
    from pythainlp.transliterate import romanize
    from pythainlp.tokenize import word_tokenize
    R=lambda t:''.join(romanize(w,engine='royin') for w in word_tokenize(norm(t),engine='newmm'))
    a,b=R(heard),R(want)
    return round(sum(x.size for x in difflib.SequenceMatcher(None,a,b,autojunk=False).get_matching_blocks())/max(1,len(b)),3)
def check(law,s):
    f=os.path.join(AUD,law,'th',fname(s['no'])+'.mp3');r={'file':os.path.relpath(f,AUD)}
    # 1) มีไฟล์จริง
    if not (os.path.exists(f) and os.path.exists(f+'.json')): r['status']='MISSING';return r
    r['size']=os.path.getsize(f)
    try: meta=json.load(open(f+'.json',encoding='utf-8'))
    except Exception as e: r.update(status='INVALID',why='meta: '+str(e));return r
    # 2) เปิดได้ (ffprobe อ่าน codec/ความยาว)
    p=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration:stream=codec_name,sample_rate,channels','-of','json',f],capture_output=True,text=True)
    try: info=json.loads(p.stdout);pdur=float(info['format']['duration']);codec=info['streams'][0]['codec_name']
    except Exception: r.update(status='INVALID',why='ffprobe: '+p.stderr[:200]);return r
    if codec!='mp3' or r['size']<2000: r.update(status='INVALID',why='codec/size');return r
    # 4) เล่นจนจบ: ถอดรหัสทั้งไฟล์ตั้งแต่ต้นจนจบ ต้องไม่มี error และได้ความยาวตรงกับ meta
    p=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','s16le','-ac','1','-ar','16000','-'],capture_output=True)
    pcm=np.frombuffer(p.stdout,dtype='<i2').astype(np.float32)/32768;ddur=len(pcm)/16000
    r.update(dur=round(ddur,2),probe=round(pdur,2),meta_dur=meta.get('dur'))
    if p.returncode or p.stderr.strip() or abs(ddur-meta['dur'])>0.3: r.update(status='INVALID',why='decode: rc=%s err=%s dur=%.2f/%.2f'%(p.returncode,p.stderr[:120],ddur,meta['dur']));return r
    # 3) เนื้อหาตรง: ข้อความใน meta ต้องตรงกับตัวบทปัจจุบัน + ถอดเสียงทีละบรรทัดเทียบกับข้อความอ่าน
    if meta.get('read')!=s['read'] or meta.get('no')!=s['no'] or meta.get('law')!=law: r.update(status='CONTENT_MISMATCH',why='meta text differs from law text');return r
    if meta.get('cmarks'):
        # ตรวจระดับท่อนสังเคราะห์: ทุกท่อนต้องมีความยาวเสียงสมเหตุสมผลกับจำนวนตัวอักษร (จับเสียงขาด/ยืด)
        # และถอดเสียงเทียบข้อความของท่อน: ท่อนแรกของทุกบรรทัด + ทุกท่อนลำดับคู่ (STEP) → ความครบ ≥ CTHR ต่อท่อน
        cm=meta['cmarks'];sims=[];bad=[]
        if ''.join(c[3] for c in cm).replace(' ','')!=''.join(s['read']).replace(' ',''): r.update(status='CONTENT_MISMATCH',why='chunks do not cover read text');return r
        step=int(os.environ.get('STEP','2'));cthr=float(os.environ.get('CTHR','0.60'))
        for ci,(li,a0,a1,ct) in enumerate(cm):
            cps=len(ct.replace(' ',''))/max(.01,a1-a0)
            if not (cps<=30 and (cps>=4 or len(ct.replace(' ',''))<15)): bad.append('chunk %d rate %.1f c/s'%(ci,cps))   # ท่อนสั้น (เช่น เลขมาตราที่อ่านช้าโดยตั้งใจ) ไม่ใช้เกณฑ์ขั้นต่ำ
            first=ci==0 or cm[ci-1][0]!=li
            if not (first or ci%step==0): continue
            seg=pcm[int(max(0,a0-.05)*16000):int((a1+.05)*16000)]
            b=norm(ct)
            if len(b)<12: continue   # ท่อนสั้นมาก (เช่น “(ยกเลิก)”) ASR ไม่มีบริบทพอ → ใช้การตรวจความยาวเสียงข้างบน
            rc=lambda t: round(sum(x.size for x in difflib.SequenceMatcher(None,norm(t),b,autojunk=False).get_matching_blocks())/len(b),3)
            txt=''.join(x.text for x in W.transcribe(seg,language='th',beam_size=1,condition_on_previous_text=False,vad_filter=False)[0]);v=rc(txt)
            if v<cthr:   # ถอดซ้ำแบบละเอียด (beam 5) ก่อนตัดสินว่าไม่ตรง
                txt=''.join(x.text for x in W.transcribe(seg,language='th',beam_size=5,condition_on_previous_text=False,vad_filter=False)[0]);v=max(v,rc(txt))
            if v<max(cthr,THR):   # เทียบตามเสียงอ่าน (ถอดเป็นอักษรโรมันแบบราชบัณฑิตฯ) เพื่อไม่นับคำพ้องเสียงที่ ASR สะกดผิด เช่น ศาล/สาร ค่า/ข้า ทรัพย์/ซับ
                pv=phon(txt,ct)
                if pv>=cthr: r.setdefault('phonetic',[]).append(ci)
                v=max(v,pv)
            sims.append(v)
            if ci==0: r['asr_head']=txt.strip()[:100]
            if v<cthr: bad.append('chunk %d asr %.2f'%(ci,v))
        r.update(sims=sims,min_sim=min(sims) if sims else 1.0,chunks=len(cm),asr_chunks=len(sims),mean_sim=round(sum(sims)/max(1,len(sims)),3))
        r['status']='VERIFIED' if not bad and r['mean_sim']>=THR else 'CONTENT_MISMATCH'
        if bad or r['status']!='VERIFIED': r['why']=('; '.join(bad[:4]) or 'mean asr %.2f < %.2f'%(r['mean_sim'],THR))
        return r
    marks=meta['marks']+[ddur];sims=[]
    for i,line in enumerate(s['read']):
        seg=pcm[int(marks[i]*16000):int(marks[i+1]*16000)]
        txt=asr(seg)
        a,b=norm(txt),norm(line)
        # ความครบของเนื้อหา = สัดส่วนตัวอักษรของข้อความที่ต้องอ่านซึ่งพบตามลำดับในผลถอดเสียง (ไม่หักคะแนนจากคำเกินที่ ASR แต่งขึ้นเอง)
        sims.append(round(sum(x.size for x in difflib.SequenceMatcher(None,a,b,autojunk=False).get_matching_blocks())/len(b),3) if b else 1.0)
        if i==0: r['asr_head']=txt.strip()[:100]
    r['sims']=sims;r['min_sim']=min(sims)
    r['status']='VERIFIED' if min(sims)>=THR else 'CONTENT_MISMATCH'
    if r['status']!='VERIFIED': r['why']='asr similarity %.2f < %.2f'%(min(sims),THR)
    return r
only=(sys.argv[1] if len(sys.argv)>1 else 'K04,K03').split(',')
for law in only:
    for j,s in enumerate(L[law]['secs']):
        if os.environ.get('NW') and j%int(os.environ['NW'])!=int(os.environ['WID']): continue
        k=law+':'+s['no']
        if os.environ.get('KEYS') and k not in os.environ['KEYS'].split(','): continue
        f=os.path.join(AUD,law,'th',fname(s['no'])+'.mp3')
        if st.get(k,{}).get('status')=='VERIFIED' and os.path.exists(f) and st[k].get('size')==os.path.getsize(f): continue
        if os.environ.get('SHARE'):   # ตัวตรวจหลายตัวทำงานคู่กัน: ข้ามมาตราที่ตัวอื่นตรวจผ่าน/กำลังตรวจอยู่ (ไฟล์ขนาดเดียวกัน)
            import glob
            other=None
            for g in glob.glob(os.path.join(D,'kverify.*.json')):
                if os.path.abspath(g)==os.path.abspath(ST): continue
                try: o=json.load(open(g)).get(k)
                except Exception: o=None
                if o and o.get('status')=='VERIFIED' and os.path.exists(f) and o.get('size')==os.path.getsize(f): other=o;break
            lock=os.path.join(D,'vlock',k.replace(':','_').replace('/','_')+'.lock')
            if other: st[k]=other;continue
            os.makedirs(os.path.dirname(lock),exist_ok=True)
            try: fd=os.open(lock,os.O_CREAT|os.O_EXCL|os.O_WRONLY);os.close(fd)
            except FileExistsError:
                if time.time()-os.path.getmtime(lock)<3600: continue
        r=check(law,s);r['at']=time.strftime('%Y-%m-%d %H:%M:%S');st[k]=r
        print(r['at'],k,r['status'],r.get('min_sim',''),r.get('why',''),flush=True)
        json.dump(st,open(ST+'.tmp','w'),ensure_ascii=False);os.replace(ST+'.tmp',ST)
