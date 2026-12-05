<script>
/* =========================================================================
 *  v29 — ส่วนติดต่อผู้ใช้ตามคำสั่งแก้ไข (ไฟล์ PDF คำสั่งที่ต้องแก้ไข)
 *  1) ป้ายพลิกมาตรา: ลบปุ่ม AI และปุ่มหมายเหตุ · ปุ่ม PDF พิมพ์แบบคำพิพากษา (ขีดบน/ขีดล่าง) · ไปมาตราอื่นได้เฉพาะลูกศร
 *     · ป้ายล่าง “มาตรา X จาก N มาตรา”
 *  2) ปุ่ม “จับเวลา” บนป้ายรายการไม่ตัดบรรทัด · กล่องชำระเงินสีดำข้อความไม่ล้นกรอบ
 *  3) ล็อกการซูมหน้าเว็บ (ไม่ขยาย/ย่อ)
 *  4) เมนู: “สมาชิกและการชำระเงิน” อยู่ก่อน “ออกจากระบบ” (ออกจากระบบเป็นบรรทัดสุดท้าย) · คำอธิบายตรงกับแพ็กเกจจริง
 *     · “แบบพิมพ์ศาล” → “เขียนกฎหมาย”
 *  5) ใบเสร็จรับเงิน PDF รูปแบบคำพิพากษา สำหรับรายการที่ชำระแล้ว
 *  6) ชื่อมาตรา: ไม่ใช้ข้อความบรรทัดแรกของตัวบท (ใช้ชื่อเชิงวิชาการจากเซิร์ฟเวอร์ secTitles29 · ชั่วคราวใช้ชื่อจากหมวด)
 *  7) เขียนกฎหมาย: ข้อกำหนด → หมวดหมู่ → รายการมาตรา → พิมพ์ A4 แนวนอนแบบสมุดคู่หน้า (ตัวบท | เส้นประสำหรับเขียน)
 * ========================================================================= */
(function () {
  var st = document.createElement('style'); st.id = 'v29ui';
  st.textContent =
    '.focus [data-f="ai"],.focus [data-f="note"]{display:none !important}' +
    '.gcard .bar{flex-wrap:wrap;row-gap:6px}.gcard .bar .cbtn,.gcard .bar .cbtn span,.gcard .open-hint{white-space:nowrap}' +
    '.gcard .bar .cbtn span{font-size:.82rem}.focus .bar .cbtn span{white-space:nowrap}' +
    '.fnav-t{white-space:normal;text-align:center;line-height:1.35}' +
    '.p28-per button{white-space:normal;line-height:1.35;text-align:center;max-width:100%}' +
    '.p28-card .btn,.p27-card .btn,.p11-actions .btn{white-space:normal;height:auto;min-height:44px;line-height:1.35;text-align:center;overflow-wrap:anywhere}' +
    '.p28-card,.p27-card,.p28-st>div,.mem26-tw{min-width:0;overflow-wrap:anywhere}' +
    'html{touch-action:manipulation;-webkit-text-size-adjust:100%;text-size-adjust:100%}' +
    '.lw29 .p11-actions{flex-direction:row}.lw29 .p11-actions [data-c]{order:0;margin-right:auto}.lw29 .p11-actions [data-ok]{order:1;margin-left:auto}.lw29 .p11-body{max-height:min(56vh,520px);overflow:auto}.lw29 .p11-body ol{padding-left:1.3em;margin:0}.lw29 .p11-body li{margin:0 0 9px;text-align:justify;text-align-last:left}' +
    '.lw29-cats{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}' +
    '.lw29-cat{display:flex;gap:12px;align-items:center;text-align:left;border:1px solid var(--line);border-radius:16px;padding:16px;background:var(--card,#fff);cursor:pointer;font:inherit;color:inherit;min-width:0}' +
    '.lw29-cat b{display:block;font-size:1.02rem}.lw29-cat .mi{flex:0 0 auto}' +
    '.lw29-row{display:flex;gap:10px;align-items:center;border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin:0 0 8px;min-width:0}' +
    '.lw29-row .grow{min-width:0}.lw29-row .t{font-weight:600;overflow-wrap:anywhere}.lw29-row .s{font-size:.85rem;color:var(--muted);overflow-wrap:anywhere}' +
    '.lw29-bar{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 14px}';
  document.head.appendChild(st);
})();

/* ---------- 3) ล็อกการซูม ---------- */
(function () {
  try {
    var m = document.querySelector('meta[name="viewport"]');
    if (!m) { m = document.createElement('meta'); m.name = 'viewport'; document.head.appendChild(m); }
    m.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, minimum-scale=1, user-scalable=no, viewport-fit=cover');
  } catch (e) {}
  var stop = function (e) { e.preventDefault(); };
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (ev) { document.addEventListener(ev, stop, { passive: false }); });
  document.addEventListener('touchmove', function (e) { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  document.addEventListener('wheel', function (e) { if (e.ctrlKey || e.metaKey) e.preventDefault(); }, { passive: false });
  document.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && /^(=|\+|-|_|0)$/.test(e.key)) e.preventDefault(); });
  var lastT = 0;
  document.addEventListener('touchend', function (e) { var n = Date.now(); if (n - lastT < 320 && !(e.target.closest && e.target.closest('input,textarea,select,button,a,[data-act],[data-f]'))) e.preventDefault(); lastT = n; }, { passive: false });
})();

