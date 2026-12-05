<script>
/* ==========================================================================
   v30 — ช่องหมายเลขโทรศัพท์มือถือ (ข้อความกำกับแบบเป็นทางการ) · ตรวจรูปแบบเบอร์ไทย 10 หลัก 06/08/09
         ช่องล่อบอท (honeypot) ในแบบฟอร์มสมัคร/เข้าสู่ระบบ/ลืมรหัสผ่าน
   ========================================================================== */
var V30P = {
  note: 'กรุณาระบุหมายเลขโทรศัพท์มือถือที่เชื่อมต่อกับบัญชี LINE ของท่าน เพื่อใช้สำหรับผูกระบบแจ้งเตือนอัตโนมัติในการรับข้อมูลยืนยันการเข้าสู่ระบบ สถานะการสมัครแพ็กเกจ การอัปเดตบทบัญญัติกฎหมายฉบับล่าสุด ตลอดจนข่าวสารและการปรับปรุงระบบสำคัญจากเว็บไซต์ THAI LAW LIBRARY',
  bad: 'กรุณากรอกหมายเลขโทรศัพท์มือถือ 10 หลัก ขึ้นต้นด้วย 06, 08 หรือ 09 (เช่น 0812345678)'
};
function v30Phone(v) { var d = String(v || '').replace(/[\s\-()]/g, ''); if (/^\+?66/.test(d)) d = '0' + d.replace(/^\+?66/, ''); return /^0[689]\d{8}$/.test(d) ? d : ''; }
(function () {
  var st = document.createElement('style');
  st.textContent = '.hp30{position:absolute !important;left:-10000px !important;top:auto !important;width:1px !important;height:1px !important;overflow:hidden !important;opacity:0 !important;pointer-events:none !important}' +
    '.v30-phnote{font-size:.86rem;line-height:1.6;color:var(--ink-2,#3b4757);text-align:justify;text-align-last:left;margin-top:6px}';
  document.head.appendChild(st);
  function decorate(root) {
    ['rPhone', 'spPhone'].forEach(function (id) {
      var inp = document.getElementById(id); if (!inp || inp.dataset.v30) return;
      inp.dataset.v30 = '1'; inp.setAttribute('inputmode', 'numeric'); inp.setAttribute('maxlength', '12'); inp.setAttribute('placeholder', '08xxxxxxxx');
      var f = inp.closest('.field'); if (!f) return;
      var lb = f.querySelector('label'); if (lb && !/มือถือ/.test(lb.textContent)) lb.firstChild.textContent = 'หมายเลขโทรศัพท์มือถือ' + (id === 'spPhone' ? ' ' : '');
      var hn = f.querySelector('.hint'); if (hn) hn.remove();
      var err = f.querySelector('.err'); var n = document.createElement('div'); n.className = 'hint v30-phnote'; n.textContent = V30P.note;
      if (err) f.insertBefore(n, err); else f.appendChild(n);
    });
    /* honeypot: ใส่ในแบบฟอร์มที่มีช่องรหัสผ่านหรือช่องชื่อผู้ใช้ */
    ['lUser', 'rUser', 'rEmail', 'fUser', 'fEmail'].forEach(function (id) {
      var el = document.getElementById(id); if (!el) return;
      var box = el.closest('form') || el.closest('.modal,.auth-card,.card,.panel') || el.parentNode;
      if (!box || box.querySelector('.hp30')) return;
      box.insertAdjacentHTML('beforeend', '<div class="hp30" aria-hidden="true"><label for="hp30_' + id + '">Website</label><input id="hp30_' + id + '" class="hp30i" name="website" type="text" tabindex="-1" autocomplete="off"></div>');
    });
  }
  new MutationObserver(function () { decorate(document); }).observe(document.body, { childList: true, subtree: true });
  /* ตรวจเบอร์ก่อนไปขั้นถัดไป (ทำงานก่อนตัวตรวจเดิม) */
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest && e.target.closest('#rNext1,#spSave'); if (!t) return;
    var id = t.id === 'rNext1' ? 'rPhone' : 'spPhone', inp = document.getElementById(id); if (!inp) return;
    var v = inp.value.trim();
    if (id === 'spPhone' && !v) return;   // หน้าโปรไฟล์: ไม่บังคับ
    var d = v30Phone(v);
    if (!d) { try { setErr(id, V30P.bad); } catch (x) {} e.stopImmediatePropagation(); e.preventDefault(); inp.focus(); return; }
    inp.value = d;
  }, true);
})();
api = (function (base) {
  return function (name, params) {
    if (name === 'register' || name === 'login' || name === 'forgotPassword') {
      var hp = ''; Array.prototype.forEach.call(document.querySelectorAll('.hp30i'), function (x) { if (x.value) hp = x.value; });
      if (hp) { params = Object.assign({}, params || {}, { hp30: hp }); var a = Array.prototype.slice.call(arguments); a[1] = params; return base.apply(this, a); }
    }
    return base.apply(this, arguments);
  };
})(api);
</script>
