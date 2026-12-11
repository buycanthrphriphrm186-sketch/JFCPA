<script>
/* ==========================================================================
   v43 — ป๊อปอัพข้อความขณะฟังเสียง: อนุมาตราแต่ละข้อขึ้นบรรทัดใหม่
   ไฟล์เสียงชุดเดิมเก็บข้อความแสดงผลเป็น "… อนุมาตรา 1 “ศาล” … อนุมาตรา 2 …" ในบรรทัดเดียว
   เดิมแยกบรรทัดตามคำนิยาม (“…” หมายความว่า) ทำให้ "อนุมาตรา N" ค้างท้ายบรรทัดก่อนหน้า
   แก้เฉพาะการแบ่งบรรทัดที่แสดง ไม่แตะเสียง เวลา หรือแถบความคืบหน้า
   ========================================================================== */
function v43SubSplit(t) {
  t = String(t || '');
  var re = /(^|\s)อนุมาตรา\s+([0-9๐-๙]+)(?:\/[0-9๐-๙]+)?(?=\s)/g, m, cuts = [], last = null;
  while ((m = re.exec(t))) {
    var pos = m.index + m[1].length, before = t.slice(Math.max(0, pos - 24), pos), n = Number(String(m[2]).replace(/[๐-๙]/g, function (d) { return '๐๑๒๓๔๕๖๗๘๙'.indexOf(d); }));
    var ref = /(มาตรา\s*[0-9๐-๙\/]+|(?:^|\s)(?:ตาม|แห่ง|ถึง|ของ|และ|หรือ))\s*$/.test(before);   // การอ้างอิง เช่น “มาตรา 59 อนุมาตรา 1”
    var def = /^\s*[“"][^”"\n]{1,120}[”"]\s*(?:ให้)?หมายความ/.test(t.slice(re.lastIndex));   // ตามด้วยคำนิยาม = หัวข้ออนุมาตรา
    if (ref && !def && !(last !== null && n === last + 1)) continue;   // ถ้าเลขต่อลำดับพอดี ถือเป็นอนุมาตราถัดไป
    last = n; if (pos > 0) cuts.push(pos);
  }
  if (!cuts.length) return [t];
  var out = [], from = 0;
  cuts.forEach(function (p) { out.push(t.slice(from, p).trim()); from = p; });
  out.push(t.slice(from).trim());
  return out.filter(String);
}
v30Subs = (function (base) {
  return function (t) {
    return v43SubSplit(t).map(function (x) {
      var h = base(x);
      if (!/^อนุมาตรา\s/.test(x)) return h;
      var d = document.createElement('div'); d.innerHTML = h; var sp = d.children;
      if (sp.length > 1 && /^อนุมาตรา\s+[0-9๐-๙\/]+$/.test(sp[0].textContent.trim())) {   // เลขอนุมาตราอยู่บรรทัดเดียวกับข้อความของอนุมาตรานั้น
        sp[1].textContent = sp[0].textContent.trim() + ' ' + sp[1].textContent; sp[1].classList.add('it'); d.removeChild(sp[0]);
      }
      return d.innerHTML;
    }).join('');
  };
})(v30Subs);
</script>
