<script>
/* ==========================================================================
   v23 — คำพิพากษาศาลฝรั่งเศส (Cour de cassation) แยกปุ่มจากคำพิพากษาศาลฎีกาไทย
   - รายการล่าสุดก่อน · เลือกดูตามปี · ค้นหาเลขคดี/ข้อความ (เมื่อดัชนีของแหล่งข้อมูลพร้อม)
   - อ่านฉบับเต็มตามต้นฉบับภาษาฝรั่งเศส · ชื่อเรื่องใช้หัวเรื่องทางการของศาล (themes) ตามต้นฉบับ
   - พิมพ์ PDF รูปแบบมาตรฐานเดียวกับคำพิพากษาศาลฎีกาไทย (หัว/ท้ายกระดาษ เลขหน้า ลายเซ็นผู้พัฒนาเว็บไซต์)
   ========================================================================== */
var FR23C = { cache: {} };
var FR_SOL = { 'Cassation': 'เพิกถอนคำพิพากษา', 'Cassation partielle': 'เพิกถอนคำพิพากษาบางส่วน', 'Rejet': 'ยกฎีกา', 'Annulation': 'เพิกถอน', 'Irrecevabilité': 'ไม่รับวินิจฉัย',
  'Non-lieu à statuer': 'ไม่มีประเด็นต้องวินิจฉัย', 'Désistement': 'ถอนฎีกา', 'Déchéance': 'สิทธิฎีกาสิ้นไป', 'Renvoi': 'ส่งเรื่องกลับ', 'Qpc incidente - Renvoi au Conseil constitutionnel': 'ส่งประเด็นรัฐธรรมนูญไปยัง Conseil constitutionnel',
  'Qpc incidente - Non-lieu à renvoi au Conseil constitutionnel': 'ไม่ส่งประเด็นรัฐธรรมนูญไปยัง Conseil constitutionnel' };
