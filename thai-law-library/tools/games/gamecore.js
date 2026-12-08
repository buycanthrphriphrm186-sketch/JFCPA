/* ==========================================================================
   v41 — Thai Law Game Center: ตัวสร้างคำถามจากตัวบทจริง (ใช้ร่วมกันทั้งหน้าเว็บและสคริปต์นับคลัง)
   - ทุกคำถามสร้างจากข้อความตัวบทในฐานข้อมูลของเว็บ (หรือข้อมูลคำพิพากษา korakot/deka-bulk)
     คำตอบที่ถูก = ข้อความ/เลขมาตราจากต้นฉบับโดยตรง และทุกข้อแสดงแหล่งที่มา (กฎหมาย + มาตรา)
   - ไม่มีคำถามแต่งขึ้นเอง · ไม่นับซ้ำ: รหัสคำถาม = แฮชของ (ชนิด, กฎหมาย, มาตรา, ตำแหน่งข้อความ)
     และตัดคำถามที่ข้อความซ้ำกันข้ามเกมออก (ตรวจในสคริปต์นับคลัง)
   - ระดับความยาก 4 ระดับใช้รูปแบบคำถามต่างกันจริง ไม่ใช่เปลี่ยนชื่อระดับ
   ========================================================================== */
var GC = {
  ver: 1,
  /* แหล่งกฎหมายของแต่ละเกม (รหัสในฐานข้อมูลของเว็บ) · range = ช่วงเลขมาตรา */
  games: [
    { n: 1, key: 'const', name: 'Constitutional Law Challenge', th: 'รัฐธรรมนูญ', icon: 'scale', src: [['C20']], desc: 'รัฐธรรมนูญแห่งราชอาณาจักรไทย พุทธศักราช 2560: สิทธิเสรีภาพ อำนาจอธิปไตย รัฐสภา คณะรัฐมนตรี ศาล องค์กรอิสระ' },
    { n: 2, key: 'crim', name: 'Criminal Law Master', th: 'กฎหมายอาญา', icon: 'book', src: [['K02']], desc: 'ประมวลกฎหมายอาญา: หลักทั่วไป เจตนา ประมาท ตัวการ ผู้สนับสนุน เหตุยกเว้นความผิด/โทษ และโทษ' },
    { n: 3, key: 'civil', name: 'Civil Law Challenge', th: 'กฎหมายแพ่งและพาณิชย์', icon: 'book', src: [['K01', 1, 1434]], desc: 'ประมวลกฎหมายแพ่งและพาณิชย์ บรรพ 1–4: บุคคล นิติกรรม หนี้ สัญญา ทรัพย์สิน ละเมิด ซื้อขาย เช่า' },
    { n: 4, key: 'crimpro', name: 'Criminal Procedure Challenge', th: 'วิธีพิจารณาความอาญา', icon: 'book', src: [['K04']], desc: 'ประมวลกฎหมายวิธีพิจารณาความอาญา: สอบสวน จับ ค้น ควบคุม ฝากขัง ฟ้อง พิจารณา พยาน พิพากษา อุทธรณ์ ฎีกา' },
    { n: 5, key: 'civpro', name: 'Civil Procedure Challenge', th: 'วิธีพิจารณาความแพ่ง', icon: 'book', src: [['K03']], desc: 'ประมวลกฎหมายวิธีพิจารณาความแพ่ง: เขตอำนาจศาล คำฟ้อง คำให้การ พยานหลักฐาน พิพากษา อุทธรณ์ ฎีกา บังคับคดี' },
    { n: 6, key: 'drug', name: 'Drug Law Knowledge', th: 'กฎหมายยาเสพติด', icon: 'book', src: [['K08']], desc: 'ประมวลกฎหมายยาเสพติด: บทนิยาม การจัดประเภท หน่วยงาน มาตรการทางกฎหมาย ความรับผิด' },
    { n: 7, key: 'tax', name: 'Tax Law Challenge', th: 'กฎหมายภาษีอากร', icon: 'book', src: [['K05']], desc: 'ประมวลรัษฎากร: ภาษีเงินได้ ภาษีมูลค่าเพิ่ม ภาษีธุรกิจเฉพาะ อากรแสตมป์ การประเมิน การอุทธรณ์' },
    { n: 8, key: 'mil', name: 'Military Law Challenge', th: 'กฎหมายทหาร', icon: 'book', src: [['K07']], desc: 'ประมวลกฎหมายอาญาทหาร: หลักกฎหมายทหาร ความรับผิด และบทบัญญัติที่เกี่ยวข้อง' },
    { n: 9, key: 'admin', name: 'Administrative Law Challenge', th: 'กฎหมายปกครอง', icon: 'book', src: [['A07'], ['A10'], ['A03']], desc: 'วิธีปฏิบัติราชการทางปกครอง · จัดตั้งศาลปกครองฯ · ความรับผิดทางละเมิดของเจ้าหน้าที่' },
    { n: 10, key: 'labor', name: 'Labor Law Challenge', th: 'กฎหมายแรงงาน', icon: 'book', src: [['A05'], ['L4cb2b02775'], ['Ld79eb0cd40']], desc: 'คุ้มครองแรงงาน · แรงงานสัมพันธ์ · ประกันสังคม' },
    { n: 11, key: 'land', name: 'Land Law Challenge', th: 'กฎหมายที่ดิน', icon: 'book', src: [['K06']], desc: 'ประมวลกฎหมายที่ดิน: กรรมสิทธิ์ การครอบครอง เอกสารสิทธิ การจดทะเบียน' },
    { n: 12, key: 'ip', name: 'Intellectual Property Challenge', th: 'ทรัพย์สินทางปัญญา', icon: 'book', src: [['L45a7bb4711'], ['L9872beab21'], ['La4ad3af3dc'], ['L62e894e028']], desc: 'ลิขสิทธิ์ · สิทธิบัตร · เครื่องหมายการค้า · ความลับทางการค้า' },
    { n: 13, key: 'consumer', name: 'Consumer Protection Challenge', th: 'คุ้มครองผู้บริโภค', icon: 'book', src: [['L06f1fe9c10'], ['L6411e5377b'], ['L54fc220693']], desc: 'คุ้มครองผู้บริโภค · ข้อสัญญาที่ไม่เป็นธรรม · ความรับผิดต่อความเสียหายจากสินค้าที่ไม่ปลอดภัย' },
    { n: 14, key: 'family', name: 'Family and Inheritance Challenge', th: 'ครอบครัวและมรดก', icon: 'book', src: [['K01', 1435, 1755]], desc: 'ป.พ.พ. บรรพ 5–6: การสมรส การหย่า บิดามารดากับบุตร อำนาจปกครอง พินัยกรรม ทายาท การแบ่งมรดก' },
    { n: 15, key: 'deka', name: 'Supreme Court Judgment Analysis', th: 'คำพิพากษาศาลฎีกา', icon: 'scale', src: 'deka', desc: 'คำพิพากษาศาลฎีกากับบทบัญญัติที่ศาลอ้างอิง (ข้อมูลคำพิพากษา korakot/deka-bulk) ทุกข้อระบุเลขคำพิพากษา' },
    { n: 16, key: 'term', name: 'Legal Terminology Challenge', th: 'ศัพท์กฎหมาย', icon: 'book', src: [['A02'], ['A08'], ['A01'], ['A09'], ['A04'], ['A06'], ['A11'], ['A12']], kind: 'term', desc: 'บทนิยามศัพท์กฎหมายจากพระราชบัญญัติต่าง ๆ: ความหมาย คำที่ใกล้เคียง และการใช้ในบริบท' },
    { n: 17, key: 'case', name: 'Legal Case Scenario', th: 'สถานการณ์ทางกฎหมาย', icon: 'book', src: [['A01'], ['A06'], ['A02'], ['A08'], ['A12'], ['A11']], kind: 'case', desc: 'อ่านลักษณะการกระทำที่บทกฎหมายกำหนดเป็นความผิด แล้วเลือกบทบัญญัติ/โทษที่เกี่ยวข้อง' },
    { n: 18, key: 'time', name: 'Legal Timeline Challenge', th: 'เรียงลำดับบทบัญญัติ', icon: 'list', src: [['A04'], ['A10'], ['A09']], kind: 'order', desc: 'เรียงลำดับบทบัญญัติขั้นตอนตามกฎหมาย (ศาลเยาวชนฯ · ศาลปกครอง · ล้มละลาย) ตามลำดับมาตราจริง' },
    { n: 19, key: 'wheel', name: 'Legal Wheel Challenge', th: 'วงล้อกฎหมาย', icon: 'refresh', src: 'wheel', desc: 'หมุนวงล้อสุ่มหมวดกฎหมาย แล้วตอบคำถามจากคลังของหมวดนั้น (ใช้คลังคำถามของเกมอื่น ไม่ใช่คลังแยก)' },
    { n: 20, key: 'logic', name: 'Legal Mind and Logic Challenge', th: 'ตรรกะทางกฎหมาย', icon: 'book', src: [['L125f125c85'], ['A09'], ['A08'], ['A02']], kind: 'logic', desc: 'ถูก/ผิด และจับคู่: ตรวจข้อความที่ถูกแก้ตัวเลข จับคู่ศัพท์กับความหมาย และจับคู่มาตรากับบทบัญญัติ' }
  ],
  levels: ['ง่ายมาก', 'ง่าย', 'ยากปานกลาง', 'ยากมาก']
};
GC.byN = {}; GC.games.forEach(function (g) { GC.byN[g.n] = g; });
function gcHash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
function gcRng(seed) { var a = 0; for (var i = 0; i < seed.length; i++) a = (Math.imul(a, 31) + seed.charCodeAt(i)) | 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gcShuffle(arr, rnd) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }   // Fisher–Yates
function gcSecNo(no) { var m = String(no).match(/\d+/); return m ? Number(m[0]) : 0; }
function gcClean(t) { return String(t || '').replace(/<[^>]*>/g, '').replace(/\[[^\]]*\]/g, ' ').replace(/[ \t ]+/g, ' ').trim(); }
function gcRepealed(t) { return /^\(?\s*ยกเลิก\s*\)?$/.test(gcClean(t)) || gcClean(t).length < 25; }
/* ย่อหน้า + อนุมาตรา (แยก "(๑)… (๒)…" ที่อยู่บรรทัดเดียวกัน) */
function gcParas(t) {
  var out = [];
  gcClean(t).split(/\n+/).forEach(function (ln) {
    var cut = ln.split(/\s(?=\(\s*[0-9๐-๙]{1,3}\s*\)\s*[ก-๙])/);
    cut.forEach(function (x) { x = x.trim(); if (x.length >= 30) out.push(x); });
  });
  return out;
}
var GC_DEF = /[“"]([^”"\n]{1,60})[”"]\s*(?:ให้)?หมาย(?:ความ(?:ว่า|ถึง|รวมถึง|รวม)|ถึง)\s*([^“"\n]{12,320}?)(?=\s*(?:\(\s*[0-9๐-๙]{1,3}\s*\)\s*)?[“"]|$)/g;
function gcDefs(t) { var out = [], m; t = gcClean(t); GC_DEF.lastIndex = 0; while ((m = GC_DEF.exec(t))) { var mean = m[2].replace(/\s*\(\s*[0-9๐-๙]{1,3}\s*\)\s*$/, '').replace(/\s*[0-9๐-๙]+\s*\.?\s*$/, '').trim(); if (mean.length >= 12) out.push({ term: m[1].trim(), mean: mean, at: m.index }); } return out; }
var GC_NUMW = '(?:[0-9๐-๙][0-9๐-๙,]*|(?:หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|ยี่|เอ็ด|ร้อย|พัน|หมื่น|แสน|ล้าน)+)';
var GC_NUM = new RegExp('(' + GC_NUMW + ')\\s*(ปี|เดือน|วัน|บาท|ชั่วโมง)', 'g');
function gcNums(t) { var out = [], m; GC_NUM.lastIndex = 0; while ((m = GC_NUM.exec(t))) out.push({ v: m[1], u: m[2], at: m.index, len: m[0].length }); return out; }
function gcCut(t, n) { t = String(t); return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + ' …' : t; }
function gcLawShort(L) { return (L && (L.short || L.title)) || ''; }
/* ---------- รายการ "รายการต้นทาง" ของแต่ละเกม (ใช้ทั้งนับคลังและสุ่ม) ---------- */
function gcSections(g, env) {
  var out = [];
  (g.src || []).forEach(function (sd) {
    var list = env.secs(sd[0]) || [];
    list.forEach(function (s) { var k = gcSecNo(s.no); if (sd[1] && (k < sd[1] || k > sd[2])) return; if (!gcRepealed(s.text)) out.push(s); });
  });
  return out;
}
/* สร้างคลังคำถามทั้งหมดของเกม g ระดับ lvl (0–3) · คืนรายการคำถาม (ยังไม่สุ่ม) */
function gcBank(g, lvl, env) {
  if (g.src === 'wheel') return [];
  if (g.src === 'deka') return gcDekaBank(lvl, env);
  var secs = gcSections(g, env), Q = [], law = function (s) { return env.law(s.law) || {}; };
  var push = function (q) { q.id = g.n + '.' + lvl + '.' + gcHash(q.key); q.game = g.n; q.lvl = lvl; Q.push(q); };
  var byLaw = {}; secs.forEach(function (s) { (byLaw[s.law] = byLaw[s.law] || []).push(s); });
  var kind = g.kind || 'std';
  if (kind === 'std' || kind === 'term') {
    if (lvl === 0 || kind === 'term') {
      /* บทนิยาม: คำ → ความหมาย (term: 4 ระดับเป็น 4 รูปแบบ) */
      var defs = []; secs.forEach(function (s) { gcDefs(s.text).forEach(function (d, i) { defs.push({ s: s, d: d, i: i }); }); });
      defs.forEach(function (x, k) {
        if (kind === 'term' && (k % 4) !== lvl) return;   // แต่ละบทนิยามใช้ในระดับเดียว ไม่ซ้ำข้ามระดับ
        var same = defs.filter(function (y) { return y !== x && y.d.term !== x.d.term && y.d.mean !== x.d.mean; });
        if (same.length < 3) return;
        var pick = gcPickNear(same, x, lvl, function (y) { return y.d.mean; }, x.d.mean);
        var L = law(x.s), base = { key: 'def|' + x.s.id + '|' + x.i, src: { law: x.s.law, no: x.s.no, id: x.s.id, title: L.title }, expl: '“' + x.d.term + '” หมายความว่า ' + x.d.mean };
        if (kind === 'term' && lvl === 1) push(Object.assign(base, { t: 'mc', q: 'ข้อความต่อไปนี้คือบทนิยามของคำใด\n“' + gcCut(x.d.mean, 260) + '”', opts: [x.d.term].concat(pick.map(function (y) { return y.d.term; })), a: 0 }));
        else if (kind === 'term' && lvl === 2) {
          var other = same.filter(function (y) { return y.s.law !== x.s.law; }); if (other.length < 3) return;
          var lawsOpt = []; other.forEach(function (y) { var t = (env.law(y.s.law) || {}).title; if (t && t !== L.title && lawsOpt.indexOf(t) < 0) lawsOpt.push(t); });
          if (lawsOpt.length < 3) return;
          push(Object.assign(base, { t: 'mc', q: 'คำว่า “' + x.d.term + '” ที่ “หมายความว่า ' + gcCut(x.d.mean, 160) + '” เป็นบทนิยามในกฎหมายฉบับใด', opts: [L.title].concat(lawsOpt.slice(0, 3)), a: 0 }));
        }
        else push(Object.assign(base, { t: 'mc', q: 'ตาม' + (L.title || '') + ' มาตรา ' + x.s.no + ' คำว่า “' + x.d.term + '” หมายความว่าอย่างไร', opts: [gcCut(x.d.mean, 240)].concat(pick.map(function (y) { return gcCut(y.d.mean, 240); })), a: 0 }));
      });
      if (kind === 'term') return Q;
      /* โครงสร้างกฎหมาย: มาตรา N อยู่ใน บรรพ/ลักษณะ/หมวด/ส่วน ใด (หัวข้อจากฐานข้อมูล) */
      Object.keys(byLaw).forEach(function (lid) {
        var heads = []; byLaw[lid].forEach(function (s) { var h = gcClean(s.head); if (/^(บรรพ|ลักษณะ|หมวด|ส่วน)/.test(h) && heads.indexOf(h) < 0) heads.push(h); });
        if (heads.length < 4) return;
        byLaw[lid].forEach(function (s, i) {
          var h = gcClean(s.head); if (!/^(บรรพ|ลักษณะ|หมวด|ส่วน)/.test(h) || i % 2) return;   // ทุกมาตราที่สอง เพื่อไม่ให้ข้อถามซ้ำแบบเดียวกันมากเกินไป
          var o = gcShuffle(heads.filter(function (x) { return x !== h; }), gcRng(s.id)).slice(0, 3), L = law(s);
          push({ key: 'head|' + s.id, t: 'mc', q: L.title + ' มาตรา ' + s.no + ' อยู่ในส่วนใดของกฎหมาย', opts: [h].concat(o), a: 0, src: { law: s.law, no: s.no, id: s.id, title: L.title }, expl: 'มาตรา ' + s.no + ' อยู่ใน ' + h });
        });
      });
    }
    if (lvl === 1) {
      /* ระบุมาตรา: ย่อหน้าแรกของมาตรา → เลขมาตรา (ตัวเลือกจากกฎหมายฉบับเดียวกัน ห่างกันพอสมควร) */
      Object.keys(byLaw).forEach(function (lid) {
        var arr = byLaw[lid]; if (arr.length < 4) return;
        arr.forEach(function (s, i) {
          var p = gcParas(s.text)[0]; if (!p || p.length < 40) return;
          var far = [i - 7, i + 9, i + 17, i - 15, i + 25].map(function (j) { return arr[(j % arr.length + arr.length) % arr.length]; }).filter(function (y) { return y !== s && y.no !== s.no; });
          var o = []; far.forEach(function (y) { if (o.length < 3 && o.indexOf(y.no) < 0) o.push(y.no); }); if (o.length < 3) return;
          var L = law(s);
          push({ key: 'sec|' + s.id, t: 'mc', q: 'บทบัญญัติต่อไปนี้เป็นของ' + (L.title || '') + ' มาตราใด\n“' + gcCut(p, 300) + '”', opts: ['มาตรา ' + s.no].concat(o.map(function (n) { return 'มาตรา ' + n; })), a: 0, src: { law: s.law, no: s.no, id: s.id, title: L.title }, expl: 'มาตรา ' + s.no + ': ' + gcCut(p, 300) });
        });
      });
    }
    if (lvl === 2) {
      /* เติมตัวเลข: ระยะเวลา/จำนวนเงิน/อัตราโทษในตัวบท (ตัวเลือก = ค่าหน่วยเดียวกันจากมาตราอื่นของกฎหมายเดียวกัน) */
      Object.keys(byLaw).forEach(function (lid) {
        var pool = {}; byLaw[lid].forEach(function (s) { gcNums(gcClean(s.text)).forEach(function (x) { (pool[x.u] = pool[x.u] || []).indexOf(x.v) < 0 && pool[x.u].push(x.v); }); });
        byLaw[lid].forEach(function (s) {
          gcParas(s.text).forEach(function (p, pi) {
            gcNums(p).forEach(function (x, xi) {
              var dig = /[0-9๐-๙]/.test(x.v), alts = (pool[x.u] || []).filter(function (v) { return v !== x.v && /[0-9๐-๙]/.test(v) === dig; }); if (alts.length < 3) return;
              var rnd = gcRng(s.id + pi + xi), o = gcShuffle(alts, rnd).slice(0, 3);
              var start = Math.max(0, x.at - 140), end = Math.min(p.length, x.at + x.len + 100);
              var stem = (start ? '… ' : '') + p.slice(start, x.at) + '______ ' + x.u + p.slice(x.at + x.len, end) + (end < p.length ? ' …' : '');
              var L = law(s);
              push({ key: 'num|' + s.id + '|' + pi + '|' + xi, t: 'mc', q: 'เติมคำในช่องว่างให้ตรงตาม' + (L.title || '') + ' มาตรา ' + s.no + '\n' + stem, opts: [x.v + ' ' + x.u].concat(o.map(function (v) { return v + ' ' + x.u; })), a: 0, src: { law: s.law, no: s.no, id: s.id, title: L.title }, expl: gcCut(p, 420) });
            });
          });
        });
      });
    }
    if (lvl === 3) {
      /* วรรค/อนุมาตราที่อยู่กลางมาตรา → เลือกมาตราจากมาตราข้างเคียง (หมวดเดียวกัน แยกยาก) */
      Object.keys(byLaw).forEach(function (lid) {
        var arr = byLaw[lid]; if (arr.length < 5) return;
        arr.forEach(function (s, i) {
          var ps = gcParas(s.text); if (ps.length < 2) return;
          var near = [i - 1, i + 1, i - 2, i + 2, i + 3].map(function (j) { return arr[j]; }).filter(function (y) { return y && y.no !== s.no; });
          if (near.length < 3) return;
          ps.slice(1).forEach(function (p, k) {
            if (p.length < 40) return;
            var L = law(s);
            push({ key: 'para|' + s.id + '|' + (k + 1), t: 'mc', q: 'ข้อความต่อไปนี้เป็นวรรคหรืออนุมาตราของ' + (L.title || '') + ' มาตราใด (ตัวเลือกเป็นมาตราข้างเคียงกัน)\n“' + gcCut(p, 300) + '”', opts: ['มาตรา ' + s.no].concat(near.slice(0, 3).map(function (y) { return 'มาตรา ' + y.no; })), a: 0, src: { law: s.law, no: s.no, id: s.id, title: L.title }, expl: 'มาตรา ' + s.no + ': ' + gcCut(p, 300) });
          });
        });
      });
    }
    return Q;
  }
  if (kind === 'case') {
    /* บทกำหนดโทษ "ผู้ใด … ต้องระวางโทษ …" → ลักษณะการกระทำ (สถานการณ์) */
    var pen = []; secs.forEach(function (s) { gcParas(s.text).forEach(function (p, pi) { var m = p.match(/^(ผู้ใด)(.{36,320}?)\s*ต้องระวางโทษ(.{6,220})$/); if (m) pen.push({ s: s, pi: pi, act: (m[1] + m[2]).trim(), pun: ('ต้องระวางโทษ' + m[3]).trim() }); }); });
    pen.forEach(function (x, k) {
      if (k % 4 !== lvl) return;   // แต่ละบทลงโทษใช้ระดับเดียว
      var L = law(x.s), src = { law: x.s.law, no: x.s.no, id: x.s.id, title: L.title }, expl = x.act + ' ' + x.pun;
      var others = pen.filter(function (y) { return y !== x; }); if (others.length < 3) return;
      var rnd = gcRng(x.s.id + x.pi), base = { key: 'case|' + x.s.id + '|' + x.pi, src: src, expl: gcCut(expl, 420) };
      if (lvl === 0) { var lt = []; others.forEach(function (y) { var t = (env.law(y.s.law) || {}).title; if (t && t !== L.title && lt.indexOf(t) < 0) lt.push(t); }); if (lt.length < 3) return; push(Object.assign(base, { t: 'mc', q: 'สถานการณ์: ' + gcCut(x.act, 280) + '\nการกระทำนี้มีบทกำหนดโทษอยู่ในกฎหมายฉบับใด', opts: [L.title].concat(gcShuffle(lt, rnd).slice(0, 3)), a: 0 })); }
      else if (lvl === 1) push(Object.assign(base, { t: 'mc', q: 'สถานการณ์: ' + gcCut(x.act, 280) + '\nตาม' + L.title + ' ผู้กระทำต้องระวางโทษอย่างไร', opts: [gcCut(x.pun, 200)].concat(gcShuffle(others.filter(function (y) { return y.pun !== x.pun; }), rnd).slice(0, 3).map(function (y) { return gcCut(y.pun, 200); })), a: 0 }));
      else { var same = others.filter(function (y) { return y.s.law === x.s.law && y.s.no !== x.s.no; }); var nos = []; same.forEach(function (y) { if (nos.indexOf(y.s.no) < 0) nos.push(y.s.no); }); if (nos.length < 3) return; if (lvl === 3) nos.sort(function (a, b) { return Math.abs(gcSecNo(a) - gcSecNo(x.s.no)) - Math.abs(gcSecNo(b) - gcSecNo(x.s.no)); }); else nos = gcShuffle(nos, rnd); push(Object.assign(base, { t: 'mc', q: 'สถานการณ์: ' + gcCut(x.act, 280) + '\nการกระทำนี้เป็นความผิดตาม' + L.title + ' มาตราใด', opts: ['มาตรา ' + x.s.no].concat(nos.slice(0, 3).map(function (n) { return 'มาตรา ' + n; })), a: 0 })); }
    });
    return Q;
  }
  if (kind === 'order') {
    /* เรียงลำดับ 4 บทบัญญัติตามลำดับมาตรา · ระดับยิ่งยาก มาตรายิ่งอยู่ใกล้กัน */
    var gap = [40, 15, 5, 1][lvl];
    Object.keys(byLaw).forEach(function (lid) {
      var arr = byLaw[lid].filter(function (s) { return gcParas(s.text)[0]; }); if (arr.length < 3 * gap + 1) return;
      for (var i = 0; i + 3 * gap < arr.length; i += (lvl === 3 ? 4 : 1)) {
        var grp = [arr[i], arr[i + gap], arr[i + 2 * gap], arr[i + 3 * gap]], L = law(grp[0]);
        if (lvl < 3 && i % 4 !== lvl) continue;   // ชุดเริ่มต้นคนละชุดในแต่ละระดับ ไม่ซ้ำข้ามระดับ
        push({ key: 'ord|' + lid + '|' + lvl + '|' + i, t: 'order', q: 'เรียงบทบัญญัติต่อไปนี้ของ' + (L.title || '') + ' ตามลำดับมาตราจากน้อยไปมาก', items: grp.map(function (s) { return gcCut(gcParas(s.text)[0], 160); }), a: [0, 1, 2, 3], src: { law: lid, no: grp.map(function (s) { return s.no; }).join(', '), id: grp[0].id, title: L.title }, expl: grp.map(function (s) { return 'มาตรา ' + s.no; }).join(' → ') });
      }
    });
    return Q;
  }
  if (kind === 'logic') {
    if (lvl === 0 || lvl === 2) {
      /* ถูก/ผิด: ข้อความตัวบทจริง หรือถูกแก้ตัวเลขหนึ่งตำแหน่ง (ระดับ 3: แก้หน่วย/ค่าใกล้เคียง) */
      secs.forEach(function (s) { gcParas(s.text).forEach(function (p, pi) { var ns = gcNums(p); if (!ns.length || p.length > 360) return; var h = gcHash(s.id + '|' + pi); if ((parseInt(h, 36) % 2) !== (lvl === 0 ? 0 : 1)) return; var x = ns[0], truth = parseInt(gcHash(h), 36) % 2 === 0, L = law(s), alt;
        if (!truth) { var all = []; secs.forEach(function (y) { gcNums(gcClean(y.text)).forEach(function (z) { if (z.u === x.u && z.v !== x.v && all.indexOf(z.v) < 0) all.push(z.v); }); }); if (!all.length) return; alt = all[parseInt(h, 36) % all.length]; }
        var stmt = truth ? p : p.slice(0, x.at) + alt + ' ' + x.u + p.slice(x.at + x.len);
        push({ key: 'tf|' + s.id + '|' + pi, t: 'tf', q: 'ข้อความต่อไปนี้ตรงตาม' + L.title + ' มาตรา ' + s.no + ' หรือไม่\n“' + stmt + '”', opts: ['ถูก', 'ผิด'], a: truth ? 0 : 1, src: { law: s.law, no: s.no, id: s.id, title: L.title }, expl: 'ตัวบทจริง: ' + p }); }); });
    }
    if (lvl === 1 || lvl === 3) {
      /* จับคู่ 4 รายการ: ระดับ 2 = ศัพท์ ↔ ความหมาย · ระดับ 4 = มาตรา ↔ บทบัญญัติ */
      var pairs = [];
      if (lvl === 1) secs.forEach(function (s) { gcDefs(s.text).forEach(function (d, i) { pairs.push({ s: s, l: d.term, r: gcCut(d.mean, 140), k: s.id + '|' + i }); }); });
      else secs.forEach(function (s) { var p = gcParas(s.text)[0]; if (p) pairs.push({ s: s, l: 'มาตรา ' + s.no, r: gcCut(p, 140), k: s.id }); });
      for (var i = 0; i + 4 <= pairs.length; i += 4) {
        var grp = pairs.slice(i, i + 4); if (grp.some(function (x) { return x.s.law !== grp[0].s.law; })) continue;
        var L = law(grp[0].s);
        push({ key: 'match|' + lvl + '|' + grp.map(function (x) { return x.k; }).join(','), t: 'match', q: 'จับคู่ให้ถูกต้องตาม' + L.title, left: grp.map(function (x) { return x.l; }), right: grp.map(function (x) { return x.r; }), a: [0, 1, 2, 3], src: { law: grp[0].s.law, no: grp.map(function (x) { return x.s.no; }).join(', '), id: grp[0].s.id, title: L.title }, expl: grp.map(function (x) { return x.l + ' — ' + x.r; }).join('\n') });
      }
    }
    return Q;
  }
  return Q;
}
/* ตัวเลือกหลอก: ระดับยากเลือกข้อความที่ใกล้เคียงคำตอบ (คำซ้ำกันมาก) · ระดับง่ายเลือกแบบสุ่ม */
function gcPickNear(pool, x, lvl, get, ans) {
  var rnd = gcRng(String(ans).slice(0, 40));
  if (lvl < 2) return gcShuffle(pool, rnd).slice(0, 3);
  var w = {}; String(ans).split(/\s+/).forEach(function (t) { if (t.length > 1) w[t] = 1; });
  var sc = pool.map(function (y) { var s = 0; String(get(y)).split(/\s+/).forEach(function (t) { if (w[t]) s++; }); return [s, y]; });
  sc.sort(function (a, b) { return b[0] - a[0]; });
  return sc.slice(0, 3).map(function (z) { return z[1]; });
}
/* เกม 15: คำพิพากษาศาลฎีกา ↔ บทบัญญัติที่อ้างอิง (เฉพาะประมวลกฎหมายที่มีตัวบทในเว็บ) */
var GC_DEKA_LAW = { 'ป.อ.': 'K02', 'ป.พ.พ.': 'K01', 'ป.วิ.พ.': 'K03', 'ป.วิ.อ.': 'K04', 'ป.รัษฎากร': 'K05', 'ประมวลรัษฎากร': 'K05', 'ป.ที่ดิน': 'K06' };
function gcDekaBank(lvl, env) {
  var D = env.deka && env.deka(); if (!D) return [];
  var codes = D.laws.map(function (x) { return GC_DEKA_LAW[x[0]] || null; }), Q = [];
  D.recs.forEach(function (r) {
    if (!r[6] || !r[6].length) return;
    if ((r[0] % 4) !== lvl) return;   // แต่ละคำพิพากษาอยู่ในระดับเดียว
    var refs = r[6].map(function (x) { return { law: codes[x[0]], no: String(x[1]) }; }).filter(function (x) { return x.law && env.secByNo(x.law, x.no); });
    if (!refs.length) return;
    var x = refs[0], L = env.law(x.law) || {}, kind = r[4] === 'อ' ? 'คดีอาญา' : r[4] === 'พ' ? 'คดีแพ่ง' : 'คดี';
    var nos = (env.secs(x.law) || []).map(function (s) { return s.no; }), at = nos.indexOf(x.no); if (at < 0) return;
    var cited = refs.filter(function (y) { return y.law === x.law; }).map(function (y) { return y.no; });
    var key = 'deka|' + r[0], src = { law: x.law, no: x.no, id: (env.secByNo(x.law, x.no) || {}).id, title: L.title, deka: r[1] };
    var exp = 'คำพิพากษาศาลฎีกาที่ ' + r[1] + ' (' + kind + ') อ้างอิง ' + refs.map(function (y) { return (env.law(y.law) || {}).short + ' มาตรา ' + y.no; }).join(', ');
    var opt = function (offs) { var o = []; offs.forEach(function (d) { var n = nos[(at + d + nos.length) % nos.length]; if (cited.indexOf(n) < 0 && o.indexOf(n) < 0 && o.length < 3) o.push(n); }); return o; };
    if (lvl === 0) { var lawsAll = ['K02', 'K01', 'K03', 'K04'].filter(function (k) { return k !== x.law; }).map(function (k) { return (env.law(k) || {}).title; }).filter(Boolean); if (refs.some(function (y) { return y.law !== x.law; })) return; Q.push({ id: '15.0.' + gcHash(key), game: 15, lvl: 0, key: key, t: 'mc', q: 'คำพิพากษาศาลฎีกาที่ ' + r[1] + ' (' + kind + ') อ้างอิงบทบัญญัติของกฎหมายฉบับใด', opts: [L.title].concat(lawsAll.slice(0, 3)), a: 0, src: src, expl: exp }); }
    else { var o = opt(lvl === 1 ? [37, -53, 91, 120] : lvl === 2 ? [7, -9, 13, 17] : [1, -1, 2, -2, 3]); if (o.length < 3) return; Q.push({ id: '15.' + lvl + '.' + gcHash(key), game: 15, lvl: lvl, key: key, t: 'mc', q: 'คำพิพากษาศาลฎีกาที่ ' + r[1] + ' (' + kind + ') อ้างอิง' + L.title + ' มาตราใด', opts: ['มาตรา ' + x.no].concat(o.map(function (n) { return 'มาตรา ' + n; })), a: 0, src: src, expl: exp }); }
  });
  return Q;
}

if (typeof module !== 'undefined') module.exports = { GC: GC, gcBank: gcBank };
