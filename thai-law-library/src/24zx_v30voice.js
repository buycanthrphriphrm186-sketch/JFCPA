<script>
/* ==========================================================================
   v30 — ป๊อปอัพเสียงอ่านกฎหมาย: ปิดเมื่อเปลี่ยนเมนู · กันป๊อปอัพเด้งย้อนหลัง · ข้อความแยกวรรค/อนุมาตรา/บทนิยาม
   - เปลี่ยนหน้า/เปิดเมนู/ไปส่วนอื่น ระหว่างเล่น หยุดชั่วคราว หรือกำลังโหลด → หยุดเสียง รีเซ็ตเวลาเป็น 0 และปิดป๊อปอัพทันที
   - เสียงที่โหลดเสร็จทีหลังจะไม่เปิดป๊อปอัพหรือเล่นแทรกขึ้นมา (ตรวจโทเค็นของคำขอทุกครั้ง)
   - ฟังจบ: รีเซ็ตสถานะการเล่น ป๊อปอัพพร้อมกดฟังใหม่ และไม่เด้งกลับมาอีกเมื่อไปหน้าอื่น
   - สถานะการโหลดอยู่ด้านบนของข้อความ · ข้อความแสดงแยกบรรทัดตามวรรค อนุมาตรา และบทนิยาม
   ========================================================================== */
(function () {
  var st = document.createElement('style');
  st.textContent = [
    '.v29 .v29-st{order:0;text-align:left;padding:2px 2px 0;font-weight:600;color:#0f5132}',
    '.v29 .v29-st:empty{display:none}',
    '.v29 .v29-ln{white-space:normal}.v29 .v29-ln .v30-sub{display:block;margin:0 0 4px}.v29 .v29-ln .v30-sub:last-child{margin-bottom:0}',
    '.v29 .v29-ln .v30-sub.it{padding-left:1.6em;text-indent:-1.6em}'
  ].join('');
  document.head.appendChild(st);
})();
var V30C = { gen: 0 };
function v30Clean(t) { return String(t || '').replace(/[“”„‟«»]/g, '"').replace(/[‘’]/g, "'").replace(/[-]/g, ''); }
function v30Subs(t) {
  var parts = typeof lw29Lines === 'function' ? lw29Lines(t) : [t];
  return parts.map(function (x) { x = v30Clean(x); return '<span class="v30-sub' + (/^\(\s*([0-9๐-๙]{1,3}|[ก-ฮ])\s*\)|^อนุมาตรา\s/.test(x) ? ' it' : '') + '">' + esc(x) + '</span>'; }).join('');
}
/* ข้อความในป๊อปอัพ (แยกบรรทัด) */
v29Lines = function (o) {
  var box = V18.bar && V18.bar.querySelector('#v29Txt'); if (!box) return;
  if (!o) {
    var s = SECS[V18.queue[V18.idx]] || {};
    box.innerHTML = '<span class="v29-ln muted">' + v30Subs(String(s.text || '').slice(0, 1600)) + '</span>';
    return;
  }
  box.innerHTML = o.lines.map(function (t, i) { return '<span class="v29-ln" data-i="' + i + '">' + v30Subs(t) + '</span>'; }).join('');
  box.scrollTop = 0;
};
/* สถานะอยู่ด้านบน (ใต้ปุ่มเลือกภาษา) */
v18Bar = (function (base) {
  return function () {
    var fresh = !(V18.bar && V18.bar.isConnected), b = base.apply(this, arguments);
    if (fresh) { var s = b.querySelector('#v18S'), lg = b.querySelector('.v29-lang'); if (s && lg) lg.insertAdjacentElement('afterend', s); }
    return b;
  };
})(v18Bar);
/* ป๊อปอัพจะแสดง/อัปเดตเฉพาะเมื่อยังเปิดฟังอยู่ (กันเด้งย้อนหลังหลังผู้ใช้ปิดหรือเปลี่ยนหน้า) */
v18Paint = (function (base) {
  return function () { if (!V18.on && !(V18.bar && V18.bar.isConnected)) return; return base.apply(this, arguments); };
})(v18Paint);
v18PlayAt = (function (base) {
  return function (i) { V30C.gen++; return base.apply(this, arguments); };
})(v18PlayAt);
v18Stop = (function (base) {
  return function () {
    V30C.gen++;
    try { if (V18.audio) { V18.audio.pause(); try { V18.audio.currentTime = 0; } catch (e) {} } } catch (e) {}
    return base.apply(this, arguments);
  };
})(v18Stop);
/* ฟังจบ: รีเซ็ตเวลาเป็น 0 และสถานะพร้อมกดฟังใหม่ */
(function () {
  var a = v18Audio();
  a.addEventListener('ended', function () {
    if (V18.playing) return; // ยังมีมาตราถัดไปในคิว
    try { a.currentTime = 0; } catch (e) {}
    if (V18.bar && V18.bar.isConnected) v18Paint('ฟังจบแล้ว · กดปุ่มเล่นเพื่อฟังอีกครั้ง');
  });
})();
function v30AudioOpen() { return !!(V18.on || (V18.bar && V18.bar.isConnected)); }
function v30CloseAudio() { if (v30AudioOpen()) v18Stop(); }
/* เปลี่ยนหน้า/เมนู → ปิดเสียงและป๊อปอัพทันที */
nav = (function (base) { return function () { v30CloseAudio(); return base.apply(this, arguments); }; })(nav);
openMainMenu = (function (base) { return function () { v30CloseAudio(); return base.apply(this, arguments); }; })(openMainMenu);
window.addEventListener('popstate', v30CloseAudio);
window.addEventListener('pagehide', v30CloseAudio);
</script>