var FR_MON = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
function frDate(iso) {
  var p = String(iso || '').split('-'); if (p.length < 3) return iso || '–';
  return (+p[2]) + ' ' + TH_MONTHS[+p[1] - 1] + ' พ.ศ. ' + (+p[0] + 543) + ' (' + (+p[2]) + ' ' + FR_MON[+p[1] - 1] + ' ' + p[0] + ')';
}
function frImp(iso) { var p = String(iso || '2026-12-01').split('-'); return 'นำเข้าฐานข้อมูลวันที่ ' + thd(String(+p[2])) + ' ' + TH_MONTHS[+p[1] - 1] + ' พ.ศ. ' + thd(String(+p[0] + 543)); }
function frSol(s) { return s ? esc(s) + (FR_SOL[s] ? ' <span class="muted">(' + FR_SOL[s] + ')</span>' : '') : '–'; }
function frType(t) { return !t || t === 'Autre' ? 'Décision' : t; }
function frTitle(x) { return (x.themes && x.themes.length) ? x.themes.join(' · ') : (frType(x.type) + ' n° ' + (x.number || '–')); }
function frSwitch(on) {
  return '<div class="seg cty23" role="tablist" aria-label="เลือกประเทศ"><button data-cty="th" class="' + (on === 'th' ? 'on' : '') + '">' + ic('gavel') + ' คำพิพากษาศาลฎีกาไทย</button><button data-cty="fr" class="' + (on === 'fr' ? 'on' : '') + '">' + ic('globe') + ' คำพิพากษาศาลฝรั่งเศส</button></div>';
}
(function () {
  var base = VIEWS.deka;
  VIEWS.deka = function (el, opt) {
    var c = (S.ui.dkc || 'th');
    el.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-cty]'); if (!b) return;
      S.ui.dkc = b.getAttribute('data-cty'); store.set('ui', S.ui); refreshCurrent(); window.scrollTo({ top: 0, behavior: 'instant' });
    });
    if (c === 'fr') return frView(el);
    base.apply(this, arguments);
    var head = el.querySelector('.view-head');
    if (head) head.insertAdjacentHTML('afterend', frSwitch('th'));
  };
})();
function frView(el) {
  var st = S.ui.fr = S.ui.fr || { page: 0, year: '', q: '', open: null };
  if (st.open !== null && st.open !== undefined) return frReader(el, st);
  var years = []; for (var y = 2025; y >= 1860; y--) years.push(y);
  el.innerHTML = '<div class="view-head"><div><h1>คำพิพากษาศาลฝรั่งเศส</h1><p class="sub">Cour de cassation · ข้อมูลเปิดของศาล (Judilibre, Licence Ouverte 2.0) · ข้อความตามต้นฉบับภาษาฝรั่งเศส</p></div></div>' +
    frSwitch('fr') +
    '<section class="panel fr23"><div class="row wrapr" style="gap:8px"><div class="input grow" style="min-width:220px">' + ic('search') + '<input id="frQ" placeholder="เลขคดี เช่น 23-19.154 หรือคำค้นภาษาฝรั่งเศส" value="' + esc(st.q || '') + '"></div>' +
    '<button class="btn k" id="frGo">' + ic('search') + ' ค้นหา</button>' +
    '<div class="input" style="min-width:150px"><select id="frY" aria-label="เลือกปี"><option value="">รายการล่าสุด</option>' + years.map(function (y) { return '<option value="' + y + '"' + (String(st.year) === String(y) ? ' selected' : '') + '>ปี ค.ศ. ' + y + ' (พ.ศ. ' + (y + 543) + ')</option>'; }).join('') + '</select></div></div>' +
    '<p class="small muted" id="frInfo" style="margin:8px 0 0"></p></section><div id="frList" class="col"><div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังโหลดรายการคำพิพากษา…</div></div></div><div id="frPager" class="row" style="justify-content:space-between;margin-top:10px"></div>';
  var list = $('#frList', el), info = $('#frInfo', el), pager = $('#frPager', el);
  var load = function () {
    list.innerHTML = '<div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังโหลดรายการคำพิพากษา…</div></div>'; pager.innerHTML = '';
    api('frList', { page: st.page, year: st.year, q: st.q }, { timeout: 90000 }).then(function (r) {
      info.innerHTML = (r.total ? 'ในฐานข้อมูล ' + fmtN(r.total) + ' ฉบับ · ' : (r.pages ? 'ผลลัพธ์ ' + fmtN(r.pages) + ' หน้า · ' : '')) + 'ข้อมูลจากเว็บไซต์ Cour de cassation · ' + esc(frImp(r.imported)) + (st.q && r.found ? ' · ผลการค้นหา ' + fmtN(r.found) + ' ฉบับ' : '') + (r.year ? ' · ตั้งแต่ปี ค.ศ. ' + r.year : (!st.q ? ' · เรียงจากล่าสุด' : ''));
      if (r.searchPending) { list.innerHTML = '<div class="panel flat"><p>' + esc(r.msg) + '</p></div>'; return; }
      if (!r.items.length) { list.innerHTML = '<div class="panel flat"><p class="small muted">ไม่พบคำพิพากษา</p></div>'; return; }
      list.innerHTML = r.items.map(function (x) {
        return '<button class="law-item fr-item" data-fr="' + x.row + '"><span class="li-ic">' + ic('gavel') + '</span><span class="grow"><span class="li-t">' + esc(frTitle(x)) + '</span><br>' +
          '<span class="li-s">' + esc(frType(x.type) + ' · Pourvoi n° ' + (x.number || '–') + ' · ' + (x.chamber || '')) + '</span><br><span class="li-s">' + esc(frDate(x.date)) + ' · ' + frSol(x.solution) + '</span>' +
          '<span class="dk-imp">' + esc(frImp(r.imported)) + '</span></span>' + ic('chevR') + '</button>';
      }).join('');
      pager.innerHTML = (st.page > 0 ? '<button class="btn" id="frPrev">' + ic('arrowL') + ' ก่อนหน้า</button>' : '<span></span>') + '<span class="small muted">หน้า ' + (st.page + 1) + '</span>' + (r.items.length >= 20 ? '<button class="btn" id="frNext">ถัดไป ' + ic('chevR') + '</button>' : '<span></span>');
    }).catch(function (e) { list.innerHTML = '<div class="panel flat"><p>' + esc((e && e.msg) || 'โหลดรายการไม่สำเร็จ') + '</p><button class="btn" id="frRetry">ลองอีกครั้ง</button></div>'; });
  };
  el.onclick = function (e) {
    var t = e.target.closest('[data-fr],#frGo,#frPrev,#frNext,#frRetry'); if (!t) return;
    if (t.hasAttribute('data-fr')) { var fv = t.getAttribute('data-fr'); st.open = /^\d+$/.test(fv) ? +fv : fv; store.set('ui', S.ui); refreshCurrent(); window.scrollTo({ top: 0, behavior: 'instant' }); return; }
    if (t.id === 'frGo') { st.q = $('#frQ', el).value.trim(); st.page = 0; }
    else if (t.id === 'frPrev') st.page = Math.max(0, st.page - 1);
    else if (t.id === 'frNext') st.page++;
    store.set('ui', S.ui); load(); if (t.id !== 'frGo') window.scrollTo({ top: 0, behavior: 'instant' });
  };
  $('#frQ', el).addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('#frGo', el).click(); } });
  $('#frQ', el).addEventListener('input', function () { if (!this.value && st.q) { st.q = ''; st.page = 0; store.set('ui', S.ui); load(); } });
  $('#frY', el).onchange = function () { st.year = this.value; st.page = 0; st.q = ''; $('#frQ', el).value = ''; store.set('ui', S.ui); load(); };
  load();
}
function frReader(el, st) {
  el.innerHTML = '<div class="view-head"><div><button class="btn sm ghost" id="frBack">' + ic('arrowL') + ' ย้อนกลับ</button><h1>คำพิพากษาศาลฝรั่งเศส</h1></div></div>' +
    '<article class="panel fr23-doc" id="frDoc"><div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังโหลดคำพิพากษาฉบับเต็ม…</div></div></article>';
  $('#frBack', el).onclick = function () { st.open = null; store.set('ui', S.ui); refreshCurrent(); };
  var box = $('#frDoc', el), row = st.open;
  var p = FR23C.cache[row] ? Promise.resolve(FR23C.cache[row]) : api('frGet', { row: row }, { timeout: 60000 }).then(function (r) { FR23C.cache[row] = r; return r; });
  p.then(function (r) {
    var kv = function (k, v) { return '<tr><th>' + esc(k) + '</th><td>' + v + '</td></tr>'; };
    var paras = String(r.text || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
    box.innerHTML = '<div class="ex19-h"><button class="btn sm k" id="frPrint">' + ic('download') + ' พิมพ์ PDF</button><span class="st-badge">' + ic('gavel') + ' ' + esc(r.jurisdiction) + '</span><h2>' + esc(frTitle(r)) + '</h2></div>' +
      '<table class="kv fr23-kv">' + kv('ศาล (Juridiction)', esc(r.jurisdiction) + (r.chamber ? ' · ' + esc(r.chamber) : '')) + kv('ประเภท', esc(frType(r.type)) + (r.formation ? ' · ' + esc(r.formation) : '')) + kv('เลขคดี (Pourvoi n°)', esc(r.number || '–')) +
      (r.ecli ? kv('ECLI', esc(r.ecli)) : '') + kv('วันที่มีคำพิพากษา', esc(frDate(r.date))) + kv('ผลคำพิพากษา (Solution)', frSol(r.solution)) + (r.publication && r.publication.length ? kv('การเผยแพร่', esc(r.publication.join(' · '))) : '') +
      (r.contested ? kv('คำพิพากษาที่ถูกฎีกา', esc(r.contested)) : '') + kv('วันที่นำเข้าฐานข้อมูล', esc(frImp(r.imported))) + '</table>' +
      (r.summary ? '<h3>สรุปย่อตามต้นฉบับ (Sommaire)</h3><p class="fr-sum">' + esc(r.summary) + '</p>' : '') +
      (r.visa && r.visa.length ? '<h3>บทบัญญัติที่อ้าง (Visa)</h3><ul>' + r.visa.map(function (v) { return '<li>' + esc(v) + '</li>'; }).join('') + '</ul>' : '') +
      '<h3>ข้อความคำพิพากษาฉบับเต็ม (ภาษาฝรั่งเศส ตามต้นฉบับ)</h3><div class="fr-text" lang="fr">' + paras.map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + '</div>' +
      '<p class="tiny muted">ที่มา: <a href="' + esc(r.source) + '" target="_blank" rel="noopener">' + esc(r.source) + '</a> · ข้อมูลเปิด Judilibre ของ Cour de cassation (Licence Ouverte 2.0) · ข้อความไม่ได้แก้ไขหรือตัดทอน</p>';
    $('#frPrint', box).onclick = function () { pv22Open(); frPrint(r); };
  }).catch(function (e) { box.innerHTML = '<p>' + esc((e && e.msg) || 'โหลดคำพิพากษาไม่สำเร็จ') + '</p>'; });
}
function frPrint(r) {
  var paras = String(r.text || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
  var kv = function (k, v) { return '<tr><th>' + esc(k) + '</th><td>' + (v ? esc(v) : '–') + '</td></tr>'; };
  return printDoc21({
    title: 'Cour de cassation n° ' + (r.number || ''), hdrLeft: 'Cour de cassation · Pourvoi n° ' + (r.number || '–'), footLeft: 'คลังกฎหมาย · ที่มา: Cour de cassation (Judilibre)',
    srcNote: 'ข้อความคำพิพากษาเป็นไปตามต้นฉบับของ Cour de cassation ที่เผยแพร่เป็นข้อมูลเปิด (Judilibre, Licence Ouverte 2.0) ' + frImp(r.imported),
    body: '<div class="ti">' + esc(frType(r.type) + ' de la ' + (r.jurisdiction || 'Cour de cassation')) + '</div>' +
      '<p class="ni"><b>' + esc(frTitle(r)) + '</b></p>' +
      '<p class="ni">' + esc((r.chamber || '') + ' · Pourvoi n° ' + (r.number || '–') + ' · ' + frDate(r.date) + ' · ' + (r.solution || '')) + '</p>' +
      (r.summary ? '<h3>Sommaire (สรุปย่อตามต้นฉบับ)</h3>' + paras21(r.summary) + '<div class="sep"></div>' : '') +
      paras.map(function (x) { return '<p class="pa" lang="fr">' + esc(x) + '</p>'; }).join(''),
    extra: '<h2>ข้อมูลประกอบคำพิพากษา</h2><table class="kv">' + kv('ศาล', (r.jurisdiction || '') + (r.chamber ? ' · ' + r.chamber : '')) + kv('เลขคดี', r.number) + kv('ECLI', r.ecli) +
      kv('วันที่มีคำพิพากษา', frDate(r.date)) + kv('ผลคำพิพากษา', (r.solution || '') + (FR_SOL[r.solution] ? ' (' + FR_SOL[r.solution] + ')' : '')) + kv('บทบัญญัติที่อ้าง', (r.visa || []).join(' · ')) +
      kv('คำพิพากษาที่ถูกฎีกา', r.contested) + kv('วันที่นำเข้าฐานข้อมูล', frImp(r.imported)) + kv('แหล่งข้อมูลต้นฉบับ', r.source) + '</table>'
  });
}
</script>
