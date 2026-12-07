<script>
/* ==========================================================================
   v39 — ค้นหาตามโครงสร้างกฎหมาย (หมวด / ส่วน / ลักษณะ / บรรพ / ภาค / บท)
   เดิม “หมวด 2” ถูกตีความเป็น “มาตรา 2” (ตัวเลขท้ายคำค้น) และหัวข้อหมวดไม่ถูกค้นเลย
   - คำค้นที่ขึ้นต้นด้วยคำบอกโครงสร้าง + เลข → ไม่ถือเป็นเลขมาตรา แต่กรองมาตราที่อยู่ใต้หัวข้อนั้น
   - คำค้นทั่วไปค้นในหัวข้อหมวด/ส่วนด้วย (เพิ่มขอบเขต ไม่ตัดผลเดิม)
   ========================================================================== */
var V39S_HEAD = /(บรรพ|ภาค|ลักษณะ|หมวด|ส่วน|บท(?:เฉพาะกาล|ทั่วไป)?)\s*(?:ที่\s*)?(\d+)?/;
v29Parse = (function (base) {
  return function (q) {
    var raw = v29Dg(String(q || '').trim()), m = raw.match(new RegExp('(?:^|\\s)' + V39S_HEAD.source + '\\s*$'));
    if (!m || /มาตรา|ม\./.test(raw)) return base.apply(this, arguments);
    var rest = raw.slice(0, m.index).trim(), P = base.call(this, rest);
    P.head = { kind: m[1], no: m[2] || '' };
    P.headRaw = m[0].trim();
    return P;
  };
})(v29Parse);
function v39HeadMatch(h, H) {
  var t = v29Dg(String(h || '')).replace(/\s+/g, ' ');
  if (!H.no) return t.indexOf(H.kind) > -1;
  return new RegExp('(^|\\s)' + H.kind + '\\s*(?:ที่\\s*)?' + H.no + '(?!\\d)').test(t);
}
v29FindSecs = (function (base) {
  return function (secs, q) {
    var P = typeof q === 'string' ? v29Parse(q) : q;
    if (P && P.head) {
      var under = secs.filter(function (s) { return v39HeadMatch(s.head, P.head); });
      if (!P.raw || !under.length) return under;
      var Q = Object.assign({}, P); delete Q.head;
      return base.call(this, under, Q);
    }
    var out = base.apply(this, arguments);
    if (P && P.raw && !P.no) {   // เพิ่มมาตราที่หัวข้อหมวด/ส่วนตรงกับคำค้น (ต่อท้าย ไม่ซ้ำ)
      var seen = {}; out.forEach(function (s) { seen[s.id] = 1; });
      var nq = v29N(P.raw);
      if (nq.length >= 3) secs.forEach(function (s) { if (!seen[s.id] && s.head && v29N(s.head).indexOf(nq) > -1) { seen[s.id] = 1; out.push(s); } });
    }
    return out;
  };
})(v29FindSecs);
</script>
<script>
/* ดัชนีชื่อกฎหมาย: คั่นชื่อ/ชื่อย่อ/ปี/หมวด ด้วย “|” (v29N ไม่ลบอักขระนี้) — เดิมต่อกันจนชื่อที่ลงท้ายว่า “…รัฐธรรมนูญ” + ปี 2560
   กลายเป็น “รัฐธรรมนูญ2560” ทำให้คำสั่ง คสช. ขึ้นก่อนรัฐธรรมนูญ พ.ศ. 2560 */
v29Hay = function (l) { return l.__h39 || (l.__h39 = [l.title, l.short, l.year, l.cat].map(function (x) { return v29N(x || ''); }).join('|')); };
v29LawScore = (function (base) {
  return function (l, P) {
    var sc = base.apply(this, arguments);
    if (sc > 1 && sc < 100 && P && P.raw) {   // ชื่อกฎหมายขึ้นต้นด้วยคำแรกของคำค้น → อยู่ก่อนฉบับที่มีคำนั้นกลางชื่อ
      var tk = v29Tokens(P.raw); if (tk.length && v29N(l.title).indexOf(v29N(tk[0])) === 0) sc += 5;
    }
    return sc;
  };
})(v29LawScore);
</script>
