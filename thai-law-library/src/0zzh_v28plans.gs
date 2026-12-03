/* =========================================================================
 *  v28 — แพ็กเกจรายเดือน · รายปี · ตลอดชีพ (ชำระจริงผ่าน Stripe บัญชีเดิม)
 *  - รายปี = ราคารายเดือน × 10 (ประหยัด 2 เดือน) ชำระครั้งเดียว ใช้ได้ 365 วัน
 *  - ตลอดชีพ = ราคารายเดือน × 60 ชำระครั้งเดียว ใช้ได้ตลอดอายุเว็บไซต์ ไม่มีค่าใช้จ่ายรายเดือน
 *    (ผู้ดูแลปรับราคาได้ใน Config.MEMBERSHIP.tiers.<แพ็กเกจ>.yearPrice / lifePrice)
 *  - ห้ามสมัครแพ็กเกจเดิมซ้ำหรือแพ็กเกจที่ต่ำกว่า สมัครได้เฉพาะแพ็กเกจที่สูงกว่า (บังคับที่เซิร์ฟเวอร์)
 *    · แพ็กเกจระดับสูงกว่า (รอบใดก็ได้) · หรือแพ็กเกจเดิมแต่รอบที่ยาวกว่า (เดือน → ปี → ตลอดชีพ)
 *    · ผู้ถือแพ็กเกจตลอดชีพ อัปเกรดได้เฉพาะแพ็กเกจตลอดชีพที่สูงกว่า
 *  - อัปเกรด: วันคงเหลือของแพ็กเกจเดิมคิดเป็นมูลค่าแล้วบวกเพิ่มให้ (ตามสัดส่วนราคา) และหยุดการตัดบัตรอัตโนมัติของแพ็กเกจเดิม
 *  - ราคาแพ็กเกจแสดงหน้าแรกได้โดยไม่ต้องเข้าสู่ระบบ (pubPlans) — ไม่มีข้อมูลส่วนบุคคล
 * ========================================================================= */
var PAY28 = { periods: ['month', 'year', 'life'], pRank: { month: 0, year: 1, life: 2 }, yearX: 10, lifeX: 60, lifeYears: 100,
  pName: { month: 'รายเดือน', year: 'รายปี', life: 'ตลอดชีพ' }, cycle: { month: 'monthly', year: 'yearly', life: 'lifetime' } };
function pay28Prices_(cfg) {
  var c = json_((cfg || getConfig_()).MEMBERSHIP, {}) || {}, t = c.tiers || {}, T = pay27Tiers_(cfg), out = {};
  PAY27.order.forEach(function (k) {
    var p = T[k].price, o = t[k] || {}, y = Math.round(Number(o.yearPrice) || p * PAY28.yearX), l = Math.round(Number(o.lifePrice) || p * PAY28.lifeX);
    if (!(y >= 20 && y <= 150000)) y = p * PAY28.yearX;
    if (!(l >= 20 && l <= 150000)) l = p * PAY28.lifeX;
    out[k] = { month: p, year: k === 'free' ? 0 : y, life: k === 'free' ? 0 : l, yearSave: k === 'free' ? 0 : Math.max(0, p * 12 - y), yearSavePct: k === 'free' || !p ? 0 : Math.round((p * 12 - y) * 100 / (p * 12)) };
  });
  return out;
}
function pay28Period_(m) {
  var c = String((m && m.planCycle) || '');
  return c === 'lifetime' ? 'life' : c === 'yearly' ? 'year' : 'month';
}
/** สถานะปัจจุบันสำหรับตรวจการอัปเกรด: { tier, period, paid } */
function pay28Cur_(m) {
  var t = pay27Tier_(m), s = m ? planState_(m) : {};
  if (t === 'admin') return { tier: 'admin', period: 'life', paid: true };
  if (t === 'free' || s.trial) return { tier: 'free', period: 'month', paid: false };
  return { tier: t, period: pay28Period_(m), paid: true, expires: s.expires || '' };
}
/** สมัครแพ็กเกจนี้ได้หรือไม่ → '' (ได้) หรือเหตุผล */
function pay28Deny_(cur, tier, period) {
  if (cur.tier === 'admin') return 'บัญชีผู้ดูแลระบบใช้งานได้ไม่จำกัดอยู่แล้ว ไม่ต้องสมัครแพ็กเกจ';
  if (!cur.paid) return '';
  var o = PAY27.order, r = o.indexOf(tier) - o.indexOf(cur.tier), pr = PAY28.pRank[period] - PAY28.pRank[cur.period];
  if (r === 0 && pr === 0) return 'ท่านใช้แพ็กเกจนี้อยู่แล้ว (' + PAY27.tiers[tier].name + ' · ' + PAY28.pName[period] + ') ไม่สามารถสมัครแพ็กเกจเดิมซ้ำได้';
  if (r < 0) return 'แพ็กเกจที่เลือกต่ำกว่าแพ็กเกจปัจจุบันของท่าน (' + PAY27.tiers[cur.tier].name + ') สมัครได้เฉพาะแพ็กเกจที่สูงกว่า';
  if (r === 0 && pr < 0) return 'รอบการชำระที่เลือกสั้นกว่าแพ็กเกจปัจจุบัน (' + PAY28.pName[cur.period] + ') สมัครได้เฉพาะรอบที่ยาวกว่าหรือแพ็กเกจที่สูงกว่า';
  if (cur.period === 'life' && period !== 'life') return 'ท่านมีแพ็กเกจตลอดชีพอยู่แล้ว อัปเกรดได้เฉพาะแพ็กเกจตลอดชีพที่สูงกว่า';
  return '';
}
function pay28Allowed_(m) {
  var cur = pay28Cur_(m), out = {};
  PAY27.order.forEach(function (k) { if (k === 'free') return; out[k] = {}; PAY28.periods.forEach(function (p) { out[k][p] = pay28Deny_(cur, k, p); }); });
  return { cur: cur, deny: out };
}

