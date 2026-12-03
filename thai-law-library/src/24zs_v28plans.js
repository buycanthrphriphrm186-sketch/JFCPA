<script>
/* ==========================================================================
   v28 — แพ็กเกจ: รายเดือน · รายปี (ประหยัด) · ตลอดชีพ — ชำระจริงผ่าน Stripe
   - หน้าแรก: ตารางแพ็กเกจครบใต้ส่วนสถิติ/ฐานข้อมูลกฎหมาย → กดสมัคร = ป๊อปอัปให้สมัครสมาชิกก่อน
   - ขั้นตอนสมัครสมาชิก: เลือกแพ็กเกจที่ต้องการ (ชำระหลังเข้าสู่ระบบครั้งแรก)
   - หน้าสมาชิกและการชำระเงิน: สถานะ · สมัครได้เฉพาะแพ็กเกจที่สูงกว่า (เดิม/ต่ำกว่า = ปุ่มปิดพร้อมเหตุผล)
   - หน้าข้อมูลส่วนตัว: ส่วน “สถานะการชำระเงิน” แยกต่างหากใต้ข้อมูลส่วนตัว
   ========================================================================== */
var P28 = { pub: null, pp: null, period: 'year' };
(function () {
  var st = document.createElement('style');
  st.textContent = '.p28-per{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 14px}.p28-per button{border:1px solid var(--line,#e5e7eb);background:transparent;border-radius:999px;padding:7px 14px;font:inherit;cursor:pointer;color:inherit}.p28-per button.on{background:var(--ink,#0E1116);color:#fff;border-color:transparent}' +
    '.p28-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}.p28-card{position:relative;border:1px solid var(--line,#e5e7eb);border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:8px;min-width:0;background:var(--card,transparent)}' +
    '.p28-card.on{border-color:var(--sky,#2E86DE);box-shadow:0 0 0 2px rgba(46,134,222,.25)}.p28-card h4{margin:0;font-size:1.05rem}.p28-pr{font-size:1.5rem;font-weight:800;line-height:1.2}.p28-pr small{font-size:.8rem;font-weight:500;color:var(--muted)}' +
    '.p28-save{display:inline-block;background:#e8f7ee;color:#137a3a;border-radius:8px;padding:2px 8px;font-size:.8rem;font-weight:700}.p28-old{text-decoration:line-through;color:var(--muted);font-size:.85rem}' +
    '.p28-card ul{margin:2px 0;padding-left:1.15em;font-size:.88rem}.p28-card li{margin:2px 0}.p28-card .btn{width:100%;justify-content:center}.p28-why{font-size:.78rem;color:var(--muted)}.p28-tag{position:absolute;top:-10px;right:12px;background:var(--orange,#E67E22);color:#fff;border-radius:999px;padding:2px 10px;font-size:.75rem;font-weight:700}' +
    '.p28-cmp{width:100%;border-collapse:collapse;font-size:.9rem;margin-top:12px}.p28-cmp th,.p28-cmp td{border-bottom:1px solid var(--line,#e5e7eb);padding:7px 6px;text-align:left}.p28-cmpw{overflow-x:auto}' +
    '.p28-st{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px}.p28-st>div{border:1px solid var(--line,#e5e7eb);border-radius:12px;padding:10px 12px}.p28-st b{display:block}.p28-pill{display:inline-block;border-radius:999px;padding:1px 9px;font-size:.78rem;font-weight:700}' +
    '.p28-pill.ok{background:#e8f7ee;color:#137a3a}.p28-pill.wait{background:#fff4e0;color:#9a5b00}.p28-pill.bad{background:#fde8e8;color:#a61b1b}.p28-reg{margin:14px 0 0}';
  document.head.appendChild(st);
})();
function p28Pub() {
  if (P28.pub) return Promise.resolve(P28.pub);
  if (!P28.pp) P28.pp = api('pubPlans', {}, { timeout: 20000 }).then(function (r) { P28.pub = r; return r; }).catch(function (e) { P28.pp = null; throw e; });
  return P28.pp;
}
function p28Short(n) { return String(n || '').replace(/ \(.*\)$/, ''); }
function p28Feat(t) {
  return '<ul><li>อ่าน/ค้นหากฎหมาย คำพิพากษา แบบพิมพ์ศาล พิมพ์ PDF ไม่จำกัด</li><li>ผู้ช่วย AI ' + fmtN(t.ai) + ' คำถาม/วัน</li><li>คำอธิบายรายมาตรา ' + fmtN(t.explain) + ' ครั้ง/วัน</li><li>เสียงอ่านกฎหมาย ' + fmtN(t.tts) + ' ช่วง/วัน</li></ul>';
}
function p28Price(pr, per) {
  if (!pr.month) return '<div class="p28-pr">ไม่มีค่าใช้จ่าย</div>';
  if (per === 'year') return '<div class="p28-pr">' + fmtN(pr.year) + ' บาท <small>/ ปี</small></div><div><span class="p28-old">' + fmtN(pr.month * 12) + ' บาท</span> <span class="p28-save">ประหยัด ' + fmtN(pr.yearSave) + ' บาท (' + pr.yearSavePct + '%)</span></div><div class="tiny muted">เฉลี่ยเดือนละ ' + fmtN(Math.round(pr.year / 12)) + ' บาท</div>';
  if (per === 'life') return '<div class="p28-pr">' + fmtN(pr.life) + ' บาท <small>ครั้งเดียว</small></div><div class="tiny muted">ใช้ได้ตลอดชีพ ไม่มีค่าใช้จ่ายรายเดือน · เท่ากับรายเดือน ' + fmtN(Math.round(pr.life / pr.month)) + ' เดือน</div>';
  return '<div class="p28-pr">' + fmtN(pr.month) + ' บาท <small>/ เดือน</small></div><div class="tiny muted">รายปีเท่ากับ ' + fmtN(pr.month * 12) + ' บาท</div>';
}
function p28PerBar(per) {
  return '<div class="p28-per" role="tablist">' + [['month', 'รายเดือน'], ['year', 'รายปี (ประหยัด 2 เดือน)'], ['life', 'ตลอดชีพ']].map(function (x) { return '<button type="button" data-p28per="' + x[0] + '" class="' + (x[0] === per ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
}
function p28Compare(d) {
  return '<div class="p28-cmpw"><table class="p28-cmp"><thead><tr><th>แพ็กเกจ</th><th>รายเดือน</th><th>รายปี</th><th>ประหยัดเมื่อจ่ายรายปี</th><th>ตลอดชีพ</th></tr></thead><tbody>' +
    d.order.filter(function (k) { return k !== 'free'; }).map(function (k) { var p = d.prices[k]; return '<tr><td>' + esc(p28Short(d.tiers[k].name)) + '</td><td>' + fmtN(p.month) + ' × 12 = ' + fmtN(p.month * 12) + '</td><td><b>' + fmtN(p.year) + '</b></td><td><span class="p28-save">' + fmtN(p.yearSave) + ' บาท (' + p.yearSavePct + '%)</span></td><td>' + fmtN(p.life) + '</td></tr>'; }).join('') +
    '</tbody></table></div>';
}
/* ---------- หน้าแรก (ยังไม่เข้าสู่ระบบ) ---------- */
function p28Landing() {
  var main = document.querySelector('main'), dash = document.getElementById('trafficDash');
  if (!main || !dash || document.getElementById('plans28')) return;
  var sec = document.createElement('section'); sec.id = 'plans28'; sec.className = 'panel';
  sec.innerHTML = '<div class="panel-title"><span class="ic o">' + ic('card') + '</span><h3>แพ็กเกจสมาชิก</h3></div><p class="small muted">กำลังโหลดราคาแพ็กเกจ…</p>';
  var after = dash; while (after.nextElementSibling && after.nextElementSibling.id === 'creatorIntro') after = after.nextElementSibling;
  after.insertAdjacentElement('afterend', sec);
  p28Pub().then(function (d) { p28PaintLanding(sec, d); }).catch(function () { sec.querySelector('p').textContent = 'โหลดราคาแพ็กเกจไม่สำเร็จ กรุณารีเฟรชหน้าเว็บ'; });
}
function p28PaintLanding(sec, d) {
  var per = P28.period;
  sec.innerHTML = '<div class="panel-title"><span class="ic o">' + ic('card') + '</span><h3>แพ็กเกจสมาชิก</h3></div>' +
    '<p class="small">สมัครสมาชิกแล้วทดลองใช้ครบทุกฟังก์ชัน ' + d.trialDays + ' วัน จากนั้นเลือกแพ็กเกจได้ตามต้องการ · ชำระผ่าน Stripe (บัตรเครดิต/เดบิต หรือพร้อมเพย์)</p>' + p28PerBar(per) +
    '<div class="p28-grid">' + d.order.map(function (k) {
      var t = d.tiers[k], pr = d.prices[k];
      return '<div class="p28-card">' + (k === 'pro' ? '<span class="p28-tag">ยอดนิยม</span>' : '') + '<h4>' + esc(t.name) + '</h4>' + p28Price(pr, k === 'free' ? 'month' : per) + p28Feat(t) +
        (k === 'free' ? '<button class="btn" data-p28reg="free">' + ic('user') + ' สมัครสมาชิก</button>' : '<button class="btn k" data-p28reg="' + k + '">' + ic('card') + ' สมัครแพ็กเกจนี้</button>') + '</div>';
    }).join('') + '</div>' +
    '<p class="small" style="margin-top:12px"><b>เปรียบเทียบราคา (บาท)</b> · รายปีคิดเท่ากับ 10 เดือน (ประหยัด 2 เดือน) · ตลอดชีพชำระครั้งเดียว</p>' + p28Compare(d) +
    (d.pay ? '' : '<p class="tiny muted" style="margin-top:8px">ระบบรับชำระเงินออนไลน์กำลังเปิดใช้งาน หากยังชำระไม่ได้ ท่านยังใช้ช่วงทดลองได้ตามปกติ</p>');
  $$('[data-p28per]', sec).forEach(function (b) { b.onclick = function () { P28.period = b.getAttribute('data-p28per'); p28PaintLanding(sec, d); }; });
  $$('[data-p28reg]', sec).forEach(function (b) { b.onclick = function () { p28AskRegister(d, b.getAttribute('data-p28reg'), P28.period); }; });
}
function p28AskRegister(d, tier, per) {
  var free = tier === 'free', t = d.tiers[tier], pr = d.prices[tier];
  var price = free ? '' : (per === 'year' ? fmtN(pr.year) + ' บาท/ปี' : per === 'life' ? fmtN(pr.life) + ' บาท (ตลอดชีพ)' : fmtN(pr.month) + ' บาท/เดือน');
  popup11({ icon: 'user', title: 'กรุณาสมัครสมาชิกหรือสร้างบัญชีก่อน', sub: free ? 'สมัครสมาชิกไม่มีค่าใช้จ่าย' : 'แพ็กเกจที่เลือก: ' + p28Short(t.name) + ' · ' + d.pNames[per] + ' · ' + price, ok: 'สมัครสมาชิก', cancel: 'ยกเลิก',
    html: '<p>การสมัครแพ็กเกจต้องมีบัญชีสมาชิกก่อน เพื่อให้ระบบผูกสิทธิ์การใช้งานและใบเสร็จการชำระเงินกับบัญชีของท่าน</p>' +
      fb28Li(['สมัครสมาชิก (กรอกข้อมูล ตั้งชื่อผู้ใช้งานและรหัสผ่าน) — ระบบจำแพ็กเกจที่ท่านเลือกไว้ให้', 'เข้าสู่ระบบครั้งแรก — ได้ทดลองใช้ครบทุกฟังก์ชัน ' + d.trialDays + ' วัน', free ? 'เลือกแพ็กเกจภายหลังได้ที่เมนู “สมาชิกและการชำระเงิน”' : 'ระบบพาไปหน้าชำระเงินของแพ็กเกจที่เลือก ชำระผ่าน Stripe (บัตร/พร้อมเพย์) แล้วสิทธิ์เปิดทันที']) +
      '<p class="small muted">มีบัญชีอยู่แล้ว? <a href="#" id="p28Login"><b>เข้าสู่ระบบ</b></a> แล้วเลือกแพ็กเกจในเมนู “สมาชิกและการชำระเงิน”</p>' }).then(function (ok) {
    if (!ok) return;
    if (!free) store.set('plan28', { tier: tier, period: per, at: Date.now() });
    REG = REG || {}; REG.plan28 = free ? null : { tier: tier, period: per }; REG.step = 1; go('register');
  });
  setTimeout(function () { var a = document.getElementById('p28Login'); if (a) a.onclick = function (e) { e.preventDefault(); if (!free) store.set('plan28', { tier: tier, period: per, at: Date.now() }); var x = document.querySelector('.p11-wrap [data-x]'); if (x) x.click(); setTimeout(function () { go('login'); }, 280); }; }, 60);
}
(function () {
  var baseW = renderWelcome;
  renderWelcome = function () { var r = baseW.apply(this, arguments); setTimeout(function () { try { if (!S.token) p28Landing(); } catch (e) {} }, 80); return r; };
})();

/* ---------- ขั้นตอนสมัครสมาชิก: เลือกแพ็กเกจ (ชำระหลังเข้าสู่ระบบครั้งแรก) ---------- */
(function () {
  var base = renderRegister;
  renderRegister = function () {
    var r = base.apply(this, arguments);
    try {
      var acc = document.getElementById('rAccept');
      if (acc && !document.querySelector('.p28-reg')) {
        var box = document.createElement('div'); box.className = 'panel flat p28-reg';
        box.innerHTML = '<b>แพ็กเกจที่ต้องการ</b><p class="small muted">กำลังโหลดแพ็กเกจ…</p>';
        acc.closest('label').insertAdjacentElement('beforebegin', box);
        p28Pub().then(function (d) {
          var cur = REG.plan28 || store.get('plan28') || null, sel = cur ? cur.tier + '|' + cur.period : '';
          var opts = '<option value="">ทดลองใช้ ' + d.trialDays + ' วันก่อน แล้วเลือกแพ็กเกจภายหลัง</option>' + d.order.filter(function (k) { return k !== 'free'; }).map(function (k) {
            var p = d.prices[k], n = p28Short(d.tiers[k].name);
            return [['month', fmtN(p.month) + ' บาท/เดือน'], ['year', fmtN(p.year) + ' บาท/ปี (ประหยัด ' + fmtN(p.yearSave) + ' บาท)'], ['life', fmtN(p.life) + ' บาท ตลอดชีพ']].map(function (x) { var v = k + '|' + x[0]; return '<option value="' + v + '"' + (v === sel ? ' selected' : '') + '>' + esc(n + ' · ' + d.pNames[x[0]] + ' · ' + x[1]) + '</option>'; }).join('');
          }).join('');
          box.innerHTML = '<b>แพ็กเกจที่ต้องการ</b><div class="field" style="margin-top:6px"><div class="input"><select id="p28Sel">' + opts + '</select></div></div>' +
            '<p class="tiny muted">ชำระเงินหลังเข้าสู่ระบบครั้งแรก (ระบบพาไปหน้าชำระเงินให้อัตโนมัติ) · เปลี่ยนแพ็กเกจหรือข้ามได้ · ระหว่างนี้ใช้งานช่วงทดลองได้ครบทุกฟังก์ชัน</p>';
          $('#p28Sel').onchange = function () { var v = this.value; if (!v) { REG.plan28 = null; store.set('plan28', null); return; } var a = v.split('|'); REG.plan28 = { tier: a[0], period: a[1] }; store.set('plan28', { tier: a[0], period: a[1], at: Date.now() }); };
        }).catch(function () { box.querySelector('p').textContent = 'โหลดแพ็กเกจไม่สำเร็จ ท่านเลือกแพ็กเกจได้ภายหลังในเมนู “สมาชิกและการชำระเงิน”'; });
      }
    } catch (e) {}
    return r;
  };
  var baseOk = renderRegSuccess;
  renderRegSuccess = function (m) {
    var r = baseOk.apply(this, arguments), pl = store.get('plan28');
    try { if (pl && P28.pub) { var t = P28.pub.tiers[pl.tier]; document.querySelector('.auth-card .panel').insertAdjacentHTML('afterend', '<p class="small" style="margin-top:10px;text-align:left">' + ic('card') + ' แพ็กเกจที่เลือก: <b>' + esc(p28Short(t.name) + ' · ' + P28.pub.pNames[pl.period]) + '</b> — เมื่อเข้าสู่ระบบครั้งแรก ระบบจะพาไปหน้าชำระเงินให้</p>'); } } catch (e) {}
    return r;
  };
})();

/* ---------- หน้าสมาชิกและการชำระเงิน ---------- */
function p28StatusText(i) {
  var T = i.tiers, cur = i.tier, pl = i.plan || {}, c = i.cur || {};
  if (cur === 'admin') return 'ผู้ดูแลระบบ · ใช้งานได้ไม่จำกัดทุกฟังก์ชัน';
  if (pl.trial) return 'ช่วงทดลองใช้ ' + i.trialDays + ' วัน (สิทธิ์ระดับ “' + p28Short(T.basic.name) + '”) เหลือ ' + pl.daysLeft + ' วัน';
  if (cur === 'free') return 'แพ็กเกจทั่วไป (ไม่มีค่าใช้จ่าย)';
  return 'แพ็กเกจ' + p28Short(T[cur].name) + ' · ' + (i.pNames[c.period] || '') + (c.period === 'life' ? ' (ใช้ได้ตลอดชีพ)' : pl.expires ? ' · ใช้ได้ถึง ' + fmtDate(pl.expires, true) : '') + (i.autoRenew ? ' · ต่ออายุอัตโนมัติ' : '');
}
function p28Pill(s) { s = String(s || ''); var k = /ชำระแล้ว/.test(s) ? 'ok' : /^รอชำระ/.test(s) ? 'wait' : 'bad'; return '<span class="p28-pill ' + k + '">' + esc(s) + '</span>'; }
function p28CycleName(c) { return { monthly: 'รายเดือน', 'monthly-auto': 'รายเดือน (ต่ออายุอัตโนมัติ)', yearly: 'รายปี', lifetime: 'ตลอดชีพ' }[c] || c || '-'; }
function p28Hist(i, n) {
  var rows = (i.payments || []).slice(0, n || 20);
  if (!rows.length) return '<p class="small muted">ยังไม่มีรายการชำระเงิน</p>';
  return '<div class="mem26-tw"><table class="mem26-h"><thead><tr><th>วันที่</th><th>แพ็กเกจ</th><th>รอบ</th><th>จำนวนเงิน</th><th>สถานะ</th></tr></thead><tbody>' + rows.map(function (p) {
    return '<tr><td>' + esc(fmtDate(p.time, true)) + '</td><td>' + esc(p28Short((i.tiers[p.tier] || {}).name || p.tier || '-')) + '</td><td>' + esc(p28CycleName(p.cycle)) + '</td><td>' + fmtN(p.amount) + ' บาท</td><td>' + p28Pill(p.status) + '</td></tr>';
  }).join('') + '</tbody></table></div>';
}
function p28Buy(tier, period, mode, i) {
  var t = i.tiers[tier], pr = i.prices[tier], amt = period === 'year' ? pr.year : period === 'life' ? pr.life : pr.month;
  var up = i.cur && i.cur.paid ? '<p class="small">การอัปเกรด: วันคงเหลือของแพ็กเกจปัจจุบันจะคิดเป็นมูลค่าแล้วบวกเพิ่มให้ตามสัดส่วนราคา และหยุดการตัดบัตรอัตโนมัติของแพ็กเกจเดิม</p>' : '';
  return popup11({ icon: 'card', title: 'ยืนยันการสมัครแพ็กเกจ', sub: p28Short(t.name) + ' · ' + i.pNames[period] + (period === 'month' ? (mode === 'auto' ? ' (ต่ออายุอัตโนมัติ ' + i.renewCycles + ' เดือน)' : ' (1 เดือน)') : ''), ok: 'ไปหน้าชำระเงิน', cancel: 'ยกเลิก',
    html: '<p>ยอดชำระ <b style="font-size:1.25rem">' + fmtN(amt) + ' บาท</b></p>' + fb28Li([
      period === 'life' ? 'ชำระครั้งเดียว ใช้ได้ตลอดชีพ ไม่มีค่าใช้จ่ายรายเดือน' : period === 'year' ? 'ชำระครั้งเดียว ใช้ได้ 365 วัน ไม่ต่ออายุอัตโนมัติ (ประหยัด ' + fmtN(pr.yearSave) + ' บาท เทียบกับรายเดือน 12 เดือน)' : mode === 'auto' ? 'ตัดบัตรเดือนละครั้ง รวม ' + i.renewCycles + ' ครั้ง แล้วสิ้นสุดเอง' : 'ชำระครั้งเดียว ใช้ได้ 30 วัน ไม่ต่ออายุ',
      'ชำระที่หน้า Stripe (บัญชี thailawlibrary) ด้วยบัตรเครดิต/เดบิต' + (mode === 'auto' && period === 'month' ? '' : ' หรือพร้อมเพย์'),
      'เมื่อชำระเสร็จ กลับมาที่เว็บไซต์ ระบบยืนยันกับ Stripe และเปิดสิทธิ์ให้ทันที']) + up }).then(function (ok) {
    if (!ok) return;
    var w = window.open('', '_blank');
    return withLoading('กำลังสร้างรายการชำระเงินกับ Stripe', api('memCheckout', { tier: tier, period: period, mode: mode }, { noRetry: true })).then(function (r) {
      MEM26C.pending = true; store.set('plan28', null);
      if (w) w.location.href = r.url; else location.href = r.url;
      alertBox('ชำระเงินที่หน้า Stripe', 'เมื่อชำระเสร็จแล้ว กลับมาที่หน้านี้ แล้วกด “ตรวจสอบสถานะการชำระเงิน” ระบบจะยืนยันกับ Stripe และเปิดสิทธิ์ให้อัตโนมัติ');
    }).catch(function (e) {
      if (w) w.close();
      popup11({ icon: 'alert', tone: 'bad', title: 'สร้างรายการชำระเงินไม่สำเร็จ', sub: e.code === 'PLAN_SAME' ? 'สมัครได้เฉพาะแพ็กเกจที่สูงกว่า' : '', ok: 'รับทราบ',
        html: '<p>' + esc(e.msg || 'กรุณาลองใหม่') + '</p>' + (e.code === 'PAY_OFF' ? '<p class="small muted">ผู้ดูแลระบบได้รับแจ้งแล้ว ระหว่างนี้ท่านยังใช้งานตามสิทธิ์ปัจจุบันได้ตามปกติ</p>' : '') + (e.code ? '<p class="tiny muted">รหัส: ' + esc(e.code) + '</p>' : '') });
    });
  });
}
var p28BaseMembership = VIEWS.membership;
VIEWS.membership = function (el) {
  el.innerHTML = '<div class="view-head"><div><h1>สมาชิกและการชำระเงิน</h1></div></div><div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังโหลดข้อมูลสมาชิก…</div></div>';
  mem26Load(true).then(function (i) {
    if (!i) { el.querySelector('.v21-ld').innerHTML = '<div class="grow">โหลดข้อมูลสมาชิกไม่สำเร็จ กรุณาลองใหม่</div>'; return; }
    if (!i.v28) return p28BaseMembership(el);
    var head = '<div class="view-head"><div><h1>สมาชิกและการชำระเงิน</h1><p class="sub">ชำระผ่าน Stripe · บัญชี thailawlibrary · สมัครได้เฉพาะแพ็กเกจที่สูงกว่าแพ็กเกจปัจจุบัน</p></div></div>';
    if (!i.on) { el.innerHTML = head + '<section class="panel"><p>ขณะนี้เปิดให้ใช้งานครบทุกฟังก์ชันโดยไม่มีค่าใช้จ่าย</p></section>'; return; }
    var T = i.tiers, cur = i.tier, per = P28.mper || (i.cur && i.cur.paid && i.cur.period !== 'month' ? i.cur.period : 'year');
    var lim = T[cur === 'admin' ? 'office' : cur] || T.free;
    var use = cur === 'admin' ? '' : '<div class="p27-use">' + Object.keys(i.qNames).map(function (q) {
      var u = i.used[q] || 0, L = lim[q] || 0, pc = L ? Math.min(100, Math.round(u * 100 / L)) : 100;
      return '<div><div class="row" style="justify-content:space-between"><span class="small">' + esc(i.qNames[q]) + '</span><b class="small">' + fmtN(u) + ' / ' + fmtN(L) + '</b></div><div class="p27-bar"><i style="width:' + pc + '%"></i></div></div>';
    }).join('') + '<p class="tiny muted">นับใหม่ทุกวัน (เวลาประเทศไทย)</p></div>';
    var cards = i.order.map(function (k) {
      var t = T[k], on = k === cur && (!i.cur.paid || i.cur.period === per), btn;
      if (k === 'free') btn = '<span class="small muted">' + (cur === 'free' ? 'แพ็กเกจปัจจุบัน' : 'ใช้งานได้เมื่อไม่มีแพ็กเกจ') + '</span>';
      else {
        var why = (i.deny[k] || {})[per] || '', dis = why || !i.stripe.ready ? ' disabled' : '';
        btn = per === 'month' ? '<button class="btn k p28-b" data-t="' + k + '" data-p="month" data-m="auto"' + (dis || (i.autoRenew ? ' disabled' : '')) + '>' + ic('card') + ' รายเดือน ต่ออายุอัตโนมัติ ' + i.renewCycles + ' เดือน</button><button class="btn p28-b" data-t="' + k + '" data-p="month" data-m="once"' + dis + '>' + ic('card') + ' รายเดือน ชำระครั้งเดียว</button>' :
          '<button class="btn k p28-b" data-t="' + k + '" data-p="' + per + '" data-m="once"' + dis + '>' + ic('card') + (why ? ' สมัครไม่ได้' : ' สมัคร' + i.pNames[per]) + '</button>';
        if (why) btn += '<div class="p28-why">' + esc(why) + '</div>';
      }
      return '<div class="p28-card' + (on ? ' on' : '') + '">' + (on ? '<span class="p28-tag">แพ็กเกจปัจจุบัน</span>' : '') + '<h4>' + esc(t.name) + '</h4>' + p28Price(i.prices[k], k === 'free' ? 'month' : per) + p28Feat(t) + btn + '</div>';
    }).join('');
    var notReady = i.stripe.ready ? '' : '<p class="small" style="color:var(--o,#b45309)">ระบบชำระเงินออนไลน์ยังไม่เปิดรับชำระ' + (i.stripe.why === 'NO_KEY' ? ' (ผู้ดูแลระบบยังไม่ได้ตั้งค่าคีย์ลับของ Stripe)' : i.stripe.why ? ' (' + esc(i.stripe.why) + ')' : '') + '</p>';
    var pl = i.plan || {}, c = i.cur || {};
    var stat = '<div class="p28-st"><div><span class="tiny muted">แพ็กเกจปัจจุบัน</span><b>' + esc(cur === 'admin' ? 'ผู้ดูแลระบบ' : pl.trial ? 'ช่วงทดลองใช้' : p28Short((T[cur] || T.free).name)) + '</b></div>' +
      '<div><span class="tiny muted">รอบการชำระ</span><b>' + esc(pl.trial || cur === 'free' ? '-' : cur === 'admin' ? 'ไม่จำกัด' : i.pNames[c.period] + (i.autoRenew ? ' (ต่ออายุอัตโนมัติ)' : '')) + '</b></div>' +
      '<div><span class="tiny muted">ใช้ได้ถึง</span><b>' + esc(cur === 'admin' || c.period === 'life' ? 'ตลอดชีพ' : pl.trial ? fmtDate(pl.trialEnds, true) : pl.expires ? fmtDate(pl.expires, true) : '-') + '</b></div>' +
      '<div><span class="tiny muted">การชำระล่าสุด</span><b>' + (i.payments[0] ? p28Pill(i.payments[0].status) : '-') + '</b></div></div>';
    el.innerHTML = head +
      '<section class="panel"><div class="panel-title"><span class="ic">' + ic('badge') + '</span><h3>สถานะของท่าน</h3></div><p>' + esc(p28StatusText(i)) + '</p>' + stat + use + '</section>' +
      '<section class="panel"><div class="panel-title"><span class="ic">' + ic('key') + '</span><h3>แพ็กเกจ</h3></div>' + p28PerBar(per) + '<div class="p28-grid">' + cards + '</div>' + notReady +
      '<p class="small" style="margin-top:12px"><b>เปรียบเทียบราคา (บาท)</b></p>' + p28Compare(i) +
      '<p class="small muted">สมัครได้เฉพาะแพ็กเกจที่สูงกว่าแพ็กเกจปัจจุบัน (ระดับสูงกว่า หรือระดับเดิมแต่รอบที่ยาวกว่า) · ไม่สามารถสมัครแพ็กเกจเดิมซ้ำหรือแพ็กเกจที่ต่ำกว่าได้ · ชำระผ่าน Stripe ไม่มีการเก็บข้อมูลบัตรบนเว็บไซต์นี้</p>' +
      '<button class="btn" id="mem26Chk">' + ic('refresh') + ' ตรวจสอบสถานะการชำระเงิน</button></section>' +
      '<section class="panel"><div class="panel-title"><span class="ic">' + ic('history') + '</span><h3>ประวัติการชำระเงิน</h3></div>' + p28Hist(i) + '</section>';
    $$('[data-p28per]', el).forEach(function (b) { b.onclick = function () { P28.mper = b.getAttribute('data-p28per'); VIEWS.membership(el); }; });
    $$('.p28-b', el).forEach(function (b) { b.onclick = function () { p28Buy(b.dataset.t, b.dataset.p, b.dataset.m, i); }; });
    $('#mem26Chk', el).onclick = function () { mem26Sync(false); };
    var want = store.get('plan28');
    if (want && i.deny[want.tier] && Date.now() - (want.at || 0) < 14 * 864e5) {
      store.set('plan28', null);
      var why = i.deny[want.tier][want.period];
      if (why) toast('แพ็กเกจที่เลือกไว้ตอนสมัคร', why, 'bad');
      else setTimeout(function () { p28Buy(want.tier, want.period, want.period === 'month' ? 'once' : 'once', i); }, 300);
    }
  });
};
VIEWS.pricing = function (el) { return VIEWS.membership(el); };
/* เข้าสู่ระบบแล้วมีแพ็กเกจที่เลือกไว้ตอนสมัคร → ไปหน้าชำระเงิน */
(function () {
  var n = 0, t = setInterval(function () {
    if (++n > 400) return clearInterval(t);
    if (S.token && S.member && S.ui) { clearInterval(t); var w = store.get('plan28'); if (w && Date.now() - (w.at || 0) < 14 * 864e5) setTimeout(function () { nav('membership'); }, 900); }
  }, 1500);
})();

/* ---------- หน้าข้อมูลส่วนตัว: สถานะการชำระเงิน (แยกส่วน ใต้ข้อมูลส่วนตัว) ---------- */
(function () {
  var base = VIEWS.profile;
  VIEWS.profile = function (el) {
    var r = base.apply(this, arguments);
    try {
      var pb = el.querySelector('#pfPlan'); if (pb) pb.onclick = function () { nav('membership'); };
      var grid = el.querySelector('.grid.g2');
      if (grid && !el.querySelector('#p28Pay')) {
        var sec = document.createElement('section'); sec.id = 'p28Pay'; sec.className = 'panel'; sec.style.marginTop = '16px';
        sec.innerHTML = '<div class="panel-title"><span class="ic k">' + ic('card') + '</span><h3>สถานะการชำระเงิน</h3></div><p class="small muted">กำลังโหลด…</p>';
        grid.insertAdjacentElement('afterend', sec);
              mem26Load(true).then(function (i) {
          if (!i || !i.v28) { sec.querySelector('p').textContent = i && !i.on ? 'ขณะนี้เปิดให้ใช้งานครบทุกฟังก์ชันโดยไม่มีค่าใช้จ่าย' : 'โหลดสถานะการชำระเงินไม่สำเร็จ'; return; }
          var pending = (i.payments || []).filter(function (p) { return /^รอชำระ/.test(String(p.status)); }).length;
          sec.innerHTML = '<div class="panel-title"><span class="ic k">' + ic('card') + '</span><h3>สถานะการชำระเงิน</h3></div><p>' + esc(p28StatusText(i)) + '</p>' +
            (pending ? '<p class="small" style="color:#9a5b00">มีรายการรอชำระ/รอยืนยัน ' + pending + ' รายการ — กด “ตรวจสอบสถานะ” หลังชำระเสร็จ</p>' : '') + p28Hist(i, 5) +
            '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn k" id="p28Go">' + ic('card') + ' สมาชิกและการชำระเงิน</button><button class="btn" id="p28Chk">' + ic('refresh') + ' ตรวจสอบสถานะ</button></div>' +
            '<p class="tiny muted">ข้อมูลนี้แสดงเฉพาะท่าน (เจ้าของบัญชี) เท่านั้น</p>';
          $('#p28Go', sec).onclick = function () { nav('membership'); };
          $('#p28Chk', sec).onclick = function () { mem26Sync(false).then(function () { if (S.ui.view === 'profile') nav('profile'); }); };
        });
      }
    } catch (e) {}
    return r;
  };
})();
</script>
