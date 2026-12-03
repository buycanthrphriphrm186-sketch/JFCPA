<script>
/* ==========================================================================
   v28 — ประสิทธิภาพ
   1) รูปภาพ/iframe ทุกจุด: loading="lazy" + decoding="async" อัตโนมัติ (ยกเว้นโลโก้/ภาพส่วนหัวที่ต้องเห็นทันที)
   2) รายการยาว: แบ่งหน้า + โหลดหน้าถัดไปอัตโนมัติเมื่อเลื่อนถึงท้ายรายการ (IntersectionObserver)
   3) รายการพระราชบัญญัติในหน้าเสียง (3,000+ ฉบับ): เพิ่มหน้าถัดไปด้วย DocumentFragment ไม่วาดทั้งหน้าใหม่
   4) content-visibility กับรายการยาว ให้เบราว์เซอร์ไม่ต้องวาดส่วนที่อยู่นอกจอ
   ========================================================================== */
(function () {
  var st = document.createElement('style');
  st.textContent = '.law-item,.v18-sec,.dk-item,.dk-card{content-visibility:auto;contain-intrinsic-size:auto 64px}';
  document.head.appendChild(st);
  var SKIP = '.hero img,header img,.brand img,.auth-head img,.splash img,.p11 img,.fb27-me img';
  function lazy(n) {
    if (!n || n.nodeType !== 1) return;
    var list = n.matches && n.matches('img,iframe') ? [n] : n.querySelectorAll ? n.querySelectorAll('img:not([loading]),iframe:not([loading])') : [];
    for (var i = 0; i < list.length; i++) {
      var x = list[i]; if (x.hasAttribute('loading')) continue;
      if (x.tagName === 'IMG' && x.closest(SKIP)) { x.setAttribute('loading', 'eager'); continue; }
      x.setAttribute('loading', 'lazy'); if (x.tagName === 'IMG') x.setAttribute('decoding', 'async');
    }
  }
  try {
    var mo = new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) { var a = ms[i].addedNodes; for (var j = 0; j < a.length; j++) lazy(a[j]); } });
    var start = function () { lazy(document.body); mo.observe(document.body, { childList: true, subtree: true }); };
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  } catch (e) {}
  /* ปุ่ม “แสดงเพิ่มเติม” ของรายการแบบแบ่งหน้า → โหลดต่อเองเมื่อเลื่อนถึง (สูงสุด 12 หน้าต่อการเปิดหนึ่งครั้ง แล้วให้กดเอง) */
  if (!('IntersectionObserver' in window)) return;
  var IDS = ['v27More', 'v18More', 'dt18More', 'ex19More', 'th9More', 'docMore', 'natMore', 't2More', 'fcMore', 'fvMore', 'twMore', 'dkMore', 'dkMore9'];
  var auto = 0, last = 0, seen = typeof WeakSet === 'function' ? new WeakSet() : null;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var b = e.target; if (!e.isIntersecting || !b.isConnected || b.disabled) return;
      if (auto >= 12 || Date.now() - last < 900) return;
      auto++; last = Date.now(); io.unobserve(b); b.click();
    });
  }, { rootMargin: '600px 0px' });
  setInterval(function () {
    for (var i = 0; i < IDS.length; i++) { var b = document.getElementById(IDS[i]); if (b && (!seen || !seen.has(b))) { if (seen) seen.add(b); io.observe(b); } }
  }, 700);
  window.addEventListener('hashchange', function () { auto = 0; });
  var baseNav = typeof nav === 'function' ? nav : null;
  if (baseNav) nav = function () { auto = 0; return baseNav.apply(this, arguments); };
})();
/* หน้าเสียง → พระราชบัญญัติ: หน้าถัดไปต่อท้ายด้วย DocumentFragment (ไม่วาดรายการเดิมใหม่ ไม่กระโดดตำแหน่ง) */
(function () {
  var baseV = VIEWS.voice;
  VIEWS.voice = function (el) {
    var r = baseV.apply(this, arguments), st = S.ui.voice || {};
    if (st.lvl !== 'acts') return r;
    var more = el.querySelector('#v27More'); if (!more) return r;
    var q = st.q || '', ls = v27Acts().filter(function (l) { return !q || norm(l.title).indexOf(norm(q)) > -1; });
    var shown = st.lim || 100, col = more.parentNode;
    more.addEventListener('click', function (e) {
      e.stopPropagation(); e.preventDefault();
      var next = ls.slice(shown, shown + 150), frag = document.createDocumentFragment(), tpl = document.createElement('template');
      tpl.innerHTML = next.map(function (l) { return '<button class="law-item" data-v27law="' + esc(l.id) + '"><span class="li-ic">' + ic('speaker') + '</span><span class="grow"><span class="li-t">' + esc(l.title) + '</span><br><span class="li-s">' + fmtN(l.n || 0) + ' มาตรา</span></span>' + ic('chevR') + '</button>'; }).join('');
      frag.appendChild(tpl.content);
      col.insertBefore(frag, more);
      shown += next.length; st.lim = shown;
      if (shown >= ls.length) more.remove(); else more.textContent = 'แสดงเพิ่มเติม (' + fmtN(ls.length - shown) + ')';
    }, true);
    return r;
  };
})();
</script>
