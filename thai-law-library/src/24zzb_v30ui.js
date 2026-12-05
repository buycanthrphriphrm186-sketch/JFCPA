<script>
/* ==========================================================================
   v30 — แก้ไขหน้าจอตามเอกสารชุดคำสั่ง
   1) ชื่อมาตราไม่แสดง "#n" (เลขภายในที่ใช้แยกมาตราเลขซ้ำ เช่น "6#2", "7#3 ทวิ")
   2) ชื่อกฎหมาย: ตัดคำต่อท้ายของชุดข้อมูลที่ไม่ใช่ชื่อทางการ "(Update ณ วันที่ …)", "(ฉบับ Update ล่าสุด)", "(ยกเลิก)"
      ฉบับซ้ำหลายรุ่น → แสดงเฉพาะฉบับล่าสุด (ฉบับเก่ายังเปิดจากลิงก์เดิมได้) · "ยกเลิก" แสดงเป็นสถานะแทน
   3) ป้ายพลิก: ด้านที่ยังไม่พลิกไม่ทำให้หน้าจอเลื่อน · แถบปุ่มอยู่ในกรอบป้าย
   4) ขอสิทธิ์ตำแหน่งให้เสร็จก่อน แล้วจึงแสดงข้อกำหนด "เขียนกฎหมาย" (ไม่ซ้อนกัน)
   5) หน้า AI: ลบปุ่มขยายซ้ำ (มี "ขยายเข้า" อยู่แล้ว) · สไลด์คู่มือ: ไม่มีหัวเรื่องซ้ำ เปลี่ยนหน้าเองเท่านั้น
   6) อุปกรณ์สเปกต่ำ: data-perf-tier="lite" (ไม่เบลอ เงาน้อย แอนิเมชันทันที) · ป๊อปอัปไม่เกิน 92vw/85dvh
   ========================================================================== */
(function () {
  var st = document.createElement('style');
  st.textContent = [
    '#aiExpand{display:none !important}',
    '.gd-bar #gdT{visibility:hidden}',
    /* ป้ายพลิก: ด้านที่ซ่อนอยู่ไม่กำหนดความสูงของป้าย จึงไม่เกิดการเลื่อนก่อนพลิก */
    '.focus .flip:not(.flipped) .face.back{position:absolute;inset:0;overflow:hidden}',
    '.focus .flip.flipped .face.front{position:absolute;inset:0;overflow:hidden}',
    '.focus .face{box-sizing:border-box}.focus .face .bar{box-sizing:border-box;width:100%;max-width:100%;min-width:0;flex-wrap:wrap;position:relative;z-index:1}',
    '.focus .face .tline{left:12px;right:12px}',
    /* ป๊อปอัปพอดีจอทุกอุปกรณ์ */
    '.modal{max-width:min(var(--m-max,520px),92vw)}',
    '.v29,.v18-bar{max-width:92vw}',
    '@supports (height:100dvh){.v29 .v29-txt,#v29Txt{max-height:min(46dvh,420px)}}',
    'button,a,[role=button],input,select,textarea,label{touch-action:manipulation}',
    /* โหมดอุปกรณ์สเปกต่ำ */
    'html[data-perf-tier=lite] *{backdrop-filter:none !important;-webkit-backdrop-filter:none !important}',
    'html[data-perf-tier=lite] *,html[data-perf-tier=lite] *::before,html[data-perf-tier=lite] *::after{animation-duration:.01ms !important;animation-iteration-count:1 !important;transition-duration:.01ms !important}',
    'html[data-perf-tier=lite] .card,html[data-perf-tier=lite] .panel,html[data-perf-tier=lite] .sec-card{box-shadow:none !important}',
    '.list-sec>*,.sec-list>*,.lawlist>*{content-visibility:auto;contain-intrinsic-size:auto 120px}'
  ].join('');
  document.head.appendChild(st);
})();

/* ---------- 6) DevicePerformanceDetector ---------- */
(function () {
  try {
    var mem = navigator.deviceMemory || 8, cpu = navigator.hardwareConcurrency || 8, save = !!(navigator.connection && navigator.connection.saveData);
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var lite = save || reduce || mem <= 2 || cpu <= 2;
    if (!lite) {   // วัดเฟรมเรตช่วงแรก: เฟรมช้าเกิน 50ms ต่อเนื่อง → โหมดเบา
      var n = 0, slow = 0, last = performance.now();
      (function tick(t) { var dt = t - last; last = t; if (dt > 50) slow++; if (++n < 40) requestAnimationFrame(tick); else if (slow >= 12) document.documentElement.setAttribute('data-perf-tier', 'lite'); })(last);
    }
    document.documentElement.setAttribute('data-perf-tier', lite ? 'lite' : 'full');
  } catch (e) {}
})();

