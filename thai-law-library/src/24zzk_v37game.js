<script>
/* ==========================================================================
   v37 — ปุ่ม “ศาลจำลอง” ในเมนูหลัก (ใต้ Mind Map)
   เกมเป็นหน้าแยกบน Vercel (/court-sim) เปิดในแท็บใหม่ ไม่โหลดอะไรของเกมในหน้าเว็บหลัก
   สมาชิกที่เข้าสู่ระบบ: ขอตั๋วใช้ครั้งเดียว (gameTicket) แล้วส่งไปกับลิงก์ (#t=…) เพื่อใช้ AI/เสียง/บันทึกเกมในบัญชี
   ========================================================================== */
var CS37 = { url: 'https://thailawlibrary.vercel.app/court-sim/' };
function cs37Open() {
  var w = null; try { w = window.open('', '_blank'); } catch (e) {}
  var go = function (u) { if (w && !w.closed) { try { w.location.href = u; return; } catch (e) {} } try { window.top.location.href = u; } catch (e) { location.href = u; } };
  if (!S.token) { go(CS37.url); return; }
  api('gameTicket', {}).then(function (r) { go(CS37.url + '#t=' + encodeURIComponent(r.t)); })
    .catch(function (er) { toast('เปิดเกมในโหมดผู้เยี่ยมชม', (er && er.msg) || 'ขอสิทธิ์จากระบบไม่สำเร็จ', 'warn'); go(CS37.url); });
}
(function () {
  var baseMenu = openMainMenu;
  openMainMenu = function () {
    var r = baseMenu.apply(this, arguments);
    var list = document.querySelector('.drawer .menu-list'), mm = list && list.querySelector('[data-v="mindmap"]');
    if (mm && !list.querySelector('[data-cs37]')) {
      mm.insertAdjacentHTML('afterend', '<button class="menu-item" data-cs37="1"><span class="mi">' + ic('scale') + '</span><span class="grow"><span class="mt">ศาลจำลอง</span><br><span class="ms">THAI COURT SIMULATOR · เกม 3 มิติจำลองการพิจารณาคดีอาญาจากคำพิพากษาศาลฎีกาจริง (เพื่อการศึกษา) เปิดในแท็บใหม่</span></span>' + ic('chevR', 'chev') + '</button>');
      list.querySelector('[data-cs37]').addEventListener('click', function () { var x = document.querySelector('.drawer [data-x]'); if (x) x.click(); cs37Open(); });
    }
    return r;
  };
})();
</script>