/* ---------- ราคาแพ็กเกจแบบสาธารณะ (หน้าแรก / ขั้นตอนสมัครสมาชิก) ---------- */
function apiPubPlans28_(p, ctx) {
  var cfg = getConfig_(), mc = mem26Cfg_(cfg), st = {};
  try { st = stripeReady_(); } catch (e) { st = { ready: false }; }
  return { on: !!mc.on, order: PAY27.order, tiers: pay27Tiers_(cfg), prices: pay28Prices_(cfg), qNames: PAY27.qName, trialDays: CONFIG.TRIAL_DAYS, renewCycles: PAY27.renewCycles, pay: !!st.ready, pNames: PAY28.pName };
}
ROUTES.pubPlans = { fn: apiPubPlans28_, limit: 60 };

/* ---------- ข้อมูลสมาชิก: เพิ่มราคา รายปี/ตลอดชีพ และสิทธิ์อัปเกรด ---------- */
var memInfo28Base_ = apiMemInfo27_;
function apiMemInfo28_(p, ctx) {
  var o = memInfo28Base_(p, ctx), a = pay28Allowed_(ctx.member);
  o.v28 = true; o.prices = pay28Prices_(ctx.cfg); o.cur = a.cur; o.deny = a.deny; o.pNames = PAY28.pName;
  o.payments = pay27Rows_(ctx.member.memberId).slice(-20).reverse().map(function (r) { return { time: r.time, cycle: r.cycle, tier: r.plan, amount: r.amount, status: r.status }; });
  return o;
}
ROUTES.memInfo = { fn: apiMemInfo28_, auth: true, limit: 60 };

