// โหลดฟังก์ชันข้อความอ่านจากเครื่องเสียงเดิม (src/*.gs) แล้วสร้างข้อความอ่านของทุกมาตรา
const fs=require('fs'),vm=require('vm'),zlib=require('zlib'),path=require('path');
const R=path.resolve(__dirname,'..','..');
const ctx={PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},console};
vm.createContext(ctx);
const pick=(file,names)=>{const src=fs.readFileSync(path.join(R,'src',file),'utf8');
  // ดึงเฉพาะส่วนประกาศที่ต้องการ (เริ่มที่ชื่อ จบที่บรรทัดถัดไปที่เริ่มคอลัมน์ 0 ด้วย function/var/ /*)
  const lines=src.split('\n');let out=[];
  names.forEach(n=>{const re=new RegExp('^(function '+n+'\\(|var '+n+' )');let i=lines.findIndex(l=>re.test(l));if(i<0)throw n;
    let j=i+1;while(j<lines.length&&!/^(function |var |\/\*|\/\*\*)/.test(lines[j]))j++;out.push(lines.slice(i,j).join('\n'));});
  return out.join('\n');};
vm.runInContext((pick('0zzi_v29voice.gs',['V29','V29_ABBR','v29Dig_','V29_N','v29Num_','v29SecNo_','v29Norm_','V29_ORD','v29Lines_','v29MergeLines_']).replace('x.slice(0, 4200)','x'))
 +'\n'+pick('0zzk_v30voice.gs',['V30','v30Split_','v30ForBotnoi_'])+'\n'+pick('0zzo_v32.gs',['V32'])
 +'\nthis.v29Lines_=v29Lines_;this.v30Split_=v30Split_;this.v30ForBotnoi_=v30ForBotnoi_;this.V30=V30;this.V32=V32;',ctx);
const idx=JSON.parse(zlib.gunzipSync(fs.readFileSync(R+'/db/index.json.gz'))).laws;
const out={};
for(const id of ['K04','K03']){const L=idx.find(l=>l.id===id);
  const sh=JSON.parse(zlib.gunzipSync(fs.readFileSync(R+'/db/'+('s'+String(L.shard).padStart(3,'0'))+'.json.gz')));
  const secs=sh.find(x=>x.id===id).s;
  out[id]={title:L.title,secs:secs.map((a,i)=>{const s={no:a[0],head:a[1],text:a[2]};const lx=ctx.v29Lines_(L.title,s,'');
    return {i,no:s.no,read:lx.read,show:lx.show,chunks:lx.read.map(r=>ctx.v30Split_(r,ctx.V30.botnoiMax).map(ctx.v30ForBotnoi_)),textLen:s.text.length};})};
  console.log(id,L.title,out[id].secs.length);}
console.log('pace',ctx.V32.pace,'gap',ctx.V30.gapHead,ctx.V30.gapLine);
fs.writeFileSync(process.argv[2]||'lines.json',JSON.stringify(out));
const s=out.K04.secs[0];console.log(JSON.stringify(s).slice(0,900));
let n=0,c=0;for(const k in out)for(const s of out[k].secs)for(const ch of s.chunks){n+=ch.length;c+=ch.join('').length;}console.log('calls',n,'chars',c);