/* ---------- 1) ป้ายพลิกมาตรา ---------- */
function v29FlipPdf(id) {
  var s = SECS[id]; if (!s) return;
  var l = LAWS[s.law] || {};
  pv22Open();
  return printDoc21({
    title: (l.short || l.title || '') + ' มาตรา ' + s.no,
    hdrLeft: (lawShort(l) || l.title || '') + ' · มาตรา ' + thd(s.no),
    footLeft: 'คลังกฎหมาย · ' + (l.title || ''),
    srcNote: 'ตัวบทจาก ' + (l.title || '') + (l.src ? ' (' + l.src + ')' : '') + ' ตรวจสอบฉบับปัจจุบันกับสำนักงานคณะกรรมการกฤษฎีกาก่อนนำไปอ้างอิง',
    body: '<div class="ti">' + esc(l.title || '') + '</div>' + (s.head ? '<p class="ni" style="text-align:center">' + esc(s.head) + '</p>' : '') +
      '<h3>มาตรา ' + esc(thd(s.no)) + (s.name ? ' ' + esc(s.name) : '') + '</h3>' + paras21(s.text)
  });
}
function v29PosLabel(id) {
  var s = SECS[id]; if (!s) return '';
  var l = LAWS[s.law] || {}, list = SECS_BY_LAW[s.law] || [], i = list.indexOf(s) + 1, n = Math.max(list.length, Number(l.n) || 0);
  var no = String(s.no);
  return esc(lawShort(l)) + ' · มาตรา ' + esc(no) + (n ? (String(i) === no ? ' จาก ' + fmtN(n) + ' มาตรา' : ' (ลำดับที่ ' + fmtN(i) + ' จาก ' + fmtN(n) + ' มาตรา)') : '');
}
(function () {
  var base = openFocus;
  openFocus = function (id) {
    var r = base.apply(this, arguments);
    try { var t = focusEl && focusEl.querySelector('.fnav-t'); if (t) t.innerHTML = v29PosLabel(id); } catch (e) {}
    return r;
  };
  /* ปุ่ม PDF → เอกสารแบบคำพิพากษา (แทนการสร้าง PDF ฝั่งเซิร์ฟเวอร์รูปแบบเดิม) */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.focus [data-f="pdf"]');
    if (!b) return;
    e.stopPropagation(); e.preventDefault();
    var card = b.closest('.flip'), id = card && card.getAttribute('data-id');
    if (id && gate('pdf')) v29FlipPdf(id);
  }, true);
  /* แตะพื้นที่รอบป้าย: ไม่ปิดป้าย/ไม่ไปมาตราอื่น (ใช้ลูกศรเท่านั้น) */
  document.addEventListener('click', function (e) { var t = e.target; if (t && t.classList && (t.classList.contains('focus') || t.classList.contains('stagec'))) { e.stopPropagation(); e.preventDefault(); } }, true);
  window.addEventListener('touchend', function (e) {
    var t = e.target; if (!t || !t.closest || !t.closest('.focus')) return;
    if (t.closest('button,input,textarea,select,a,canvas,[data-tm],.timer-panel')) return;
    e.stopPropagation();   // ไม่ส่งต่อให้ตัวจับการปัดไปมาตราอื่น
  }, true);
})();

/* ---------- 4) เมนู ---------- */
(function () {
  var baseMenu = openMainMenu;
  openMainMenu = function () {
    var r = baseMenu.apply(this, arguments);
    var list = document.querySelector('.drawer .menu-list'); if (!list) return r;
    var cf = list.querySelector('[data-v="courtforms"]');
    if (cf) { cf.setAttribute('data-v', 'lawwrite'); cf.querySelector('.mi').innerHTML = ic('edit'); cf.querySelector('.mt').textContent = 'เขียนกฎหมาย'; var ms = cf.querySelector('.ms'); if (ms) ms.textContent = 'คัดตัวบทประมวลกฎหมาย รัฐธรรมนูญ และพระราชบัญญัติด้วยลายมือ พิมพ์เป็นสมุดคู่หน้า A4 แนวนอน'; }
    var gf = list.querySelector('[data-v="govforms"]'); if (gf) gf.remove();
    var mem = list.querySelector('[data-v="membership"]'), out = list.querySelector('[data-logout]');
    if (mem) {
      var i = (typeof MEM26C !== 'undefined' && MEM26C.info) || {}, sub = mem.querySelector('.ms');
      if (sub) sub.textContent = 'ทดลองใช้ ' + (i.trialDays || 7) + ' วัน · แพ็กเกจรายเดือน / รายปี / ตลอดชีพ · ประวัติและใบเสร็จการชำระเงิน';
      if (out) out.parentNode.insertBefore(mem, out);
    }
    if (out) out.parentNode.appendChild(out);   // ออกจากระบบเป็นบรรทัดสุดท้าย
    return r;
  };
  I18N.th.lawwrite = 'เขียนกฎหมาย';
})();

/* ---------- 5) ใบเสร็จรับเงิน ---------- */
function v29Receipt(p) {
  var m = S.member || {}, no = 'TLL-' + String(p.time || '').replace(/\D/g, '').slice(0, 14);
  var kv = function (k, v) { return '<tr><th>' + esc(k) + '</th><td>' + (v ? esc(v) : '–') + '</td></tr>'; };
  var info = (typeof MEM26C !== 'undefined' && MEM26C.info) || {}, T = info.tiers || {};
  pv22Open();
  return printDoc21({
    title: 'ใบเสร็จรับเงิน ' + no, hdrLeft: 'ใบเสร็จรับเงิน เลขที่ ' + no, footLeft: 'คลังกฎหมาย · ชำระผ่าน Stripe (บัญชี thailawlibrary)',
    srcNote: 'ใบเสร็จนี้ออกโดยระบบของเว็บไซต์จากข้อมูลการชำระเงินที่ยืนยันกับ Stripe แล้ว',
    body: '<div class="ti">ใบเสร็จรับเงิน</div><table class="kv">' +
      kv('เลขที่ใบเสร็จ', no) + kv('วันที่ชำระ', fmtDateTime(new Date(p.time))) + kv('ผู้ชำระเงิน', (m.displayName || m.username || '') + (m.memberId ? ' (รหัสสมาชิก ' + m.memberId + ')' : '')) +
      kv('รายการ', 'ค่าสมาชิกเว็บไซต์คลังกฎหมาย แพ็กเกจ' + ((T[p.tier] || {}).name || p.tier || '') + ' · ' + p28CycleName(p.cycle)) +
      kv('จำนวนเงิน', fmtN(p.amount) + ' บาท') + kv('ช่องทางชำระ', 'Stripe (บัตรเครดิต/เดบิต หรือพร้อมเพย์)') + kv('สถานะ', p.status) +
      (p.ref || p.sid ? kv('เลขอ้างอิงรายการ', p.ref || p.sid) : '') + '</table>' +
      paras21('ผู้รับเงิน: เว็บไซต์คลังกฎหมาย (THAI LAW LIBRARY) · thailawlibrary.vercel.app · ติดต่อ thailawlibrary.official@gmail.com')
  });
}
(function () {
  if (typeof p28Hist !== 'function') return;
  var base = p28Hist;
  p28Hist = function (i, n) {
    var html = base.apply(this, arguments), rows = (i.payments || []).slice(0, n || 20), k = 0;
    return html.replace(/<th>สถานะ<\/th>/, '<th>สถานะ</th><th>ใบเสร็จ</th>').replace(/<\/td><\/tr>/g, function () {
      var p = rows[k], idx = k++;
      return '</td><td>' + (p && /ชำระแล้ว/.test(p.status) ? '<button class="btn sm" data-rc29="' + idx + '">' + ic('download') + ' PDF</button>' : '–') + '</td></tr>';
    });
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-rc29]'); if (!b) return;
    var info = (typeof MEM26C !== 'undefined' && MEM26C.info) || {}, p = (info.payments || [])[+b.getAttribute('data-rc29')];
    if (p) v29Receipt(p);
  });
})();

