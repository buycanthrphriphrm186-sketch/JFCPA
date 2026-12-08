// สร้างคลังคำถาม Game Center จากฐานข้อมูลกฎหมายของเว็บ → db/games/meta.json + db/games/g<n>.json.gz
// ใช้: node tools/games/build_bank.js   (อ่าน db/*.json.gz และ db/deka/index.json.gz ในเครื่อง ไม่เรียกบริการภายนอก)
// - ทุกคำถามมาจากข้อความตัวบท/ข้อมูลคำพิพากษาโดยตรง พร้อมแหล่งที่มา (กฎหมาย มาตรา เลขคำพิพากษา)
// - ตัดคำถามที่ข้อความ+คำตอบซ้ำกันข้ามเกมออก · กฎหมายแต่ละฉบับอยู่ในเกมเดียว
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const R = path.resolve(__dirname, '../..') + '/';
const { GC, gcBank } = require('./gamecore.js');
const idx = JSON.parse(zlib.gunzipSync(fs.readFileSync(R + 'db/index.json.gz'))).laws, LAW = {}; idx.forEach(l => LAW[l.id] = l);
// กฎหมายที่เกม 1–15 ใช้แล้ว (เทียบชื่อฐาน) → เกม 16/17/18/20 ใช้พระราชบัญญัติที่เหลือ แบ่งกันคนละชุด
const base = t => String(t).replace(/\((?:ฉบับ\s*)?Update[^)]*\)/g, '').replace(/\s+/g, ' ').trim();
const used = new Set(); GC.games.filter(g => g.n <= 15 && Array.isArray(g.src)).forEach(g => g.src.forEach(s => used.add(base(LAW[s[0]].title))));
const groups = {};
idx.filter(l => l.cat === 'พระราชบัญญัติ/พระราชกำหนด' && !/ยกเลิก/.test(l.status || '') && !/\(ฉบับที่/.test(l.title) && (l.n || 0) >= 8).forEach(l => { const b = base(l.title); if (!used.has(b)) (groups[b] = groups[b] || []).push(l); });
const pick = Object.values(groups).map(g => g.find(l => /Update ล่าสุด/.test(l.title)) || g.find(l => !/Update/.test(l.title)) || g.sort((a, b) => b.n - a.n)[0]).sort((a, b) => a.id < b.id ? -1 : 1);
const AUTO = [16, 17, 18, 20]; AUTO.forEach(n => GC.byN[n].src = []);
pick.forEach((l, i) => GC.byN[AUTO[i % 4]].src.push([l.id]));
const need = new Set(); GC.games.forEach(g => Array.isArray(g.src) && g.src.forEach(s => need.add(s[0]))); ['K01', 'K02', 'K03', 'K04', 'K05', 'K06'].forEach(x => need.add(x));
const SECS = {};
for (const f of fs.readdirSync(R + 'db').filter(f => /^s\d+\.json\.gz$/.test(f)))
  for (const L of JSON.parse(zlib.gunzipSync(fs.readFileSync(R + 'db/' + f)))) if (need.has(L.id)) SECS[L.id] = L.s.map(a => ({ id: L.id + '-' + a[0], no: String(a[0]), head: a[1] || '', text: a[2] || '', law: L.id }));
const NO = {}; Object.keys(SECS).forEach(l => { NO[l] = {}; SECS[l].forEach(s => NO[l][s.no] = s); });
const D = JSON.parse(zlib.gunzipSync(fs.readFileSync(R + 'db/deka/index.json.gz')));
const env = { secs: id => SECS[id] || [], law: id => LAW[id] ? { title: LAW[id].title.replace(/\s*\((?:ฉบับ\s*)?Update[^)]*\)/, ''), short: LAW[id].short || '' } : null, secByNo: (l, n) => NO[l] && NO[l][n], deka: () => D };
const seen = new Map(), meta = { ver: GC.ver, built: new Date().toISOString(), source: 'ฐานข้อมูลกฎหมายของเว็บ (db/*.json.gz) และ korakot/deka-bulk', levels: GC.levels, games: [] };
let total = 0, dupAll = 0;
fs.mkdirSync(R + 'db/games', { recursive: true });
for (const g of GC.games) {
  const all = [], lv = [];
  for (let l = 0; l < 4; l++) {
    let keep = 0, dup = 0;
    for (const q of gcBank(g, l, env)) {
      const sig = (q.q + '|' + JSON.stringify(q.opts ? q.opts[q.a] : q.items || q.left)).replace(/\s+/g, '');
      if (seen.has(sig)) { dup++; continue; } seen.set(sig, q.id);
      delete q.key; delete q.game; all.push(q); keep++;
    }
    lv.push(keep); dupAll += dup; total += keep;
  }
  const laws = Array.isArray(g.src) ? g.src.map(s => ({ id: s[0], title: (env.law(s[0]) || {}).title, range: s[1] ? [s[1], s[2]] : null })) : g.src;
  meta.games.push({ n: g.n, key: g.key, name: g.name, th: g.th, icon: g.icon, desc: g.desc, kind: g.kind || (g.src === 'deka' ? 'deka' : g.src === 'wheel' ? 'wheel' : 'std'), counts: lv, total: lv.reduce((a, b) => a + b, 0), laws: laws });
  if (all.length) fs.writeFileSync(R + 'db/games/g' + g.n + '.json.gz', zlib.gzipSync(JSON.stringify({ ver: GC.ver, n: g.n, q: all }), { level: 9 }));
  console.log(String(g.n).padStart(2), g.name.padEnd(34), lv.join(' / '), '=', lv.reduce((a, b) => a + b, 0), Array.isArray(g.src) ? '(' + g.src.length + ' laws)' : '');
}
meta.total = total; meta.dupRemoved = dupAll;
fs.writeFileSync(R + 'db/games/meta.json', JSON.stringify(meta));
console.log('TOTAL', total, 'duplicates removed', dupAll, 'missing', [...need].filter(x => !SECS[x]).length);
