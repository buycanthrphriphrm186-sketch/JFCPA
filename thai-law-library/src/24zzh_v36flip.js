<script>
/* ==========================================================================
   v36 — ป้ายพลิกมาตรา: ปุ่มกลับด้าน (ตัวอักษรกลับซ้าย-ขวา) บน iPad / iPhone
   สาเหตุ: ขณะพลิกแล้ว ด้านหลังถูกหมุน 180° ซ้อนกับกล่องที่หมุนอีก 180° (preserve-3d)
           Safari บน iOS วาดปุ่มที่มีเลเยอร์ของตัวเองโดยหมุนเพียงชั้นเดียว → ปุ่ม/ไอคอนกลับด้าน
   แก้: หมุน 3 มิติเฉพาะ “ระหว่างพลิก” · เมื่อพลิกเสร็จ (หยุดนิ่ง) ด้านที่แสดงไม่มีการหมุนเลย
        และซ่อนด้านที่อยู่ข้างหลังด้วย visibility (กดไม่ได้ ไม่ทะลุ) — ใช้ได้กับทุกเบราว์เซอร์
   ========================================================================== */
(function () {
  var css = document.createElement('style'); css.id = 'v36flipcss';
  css.textContent = [
    '.focus .flip.v36rest .flip-in{transform:none !important;transition:none !important}',
    '.focus .flip.v36rest .face{transform:none !important}',
    '.focus .flip.v36rest.flipped .face.front,.focus .flip.v36rest:not(.flipped) .face.back{visibility:hidden}'
  ].join('\n');
  document.head.appendChild(css);
  var T = 800; /* ยาวกว่าเวลาพลิก .75s เล็กน้อย */
  function settle(f) {
    clearTimeout(f._v36t);
    f._v36t = setTimeout(function () { if (f.isConnected) f.classList.add('v36rest'); }, T);
  }
  /* เริ่มพลิกจากสถานะหยุดนิ่ง: คืนมุมเดิมแบบไม่เคลื่อนไหวก่อน แล้วปล่อยให้พลิกตามปกติ */
  function unrest(f, wasFlipped) {
    var inn = f.querySelector('.flip-in'); if (!inn) { f.classList.remove('v36rest'); return; }
    inn.style.transition = 'none'; inn.style.transform = wasFlipped ? 'rotateY(180deg)' : 'none';
    f.classList.remove('v36rest');
    void inn.offsetWidth; /* บังคับวาดมุมเดิมก่อน */
    inn.style.transition = ''; inn.style.transform = '';
  }
  var mo = new MutationObserver(function (list) {
    list.forEach(function (m) {
      if (m.type === 'attributes') {
        var f = m.target; if (!f.classList || !f.classList.contains('flip') || !f.closest('.focus')) return;
        var was = /(^|\s)flipped(\s|$)/.test(m.oldValue || ''), now = f.classList.contains('flipped');
        if (was === now) return;
        if (/(^|\s)v36rest(\s|$)/.test(m.oldValue || '') || f.classList.contains('v36rest')) unrest(f, was);
        settle(f);
      } else {
        m.addedNodes.forEach(function (n) {
          if (n.nodeType !== 1) return;
          var fs = n.matches && n.matches('.focus .flip') ? [n] : n.querySelectorAll ? n.querySelectorAll('.focus .flip') : [];
          Array.prototype.forEach.call(fs, function (f) { if (!f.classList.contains('gcard')) f.classList.add('v36rest'); });
        });
      }
    });
  });
  mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
})();
</script>
