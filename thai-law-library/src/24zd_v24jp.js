<script>
/* ==========================================================================
   v24 — ปุ่มที่ 3: คำพิพากษาศาลฎีกาประเทศญี่ปุ่น (Supreme Court of Japan · ฉบับภาษาอังกฤษที่ศาลเผยแพร่)
   รายการล่าสุดก่อน · อ่านฉบับเต็มตามต้นฉบับ · พิมพ์ PDF รูปแบบมาตรฐานเดียวกับคำพิพากษาไทย/ฝรั่งเศส
   ========================================================================== */
var JP24C = { cache: {} };
frSwitch = function (on) {
  var b = function (k, icn, t) { return '<button data-cty="' + k + '" class="' + (on === k ? 'on' : '') + '">' + ic(icn) + ' ' + t + '</button>'; };
  return '<div class="seg cty23" role="tablist" aria-label="เลือกประเทศ">' + b('th', 'gavel', 'คำพิพากษาศาลฎีกาไทย') + b('fr', 'globe', 'คำพิพากษาศาลฝรั่งเศส') + b('jp', 'globe', 'คำพิพากษาศาลฎีกาประเทศญี่ปุ่น') + '</div>';
};
function jpDate(d) { var p = String(d || '').split('.'); return p.length < 3 ? (d || '–') : (+p[2]) + ' ' + TH_MONTHS[+p[1] - 1] + ' พ.ศ. ' + (+p[0] + 543) + ' (' + d + ')'; }
(function () {
  var base = VIEWS.deka;
  VIEWS.deka = function (el, opt) {
    if ((S.ui.dkc || 'th') !== 'jp') return base.apply(this, arguments);
    el.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-cty]'); if (!b) return; S.ui.dkc = b.getAttribute('data-cty'); store.set('ui', S.ui); refreshCurrent(); window.scrollTo({ top: 0, behavior: 'instant' }); });
    jpView(el);
  };
})();
function jpView(el) {
  var st = S.ui.jp = S.ui.jp || { page: 0, open: null };
  if (st.open) return jpReader(el, st);
  el.innerHTML = '<div class="view-head"><div><h1>คำพิพากษาศาลฎีกาประเทศญี่ปุ่น</h1><p class="sub">Supreme Court of Japan · คำพิพากษาฉบับภาษาอังกฤษที่ศาลฎีกาญี่ปุ่นเผยแพร่ (courts.go.jp) · ข้อความตามต้นฉบับ</p></div></div>' + frSwitch('jp') +
    '<p class="small muted" id="jpInfo"></p><div id="jpList" class="col"><div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังโหลดรายการคำพิพากษา…</div></div></div><div id="jpPager" class="row" style="justify-content:space-between;margin-top:10px"></div>';
  var list = $('#jpList', el), pager = $('#jpPager', el), info = $('#jpInfo', el);
  var load = function () {
    list.innerHTML = '<div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังโหลดรายการคำพิพากษา…</div></div>'; pager.innerHTML = '';
    api('jpList', { page: st.page }, { timeout: 120000 }).then(function (r) {
      info.textContent = 'เรียงจากล่าสุด · ' + frImp(r.imported) + ' · ศาลฎีกาญี่ปุ่นระบุว่าคำแปลภาษาอังกฤษเป็นคำแปลไม่เป็นทางการ';
      list.innerHTML = r.items.length ? r.items.map(function (x) {
        return '<button class="law-item fr-item" data-jp="' + x.id + '"><span class="li-ic">' + ic('gavel') + '</span><span class="grow"><span class="li-t">' + esc(x.title || x.caseName || x.caseNo) + '</span><br>' +
          '<span class="li-s">' + esc('Case No. ' + x.caseNo + (x.caseName ? ' · ' + x.caseName : '')) + '</span><br><span class="li-s">' + esc(jpDate(x.date) + (x.result ? ' · ' + x.result : '')) + '</span><span class="dk-imp">' + esc(frImp(r.imported)) + '</span></span>' + ic('chevR') + '</button>';
      }).join('') : '<div class="panel flat"><p class="small muted">ไม่พบคำพิพากษาในช่วงนี้</p></div>';
      pager.innerHTML = (st.page > 0 ? '<button class="btn" id="jpPrev">' + ic('arrowL') + ' ใหม่กว่า</button>' : '<span></span>') + '<span class="small muted">หน้า ' + (st.page + 1) + '</span>' + (r.more ? '<button class="btn" id="jpNext">เก่ากว่า ' + ic('chevR') + '</button>' : '<span></span>');
    }).catch(function (e) { list.innerHTML = '<div class="panel flat"><p>' + esc((e && e.msg) || 'โหลดรายการไม่สำเร็จ') + '</p><button class="btn" id="jpRetry">ลองอีกครั้ง</button></div>'; });
  };
  el.onclick = function (e) {
    var t = e.target.closest('[data-jp],#jpPrev,#jpNext,#jpRetry'); if (!t) return;
    if (t.hasAttribute('data-jp')) { st.open = +t.getAttribute('data-jp'); store.set('ui', S.ui); refreshCurrent(); window.scrollTo({ top: 0, behavior: 'instant' }); return; }
    if (t.id === 'jpPrev') st.page = Math.max(0, st.page - 1); else if (t.id === 'jpNext') st.page++;
    store.set('ui', S.ui); load(); window.scrollTo({ top: 0, behavior: 'instant' });
  };
  load();
}
function jpParas(t) { return String(t || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean); }
function jpReader(el, st) {
  el.innerHTML = '<div class="view-head"><div><button class="btn sm ghost" id="jpBack">' + ic('arrowL') + ' ย้อนกลับ</button><h1>คำพิพากษาศาลฎีกาประเทศญี่ปุ่น</h1></div></div><article class="panel fr23-doc" id="jpDoc"><div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังโหลดคำพิพากษาฉบับเต็ม…</div></div></article>';
  $('#jpBack', el).onclick = function () { st.open = null; store.set('ui', S.ui); refreshCurrent(); };
  var box = $('#jpDoc', el), id = st.open;
  (JP24C.cache[id] ? Promise.resolve(JP24C.cache[id]) : api('jpGet', { id: id }, { timeout: 60000 }).then(function (r) { JP24C.cache[id] = r; return r; })).then(function (r) {
    var kv = function (k, v) { return v ? '<tr><th>' + esc(k) + '</th><td>' + esc(v) + '</td></tr>' : ''; };
    var sec = function (h, t) { var ps = jpParas(t); return ps.length ? '<h3>' + h + '</h3><div class="fr-text" lang="en">' + ps.map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + '</div>' : ''; };
    box.innerHTML = '<div class="ex19-h"><button class="btn sm k" id="jpPrint">' + ic('download') + ' พิมพ์ PDF</button><span class="st-badge">' + ic('gavel') + ' Supreme Court of Japan</span><h2>' + esc(r.title || r.caseName) + '</h2></div>' +
      '<table class="kv fr23-kv">' + kv('เลขคดี (Case Number)', r.caseNo) + kv('ชื่อคดี (Case name)', r.caseName) + kv('วันที่มีคำพิพากษา', jpDate(r.date)) + kv('องค์คณะ / ผล (Result)', r.result) +
      kv('ศาลชั้นก่อน (Court of the Prior Instance)', r.prior) + kv('รายงาน (Reporter)', r.reporter) + kv('บทบัญญัติที่เกี่ยวข้อง (References)', r.references) + kv('วันที่นำเข้าฐานข้อมูล', frImp(r.imported)) + '</table>' +
      sec('สรุปคำพิพากษาตามต้นฉบับ (Summary)', r.summary) + sec('คำพิพากษา (Main text)', r.mainText) + sec('เหตุผล (Reasons)', r.reasons) + sec('ความเห็น (Opinions)', r.opinions) + sec('ผู้พิพากษา (Justices)', r.judges) +
      '<p class="tiny muted">ที่มา: <a href="' + esc(r.source) + '" target="_blank" rel="noopener">' + esc(r.source) + '</a> · ศาลฎีกาญี่ปุ่นระบุว่าคำแปลภาษาอังกฤษบนเว็บไซต์เป็นคำแปลไม่เป็นทางการ · ข้อความไม่ได้แก้ไขหรือตัดทอน</p>';
    $('#jpPrint', box).onclick = function () { pv22Open(); jpPrint(r); };
  }).catch(function (e) { box.innerHTML = '<p>' + esc((e && e.msg) || 'โหลดคำพิพากษาไม่สำเร็จ') + '</p>'; });
}
function jpPrint(r) {
  var kv = function (k, v) { return '<tr><th>' + esc(k) + '</th><td>' + (v ? esc(v) : '–') + '</td></tr>'; };
  var sec = function (h, t) { var ps = jpParas(t); return ps.length ? '<h3>' + esc(h) + '</h3>' + ps.map(function (x) { return '<p class="pa" lang="en">' + esc(x) + '</p>'; }).join('') : ''; };
  return printDoc21({
    title: 'Supreme Court of Japan ' + r.caseNo, hdrLeft: 'Supreme Court of Japan · Case No. ' + r.caseNo, footLeft: 'คลังกฎหมาย · ที่มา: Supreme Court of Japan (courts.go.jp)',
    srcNote: 'ข้อความเป็นไปตามคำแปลภาษาอังกฤษที่ศาลฎีกาญี่ปุ่นเผยแพร่ (ศาลระบุว่าเป็นคำแปลไม่เป็นทางการ) ' + frImp(r.imported),
    body: '<div class="ti">Supreme Court of Japan</div><p class="ni"><b>' + esc(r.title || '') + '</b></p><p class="ni">' + esc('Case No. ' + r.caseNo + ' · ' + (r.caseName || '') + ' · ' + jpDate(r.date)) + '</p>' +
      sec('Summary of the judgment (decision)', r.summary) + sec('Main text of the judgment (decision)', r.mainText) + sec('Reasons', r.reasons) + sec('Opinions', r.opinions) + sec('Presiding Judge / Justices', r.judges),
    extra: '<h2>ข้อมูลประกอบคำพิพากษา</h2><table class="kv">' + kv('เลขคดี', r.caseNo) + kv('ชื่อคดี', r.caseName) + kv('วันที่มีคำพิพากษา', jpDate(r.date)) + kv('ผลคำพิพากษา', r.result) + kv('ศาลชั้นก่อน', r.prior) +
      kv('รายงาน', r.reporter) + kv('บทบัญญัติที่เกี่ยวข้อง', r.references) + kv('วันที่นำเข้าฐานข้อมูล', frImp(r.imported)) + kv('แหล่งข้อมูลต้นฉบับ', r.source) + '</table>'
  });
}

