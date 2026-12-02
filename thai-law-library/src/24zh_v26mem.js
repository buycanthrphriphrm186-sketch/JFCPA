<script>
/* =========================================================================
 *  v26 — สมาชิกและการชำระเงิน (Stripe)
 *  - หน้านี้และเมนูจะแสดงเฉพาะเมื่อผู้ดูแลเปิดระบบสมาชิก (Config.MEMBERSHIP.on)
 *  - การล็อกบังคับที่เซิร์ฟเวอร์ หน้าเว็บแสดงไอคอนกุญแจและพาไปหน้าสมาชิกเมื่อเซิร์ฟเวอร์ตอบ PLAN_LOCKED
 *  - สิทธิ์เปิดเมื่อเซิร์ฟเวอร์ยืนยันกับ Stripe แล้วเท่านั้น (หน้าเว็บไม่ตัดสินเองว่าชำระแล้ว)
 * ========================================================================= */
(function () { var st = document.createElement('style'); st.textContent = '.mem26-tw{overflow-x:auto;max-width:100%}.mem26-t,.mem26-h{border-collapse:collapse;width:100%;min-width:520px;font-size:14px}.mem26-t th,.mem26-t td,.mem26-h th,.mem26-h td{border:1px solid var(--line,#e2e8f0);padding:8px;vertical-align:middle;text-align:left}.mem26-t th{background:var(--bg2,#f1f5f9);font-weight:600}.mem26-t td.c{text-align:center}.mem26-t td.c svg{width:18px;height:18px}.mem26-t tr.pr td{background:var(--bg2,#f8fafc)}.mem26-key{display:inline-flex;vertical-align:-2px;color:#b45309}.mem26-key svg{width:15px;height:15px}'; document.head.appendChild(st); })();
var MEM26C = { info: null, p: null };
function mem26Load(force) {
  if (!S.token) return Promise.resolve(null);
  if (MEM26C.p && !force) return MEM26C.p;
  MEM26C.p = api('memInfo', {}).then(function (r) { MEM26C.info = r; mem26Keys(); return r; }).catch(function () { MEM26C.p = null; return null; });
  return MEM26C.p;
}
function mem26Locked(action) { var i = MEM26C.info; return !!(i && i.on && !i.full && i.locks.some(function (l) { return l.action === action; })); }
/* ไอคอนกุญแจข้างเมนูของฟังก์ชันที่ต้องเป็นสมาชิก */
var MEM26_MENU = { aiChat: 'ai', tts: 'voice' };
function mem26Keys() {
  $$('.mem26-key').forEach(function (k) { k.remove(); });
  var i = MEM26C.info; if (!i || !i.on || i.full) return;
  Object.keys(MEM26_MENU).forEach(function (a) {
    if (!mem26Locked(a)) return;
    $$('[data-v="' + MEM26_MENU[a] + '"] .mt').forEach(function (t) { t.insertAdjacentHTML('beforeend', ' <span class="mem26-key" title="สำหรับสมาชิก">' + ic('key') + '</span>'); });
  });
}
function mem26Prompt(msg) {
  return modal({ title: 'ฟังก์ชันสำหรับสมาชิก', icon: 'key', tone: 'o', text: msg || 'ฟังก์ชันนี้สำหรับสมาชิก กรุณาสมัครสมาชิกเพื่อใช้งาน', ok: 'ดูแพ็กเกจสมาชิก', cancel: 'ปิด' }).then(function (v) { if (v) nav('membership'); });
}
(function () {
  var base = api;
  api = function (action, payload, opt) {
    return base(action, payload, opt).catch(function (e) {
      if (e && e.code === 'PLAN_LOCKED') { mem26Load(true); if (!opt || !opt.quietLock) mem26Prompt(e.msg); }
      throw e;
    });
  };
  var baseMenu = openMainMenu;
  openMainMenu = function () {
    var r = baseMenu.apply(this, arguments);
    var list = document.querySelector('.drawer .menu-list'), i = MEM26C.info;
    if (list && i && i.on && !list.querySelector('[data-v="membership"]')) {
      list.insertAdjacentHTML('beforeend', '<button class="menu-item" data-v="membership"><span class="mi">' + ic('key') + '</span><span class="grow"><span class="mt">สมาชิกและการชำระเงิน</span><br><span class="ms">ทดลองใช้ ' + i.trialDays + ' วัน · แพ็กเกจรายสัปดาห์ / รายเดือน / รายปี</span></span></button>');
    }
    mem26Keys();
    return r;
  };
  /* โหลดสถานะเมื่อเข้าสู่ระบบ และตรวจการชำระเงินเมื่อกลับมาที่หน้าเว็บ (หลังชำระที่หน้า Stripe) */
  var t = setInterval(function () { if (S.token && S.member) { clearInterval(t); mem26Load().then(function (i) { if (i && i.on && i.payments.some(function (p) { return p.status === 'รอชำระ (Stripe)'; })) mem26Sync(true); }); } }, 1500);
  window.addEventListener('focus', function () { var i = MEM26C.info; if (S.token && i && i.on && MEM26C.pending) mem26Sync(true); });
})();
I18N.th.membership = 'สมาชิกและการชำระเงิน';

