// โครงสร้างมาตรา (วรรค / อนุมาตรา / อนุมาตราย่อย / หมายเหตุ) ด้วยตรรกะเดียวกับหน้าเว็บ (lawHtml + splitInlineItems รุ่น v8)
// เพื่อให้เสียงและข้อความบนจอแบ่งโครงสร้างตรงกัน  ใช้: IDS=K01,K02 OUTF=struct3.json node struct3.js
const fs=require('fs'),zlib=require('zlib'),R='/home/user/JFCPA/thai-law-library';
const TH_DIG='๐๑๒๓๔๕๖๗๘๙',TH_LETTERS='กขคงจฉชซฌญฎฏฐฑฒณดตถทธนบปผฝพฟภมยรลวศษสหฬอฮ';
const ard=s=>String(s).replace(/[๐-๙]/g,d=>String(TH_DIG.indexOf(d)));
const src=fs.readFileSync(R+'/src/24f_v8.js','utf8');
const i0=src.indexOf('splitInlineItems = function (line) {'),i1=src.indexOf('\n  };',i0)+5;
let splitInlineItems;eval(src.slice(i0,i1));
const idx=JSON.parse(zlib.gunzipSync(fs.readFileSync(R+'/db/index.json.gz'))).laws,out={};
for(const id of (process.env.IDS||'K01').split(',')){
  const L=idx.find(l=>l.id===id),secs=JSON.parse(zlib.gunzipSync(fs.readFileSync(R+'/db/s'+String(L.shard).padStart(3,'0')+'.json.gz'))).find(x=>x.id===id).s;
  out[id]={title:L.title,secs:secs.map(a=>{
    const raw=String(a[2]||'').replace(/\r\n?/g,' ').split(/\n+/).map(s=>s.trim()).filter(Boolean),lines=[];
    raw.forEach(ln=>splitInlineItems(ln).forEach(x=>lines.push(x)));
    const units=lines.map(ln=>({k:/^\(\s*[0-9๐-๙]+\s*\)|^[0-9๐-๙]+\)/.test(ln)?'item':/^\(\s*[ก-ฮ]\s*\)/.test(ln)?'sub':/^\(เนื้อความ|^\[|^หมายเหตุ/.test(ln)?'note':'p',t:ln}));
    return {no:a[0],head:a[1],units,paras:units.filter(u=>u.k==='p').length};})};
  const S=out[id].secs;console.log(id,L.title,S.length,'multi-para',S.filter(s=>s.paras>1).length,'items',S.reduce((n,s)=>n+s.units.filter(u=>u.k==='item').length,0),'subs',S.reduce((n,s)=>n+s.units.filter(u=>u.k==='sub').length,0),'notes',S.reduce((n,s)=>n+s.units.filter(u=>u.k==='note').length,0));
}
fs.writeFileSync(process.env.OUTF||'struct3.json',JSON.stringify(out));