/* ---------- คำพิพากษาศาลฎีกาไทย: ชื่อเรื่องตามเนื้อหา (ตั้งจากย่อสั้น/ข้อเท็จจริงตามต้นฉบับ · ผู้ดูแลแก้ไขได้) ---------- */
(function () {
  var baseInfo = dk20Info;
  dk20Info = function (r, rel) {
    var html = baseInfo.apply(this, arguments);
    if (!r || !r.subject) return html;
    var row = '<div class="dk20-i dk24-subj"><span class="dk20-ic" aria-hidden="true">' + ic('book') + '</span><div class="grow"><div class="dk20-l">ชื่อเรื่องตามเนื้อหาคำพิพากษา</div><p><b>' + esc(r.subject) + '</b></p>' +
      '<p class="tiny muted">' + (r.subjectStatus === 'confirmed' || /admin/.test(r.subjectSource || '') ? 'ผู้ดูแลระบบตรวจทานแล้ว' : 'ตั้งจากย่อสั้นและข้อเท็จจริงตามต้นฉบับโดย AI (ผู้ดูแลระบบตรวจทานและแก้ไขได้) · ไม่ได้แก้ไขข้อความคำพิพากษา') + '</p></div></div>';
    return html.replace('<section class="dk20-info" aria-label="ข้อมูลประกอบคำพิพากษา">', '<section class="dk20-info" aria-label="ข้อมูลประกอบคำพิพากษา">' + row);
  };
  var basePrint = dk20Print;
  dk20Print = function (r, rel) {
    if (!r || !r.subject) return basePrint.apply(this, arguments);
    var r2 = Object.assign({}, r); r2.remark = ['ชื่อเรื่องตามเนื้อหา: ' + r.subject, r.remark].filter(Boolean).join(' · ');
    return basePrint(r2, rel);
  };
})();
</script>
