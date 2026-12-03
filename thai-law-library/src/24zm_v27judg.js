<script>
/* ==========================================================================
   v27 — คำพิพากษา: มีเฉพาะ “คำพิพากษาศาลฎีกาไทย” และ “คำพิพากษาศาลฝรั่งเศส”
   - นำคำพิพากษาศาลญี่ปุ่นออกจากระบบ (แท็บ/หน้า/สไลด์)
   - คำพิพากษาศาลฝรั่งเศส: กดอ่านแล้วกด “ย้อนกลับ” → กลับมาหน้ารายการเดิมทันที
     ไม่โหลดใหม่ และอยู่ตำแหน่งเลื่อนเดิม (เก็บรายการไว้ในหน่วยความจำ 30 นาที)
   ========================================================================== */
var FR27 = { list: {}, y: null, TTL: 30 * 60 * 1000 };
frSwitch = function (on) {
  var b = function (k, icn, t) { return '<button data-cty="' + k + '" class="' + (on === k ? 'on' : '') + '">' + ic(icn) + ' ' + t + '</button>'; };
  return '<div class="seg cty23" role="tablist" aria-label="เลือกประเทศ">' + b('th', 'gavel', 'คำพิพากษาศาลฎีกาไทย') + b('fr', 'globe', 'คำพิพากษาศาลฝรั่งเศส') + '</div>';
};
(function () {
  var baseDeka = VIEWS.deka;
  VIEWS.deka = function (el, opt) {
    if (S.ui && S.ui.dkc === 'jp') { S.ui.dkc = 'th'; try { store.set('ui', S.ui); } catch (e) {} }
    return baseDeka.apply(this, arguments);
  };
  /* รายการคำพิพากษาฝรั่งเศส: ใช้ผลเดิมจากหน่วยความจำ */
  var baseApi = api;
  api = function (action, params, opts) {
    if (action === 'frList') {
      var k = JSON.stringify([params && params.page || 0, params && params.year || '', params && params.q || '']), hit = FR27.list[k];
      if (hit && Date.now() - hit.t < FR27.TTL) return Promise.resolve(hit.r);
      return baseApi.apply(this, arguments).then(function (r) { if (r && r.items && !r.searchPending) FR27.list[k] = { t: Date.now(), r: r }; return r; });
    }
    if (action === 'dekaGet') {
      return baseApi.apply(this, arguments).then(function (r) {
        if (r && r.textNote === 'none') setTimeout(function () {
          document.querySelectorAll('#dkBody .fv-text').forEach(function (b) {
            if (!b.textContent.trim()) b.innerHTML = '<p class="small muted">แหล่งข้อมูลเปิดของศาลฎีกายังไม่เผยแพร่ข้อความของคำพิพากษาฉบับนี้ ตรวจสอบฉบับทางการได้ที่ <a href="https://deka.supremecourt.or.th/" target="_blank" rel="noopener">deka.supremecourt.or.th</a></p>';
          });
        }, 0);
        return r;
      });
    }
    return baseApi.apply(this, arguments);
  };
  /* จำตำแหน่งเลื่อนก่อนเปิดคำพิพากษา แล้วคืนตำแหน่งเมื่อกดย้อนกลับ */
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-fr]');
    if (t) FR27.y = window.scrollY || document.documentElement.scrollTop || 0;
  }, true);
  var baseFrView = frView;
  frView = function (el) {
    var r = baseFrView.apply(this, arguments), y = FR27.y, st = S.ui.fr || {};
    if (y != null && (st.open === null || st.open === undefined)) {
      FR27.y = null;
      var go = function (n) {
        if ($('#frList .fr-item', el)) { window.scrollTo({ top: y, behavior: 'instant' }); return; }
        if (n < 60) setTimeout(function () { go(n + 1); }, 16);
      };
      go(0);
    }
    return r;
  };
})();
</script>
