/* =========================================================================
 *  v27 — แพ็กเกจสมาชิกแบบมีโควตาจริง + Stripe (บัญชี thailawlibrary · live)
 *  - แพ็กเกจ: ทั่วไป (ไม่มีค่าใช้จ่าย) · เริ่มต้น 99 · นักกฎหมาย 249 · สำนักงาน 690 บาท/เดือน
 *    (ผู้ดูแลปรับราคา/โควตาได้ใน Config.MEMBERSHIP.tiers)
 *  - โควตาต่อวันบังคับที่เซิร์ฟเวอร์: ผู้ช่วย AI · คำอธิบายกฎหมาย · เสียงอ่าน (เฉพาะเสียงที่ต้องสร้างใหม่)
 *  - ผู้ดูแล/เจ้าของเว็บไซต์: ไม่จำกัดทุกฟังก์ชัน · ช่วงทดลอง 7 วันได้สิทธิ์ระดับ “เริ่มต้น”
 *  - ต่ออายุอัตโนมัติด้วยบัตร 3 รอบ (3 เดือน) แล้วสิ้นสุดเอง สมาชิกต้องสมัครใหม่ด้วยตนเอง
 *    (สร้าง subscription แล้วตั้ง cancel_at = วันเริ่ม + 3 เดือน ทันทีที่ยืนยันการชำระ)
 *  - หรือชำระครั้งเดียว 1 เดือน (บัตร / พร้อมเพย์) ไม่ต่ออายุ
 *  - คีย์ลับ STRIPE_SECRET_KEY อยู่ใน Script Properties เท่านั้น · ตรวจว่าเป็นบัญชีเดียวกับคีย์สาธารณะ
 * ========================================================================= */