/* ---------- 6) ชื่อมาตราเชิงวิชาการ (ไม่คัดลอกบรรทัดแรก) ---------- */
var V29T = { loaded: {}, map: {} };
function v29Sq(x) { return String(x || '').replace(/[\s“”"'()\[\]]/g, ''); }
function v29FirstLine(name, text) {
  if (/ว่าด้วย|ตามมาตรา/.test(String(name || ''))) return false;   // ชื่อที่ระบบตั้งจากหมวด
  var n = v29Sq(name).replace(/^กรณี/, ''), t = v29Sq(text).slice(0, 90);
  if (n.length < 10) return false;
  var k = t.indexOf(n.slice(0, 10));
  return k > -1 && k < 20;
}
function v29HeadTopic(h) { return String(h || '').replace(/^\s*(ภาค|ลักษณะ|หมวด|ส่วนที่|ส่วน|บรรพ|บทที่)\s*[0-9๐-๙]+\s*/, '').replace(/^\s*(บทเฉพาะกาล|บททั่วไป)\s*$/, '$1').trim(); }
function v29RuleName(s) {
  var t = String(s.text || ''), topic = v29HeadTopic(s.head);
  var kind = /ห้ามมิให้|ห้าม/.test(t.slice(0, 120)) ? 'ข้อห้าม' : /มีอำนาจ|ให้อำนาจ/.test(t) ? 'อำนาจ' : /ภายใน\s*[0-9๐-๙]+\s*(วัน|เดือน|ปี)|ระยะเวลา|อายุความ/.test(t) ? 'ระยะเวลา' :
    /ยื่น.{0,20}(คำฟ้อง|คำร้อง|คำขอ|คำให้การ)/.test(t) ? 'การยื่นคำคู่ความ' : /ต้อง|มีหน้าที่/.test(t) ? 'หน้าที่' : /เว้นแต่/.test(t) ? 'หลักและข้อยกเว้น' : 'หลักเกณฑ์';
  return topic ? kind + 'ว่าด้วย' + topic : kind + 'ตามมาตรา ' + s.no;
}
function v29ApplyTitles(lawId) {
  var m = V29T.map[lawId] || {}, list = SECS_BY_LAW[lawId] || [], ch = 0;
  list.forEach(function (s) {
    var t = m[s.no] || m[thd(s.no)];
    if (t && s.name !== t) { s.name = t; ch++; }
    else if (!t && v29FirstLine(s.name, s.text)) { s.name = v29RuleName(s); ch++; }
  });
  return ch;
}
function v29LoadTitles(lawId) {
  if (!lawId || V29T.loaded[lawId]) return;
  V29T.loaded[lawId] = 1;
  api('secTitles29', { law: lawId }, { silent: true, timeout: 40000, noRetry: true }).then(function (r) {
    V29T.map[lawId] = (r && r.titles) || {};
    if (v29ApplyTitles(lawId) && !focusEl && S.ui && /content|voice|lawwrite/.test(S.ui.view)) refreshCurrent();
    if (r && r.n < (SECS_BY_LAW[lawId] || []).length) setTimeout(function () { delete V29T.loaded[lawId]; }, 10 * 60 * 1000);   // ยังตั้งชื่อไม่ครบ → ลองใหม่ภายหลัง
  }).catch(function () { delete V29T.loaded[lawId]; });
}
(function () {
  var base = nameLawSections;
  nameLawSections = function (list) {
    var r = base.apply(this, arguments);
    try {
      var laws = {};
      (list || []).forEach(function (s) { laws[s.law] = 1; if (v29FirstLine(s.name, s.text)) s.name = v29RuleName(s); });
      Object.keys(laws).forEach(function (k) { if (V29T.map[k]) v29ApplyTitles(k); else v29LoadTitles(k); });
    } catch (e) {}
    return r;
  };
})();

/* ---------- 7) เขียนกฎหมาย ---------- */
var LW29 = { st: { lvl: '', law: '', q: '' }, brief: null };
var LW29_TERMS = [
  'เอกสาร “เขียนกฎหมาย” จัดทำขึ้นโดยเว็บไซต์คลังกฎหมาย (THAI LAW LIBRARY) เพื่ออำนวยความสะดวกแก่ผู้ศึกษากฎหมายในการคัดลอกตัวบทประมวลกฎหมาย รัฐธรรมนูญ และพระราชบัญญัติด้วยลายมือของตนเอง เพื่อการศึกษา ทบทวน และเตรียมสอบเท่านั้น',
  'รูปแบบการจัดหน้าแบบสมุดคู่หน้า การเรียงตัวบท ชื่อมาตรา คำพิพากษาศาลฎีกาโดยย่อ ตราสัญลักษณ์ และองค์ประกอบทั้งหมดของเอกสาร เป็นงานที่ได้รับความคุ้มครองตามพระราชบัญญัติลิขสิทธิ์ พ.ศ. 2537 และที่แก้ไขเพิ่มเติม',
  'ห้ามมิให้ผู้ใดทำซ้ำ ดัดแปลง แก้ไข ตัดทอน หรือเปลี่ยนแปลงรูปแบบและเนื้อหาของเอกสารนี้ ไม่ว่าทั้งหมดหรือบางส่วน และห้ามนำออกจำหน่าย ให้เช่า เผยแพร่ หรือแสวงหาประโยชน์ในทางการค้าโดยประการใด ๆ เว้นแต่จะได้รับอนุญาตเป็นหนังสือจากผู้ดูแลเว็บไซต์คลังกฎหมายเป็นลายลักษณ์อักษรก่อนเท่านั้น',
  'ผู้ใดฝ่าฝืนข้อกำหนดนี้ ผู้ดูแลเว็บไซต์จะดำเนินคดีตามกฎหมายทั้งทางแพ่งและทางอาญาจนถึงที่สุด รวมถึงเรียกร้องค่าเสียหายที่เกิดขึ้นทั้งหมด โดยไม่มีการแจ้งเตือนล่วงหน้า',
  'ตัวบทกฎหมายในเอกสารนี้รวบรวมจากแหล่งข้อมูลทางการและชุดข้อมูลเปิด เพื่อการศึกษาเท่านั้น มิใช่คำปรึกษาทางกฎหมาย ผู้ใช้ต้องตรวจสอบฉบับปัจจุบันกับสำนักงานคณะกรรมการกฤษฎีกาและราชกิจจานุเบกษาก่อนนำไปอ้างอิง',
  'คำพิพากษาศาลฎีกาโดยย่อที่แสดงประกอบแต่ละมาตรา คัดจากข้อความย่อของศาลฎีกาที่เผยแพร่ผ่านชุดข้อมูลเปิด แต่ละฉบับวินิจฉัยตามข้อเท็จจริงเฉพาะคดีซึ่งแตกต่างกัน ผู้ใช้ควรอ่านคำพิพากษาฉบับเต็มประกอบ',
  'การกด “ยืนยัน” ถือว่าท่านได้อ่าน เข้าใจ และตกลงปฏิบัติตามข้อกำหนดนี้ทุกประการ หากไม่ยอมรับ กรุณากด “ยกเลิก”'
];
function lw29Terms() {
  if (LW29.okView) return Promise.resolve(true);   /* v32: แสดงทุกครั้งที่เข้าหน้า “เขียนกฎหมาย” (ไม่จำค่าถาวร) */
  return popup11({ cls: 'lw29', icon: 'shield', title: 'ข้อกำหนดการใช้เอกสาร “เขียนกฎหมาย”', sub: 'โปรดอ่านให้ครบถ้วนก่อนใช้งาน', ok: 'ยืนยัน', cancel: 'ยกเลิก',
    html: '<ol>' + LW29_TERMS.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol>' }).then(function (ok) {
    LW29.okView = !!ok;
    return ok;
  });
}
function lw29Brief() {
  if (LW29.brief) return LW29.brief;
  LW29.brief = loadIndex(DB_RAW + 'explain/brief.json.gz').catch(function () { LW29.brief = null; return {}; });
  return LW29.brief;
}
function lw29Lines(text) {
  var out = [];
  String(text || '').split(/\n+/).map(function (t) { return t.trim(); }).filter(Boolean).forEach(function (ln) {
    (typeof v25DefSplit === 'function' ? v25DefSplit(ln) : [ln]).forEach(function (d) { (typeof splitInlineItems === 'function' ? splitInlineItems(d) : [d]).forEach(function (x) { x = String(x).trim(); if (x) out.push(x); }); });
  });
  return out;
}
function lw29Key(id) { return String(id).replace(/[๐-๙]/g, function (d) { return String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d)); }); }

VIEWS.lawwrite = function (el) {
  var st = LW29.st;
  el.innerHTML = '<div class="view-head"><div><h1>เขียนกฎหมาย</h1><p class="sub">คัดตัวบทด้วยลายมือ สำหรับประมวลกฎหมาย รัฐธรรมนูญ และพระราชบัญญัติทุกฉบับ · พิมพ์เป็นสมุดคู่หน้า A4 แนวนอน</p></div></div><div id="lw29"></div>';
  var box = $('#lw29', el);
  lw29Terms().then(function (ok) { if (!ok) { nav(S.ui.lwFrom && S.ui.lwFrom !== 'lawwrite' && VIEWS[S.ui.lwFrom] ? S.ui.lwFrom : 'content'); window.scrollTo(0, 0); return; } lw29Render(box); });
};
function lw29Render(box) {
  var st = LW29.st;
  if (!S.catalog) { box.innerHTML = '<div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังโหลดรายการกฎหมาย…</div></div>'; loadCatalog().then(function () { lw29Render(box); }); return; }
  var all = S.catalog.laws || [];
  var codes = all.filter(function (l) { return l.cat === 'ประมวลกฎหมาย'; }), consts = all.filter(function (l) { return l.cat === 'รัฐธรรมนูญ'; }), acts = all.filter(function (l) { return v27IsAct(l); });
  var back = function (t) { return '<button class="btn sm" data-lwback>' + ic('arrowL') + ' ' + esc(t) + '</button>'; };
  if (st.law) return lw29Law(box, st.law);
  if (!st.lvl) {
    var cat = function (k, icn, t, n) { return '<button class="lw29-cat" data-lwlvl="' + k + '"><span class="mi">' + ic(icn) + '</span><span class="grow"><b>' + t + '</b><span class="small muted">' + fmtN(n) + ' ฉบับ</span></span>' + ic('chevR') + '</button>'; };
    box.innerHTML = '<div class="input" style="min-height:44px;margin:0 0 14px">' + ic('search') + '<input id="lw29Q" placeholder="ค้นหาชื่อกฎหมายหรือมาตรา เช่น ป.วิ.พ. มาตรา 55" value="' + esc(st.q) + '"></div><div id="lw29R"></div>' +
      '<div class="lw29-cats">' + cat('codes', 'book', 'ประมวลกฎหมาย', codes.length) + cat('consts', 'scale', 'รัฐธรรมนูญ', consts.length) + cat('acts', 'file', 'พระราชบัญญัติ', acts.length) + '</div>';
  } else {
    var pool = st.lvl === 'codes' ? codes : st.lvl === 'consts' ? consts : acts, name = { codes: 'ประมวลกฎหมาย', consts: 'รัฐธรรมนูญ', acts: 'พระราชบัญญัติ' }[st.lvl];
    box.innerHTML = '<div class="lw29-bar">' + back('หมวดหมู่') + '<b style="align-self:center">' + name + ' · ' + fmtN(pool.length) + ' ฉบับ</b></div>' +
      '<div class="input" style="min-height:44px;margin:0 0 12px">' + ic('search') + '<input id="lw29Q" placeholder="ค้นหาใน' + name + '" value="' + esc(st.q) + '"></div><div id="lw29R"></div>';
  }
  var q = $('#lw29Q', box), res = $('#lw29R', box);
  var paint = function () {
    st.q = q.value;
    var pool = st.lvl === 'codes' ? codes : st.lvl === 'consts' ? consts : st.lvl === 'acts' ? acts : codes.concat(consts, acts);
    var v = st.q.trim();
    if (!v && !st.lvl) { res.innerHTML = ''; return; }
    var list = v ? (typeof v29FindLaws === 'function' ? v29FindLaws(pool, v) : pool.filter(function (l) { return norm(l.title).indexOf(norm(v)) > -1; })) : pool.slice().sort(function (a, b) { return String(a.title).localeCompare(String(b.title), 'th'); });
    var P = typeof v29Parse === 'function' && v ? v29Parse(v) : {};
    res.innerHTML = list.length ? list.slice(0, 200).map(function (l) {
      return '<div class="lw29-row"><span class="mi">' + ic('edit') + '</span><span class="grow"><span class="t">' + esc(l.title) + '</span><br><span class="s">' + esc(l.cat || '') + (l.n ? ' · ' + fmtN(l.n) + ' มาตรา' : '') + '</span></span><button class="btn sm k" data-lwlaw="' + esc(l.id) + '"' + (P.no ? ' data-no="' + esc(P.no) + '"' : '') + '>' + (P.no ? 'มาตรา ' + esc(P.no) : 'เลือก') + '</button></div>';
    }).join('') + (list.length > 200 ? '<p class="small muted">แสดง 200 รายการแรก กรุณาพิมพ์คำค้นให้เจาะจงขึ้น</p>' : '') : '<p class="small muted">ไม่พบกฎหมายที่ตรงกับคำค้น ลองพิมพ์ชื่อย่อ เช่น ป.อ. ป.พ.พ. หรือคำสำคัญในชื่อกฎหมาย</p>';
  };
  q.addEventListener('input', paint); if (typeof attachSuggest === 'function') { try { attachSuggest(q); } catch (e) {} }
  paint();
  box.onclick = function (e) {
    var b = e.target.closest('[data-lwlvl],[data-lwlaw],[data-lwback]'); if (!b) return;
    if (b.hasAttribute('data-lwback')) { if (st.law) st.law = ''; else st.lvl = ''; st.q = ''; }
    else if (b.hasAttribute('data-lwlvl')) { st.lvl = b.getAttribute('data-lwlvl'); st.q = ''; }
    else { st.law = b.getAttribute('data-lwlaw'); st.no = b.getAttribute('data-no') || ''; }
    lw29Render(box); window.scrollTo(0, 0);
  };
}
function lw29Law(box, lawId) {
  var st = LW29.st, l = LAWS[lawId] || {};
  box.innerHTML = '<div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังโหลดตัวบท ' + esc(l.title || '') + '…</div></div>';
  ensureLaw(lawId).then(function (ok) {
    var secs = (SECS_BY_LAW[lawId] || []).slice();
    if (!ok || !secs.length) { box.innerHTML = '<div class="lw29-bar"><button class="btn sm" data-lwback>' + ic('arrowL') + ' ย้อนกลับ</button></div><p>โหลดตัวบทไม่สำเร็จ กรุณาลองใหม่</p>'; box.onclick = function (e) { if (e.target.closest('[data-lwback]')) { st.law = ''; lw29Render(box); } }; return; }
    box.innerHTML = '<div class="lw29-bar"><button class="btn sm" data-lwback>' + ic('arrowL') + ' ย้อนกลับ</button></div>' +
      '<section class="panel"><h2 style="margin:0 0 4px">' + esc(l.title) + '</h2><p class="small muted" style="margin:0">' + fmtN(secs.length) + ' มาตรา · พิมพ์เป็นสมุดคู่หน้า A4 แนวนอน: ตัวบทด้านหนึ่ง เส้นประสำหรับเขียนอีกด้านหนึ่ง สลับด้านทุกหน้า</p>' +
      '<div class="lw29-bar"><button class="btn k" data-lwall>' + ic('download') + ' พิมพ์ทั้งหมด</button><button class="btn" data-lwpick>' + ic('list') + ' เลือกมาตราที่จะพิมพ์</button></div>' +
      '<div class="input" style="min-height:44px">' + ic('search') + '<input id="lw29S" placeholder="ค้นหาเลขมาตราหรือข้อความ" value="' + esc(st.no ? 'มาตรา ' + st.no : '') + '"></div></section><div id="lw29L" style="margin-top:12px"></div>';
    var L = $('#lw29L', box), qi = $('#lw29S', box);
    var paint = function () {
      var v = qi.value.trim(), list = v ? (typeof v29FindSecs === 'function' ? v29FindSecs(secs, v) : secs.filter(function (s) { return String(s.no) === v; })) : secs;
      L.innerHTML = list.slice(0, 300).map(function (s) { return '<div class="lw29-row"><span class="grow"><span class="t">มาตรา ' + esc(s.no) + ' ' + esc(s.name || '') + '</span>' + (s.head ? '<br><span class="s">' + esc(s.head) + '</span>' : '') + '</span><button class="btn sm" data-lwone="' + esc(s.id) + '">' + ic('download') + ' พิมพ์</button></div>'; }).join('') ||
        '<p class="small muted">ไม่พบมาตราที่ตรงกับคำค้น</p>';
    };
    qi.addEventListener('input', paint); paint(); st.no = '';
    box.onclick = function (e) {
      var b = e.target.closest('[data-lwback],[data-lwall],[data-lwpick],[data-lwone]'); if (!b) return;
      if (b.hasAttribute('data-lwback')) { st.law = ''; lw29Render(box); return; }
      if (b.hasAttribute('data-lwall')) return lw29Print(l, secs);
      if (b.hasAttribute('data-lwone')) return lw29Print(l, [SECS[b.getAttribute('data-lwone')]].filter(Boolean));
      printPicker(l.title, secs.map(function (s) { return { label: 'มาตรา ' + s.no + ' ' + (s.name || ''), group: s.head || '' }; }), function (sel) { lw29Print(l, sel.map(function (i) { return secs[i]; })); });
    };
  });
}

/* ---- เอกสารพิมพ์: A4 แนวนอน หน้าคู่ (ตัวบท | เส้นประ) สลับด้านทุกหน้า ---- */
function lw29Print(l, secs) {
  if (!secs.length) return;
  var el = pv22Open(); el.removeAttribute('data-pending');
  var who = (S.member && (S.member.username || S.member.displayName)) || 'ผู้เยี่ยมชม', stamp = printStamp().replace(/^วันที่ /, '');
  Promise.all([typeof pdfFonts14 === 'function' ? pdfFonts14().catch(function () { return {}; }) : {}, qr21(), lw29Brief()]).then(function (x) {
    var F = x[0] || {}, qr = x[1] || '', B = x[2] || {};
    var ff = F.n && F.b ? '@font-face{font-family:"TH Sarabun New";src:url(' + F.n + ') format("woff");font-weight:normal}@font-face{font-family:"TH Sarabun New";src:url(' + F.b + ') format("woff");font-weight:bold}' : fontFace();
    var data = secs.map(function (s) {
      var br = (B[lw29Key(s.id)] || []).map(function (b) { return { l: b[0], t: b[1] }; });
      return { no: thd(s.no), name: s.name || '', head: s.head || '', paras: lw29Lines(s.text), br: br };
    });
    var css = ff + '@page{size:A4 landscape;margin:0}html,body{margin:0;padding:0;background:#fff}' +
      '*{box-sizing:border-box;font-family:"TH Sarabun New","TH SarabunPSK",serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      '.sp{width:297mm;height:209mm;padding:10mm 14mm 9mm;display:flex;flex-direction:column;position:relative;overflow:hidden;page-break-after:always;break-after:page;background:#fff;color:#000}' +
      '.sp:last-child{page-break-after:auto;break-after:auto}' +
      '.rh{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:10pt;border-bottom:.75pt solid #000;padding:2pt 0 4pt;font-size:13pt;line-height:1.8}' +
      '.rh .br{display:flex;align-items:center;gap:6pt;font-weight:bold;white-space:nowrap}.rh .br img{width:9mm;height:9mm;border-radius:50%}.rh .br small{display:block;font-size:10pt;font-weight:normal;letter-spacing:1pt;line-height:1.5}' +
      '.rh .lt{text-align:center;font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.8;padding:3pt 0 2pt}.rh .qr{width:11mm;height:11mm;display:block}' +
      '.rf{display:flex;justify-content:space-between;align-items:baseline;gap:12pt;border-top:.75pt solid #000;padding:5pt 0 1pt;font-size:10pt;line-height:1.8}.rf .pg{font-weight:normal;font-size:8.5pt;line-height:1.8;white-space:nowrap;flex:0 0 auto}.rf>*:first-child{min-width:0}' +
      '.body{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0;padding:6pt 0}' +
      '.half{min-height:0;overflow:hidden;padding:0 9mm 0 0}.half+.half{padding:0 0 0 9mm;border-left:.6pt solid #999}' +
      '.lines{display:flex;flex-direction:column;justify-content:flex-start;padding-top:4mm}.lines i{display:block;height:9mm;border-bottom:1pt dotted #555;flex:0 0 auto}' +
      'html{-webkit-text-size-adjust:100%;text-size-adjust:100%}span.z{font-size:0 !important}' +
      '.band{background:#e6e6e6;border-radius:2mm;padding:3pt 8pt;margin:0 0 6pt;font-size:13.5pt;font-weight:bold;line-height:1.8;break-inside:avoid}.band span{font-weight:normal}' +
      '.hd{font-size:11pt;line-height:1.8;color:#333;margin:0 0 3pt}.p{font-size:12pt;line-height:1.8;padding:1pt 0;margin:0 0 3pt;text-indent:2.2em;text-align:justify;text-justify:inter-character;text-align-last:left;break-inside:avoid}' +
      '.p.it{text-indent:-1.6em;padding-left:3.8em}.dk{border-top:.6pt solid #000;margin:6pt 0 0;padding-top:3pt}.dk h4{margin:0 0 2pt;font-size:12pt;line-height:1.8}.dk p{font-size:11pt;line-height:1.8;margin:0 0 3pt;text-align:justify;text-justify:inter-character;text-align-last:left}.dk b{font-size:11pt}' +
      '.ct{font-size:12pt;font-weight:bold;line-height:1.8;margin:6pt 0 0;padding:0 0 1pt}.fill{display:flex;flex-direction:column}.fill i,.note i{display:block;height:9mm;border-bottom:1pt dotted #555;flex:0 0 auto}' +
      '.body.full{display:block;padding:6pt 0}.note{height:100%;overflow:hidden;display:flex;flex-direction:column}.note .ct{margin:0 0 2mm}' +
      '.cv{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;height:100%}.cv img.lg{width:34mm;height:34mm;border-radius:50%}.cv .n1{font-size:26pt;font-weight:bold;margin:6pt 0 0}.cv .n2{font-size:15pt;letter-spacing:3pt}.cv .t{font-size:20pt;font-weight:bold;margin:12pt 0 2pt}.cv .s{font-size:14pt}.cv img.q{width:24mm;height:24mm;margin-top:10pt}' +
      '.tm h3{font-size:13pt;text-align:center;margin:0 0 2pt;line-height:1.7}.tm ol{margin:0;padding-left:1.3em}.tm li{font-size:10.5pt;line-height:1.55;margin:0 0 1.5pt;text-align:justify;text-justify:inter-character;text-align-last:left}' +
      '@media screen{html{background:#5b6472}body{padding:12px 0 40px}.sp{margin:4px auto 14px;box-shadow:0 4px 18px rgba(0,0,0,.35);zoom:var(--z,1)}}@media print{html,body{background:#fff}.sp{margin:0;box-shadow:none;zoom:1 !important}}';
    var meta = { law: l.title || '', short: lawShort(l) || l.title || '', who: who, stamp: stamp, logo: LOGO, qr: qr, terms: LW29_TERMS };
    var html = '<!doctype html><html lang="th"><head><meta charset="utf-8"><title>เขียนกฎหมาย — ' + esc(l.title || '') + '</title><style>' + css + '</style></head><body><div id="book"></div><script>window.LWD=' + JSON.stringify(data).replace(/</g, '\\u003c') + ';window.LWM=' + JSON.stringify(meta).replace(/</g, '\\u003c') + ';var lwgo=' + lw29Paginate.toString() + ';var lwd=0,lwrun=function(){if(lwd)return;lwd=1;try{lwgo();}catch(x){try{parent.postMessage({pv22:"error",msg:String(x&&x.message||x)},"*");}catch(y){}}};var lwf=document.fonts,lwt=setTimeout(lwrun,3500);if(lwf&&lwf.load){Promise.all([lwf.load("12pt \\"TH Sarabun New\\""),lwf.load("bold 12pt \\"TH Sarabun New\\"")]).then(function(){return lwf.ready;}).then(function(){clearTimeout(lwt);lwrun();}).catch(function(){});}<\/script></body></html>';
    var fr = el.querySelector('iframe'), d = fr.contentWindow.document; d.open(); d.write(html); d.close();
  }).catch(function () { var s = el.querySelector('.pv22-st'); if (s) s.textContent = 'จัดเตรียมเอกสารไม่สำเร็จ กรุณาลองใหม่'; });
}
/* ทำงานภายในหน้าตัวอย่าง: วางเนื้อหาทีละย่อหน้า ถ้าล้นครึ่งหน้า ขึ้นหน้าใหม่ (ย่อหน้ายาวมากตัดที่ช่องว่าง) */
function lw29Paginate() {
  var D = document, M = window.LWM, data = window.LWD, book = D.getElementById('book'), pages = [];
  function e(t, c, h) { var x = D.createElement(t); if (c) x.className = c; if (h != null) x.innerHTML = h; return x; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var SEG = null; try { SEG = new Intl.Segmenter('th', { granularity: 'word' }); } catch (x) {}
  function tok(t) { if (!SEG) return String(t).split(/(\s+)/); var o = []; for (var it = SEG.segment(String(t))[Symbol.iterator](), r = it.next(); !r.done; r = it.next()) o.push(r.value.segment); return o; }
  function newPage(full) {
    var n = pages.length + 1, odd = n % 2 === 1, p = e('div', 'sp');
    p.appendChild(e('div', 'rh', '<span class="br"><img src="' + M.logo + '" alt=""><span>คลังกฎหมาย<small>THAI LAW LIBRARY</small></span></span><span class="lt">เขียนกฎหมาย · ' + esc(M.law) + '</span>' + (M.qr ? '<img class="qr" src="' + M.qr + '" alt="QR">' : '<span></span>')));
    var b = e('div', full ? 'body full' : 'body'), c = e('div', full ? 'note' : 'half txt'), w = full ? null : e('div', 'half lines');
    if (full) b.appendChild(c); else if (odd) { b.appendChild(c); b.appendChild(w); } else { b.appendChild(w); b.appendChild(c); }
    p.appendChild(b);
    var pg = '<span class="pg">หน้า ' + n + '</span>', mid = '<span>ห้ามทำซ้ำ ดัดแปลง หรือจำหน่ายเชิงพาณิชย์โดยไม่ได้รับอนุญาตเป็นลายลักษณ์อักษร · พิมพ์โดย ' + esc(M.who) + ' · ' + esc(M.stamp) + '</span>';
    p.appendChild(e('div', 'rf', odd ? mid + pg : pg + mid));   // เลขหน้าอยู่มุมด้านนอกของสมุด
    book.appendChild(p); pages.push(p);
    if (full) return c;
    var h = w.clientHeight, k = Math.max(1, Math.floor((h - 16) / (9 * 96 / 25.4)));
    for (var i = 0; i < k; i++) w.appendChild(D.createElement('i'));
    return c;
  }
  function fits(c) { return c.scrollHeight <= c.clientHeight + 1; }
  var cur = null;
  function place(node, splittable) {
    if (!cur) cur = newPage();
    cur.appendChild(node);
    if (fits(cur)) return;
    cur.removeChild(node);
    if (!splittable) { if (cur.childNodes.length) { cur = newPage(); } cur.appendChild(node); return; }
    /* ย่อหน้ายาวเกินครึ่งหน้า: ตัดที่ช่องว่าง */
    var words = tok(node.textContent), cls = node.className, lo = 1, hi = words.length, best = 1;
    while (lo <= hi) { var mid = (lo + hi) >> 1; node.textContent = words.slice(0, mid).join(''); cur.appendChild(node); var ok = fits(cur); cur.removeChild(node); if (ok) { best = mid; lo = mid + 1; } else hi = mid - 1; }
    if (best < 4 && cur.childNodes.length) { cur = newPage(); return place(node, true); }   // เหลือที่ว่างน้อยเกินไป → ขึ้นหน้าใหม่ทั้งย่อหน้า
    node.textContent = words.slice(0, best).join(''); cur.appendChild(node);
    var rest = e('p', cls.replace(/\bp\b/, 'p it')); rest.textContent = words.slice(best).join('').replace(/^\s+/, '');
    cur = newPage(); place(rest, true);
  }
  /* หน้าปก (ซ้าย) + ข้อกำหนด (ขวา) */
  var c0 = newPage(), cvr = e('div', 'cv', '<img class="lg" src="' + M.logo + '" alt=""><div class="n1">คลังกฎหมาย</div><div class="n2">THAI LAW LIBRARY</div><div class="t">เขียนกฎหมาย</div><div class="s">' + esc(M.law) + '</div><div class="s">' + data.length + ' มาตรา · พิมพ์เมื่อ ' + esc(M.stamp) + '</div>' + (M.qr ? '<img class="q" src="' + M.qr + '" alt="QR">' : ''));
  c0.style.overflow = 'hidden'; c0.appendChild(cvr);
  var w0 = c0.parentNode.querySelector('.lines'); w0.innerHTML = ''; w0.className = 'half tm'; w0.innerHTML = '<h3>ข้อกำหนดในการใช้เอกสาร</h3><ol>' + M.terms.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol>';
  data.forEach(function (s) {
    cur = newPage();
    if (s.head) place(e('div', 'hd', esc(s.head)), false);
    place(e('div', 'band', 'มาตรา ' + esc(s.no) + (s.name ? ' <span>' + esc(s.name) + '</span>' : '')), false);
    s.paras.forEach(function (t) { var p = e('p', /^\(?\s*([0-9๐-๙]{1,3}|[ก-ฮ])\s*\)/.test(t) ? 'p it' : 'p'); p.textContent = t; place(p, true); });
    if (s.br.length) {
      place(e('div', 'dk', '<h4>คำพิพากษาศาลฎีกาโดยย่อที่เกี่ยวข้อง (' + s.br.length + ' ฉบับ)</h4>'), false);
      s.br.forEach(function (b, i) { var p = e('p', ''); p.innerHTML = '<b>' + (i + 1) + ') ' + esc(b.l) + '</b> — ' + esc(b.t); place(p, false); });
      if (s.br.length > 1) { var n = e('p', ''); n.innerHTML = '<i>ข้อแตกต่าง: แต่ละฉบับวินิจฉัยตามข้อเท็จจริงเฉพาะคดีที่ต่างกันตามที่ย่อไว้ข้างต้น โปรดอ่านฉบับเต็มประกอบ</i>'; place(n, false); }
    }
    /* พื้นที่ว่างที่เหลือในครึ่งหน้า → เส้นจุดไข่ปลา + "ต่อมาตรา X..." */
    var lab = 'ต่อมาตรา ' + s.no + '...';
    if (cur) {
      var ct = e('div', 'ct', esc(lab)); cur.appendChild(ct);
      if (!fits(cur)) cur.removeChild(ct);
      else { for (var g = 0; g < 60; g++) { var li = D.createElement('i'); li.style.cssText = 'display:block;height:9mm;border-bottom:1pt dotted #555'; cur.appendChild(li); if (!fits(cur)) { cur.removeChild(li); break; } } }
    }
    /* หน้าจดบันทึกเส้นจุดไข่ปลา 5 หน้าต่อเนื่องสำหรับแต่ละมาตรา */
    for (var q = 0; q < 5; q++) {
      var nt = newPage(true); nt.appendChild(e('div', 'ct', esc(lab)));
      for (var r = 0; r < 60; r++) { var di = D.createElement('i'); nt.appendChild(di); if (nt.scrollHeight > nt.clientHeight + 1) { nt.removeChild(di); break; } }
    }
    cur = null;
  });
  /* จัดชิดขอบแบบไทย (Thai Distributed): แทรกช่องว่างขนาดศูนย์ระหว่างคำ ให้เบราว์เซอร์กระจายช่องไฟได้ */
  if (SEG) Array.prototype.forEach.call(D.querySelectorAll('.txt .p, .txt .dk p'), function (p) {
    if (p.querySelector('b,i')) return;
    p.innerHTML = tok(p.textContent).map(esc).join('<span class="z"> </span>');
  });
  function fit() { var z = Math.min(1, (D.documentElement.clientWidth - 16) / 1122.5); D.documentElement.style.setProperty('--z', z.toFixed(3)); }
  fit(); addEventListener('resize', fit);
  window.PV22DONE = pages.length;
  try { parent.postMessage({ pv22: 'done', pages: pages.length }, '*'); } catch (x) {}
}
VIEWS.courtforms = function (el) { S.ui.view = 'lawwrite'; return VIEWS.lawwrite(el); };   // แบบพิมพ์ศาล → เขียนกฎหมาย
</script>
<script>
/* ---------- J) ความคมชัดของ PDF: QR ความละเอียดสูง (ขยายแบบพิกเซลคม) + คำแนะนำการตั้งค่าพิมพ์ ---------- */
qr21 = function () {
  if (QR21) return Promise.resolve(QR21);
  return loadQrLib().then(function () { var q = qrcode(0, 'M'); q.addData(QRURL21); q.make(); QR21 = q.createDataURL(12, 0); return QR21; }).catch(function () { return ''; });
};
QR21 = null;
(function () {
  var base = pv22Open;
  pv22Open = function () {
    var el = base.apply(this, arguments);
    if (el && !el.querySelector('.pv29-tip')) {
      var t = el.querySelector('.pv22-t');
      if (t) t.insertAdjacentHTML('beforeend', '<span class="pv29-tip tiny muted">เพื่อความคมชัด: ตั้งขนาด “ขนาดจริง (Actual size) 100%” · เลือก “เอกสารและมาร์กอัป” · คุณภาพสูง 300 DPI ขึ้นไป · ไม่เลือก “พิมพ์เป็นภาพ” ยกเว้นเครื่องพิมพ์แสดงผลผิด</span>');
    }
    return el;
  };
  var st = document.createElement('style');
  st.textContent = '.pv29-tip{display:block;line-height:1.35;margin-top:2px;white-space:normal}';
  document.head.appendChild(st);
})();
(function () {   // CSS พิมพ์คมชัดสำหรับเอกสารทุกฉบับที่ผ่านหน้าตัวอย่าง
  var base = pv22Build;
  pv22Build = function (html, meta) {
    return base.apply(this, arguments).then(function (out) {
      return String(out).replace('</head>', '<style>*{-webkit-print-color-adjust:exact;print-color-adjust:exact;text-rendering:geometricPrecision;-webkit-font-smoothing:antialiased}img[alt="QR"],.rh img,.brand img{image-rendering:pixelated;image-rendering:crisp-edges}</style></head>');
    });
  };
})();
</script>