function mem26Sync(quiet) {
  return api('memSync', {}, { noRetry: true }).then(function (r) {
    if (r.paid) { MEM26C.pending = false; toast('ชำระเงินสำเร็จ', 'ยืนยันกับ Stripe แล้ว สิทธิ์สมาชิกถึง ' + fmtDate(r.plan.expires, true), 'ok'); if (S.member) S.member.plan = r.plan; }
    else if (!quiet) toast('ตรวจสอบแล้ว', r.checked ? 'ยังไม่พบการชำระเงินที่สำเร็จ (Stripe ยังไม่ยืนยัน)' : 'ไม่มีรายการชำระเงินที่รอตรวจสอบ', 'info');
    return mem26Load(true).then(function () { if (S.ui.view === 'membership') nav('membership'); return r; });
  }).catch(function (e) { if (!quiet) alertBox('ตรวจสอบการชำระเงินไม่สำเร็จ', e.msg || 'กรุณาลองใหม่'); });
}

VIEWS.membership = function (el) {
  el.innerHTML = '<div class="view-head"><div><h2>สมาชิกและการชำระเงิน</h2></div></div><div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังโหลดข้อมูลสมาชิก…</div></div>';
  mem26Load(true).then(function (i) {
    if (!i) { el.querySelector('.v21-ld').innerHTML = '<div class="grow">โหลดข้อมูลสมาชิกไม่สำเร็จ กรุณาลองใหม่</div>'; return; }
    if (!i.on) { el.innerHTML = '<div class="view-head"><div><h2>สมาชิกและการชำระเงิน</h2></div></div><section class="panel"><p>ขณะนี้เปิดให้ใช้งานครบทุกฟังก์ชันโดยไม่มีค่าใช้จ่าย</p></section>'; return; }
    var pl = i.plan || {}, cyc = ['weekly', 'monthly', 'yearly'];
    var now = pl.trial ? 'อยู่ในช่วงทดลองใช้ เหลือ ' + pl.daysLeft + ' วัน (ถึง ' + fmtDate(pl.trialEnds, true) + ')' : (pl.member && pl.active ? 'สมาชิก' + (i.names[pl.cycle] || '') + ' ใช้งานได้ถึง ' + fmtDate(pl.expires, true) : (i.full ? 'ใช้งานได้ครบทุกฟังก์ชัน' : 'ช่วงทดลองใช้สิ้นสุดแล้ว (' + fmtDate(pl.trialEnds, true) + ') · ฟังก์ชันที่มีกุญแจต้องสมัครสมาชิก'));
    var feat = i.locks.map(function (l) { return '<tr><td>' + esc(l.name) + '</td><td class="c">' + ic('check') + '</td><td class="c">' + ic('lock') + '</td>' + cyc.map(function (c) { return i.prices[c] ? '<td class="c">' + ic('check') + '</td>' : ''; }).join('') + '</tr>'; }).join('');
    var sold = cyc.filter(function (c) { return i.prices[c]; });
    var table = '<div class="mem26-tw"><table class="mem26-t"><thead><tr><th>ฟังก์ชัน</th><th>ทดลองใช้ ' + i.trialDays + ' วัน</th><th>หลังหมดช่วงทดลอง (ไม่เป็นสมาชิก)</th>' + sold.map(function (c) { return '<th>สมาชิก' + i.names[c] + '</th>'; }).join('') + '</tr></thead><tbody>' +
      '<tr><td>ค้นหาและอ่านกฎหมาย คำพิพากษา แบบพิมพ์</td><td class="c">' + ic('check') + '</td><td class="c">' + ic('check') + '</td>' + sold.map(function () { return '<td class="c">' + ic('check') + '</td>'; }).join('') + '</tr>' + feat +
      '<tr class="pr"><td>ราคา</td><td class="c">ไม่มีค่าใช้จ่าย</td><td class="c">—</td>' + sold.map(function (c) { return '<td class="c"><b>' + fmtN(i.prices[c]) + ' บาท</b><br><span class="small muted">ต่อ ' + i.days[c] + ' วัน</span></td>'; }).join('') + '</tr></tbody></table></div>';
    var cards = sold.length ? sold.map(function (c) { return '<button class="btn k mem26-buy" data-cyc="' + c + '"' + (i.stripe.ready ? '' : ' disabled') + '>' + ic('card') + ' สมัครสมาชิก' + i.names[c] + ' · ' + fmtN(i.prices[c]) + ' บาท</button>'; }).join('') : '<p class="small muted">ผู้ดูแลระบบยังไม่ได้กำหนดราคาแพ็กเกจ</p>';
    var notReady = i.stripe.ready ? '' : '<p class="small" style="color:var(--o,#b45309)">ระบบชำระเงินออนไลน์ยังไม่เปิดรับชำระ' + (i.stripe.why === 'NO_KEY' ? ' (ผู้ดูแลระบบยังไม่ได้ตั้งค่าคีย์ Stripe)' : ' (บัญชี Stripe ของผู้ดูแลระบบยังยืนยันข้อมูลไม่ครบ)') + '</p>';
    var hist = i.payments.length ? '<table class="mem26-h"><thead><tr><th>วันที่</th><th>แพ็กเกจ</th><th>จำนวนเงิน</th><th>สถานะ</th></tr></thead><tbody>' + i.payments.map(function (p) { return '<tr><td>' + esc(fmtDateTime(p.time)) + '</td><td>' + esc(i.names[p.cycle] || p.cycle) + '</td><td>' + fmtN(p.amount) + ' บาท</td><td>' + esc(p.status) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="small muted">ยังไม่มีรายการชำระเงิน</p>';
    el.innerHTML = '<div class="view-head"><div><h2>สมาชิกและการชำระเงิน</h2></div></div>' +
      '<section class="panel"><div class="panel-title"><span class="ic">' + ic('badge') + '</span><h3>สถานะของท่าน</h3></div><p>' + esc(now) + '</p></section>' +
      '<section class="panel"><div class="panel-title"><span class="ic">' + ic('key') + '</span><h3>เปรียบเทียบแพ็กเกจ</h3></div>' + table + '</section>' +
      '<section class="panel"><div class="panel-title"><span class="ic">' + ic('card') + '</span><h3>สมัครสมาชิก</h3></div><div class="row wrapr" style="gap:8px">' + cards + '</div>' + notReady +
      '<p class="small muted">ชำระผ่านหน้าชำระเงินของ Stripe (บัตร/พร้อมเพย์ตามที่ Stripe เปิดให้) ระบบเปิดสิทธิ์เมื่อยืนยันกับ Stripe แล้วว่าชำระสำเร็จเท่านั้น เว็บไซต์ไม่เก็บข้อมูลบัตรของท่าน</p>' +
      '<button class="btn" id="mem26Chk">' + ic('refresh') + ' ตรวจสอบสถานะการชำระเงิน</button></section>' +
      '<section class="panel"><div class="panel-title"><span class="ic">' + ic('history') + '</span><h3>ประวัติการชำระเงิน</h3></div><div class="mem26-tw">' + hist + '</div></section>';
    $$('.mem26-buy', el).forEach(function (b) {
      b.onclick = function () {
        var w = window.open('', '_blank'); b.disabled = true;
        withLoading('กำลังสร้างรายการชำระเงินกับ Stripe', api('memCheckout', { cycle: b.dataset.cyc }, { noRetry: true })).then(function (r) {
          MEM26C.pending = true;
          if (w) w.location.href = r.url; else location.href = r.url;
          alertBox('ชำระเงินที่หน้า Stripe', 'เมื่อชำระเสร็จแล้ว กลับมาที่หน้านี้และกด “ตรวจสอบสถานะการชำระเงิน” ระบบจะเปิดสิทธิ์เมื่อ Stripe ยืนยันว่าชำระสำเร็จ');
        }).catch(function (e) { if (w) w.close(); alertBox('ชำระเงินไม่สำเร็จ', e.msg || 'กรุณาลองใหม่'); }).then(function () { b.disabled = false; });
      };
    });
    $('#mem26Chk', el).onclick = function () { mem26Sync(false); };
  });
};
</script>