/* ---------- 1) "#n" ในเลขมาตรา ---------- */
function v30No(no) { return String(no == null ? '' : no).replace(/#\d+/g, '').replace(/\s{2,}/g, ' ').trim(); }
addSections = (function (base) {
  return function (list) {
    (list || []).forEach(function (s) { if (s && s.no != null && /#\d/.test(s.no)) { s.noRaw = s.noRaw || s.no; s.no = v30No(s.no); } if (s && s.name && /#\d/.test(s.name)) s.name = v30No(s.name); });
    return base.apply(this, arguments);
  };
})(addSections);

/* ---------- 2) ชื่อกฎหมายตามชื่อทางการ ---------- */
var V30T = { re: /\s*\(\s*(?:ฉบับ\s*)?Update[^)\]]*[)\]]/gi, del: /\s*\(ยกเลิก\)\s*$/ };
function v30Title(t) { return String(t || '').replace(V30T.re, '').replace(V30T.del, '').replace(/\s{2,}/g, ' ').trim(); }
function v30Rank(t) {
  if (/Update\s*ล่าสุด/i.test(t)) return 99999999;
  var m = /ณ\s*วันที่\s*([0-9]{1,2})\/([0-9]{1,2})\/([0-9]{4})/.exec(t);
  return m ? (+m[3]) * 10000 + (+m[2]) * 100 + (+m[1]) : (/Update/i.test(t) ? 1 : 50000000);
}
indexCatalog = (function (base) {
  return function () {
    var C = S.catalog;
    if (C && C.laws && !C._v30) {
      var groups = {}, keep = [];
      C.laws.forEach(function (l) {
        if (!l || !l.title) { keep.push(l); return; }
        var raw = l.titleRaw || l.title;
        if (!/Update|\(ยกเลิก\)/i.test(raw)) { keep.push(l); return; }
        l.titleRaw = raw; l.title = v30Title(raw);
        if (l.short && /Update|\(ยกเลิก\)/i.test(l.short)) l.short = v30Title(l.short);
        if (V30T.del.test(raw) && !/ยกเลิก/.test(l.status || '')) l.status = 'ยกเลิกแล้ว';
        if (/Update/i.test(raw)) { var k = l.cat + '|' + l.title; (groups[k] = groups[k] || []).push(l); } else keep.push(l);
      });
      var hidden = [];
      Object.keys(groups).forEach(function (k) {
        var g = groups[k].sort(function (a, b) { return v30Rank(b.titleRaw) - v30Rank(a.titleRaw); });
        keep.push(g[0]); g.slice(1).forEach(function (x) { x.superseded = g[0].id; hidden.push(x); });
      });
      /* คงลำดับเดิม */
      var pos = {}; C.laws.forEach(function (l, i) { if (l) pos[l.id] = i; });
      keep.sort(function (a, b) { return (pos[a && a.id] || 0) - (pos[b && b.id] || 0); });
      C.laws = keep; C._v30 = 1; V30T.hidden = hidden;
    }
    var r = base.apply(this, arguments);
    (V30T.hidden || []).forEach(function (l) { if (!LAWS[l.id]) try { Object.defineProperty(LAWS, l.id, { value: l, enumerable: false, configurable: true, writable: true }); } catch (e) { LAWS[l.id] = l; } if (!SECS_BY_LAW[l.id]) SECS_BY_LAW[l.id] = []; });   // เปิดจากลิงก์เดิมได้ แต่ไม่แสดงในรายการ
    return r;
  };
})(indexCatalog);
if (S.catalog && S.catalog.laws) try { indexCatalog(); } catch (e) {}

/* ---------- 4) ตำแหน่งก่อน แล้วจึงข้อกำหนด ---------- */
var V30G = { pending: 0 };
(function () {
  var g = navigator.geolocation; if (!g || !g.getCurrentPosition) return;
  var base = g.getCurrentPosition.bind(g);
  try {
    g.getCurrentPosition = function (ok, err, opt) {
      V30G.pending++; var done = 0, fin = function () { if (!done) { done = 1; V30G.pending--; } };
      return base(function (p) { fin(); if (ok) ok(p); }, function (e) { fin(); if (err) err(e); }, opt);
    };
  } catch (e) {}
})();
function v30GeoSettled() {
  return new Promise(function (res) {
    var t0 = Date.now();
    (function wait() {
      var geoModal = !!document.querySelector('#layer .modal-wrap [data-ok]') && /ตำแหน่ง/.test((document.querySelector('#layer .modal-wrap') || {}).textContent || '');
      if ((!V30G.pending && !geoModal) || Date.now() - t0 > 25000) return res();
      setTimeout(wait, 300);
    })();
  });
}
lw29Terms = (function (base) {
  return function () { var a = arguments, self = this; return v30GeoSettled().then(function () { return base.apply(self, a); }); };
})(lw29Terms);
</script>
