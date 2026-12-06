<script>
/* v35: ล็อกการซูม 100% ทุกสถานการณ์ (พักเครื่อง สลับแท็บ โหลดหน้า แตะช่องกรอก หมุนจอ) · ไม่กระทบการพิมพ์ */
(function () {
  if (window.__v35zoom) return; window.__v35zoom = 1;
  var VP = 'width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
  var d = document;
  function meta() {
    var ms = d.querySelectorAll('meta[name="viewport"]'), m = ms[0];
    for (var i = 1; i < ms.length; i++) ms[i].parentNode.removeChild(ms[i]);
    if (!m) { m = d.createElement('meta'); m.name = 'viewport'; (d.head || d.documentElement).appendChild(m); }
    return m;
  }
  function lock(force) {
    var m = meta(), vv = window.visualViewport, off = vv && Math.abs((vv.scale || 1) - 1) > 0.001;
    if (off || force) {
      m.setAttribute('content', VP.replace('initial-scale=1.0', 'initial-scale=0.9999'));
      setTimeout(function () { meta().setAttribute('content', VP); }, 30);
    } else if (m.getAttribute('content') !== VP) m.setAttribute('content', VP);
  }
  var st = d.createElement('style');
  st.textContent = '@media screen{html,body{-webkit-text-size-adjust:100% !important;text-size-adjust:100% !important;touch-action:pan-x pan-y;max-width:100vw;overflow-x:clip}' +
    'input,textarea,select,[contenteditable="true"],[contenteditable=""]{font-size:16px !important}}';
  (d.head || d.documentElement).appendChild(st);
  lock();
  var stop = function (e) { if (e.cancelable) e.preventDefault(); };
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (ev) { d.addEventListener(ev, stop, { passive: false }); });
  d.addEventListener('touchmove', function (e) { if (e.touches && e.touches.length > 1) stop(e); }, { passive: false });
  d.addEventListener('touchstart', function (e) { if (e.touches && e.touches.length > 1) stop(e); }, { passive: false });
  window.addEventListener('wheel', function (e) { if (e.ctrlKey || e.metaKey) stop(e); }, { passive: false });
  d.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && /^(=|\+|-|_|0)$/.test(e.key)) stop(e); });
  d.addEventListener('visibilitychange', function () { if (d.visibilityState === 'visible') { lock(true); setTimeout(lock, 250); } });
  window.addEventListener('pageshow', function () { lock(true); });
  window.addEventListener('focus', function () { lock(); });
  window.addEventListener('orientationchange', function () { setTimeout(function () { lock(true); }, 120); });
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(lock, 80); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(lock, 80); });
  d.addEventListener('focusout', function (e) { var t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) setTimeout(lock, 60); }, true);
  if (d.readyState !== 'complete') window.addEventListener('load', function () { lock(); });
})();
</script>
