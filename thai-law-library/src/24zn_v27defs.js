<script>
/* ==========================================================================
   v27 — บทนิยามในกฎหมายไทยทุกฉบับ: แต่ละคำนิยามขึ้นบรรทัดใหม่ (ตามรูปแบบราชกิจจานุเบกษา)
   ขยายกฎ v25 ให้ครอบคลุม (ตรวจจากฐานข้อมูลทั้ง 4,315 ฉบับ):
   - เครื่องหมายคำพูดแบบตรง "…" (เดิมรองรับเฉพาะ “…”)
   - “…” หมายถึง / “…” ให้หมายความรวมถึง
   - มาตราที่มีคำนิยามเพียงคำเดียวต่อจากคำนำ เช่น “ในพระราชบัญญัตินี้ “…” หมายความว่า …”
   ไม่ตัดบรรทัดเมื่อหน้าคำนิยามเป็นเพียงเลขอนุมาตรา เช่น “(๕) “ทำไม้” หมายความว่า”
   และไม่ตัดกลางประโยค เช่น “… คำว่า “…” หมายความว่า” · ข้อความตัวบทไม่เปลี่ยนแปลง
   ========================================================================== */
var V27_DEF_AT = /[ \t\u00a0]+(?=(?:\(\s*[0-9๐-๙]{1,3}\s*\)\s*)?[“"][^”"\n]{1,120}[”"]\s*(?:ให้)?หมาย(?:ความ|ถึง))/g;
var V27_DEF_NUM = /^(?:\(\s*[0-9๐-๙]{1,3}\s*\)|ข้อ\s*[0-9๐-๙]{1,3}|[0-9๐-๙]{1,3}[.)]?)$/;
var V27_DEF_MID = /(?:คำว่า|ถ้อยคำ|และ|หรือ|ว่า|ให้|กับ|ของ|แห่ง)$/;
function v27DefCuts(s) {
  s = String(s || ''); var out = [], m, all = [];
  V27_DEF_AT.lastIndex = 0;
  while ((m = V27_DEF_AT.exec(s))) all.push({ i: m.index, len: m[0].length });
  all.forEach(function (c) {
    var pre = s.slice(0, c.i).trim();
    if (V27_DEF_MID.test(pre) || /\(\s*[0-9๐-๙]{1,3}\s*\)$/.test(pre)) return;
    if (all.length === 1 && (!pre || V27_DEF_NUM.test(pre))) return;
    out.push(c);
  });
  return out;
}
v25DefCount = function (t) { var n = v27DefCuts(String(t || '').replace(/&quot;/g, '"')).length; return n ? n + 1 : 0; };
v25DefSplit = function (line) {
  line = String(line || ''); var cuts = v27DefCuts(line);
  if (!cuts.length) return [line];
  var parts = [], at = 0;
  cuts.forEach(function (c) { parts.push(line.slice(at, c.i)); at = c.i + c.len; });
  parts.push(line.slice(at));
  return parts.map(function (x) { return x.trim(); }).filter(String);
};
/* ตัวแทน regex ที่ปลั๊กอิน v25 ใช้กับ String.replace (ใช้กฎเดียวกันข้างบน) */
V25_DEF = {};
V25_DEF[Symbol.replace] = function (str, rep) {
  str = String(str).replace(/&quot;/g, '\u0002');
  var cuts = v27DefCuts(str.replace(/\u0002/g, '"')), out = '', at = 0;
  cuts.forEach(function (c) { out += str.slice(at, c.i) + (typeof rep === 'function' ? rep(str.substr(c.i, c.len)) : rep); at = c.i + c.len; });
  return (out + str.slice(at)).replace(/\u0002/g, '&quot;');
};
V25_DEF[Symbol.split] = function (str) { return v25DefSplit(str); };
</script>