/* ---------- สร้างรายการชำระเงิน ---------- */
var memCheckout28Base_ = apiMemCheckout27_;
function apiMemCheckout28_(p, ctx) {
  var period = PAY28.pRank[p.period] !== undefined ? p.period : 'month', tier = String(p.tier || ''), m = ctx.member;
  if (!PAY27.tiers[tier] || tier === 'free') return fail_('INVALID', 'ไม่พบแพ็กเกจที่เลือก');
  var deny = pay28Deny_(pay28Cur_(m), tier, period);
  if (deny) return fail_('PLAN_SAME', deny);
  if (period === 'month') return memCheckout28Base_(p, ctx);
  var mc = mem26Cfg_(ctx.cfg); if (!mc.on) return fail_('INVALID', 'ระบบสมาชิกยังไม่เปิดใช้งาน');
  var st = stripeReady_();
  if (!st.ready) return fail_('PAY_OFF', st.why === 'NO_KEY' ? 'ระบบชำระเงินออนไลน์ยังไม่พร้อม (ผู้ดูแลระบบยังไม่ได้ตั้งค่า STRIPE_SECRET_KEY)' : 'ระบบชำระเงินออนไลน์ยังไม่พร้อม (' + st.why + ') กรุณาติดต่อผู้ดูแลระบบ');
  var open = pay27Rows_(m.memberId).filter(function (r) { return /^รอชำระ/.test(String(r.status || '')) && Date.now() - new Date(r.time).getTime() < 30 * 60000; });
  if (open.length >= 3) return fail_('RATE_LIMIT', 'มีรายการชำระเงินที่ยังไม่เสร็จหลายรายการ กรุณากด “ตรวจสอบสถานะการชำระเงิน” ก่อน');
  var T = pay27Tiers_(ctx.cfg), price = pay28Prices_(ctx.cfg)[tier][period];
  var meta = { memberId: m.memberId, tier: tier, amount: price, mode: 'once', period: period };
  var name = 'THAI LAW LIBRARY แพ็กเกจ' + T[tier].name + (period === 'year' ? ' (รายปี 12 เดือน ไม่ต่ออายุอัตโนมัติ)' : ' (ตลอดชีพ ชำระครั้งเดียว)');
  var body = {
    client_reference_id: m.memberId, locale: 'th', success_url: MEM26.site + '?paid=1', cancel_url: MEM26.site + '?paid=0', metadata: meta, mode: 'payment',
    payment_method_types: { 0: 'card', 1: 'promptpay' }, payment_intent_data: { metadata: meta, description: name },
    line_items: { 0: { quantity: 1, price_data: { currency: 'thb', unit_amount: price * 100, product_data: { name: name } } } },
    customer_email: (m.emailVerified === true || m.emailVerified === 'TRUE') && /@/.test(m.email || '') ? m.email : null
  };
  var r = stripeReq_('post', 'checkout/sessions', body);
  if (r.err) { logError_('stripeCheckout28', new Error(r.err + ' ' + r.msg), m.memberId); return fail_('UPSTREAM', 'สร้างรายการชำระเงินกับ Stripe ไม่สำเร็จ (' + r.err + ') กรุณาลองใหม่ หากยังไม่ได้ กรุณาติดต่อผู้ดูแลระบบ'); }
  var s = r.data; if (!s.id || !/^https:\/\/checkout\.stripe\.com\//.test(String(s.url || ''))) return fail_('UPSTREAM', 'Stripe ตอบกลับไม่ถูกต้อง กรุณาลองใหม่');
  appendRow_('Payments', { time: new Date().toISOString(), memberId: m.memberId, username: m.username, plan: tier, cycle: PAY28.cycle[period], amount: price, status: 'รอชำระ (Stripe)', note: 'stripe:' + s.id });
  return { url: s.url, id: s.id };
}
ROUTES.memCheckout = { fn: apiMemCheckout28_, auth: true, limit: 10 };

/* ---------- ยืนยันการชำระ (ทุกรอบ) + อัปเกรด ---------- */
/** มูลค่าวันคงเหลือของแพ็กเกจเดิม แปลงเป็นจำนวนวันของแพ็กเกจใหม่ (ตามสัดส่วนราคารายเดือน) */
function pay28Credit_(m, newTier) {
  if (!m || !PAY27.tiers[m.plan] || m.plan === 'free' || pay28Period_(m) === 'life') return 0;
  var left = (m.planExpires ? new Date(m.planExpires).getTime() : 0) - Date.now(); if (left <= 0) return 0;
  var T = pay27Tiers_(), a = T[m.plan].price, b = T[newTier].price; if (!a || !b) return 0;
  return Math.floor(left * Math.min(1, a / b));
}
/** หยุดการตัดบัตรอัตโนมัติของแพ็กเกจเดิมเมื่ออัปเกรด */
function pay28StopOldSub_(mid, keepRow) {
  pay27Rows_(mid).forEach(function (r) {
    if (r._row === keepRow) return;
    var stt = String(r.status || ''), sid = (String(r.note || '').match(/sub:(sub_[A-Za-z0-9]+)/) || [])[1];
    if (!sid || !/ต่ออายุอัตโนมัติ/.test(stt) || /สิ้นสุด/.test(stt)) return;
    var x = stripeReq_('post', 'subscriptions/' + encodeURIComponent(sid), { cancel_at_period_end: 'true', proration_behavior: 'none' });
    updateRow_('Payments', r._row, { status: 'สิ้นสุดการต่ออายุอัตโนมัติ (อัปเกรดแพ็กเกจ)' + (x.err ? ' · ยกเลิกที่ Stripe ไม่สำเร็จ ' + x.err : '') });
    if (x.err) raiseIncident_({ type: 'Subscription cancel failed', severity: 'HIGH', memberId: mid, username: r.username, detail: 'ยกเลิกการต่ออายุ ' + sid + ' หลังอัปเกรดไม่สำเร็จ (' + x.err + ') กรุณายกเลิกที่ Stripe Dashboard' });
  });
}
var pay28VerifyBase_ = pay27Verify_;
pay27Verify_ = function (row) {
  var cyc = String(row.cycle || ''), m0 = findMemberById_(row.memberId);
  var upgrade = m0 && PAY27.tiers[m0.plan] && m0.plan !== 'free' && m0.planExpires && new Date(m0.planExpires).getTime() > Date.now() && (m0.plan !== row.plan || PAY28.cycle[pay28Period_(m0)] !== cyc.replace('-auto', ''));
  var credit = upgrade ? pay28Credit_(m0, row.plan) : 0;
  if (cyc !== 'yearly' && cyc !== 'lifetime') {
    var res = pay28VerifyBase_(row);
    if (res === 'paid' && upgrade) {
      var m1 = findMemberById_(row.memberId);
      if (credit && m1) updateRow_('Members', m1._row, { planExpires: new Date(new Date(m1.planExpires).getTime() + credit).toISOString() });
      pay28StopOldSub_(row.memberId, row._row);
    }
    return res;
  }
  var sid = (String(row.note || '').match(/stripe:(cs_(?:live|test)_[A-Za-z0-9]+)/) || [])[1];
  if (!sid) return 'bad';
  var r = stripeReq_('get', 'checkout/sessions/' + encodeURIComponent(sid)); if (r.err) return 'err';
  var s = r.data, md = s.metadata || {}, period = cyc === 'lifetime' ? 'life' : 'year';
  if (s.status === 'expired') { updateRow_('Payments', row._row, { status: 'ยกเลิก/หมดเวลา (Stripe)' }); return 'expired'; }
  if (!(s.status === 'complete' && s.payment_status === 'paid')) return 'pending';
  if (s.client_reference_id !== row.memberId || md.memberId !== row.memberId || Number(s.amount_total) !== Math.round(Number(row.amount) * 100) || String(s.currency).toLowerCase() !== 'thb' || md.tier !== row.plan || md.period !== period) {
    updateRow_('Payments', row._row, { status: 'ข้อมูลไม่ตรงกัน รอผู้ดูแลตรวจสอบ' });
    raiseIncident_({ type: 'Payment mismatch', severity: 'HIGH', memberId: row.memberId, username: row.username, detail: 'รายการ Stripe ' + sid + ' ข้อมูลไม่ตรงกับคำสั่งซื้อ' });
    return 'mismatch';
  }
  if (!m0) return 'nomember';
  var until = period === 'life' ? new Date(Date.now() + PAY28.lifeYears * 365.25 * 864e5) : new Date(Date.now() + 365 * 864e5 + credit);
  updateRow_('Members', m0._row, { plan: row.plan, planCycle: PAY28.cycle[period], planExpires: until.toISOString() });
  updateRow_('Payments', row._row, { status: 'ชำระแล้ว (ยืนยันกับ Stripe)', note: 'stripe:' + sid + ' pi:' + (s.payment_intent || '') + (period === 'life' ? ' ตลอดชีพ' : ' ถึง ' + until.toISOString()) + (credit ? ' +เครดิตแพ็กเกจเดิม ' + Math.round(credit / 864e5) + ' วัน' : '') });
  if (upgrade) pay28StopOldSub_(row.memberId, row._row);
  return 'paid';
};
/* รอบต่ออายุของแพ็กเกจเดิม: ไม่ลดแพ็กเกจของสมาชิกที่อัปเกรดไปแล้ว */
var pay28RenewBase_ = pay27Renew_;
pay27Renew_ = function (row) {
  var m = findMemberById_(row.memberId);
  if (m && m.plan && m.plan !== row.plan && PAY27.order.indexOf(m.plan) > PAY27.order.indexOf(row.plan)) return;
  if (m && pay28Period_(m) !== 'month') return;
  return pay28RenewBase_(row);
};

/* ---------- เปิดระบบสมาชิก/ชำระเงินอัตโนมัติเมื่อคีย์ Stripe ใช้งานได้ ----------
 *  ไม่ต้องแก้ Config.MEMBERSHIP เอง: เมื่อ Script Properties มี STRIPE_SECRET_KEY ที่ตรวจกับ Stripe ผ่านแล้ว
 *  (บัญชีเดียวกัน + มีสิทธิ์ Checkout Sessions) ระบบเปิดการชำระเงินทันที
 *  ผู้ดูแลปิดได้ด้วย Config.MEMBERSHIP = {"off":true} */
mem26Cfg_ = (function (base) {
  return function (cfg) {
    var o = base(cfg);
    if (o.on) return o;
    var c = json_((cfg || getConfig_()).MEMBERSHIP, {}) || {};
    if (c.off === true || !stripeKey_()) return o;
    try { if (stripeReady_().ready) o.on = true; } catch (e) {}
    return o;
  };
})(mem26Cfg_);

/* ตรวจสถานะระบบชำระเงินจากภายนอก: /exec?api=plans → ราคาแพ็กเกจ + พร้อมรับชำระหรือไม่ (+รหัสเหตุผล) ไม่มีข้อมูลคีย์ */
apiHttp_ = (function (base) {
  return function (p) {
    if (String(p.api || '') !== 'plans') return base(p);
    var o = apiPubPlans28_({}, {}), st = {};
    try { st = stripeReady_(); } catch (e) { st = { ready: false, why: 'ERROR' }; }
    o.ok = true; o.payWhy = st.ready ? '' : String(st.why || ''); o.restricted = !!st.restricted; o.live = !!st.live;
    return jsonOut_(o);
  };
})(apiHttp_);
