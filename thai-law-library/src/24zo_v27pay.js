<script>
/* =========================================================================
   v27 — หน้า “สมาชิกและการชำระเงิน”: แพ็กเกจแบบมีโควตาจริง + Stripe (บัญชี thailawlibrary · live)
   - คีย์สาธารณะ (publishable key) ใช้ระบุบัญชี Stripe ของเว็บไซต์เท่านั้น — คีย์ลับอยู่ที่เซิร์ฟเวอร์
   - ต่ออายุอัตโนมัติด้วยบัตร 3 เดือนแล้วสิ้นสุดเอง หรือชำระครั้งเดียว 1 เดือน (บัตร/พร้อมเพย์)
   ========================================================================= */
var STRIPE_PK = 'pk_live_51UiE8bDtCz25qQ3ysN3M4xS4GqFnxf59cjBwsrMjCrfyrb6B7kzHe0Cnh9L2diwlfypQAH7Ngo1Mh1JjtjUxr650000QQ5sNGc';
(function () { var st = document.createElement('style'); st.textContent = '.p27-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}.p27-card{border:1px solid var(--line,#e5e7eb);border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:8px;min-width:0}.p27-card.on{border-color:var(--k,#111);box-shadow:0 0 0 2px var(--k,#111) inset}.p27-card h3{margin:0;font-size:17px}.p27-pr{font-size:24px;font-weight:700}.p27-pr small{font-size:13px;font-weight:400;color:var(--muted,#6b7280)}.p27-card ul{margin:0;padding-left:18px;font-size:14px}.p27-card .btn{width:100%;justify-content:center}.p27-use{display:grid;gap:8px}.p27-bar{height:8px;border-radius:6px;background:var(--line,#e5e7eb);overflow:hidden}.p27-bar i{display:block;height:100%;background:var(--k,#111)}'; document.head.appendChild(st); })();
VIEWS.membership = function (el) {
  el.innerHTML = '<div class="view-head"><div><h1>สมาชิกและการชำระเงิน</h1></div></div><div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังโหลดข้อมูลสมาชิก…</div></div>';
  mem26Load(true).then(function (i) {
    if (!i) { el.querySelector('.v21-ld').innerHTML = '<div class="grow">โหลดข้อมูลสมาชิกไม่สำเร็จ กรุณาลองใหม่</div>'; return; }
    var head = '<div class="view-head"><div><h1>สมาชิกและการชำระเงิน</h1><p class="sub">ชำระผ่าน Stripe · บัญชี thailawlibrary</p></div></div>';
    if (!i.on || i.v !== 27) { el.innerHTML = head + '<section class="panel"><p>ขณะนี้เปิดให้ใช้งานครบทุกฟังก์ชันโดยไม่มีค่าใช้จ่าย</p></section>'; return; }
    var T = i.tiers, cur = i.tier, pl = i.plan || {};
    var now = cur === 'admin' ? 'ผู้ดูแลระบบ · ใช้งานได้ไม่จำกัดทุกฟังก์ชัน' : pl.trial ? 'ช่วงทดลองใช้ ' + i.trialDays + ' วัน (สิทธิ์ระดับ “' + T.basic.name + '”) เหลือ ' + pl.daysLeft + ' วัน' :
      cur === 'free' ? 'แพ็กเกจทั่วไป (ไม่มีค่าใช้จ่าย)' : 'แพ็กเกจ' + T[cur].name + (pl.expires ? ' ใช้ได้ถึง ' + fmtDate(pl.expires, true) : '');
    if (i.autoRenew) now += ' · ต่ออายุอัตโนมัติ (สิ้นสุดเองเมื่อครบ ' + i.renewCycles + ' เดือน)';
    var lim = T[cur === 'admin' ? 'office' : cur] || T.free;
    var use = cur === 'admin' ? '' : '<div class="p27-use">' + Object.keys(i.qNames).map(function (q) {
      var u = i.used[q] || 0, L = lim[q] || 0, pc = L ? Math.min(100, Math.round(u * 100 / L)) : 100;
      return '<div><div class="row" style="justify-content:space-between"><span class="small">' + esc(i.qNames[q]) + '</span><b class="small">' + fmtN(u) + ' / ' + fmtN(L) + '</b></div><div class="p27-bar"><i style="width:' + pc + '%"></i></div></div>';
    }).join('') + '<p class="tiny muted">นับใหม่ทุกวัน (เวลาประเทศไทย) · เสียงอ่านที่เคยสร้างแล้วฟังซ้ำได้โดยไม่นับโควตา</p></div>';
    var feat = function (t) { return '<ul><li>อ่าน/ค้นหากฎหมาย คำพิพากษา แบบพิมพ์ศาล และพิมพ์ PDF ไม่จำกัด</li><li>ผู้ช่วย AI ' + fmtN(t.ai) + ' คำถาม/วัน</li><li>คำอธิบายรายมาตรา ' + fmtN(t.explain) + ' ครั้ง/วัน</li><li>เสียงอ่านใหม่ ' + fmtN(t.tts) + ' ช่วง/วัน</li></ul>'; };
    var cards = i.order.map(function (k) {
      var t = T[k], on = k === cur;
      var btn = k === 'free' ? '<span class="small muted">' + (on ? 'แพ็กเกจปัจจุบัน' : 'ใช้งานได้ทันทีหลังสมัครสมาชิก') + '</span>' :
        '<button class="btn k p27-buy" data-t="' + k + '" data-m="auto"' + (i.stripe.ready && !i.autoRenew ? '' : ' disabled') + '>' + ic('card') + ' สมัครแบบต่ออายุอัตโนมัติ 3 เดือน</button>' +
        '<button class="btn p27-buy" data-t="' + k + '" data-m="once"' + (i.stripe.ready ? '' : ' disabled') + '>' + ic('card') + ' ชำระครั้งเดียว 1 เดือน (บัตร/พร้อมเพย์)</button>';
      return '<div class="p27-card' + (on ? ' on' : '') + '"><h3>' + esc(t.name) + '</h3><div class="p27-pr">' + (t.price ? fmtN(t.price) + ' บาท <small>/ เดือน</small>' : 'ไม่มีค่าใช้จ่าย') + '</div>' + feat(t) + btn + '</div>';
    }).join('');
    var notReady = i.stripe.ready ? '' : '<p class="small" style="color:var(--o,#b45309)">ระบบชำระเงินออนไลน์ยังไม่เปิดรับชำระ' + (i.stripe.why === 'NO_KEY' ? ' (ผู้ดูแลระบบยังไม่ได้ตั้งค่าคีย์ลับของ Stripe)' : i.stripe.why === 'WRONG_ACCOUNT' ? ' (คีย์ของเซิร์ฟเวอร์ไม่ตรงกับบัญชี Stripe ของเว็บไซต์)' : '') + '</p>';
    var hist = i.payments.length ? '<table class="mem26-h"><thead><tr><th>วันที่</th><th>แพ็กเกจ</th><th>จำนวนเงิน</th><th>สถานะ</th></tr></thead><tbody>' + i.payments.map(function (p) { return '<tr><td>' + esc(fmtDate(p.time, true)) + '</td><td>' + esc((T[p.tier] || {}).name || p.tier || '') + '</td><td>' + fmtN(p.amount) + ' บาท</td><td>' + esc(p.status) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="small muted">ยังไม่มีรายการ</p>';
    el.innerHTML = head +
      '<section class="panel"><div class="panel-title"><span class="ic">' + ic('badge') + '</span><h3>สถานะของท่าน</h3></div><p>' + esc(now) + '</p>' + use + '</section>' +
      '<section class="panel"><div class="panel-title"><span class="ic">' + ic('key') + '</span><h3>แพ็กเกจ</h3></div><div class="p27-grid">' + cards + '</div>' + notReady +
      '<p class="small muted">แบบต่ออายุอัตโนมัติ: ตัดบัตรเดือนละครั้งรวม ' + i.renewCycles + ' ครั้ง แล้วสิ้นสุดเอง เมื่อครบกำหนดสมาชิกต้องสมัครใหม่ด้วยตนเอง · ระบบเปิดสิทธิ์เมื่อยืนยันกับ Stripe แล้วเท่านั้น</p>' +
      '<button class="btn" id="mem26Chk">' + ic('refresh') + ' ตรวจสอบสถานะการชำระเงิน</button></section>' +
      '<section class="panel"><div class="panel-title"><span class="ic">' + ic('history') + '</span><h3>ประวัติการชำระเงิน</h3></div><div class="mem26-tw">' + hist + '</div></section>';
    $$('.p27-buy', el).forEach(function (b) {
      b.onclick = function () {
        var w = window.open('', '_blank'); b.disabled = true;
        withLoading('กำลังสร้างรายการชำระเงินกับ Stripe', api('memCheckout', { tier: b.dataset.t, mode: b.dataset.m }, { noRetry: true })).then(function (r) {
          MEM26C.pending = true;
          if (w) w.location.href = r.url; else location.href = r.url;
          alertBox('ชำระเงินที่หน้า Stripe', 'เมื่อชำระเสร็จแล้ว กลับมาที่หน้านี้ ระบบจะตรวจสอบและเปิดสิทธิ์ให้อัตโนมัติ');
        }).catch(function (e) { if (w) w.close(); alertBox('ชำระเงินไม่สำเร็จ', e.msg || 'กรุณาลองใหม่'); }).then(function () { b.disabled = false; });
      };
    });
    $('#mem26Chk', el).onclick = function () { mem26Sync(false); };
  });
};
/* กลับมาจากหน้า Stripe (?paid=1) → ตรวจสอบและเปิดสิทธิ์ทันที */
(function () {
  if (!/[?&]paid=1/.test(location.search)) return;
  var t = setInterval(function () { if (S.token && S.member && typeof mem26Sync === 'function') { clearInterval(t); MEM26C.pending = true; mem26Sync(true).then(function () { try { history.replaceState(null, '', location.pathname); } catch (e) {} }); } }, 1500);
})();
</script>