var PAY27 = {
  acct: 'acct_1UiE8bDtCz25qQ3y',
  renewCycles: 3,
  order: ['free', 'basic', 'pro', 'office'],
  tiers: {
    free: { name: 'ทั่วไป', price: 0, ai: 3, explain: 5, tts: 20 },
    basic: { name: 'เริ่มต้น (นักศึกษา/ประชาชน)', price: 99, ai: 20, explain: 40, tts: 200 },
    pro: { name: 'นักกฎหมาย (ทนายความ/นิติกร)', price: 249, ai: 80, explain: 150, tts: 800 },
    office: { name: 'สำนักงานกฎหมาย', price: 690, ai: 300, explain: 500, tts: 3000 }
  },
  quota: { aiChat: 'ai', lawExplain: 'explain', tts: 'tts' },
  qName: { ai: 'ผู้ช่วย AI (คำถาม/วัน)', explain: 'คำอธิบายกฎหมายรายมาตรา (ครั้ง/วัน)', tts: 'เสียงอ่านกฎหมายที่สร้างใหม่ (ช่วง/วัน)' }
};
function pay27Tiers_(cfg) {
  var c = json_((cfg || getConfig_()).MEMBERSHIP, {}) || {}, t = c.tiers || {}, out = {};
  PAY27.order.forEach(function (k) {
    var d = PAY27.tiers[k], o = t[k] || {}, x = {};
    Object.keys(d).forEach(function (f) { x[f] = o[f] !== undefined && o[f] !== '' ? (f === 'name' ? String(o[f]).slice(0, 60) : Math.max(0, Math.round(Number(o[f]) || 0))) : d[f]; });
    if (k !== 'free' && !(x.price >= 20 && x.price <= 100000)) x.price = d.price;
    out[k] = x;
  });
  return out;
}
/** แพ็กเกจปัจจุบันของสมาชิก: admin / free / basic / pro / office */
function pay27Tier_(m) {
  if (!m) return 'free';
  if (m.role === 'admin') return 'admin';
  var s = planState_(m);
  if (!s.active) return 'free';
  if (s.trial) return 'basic';
  var p = String(m.plan || '');
  if (PAY27.tiers[p] && p !== 'free') return p;
  if (p === 'member' || p === 'pro' || p === 'standard') return p === 'standard' ? 'basic' : 'pro';
  return 'free';
}
function pay27Day_() { return Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd'); }
function pay27UsedKey_(mid, q) { return 'q27_' + mid + '_' + q + '_' + pay27Day_(); }
function pay27Used_(mid, q) { return Number(CacheService.getScriptCache().get(pay27UsedKey_(mid, q)) || 0); }
function pay27Add_(mid, q) { var c = CacheService.getScriptCache(), k = pay27UsedKey_(mid, q); c.put(k, String(Number(c.get(k) || 0) + 1), 21600); }

/* ระบบสมาชิกเปิดอยู่ → ไม่ล็อกทั้งฟังก์ชัน แต่ใช้โควตาตามแพ็กเกจแทน */
mem26Full_ = function () { return true; };
aiLimit_ = (function (base) {
  return function (m, cfg) {
    if (m && m.role === 'admin') return 100000;
    if (!mem26Cfg_(cfg).on) return base(m, cfg);
    var t = pay27Tier_(m); return pay27Tiers_(cfg)[t === 'admin' ? 'office' : t].ai;
  };
})(aiLimit_);
(function () {
  ['lawExplain', 'tts'].forEach(function (a) {
    if (!ROUTES[a] || ROUTES[a].__pay27) return;
    ROUTES[a].__base = ROUTES[a].fn; var q = PAY27.quota[a], f = function (p, ctx) { return ROUTES[a].__base(p, ctx); };
    ROUTES[a].fn = function (p, ctx) {
      var cfg = (ctx && ctx.cfg) || getConfig_();
      if (!mem26Cfg_(cfg).on) return f(p, ctx);
      var m = ctx && ctx.member;
      if (!m && ctx && ctx.token) try { m = sessionMember_(ctx.token); } catch (e) {}
      var t = pay27Tier_(m);
      if (t === 'admin' || !m) return f(p, ctx);
      var lim = pay27Tiers_(cfg)[t][q], used = pay27Used_(m.memberId, q);
      if (used >= lim) return fail_('PLAN_LOCKED', 'วันนี้ใช้ “' + PAY27.qName[q].replace(/ \(.*\)$/, '') + '” ครบ ' + lim + ' ครั้งตามแพ็กเกจ' + PAY27.tiers[t].name.replace(/ \(.*\)$/, '') + 'แล้ว เพิ่มโควตาได้ที่เมนู “สมาชิกและการชำระเงิน” หรือใช้ต่อได้พรุ่งนี้');
      var r = f(p, ctx);
      if (r && !r.code && !r.cached) pay27Add_(m.memberId, q);
      return r;
    };
    ROUTES[a].__pay27 = true;
  });
})();

/* บัญชี Stripe ต้องเป็นบัญชีเดียวกับคีย์สาธารณะของเว็บไซต์ */
stripeReady_ = function () {
  if (!stripeKey_()) return { ready: false, why: 'NO_KEY' };
  var c = CacheService.getScriptCache(), h = c.get('stripe_ready27'); if (h) return JSON.parse(h);
  var r = stripeReq_('get', 'account'), o, k = stripeKey_();
  /* คีย์แบบจำกัดสิทธิ์ (rk_) อาจไม่มีสิทธิ์อ่านข้อมูลบัญชี → ตรวจว่าคีย์เป็นของบัญชีนี้ (รหัสบัญชีฝังอยู่ในคีย์) และใช้ Checkout ได้ */
  if (r.err === 'HTTP_403' && /^rk_/.test(k)) {
    var same = k.indexOf(PAY27.acct.replace(/^acct_1/, '')) > 0, t = same ? stripeReq_('get', 'checkout/sessions?limit=1') : { err: 'WRONG_ACCOUNT' };
    o = t.err ? { ready: false, why: t.err === 'WRONG_ACCOUNT' ? 'WRONG_ACCOUNT' : 'KEY_PERMISSION' } : { ready: true, why: '', live: /^rk_live_/.test(k), restricted: true };
  }
  else if (r.err) o = { ready: false, why: r.err };
  else if (r.data.id && r.data.id !== PAY27.acct) o = { ready: false, why: 'WRONG_ACCOUNT' };
  else o = { ready: r.data.charges_enabled === true, why: r.data.charges_enabled ? '' : 'CHARGES_DISABLED', live: /^(sk|rk)_live_/.test(stripeKey_()), payouts: r.data.payouts_enabled === true };
  c.put('stripe_ready27', JSON.stringify(o), 600);
  return o;
};

function pay27AddMonths_(ts, n) { var d = new Date(ts * 1000); d.setMonth(d.getMonth() + n); return Math.floor(d.getTime() / 1000); }
function pay27Rows_(mid) { return rows_('Payments').filter(function (r) { return r.memberId === mid; }); }
function pay27ActiveSub_(mid) {
  return pay27Rows_(mid).filter(function (r) { return /sub:sub_/.test(String(r.note || '')) && /ต่ออายุอัตโนมัติ/.test(String(r.status || '')) && !/สิ้นสุด/.test(String(r.status || '')); }).pop() || null;
}

function apiMemInfo27_(p, ctx) {
  var mc = mem26Cfg_(ctx.cfg), st = stripeReady_(), m = ctx.member, tiers = pay27Tiers_(ctx.cfg), t = pay27Tier_(m);
  var used = {}; Object.keys(PAY27.qName).forEach(function (q) { used[q] = pay27Used_(m.memberId, q); });
  var mine = pay27Rows_(m.memberId).slice(-10).reverse().map(function (r) { return { time: r.time, cycle: r.cycle, tier: r.plan, amount: r.amount, status: r.status }; });
  var sub = pay27ActiveSub_(m.memberId);
  return {
    on: mc.on, v: 27, tier: t, tiers: tiers, order: PAY27.order, qNames: PAY27.qName, used: used, renewCycles: PAY27.renewCycles,
    trialDays: CONFIG.TRIAL_DAYS, plan: planState_(m), full: true, autoRenew: sub ? { tier: sub.plan, status: sub.status } : null,
    stripe: { ready: st.ready, why: st.why || '', live: !!st.live }, payments: mine, locks: [], prices: {}, names: MEM26.names
  };
}
function apiMemCheckout27_(p, ctx) {
  var mc = mem26Cfg_(ctx.cfg), tiers = pay27Tiers_(ctx.cfg), tier = String(p.tier || ''), mode = p.mode === 'once' ? 'once' : 'auto', m = ctx.member;
  if (!mc.on) return fail_('INVALID', 'ระบบสมาชิกยังไม่เปิดใช้งาน');
  if (!tiers[tier] || tier === 'free') return fail_('INVALID', 'ไม่พบแพ็กเกจที่เลือก');
  var st = stripeReady_();
  if (!st.ready) return fail_('PAY_OFF', st.why === 'NO_KEY' ? 'ระบบชำระเงินออนไลน์ยังไม่พร้อม (ผู้ดูแลระบบยังไม่ได้ตั้งค่า STRIPE_SECRET_KEY)' : st.why === 'WRONG_ACCOUNT' ? 'คีย์ Stripe ของเซิร์ฟเวอร์ไม่ใช่บัญชีเดียวกับเว็บไซต์ กรุณาแจ้งผู้ดูแลระบบ' : 'บัญชี Stripe ยังไม่เปิดรับชำระเงิน กรุณาแจ้งผู้ดูแลระบบ');
  if (mode === 'auto' && pay27ActiveSub_(m.memberId)) return fail_('INVALID', 'ท่านมีแพ็กเกจที่ต่ออายุอัตโนมัติอยู่แล้ว (ครบ 3 เดือนแล้วจึงสมัครใหม่ได้)');
  var open = pay27Rows_(m.memberId).filter(function (r) { return /^รอชำระ/.test(String(r.status || '')) && Date.now() - new Date(r.time).getTime() < 30 * 60000; });
  if (open.length >= 3) return fail_('RATE_LIMIT', 'มีรายการชำระเงินที่ยังไม่เสร็จหลายรายการ กรุณาตรวจสอบสถานะการชำระเงินก่อน');
  var price = tiers[tier].price, name = 'THAI LAW LIBRARY แพ็กเกจ' + tiers[tier].name;
  var meta = { memberId: m.memberId, tier: tier, amount: price, mode: mode };
  var body = {
    client_reference_id: m.memberId, locale: 'th', success_url: MEM26.site + '?paid=1', cancel_url: MEM26.site + '?paid=0', metadata: meta,
    customer_email: (m.emailVerified === true || m.emailVerified === 'TRUE') && /@/.test(m.email || '') ? m.email : null
  };
  if (mode === 'auto') {
    body.mode = 'subscription';
    body.line_items = { 0: { quantity: 1, price_data: { currency: 'thb', unit_amount: price * 100, recurring: { interval: 'month' }, product_data: { name: name + ' (ต่ออายุอัตโนมัติรายเดือน ' + PAY27.renewCycles + ' เดือน)' } } } };
    body.subscription_data = { metadata: meta, description: 'ต่ออายุอัตโนมัติ ' + PAY27.renewCycles + ' รอบ แล้วสิ้นสุดเอง' };
  } else {
    body.mode = 'payment';
    body.payment_method_types = { 0: 'card', 1: 'promptpay' };
    body.line_items = { 0: { quantity: 1, price_data: { currency: 'thb', unit_amount: price * 100, product_data: { name: name + ' (1 เดือน ไม่ต่ออายุ)' } } } };
  }
  var r = stripeReq_('post', 'checkout/sessions', body);
  if (r.err) { logError_('stripeCheckout27', new Error(r.err + ' ' + r.msg), m.memberId); return fail_('UPSTREAM', 'สร้างรายการชำระเงินกับ Stripe ไม่สำเร็จ กรุณาลองใหม่'); }
  var s = r.data; if (!s.id || !/^https:\/\/checkout\.stripe\.com\//.test(String(s.url || ''))) return fail_('UPSTREAM', 'Stripe ตอบกลับไม่ถูกต้อง กรุณาลองใหม่');
  appendRow_('Payments', { time: new Date().toISOString(), memberId: m.memberId, username: m.username, plan: tier, cycle: mode === 'auto' ? 'monthly-auto' : 'monthly', amount: price, status: mode === 'auto' ? 'รอชำระ (Stripe ต่ออายุอัตโนมัติ)' : 'รอชำระ (Stripe)', note: 'stripe:' + s.id });
  return { url: s.url, id: s.id };
}
/** ยืนยันรายการกับ Stripe → เปิดสิทธิ์ (และตั้งให้ subscription สิ้นสุดเองหลัง 3 รอบ) */
function pay27Verify_(row) {
  var sid = (String(row.note || '').match(/stripe:(cs_(?:live|test)_[A-Za-z0-9]+)/) || [])[1];
  if (!sid) return 'bad';
  var r = stripeReq_('get', 'checkout/sessions/' + encodeURIComponent(sid)); if (r.err) return 'err';
  var s = r.data, exp = Math.round(Number(row.amount) * 100), md = s.metadata || {};
  if (s.status === 'expired') { updateRow_('Payments', row._row, { status: 'ยกเลิก/หมดเวลา (Stripe)' }); return 'expired'; }
  if (!(s.status === 'complete' && (s.payment_status === 'paid'))) return 'pending';
  if (s.client_reference_id !== row.memberId || md.memberId !== row.memberId || Number(s.amount_total) !== exp || String(s.currency).toLowerCase() !== 'thb' || md.tier !== row.plan) {
    updateRow_('Payments', row._row, { status: 'ข้อมูลไม่ตรงกัน รอผู้ดูแลตรวจสอบ' });
    raiseIncident_({ type: 'Payment mismatch', severity: 'HIGH', memberId: row.memberId, username: row.username, detail: 'รายการ Stripe ' + sid + ' ข้อมูลไม่ตรงกับคำสั่งซื้อ' });
    return 'mismatch';
  }
  var m = findMemberById_(row.memberId); if (!m) return 'nomember';
  var until, note = 'stripe:' + sid;
  if (s.mode === 'subscription' && s.subscription) {
    var subId = String(s.subscription), g = stripeReq_('get', 'subscriptions/' + encodeURIComponent(subId));
    if (g.err) return 'err';
    var sub = g.data, start = sub.start_date || sub.created, cancelAt = pay27AddMonths_(start, PAY27.renewCycles);
    if (!sub.cancel_at) stripeReq_('post', 'subscriptions/' + encodeURIComponent(subId), { cancel_at: cancelAt, proration_behavior: 'none' });
    until = new Date(Math.min((sub.current_period_end || (start + 31 * 86400)), cancelAt) * 1000).toISOString();
    note += ' sub:' + subId + ' สิ้นสุดอัตโนมัติ ' + new Date(cancelAt * 1000).toISOString();
    updateRow_('Members', m._row, { plan: row.plan, planCycle: 'monthly', planExpires: until });
    updateRow_('Payments', row._row, { status: 'ชำระแล้ว · ต่ออายุอัตโนมัติ (ยืนยันกับ Stripe)', note: note });
  } else {
    var base = Math.max(Date.now(), m.planExpires && m.plan === row.plan ? new Date(m.planExpires).getTime() : 0);
    until = new Date(base + 30 * 864e5).toISOString();
    updateRow_('Members', m._row, { plan: row.plan, planCycle: 'monthly', planExpires: until });
    updateRow_('Payments', row._row, { status: 'ชำระแล้ว (ยืนยันกับ Stripe)', note: note + ' pi:' + (s.payment_intent || '') + ' ถึง ' + until });
  }
  return 'paid';
}
/** รอบต่ออายุ: อ่านสถานะ subscription จาก Stripe แล้วขยายวันหมดอายุตามรอบที่ชำระจริง */
function pay27Renew_(row) {
  var subId = (String(row.note || '').match(/sub:(sub_[A-Za-z0-9]+)/) || [])[1]; if (!subId) return;
  var g = stripeReq_('get', 'subscriptions/' + encodeURIComponent(subId)); if (g.err) return;
  var sub = g.data, m = findMemberById_(row.memberId); if (!m) return;
  if (sub.status === 'active' || sub.status === 'trialing') {
    var end = new Date(sub.current_period_end * 1000).toISOString();
    if (!m.planExpires || new Date(m.planExpires).getTime() < sub.current_period_end * 1000 - 60000) updateRow_('Members', m._row, { plan: row.plan, planCycle: 'monthly', planExpires: end });
  } else if (sub.status === 'canceled' || sub.status === 'incomplete_expired' || sub.status === 'unpaid') {
    updateRow_('Payments', row._row, { status: 'สิ้นสุดการต่ออายุอัตโนมัติ (ครบกำหนด/ยกเลิก)' });
  }
}
function apiMemSync27_(p, ctx) {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(15000)) return fail_('BUSY', 'ระบบกำลังตรวจสอบการชำระเงิน กรุณาลองอีกครั้ง');
  var res = [];
  try {
    delete _rowsCache.Payments;
    pay27Rows_(ctx.member.memberId).forEach(function (r) {
      if (/^รอชำระ/.test(String(r.status || ''))) res.push(/sub|auto/.test(String(r.cycle)) || PAY27.tiers[r.plan] ? pay27Verify_(r) : mem26Verify_(r));
      else if (/ต่ออายุอัตโนมัติ/.test(String(r.status || '')) && !/สิ้นสุด/.test(String(r.status || ''))) pay27Renew_(r);
    });
  } finally { lock.releaseLock(); }
  delete _rowsCache.Members;
  var m = findMemberById_(ctx.member.memberId) || ctx.member;
  return { checked: res.length, paid: res.filter(function (x) { return x === 'paid'; }).length, plan: planState_(m), tier: pay27Tier_(m), full: true };
}
/** ผู้ดูแลตั้ง Trigger รายชั่วโมงได้ (stripeReconcileAll): ยืนยันรายการค้าง + รอบต่ออายุ */
stripeReconcileAll = function () {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return;
  try {
    rows_('Payments').forEach(function (r) {
      var stt = String(r.status || '');
      if (/^รอชำระ/.test(stt)) { if (PAY27.tiers[r.plan]) pay27Verify_(r); else mem26Verify_(r); }
      else if (/ต่ออายุอัตโนมัติ/.test(stt) && !/สิ้นสุด/.test(stt)) pay27Renew_(r);
    });
  } finally { lock.releaseLock(); }
};
planState_ = (function (base) {
  return function (m) {
    var s = base(m);
    if (s && m && PAY27.tiers[m.plan] && s.active && !s.trial) { s.tier = m.plan; s.label = 'แพ็กเกจ' + PAY27.tiers[m.plan].name; }
    return s;
  };
})(planState_);
ROUTES.memInfo = { fn: apiMemInfo27_, auth: true, limit: 60 };
ROUTES.memCheckout = { fn: apiMemCheckout27_, auth: true, limit: 10 };
ROUTES.memSync = { fn: apiMemSync27_, auth: true, limit: 30 };
