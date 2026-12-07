<script>
/* ==========================================================================
   v37/v38 — ปุ่ม “ศาลจำลอง” ในเมนูหลัก (ใต้ Mind Map)
   v38: เปิดเกมในแท็บเดิม — ส่งคำขอไปยังหน้า Vercel ชั้นนอก (thailawlibrary.vercel.app) ให้ซ้อนกรอบเกมเต็มจอเหนือเว็บไซต์
        เว็บไซต์หลักยังคงอยู่ด้านหลังพร้อมสถานะเดิม (ไม่ต้องเข้าสู่ระบบใหม่) · ออกจากเกมแล้วกลับมาที่หน้าเดิมทันที
   ไม่โหลดอะไรของเกมในหน้าเว็บหลัก · สมาชิกที่เข้าสู่ระบบได้ตั๋วใช้ครั้งเดียว (gameTicket) เพื่อใช้ AI/เสียง/บันทึกเกมในบัญชี
   กรณีเปิดเว็บไซต์นอกหน้า Vercel (ไม่มีหน้าชั้นนอกตอบกลับ) จึงเปิดหน้าเกมแทนหน้าปัจจุบัน (ยังเป็นแท็บเดิม)
   ========================================================================== */
var CS37 = { url: 'https://thailawlibrary.vercel.app/court-sim/', shell: 'https://thailawlibrary.vercel.app', acked: false };
window.addEventListener('message', function (e) {
  if (e.origin === CS37.shell && e.data && e.data.tll === 'game-ack') CS37.acked = true;
});
function cs37Launch(t) {
  CS37.acked = false;
  var inFrame = false; try { inFrame = window.top !== window; } catch (x) { inFrame = true; }
  if (inFrame) { try { window.top.postMessage({ tll: 'game-open', t: t || '' }, CS37.shell); } catch (x) {} }
  setTimeout(function () {
    if (CS37.acked) return;
    var u = CS37.url + (t ? '#t=' + encodeURIComponent(t) : '');
    try { window.top.location.href = u; } catch (x) { location.href = u; }
  }, inFrame ? 900 : 0);
}
function cs37Open() {
  if (!S.token) { cs37Launch(''); return; }
  api('gameTicket', {}).then(function (r) { cs37Launch(r.t); })
    .catch(function (er) { toast('เปิดเกมในโหมดผู้เยี่ยมชม', (er && er.msg) || 'ขอสิทธิ์จากระบบไม่สำเร็จ', 'warn'); cs37Launch(''); });
}
(function () {
  var baseMenu = openMainMenu;
  openMainMenu = function () {
    var r = baseMenu.apply(this, arguments);
    var list = document.querySelector('.drawer .menu-list'), mm = list && list.querySelector('[data-v="mindmap"]');
    if (mm && !list.querySelector('[data-cs37]')) {
      mm.insertAdjacentHTML('afterend', '<button class="menu-item" data-cs37="1"><span class="mi">' + ic('scale') + '</span><span class="grow"><span class="mt">ศาลจำลอง</span><br><span class="ms">THAI COURT SIMULATOR · เกม 3 มิติจำลองศาลไทย 77 จังหวัด จากคำพิพากษาจริง (เพื่อการศึกษา)</span></span>' + ic('chevR', 'chev') + '</button>');
      list.querySelector('[data-cs37]').addEventListener('click', function () { var x = document.querySelector('.drawer [data-x]'); if (x) x.click(); cs37Open(); });
    }
    return r;
  };
})();
</script>
