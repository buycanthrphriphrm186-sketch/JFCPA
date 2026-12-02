/* =========================================================================
 *  v26 — สมาชิกแบบชำระเงิน (ทดลองใช้ 7 วัน → รายสัปดาห์ / รายเดือน / รายปี) ชำระผ่าน Stripe Checkout
 *  หลักการ
 *  - ปิดไว้เป็นค่าเริ่มต้น: Config.MEMBERSHIP {"on":false,...} → ทุกคนใช้งานได้ครบเหมือนเดิม (ไม่มีการล็อก)
 *  - ราคาและรายการฟังก์ชันที่ล็อก ผู้ดูแลกำหนดใน Config.MEMBERSHIP (ระบบไม่กำหนดราคาเอง)
 *  - คีย์ Stripe อยู่ใน Script Properties: STRIPE_SECRET_KEY เท่านั้น (ไม่อยู่ในโค้ดหรือหน้าเว็บ)
 *  - เปิดสิทธิ์เมื่อ “ตรวจสอบกับ Stripe แล้วว่าชำระสำเร็จจริง” เท่านั้น (สถานะ paid, ยอดเงิน, สกุลเงิน, สมาชิกตรงกัน)
 *    การแจ้งโอน/สลิปไม่ถือเป็นหลักฐาน — ผู้ดูแลต้องตรวจยอดเข้าบัญชีแล้วเปลี่ยนสถานะเป็น “ชำระแล้ว” เอง
 *  - การล็อกบังคับที่เซิร์ฟเวอร์ (ห่อ ROUTES) ไม่ใช่เพียงซ่อนปุ่มในหน้าเว็บ
 * ========================================================================= */
var MEM26 = {
  days: { weekly: 7, monthly: 30, yearly: 365 },
  names: { weekly: 'รายสัปดาห์', monthly: 'รายเดือน', yearly: 'รายปี' },
  defLocks: ['aiChat', 'lawExplain', 'jp26Tr', 'tts'],
  lockNames: { aiChat: 'ผู้ช่วย AI', lawExplain: 'คำอธิบายกฎหมายโดย AI', jp26Tr: 'แปลคำพิพากษาญี่ปุ่นเป็นภาษาไทย', tts: 'เสียงอ่านกฎหมาย', backupPdf: 'สำรองข้อมูลเป็น PDF', makePdf: 'พิมพ์/บันทึก PDF', frGet: 'อ่านคำพิพากษาฝรั่งเศสฉบับเต็ม', jp26Get: 'อ่านคำพิพากษาญี่ปุ่นฉบับเต็ม', dekaGet: 'อ่านคำพิพากษาฎีกาฉบับเต็ม' },
  api: 'https://api.stripe.com/v1/',
  site: 'https://thailawlibrary.vercel.app/'
};
DEFAULT_CONFIG.push(['MEMBERSHIP', '{"on":false,"currency":"thb","prices":{"weekly":0,"monthly":0,"yearly":0},"locks":["aiChat","lawExplain","jp26Tr","tts"]}', 'สมาชิกแบบชำระเงิน (JSON): on=เปิดการล็อก, prices=ราคาบาทต่อรอบ (0 = ไม่เปิดขาย), locks=ฟังก์ชันที่ต้องเป็นสมาชิก']);

function mem26Cfg_(cfg) {
  var c = json_((cfg || getConfig_()).MEMBERSHIP, {}) || {}, pr = c.prices || {}, prices = {};
  Object.keys(MEM26.days).forEach(function (k) { var v = Math.round(Number(pr[k]) || 0); if (v >= 20 && v <= 100000) prices[k] = v; });
  var locks = Array.isArray(c.locks) ? c.locks.filter(function (a) { return typeof a === 'string' && ROUTES.hasOwnProperty(a); }) : MEM26.defLocks.slice();
  return { on: c.on === true, currency: 'thb', prices: prices, locks: locks };
}
/** สิทธิ์ใช้งานเต็ม: ระบบสมาชิกปิดอยู่ / ผู้ดูแล / อยู่ในช่วงทดลอง / แพ็กเกจที่ชำระแล้วยังไม่หมดอายุ */
function mem26Full_(m, cfg) {
  if (!mem26Cfg_(cfg).on) return true;
  if (!m) return false;
  if (m.role === 'admin') return true;
  return planState_(m).active === true;
}
planState_ = (function (base) {
  return function (m) {
    var s = base(m);
    if (s && m && m.plan === 'member' && s.active && !s.trial) { s.tier = 'pro'; s.member = true; s.cycle = m.planCycle || 'monthly'; s.label = 'สมาชิก' + (MEM26.names[s.cycle] || ''); }
    return s;
  };
})(planState_);
/* AI: เมื่อปิดระบบสมาชิก ทุกคนได้โควตาเต็ม (แก้ปัญหาเดิม: หมดช่วงทดลองแล้วถูกปฏิเสธโดยไม่มีหน้าให้สมัคร) */
aiLimit_ = (function (base) {
  return function (m, cfg) {
    if (m && m.role === 'admin') return 1000;
    if (mem26Full_(m, cfg)) return Number(cfg.AI_DAILY_LIMIT_PRO) || 200;
    return 0;
  };
})(aiLimit_);

/* ---------------- Stripe (คีย์ลับอ่านจาก Script Properties เท่านั้น) ---------------- */
function stripeKey_() { var k = PropertiesService.getScriptProperties().getProperty('STRIPE_SECRET_KEY') || ''; return /^(sk|rk)_(live|test)_[A-Za-z0-9]{10,}$/.test(k) ? k : ''; }
function stripeForm_(o, pre, out) {
  out = out || [];
  Object.keys(o).forEach(function (k) {
    var v = o[k], key = pre ? pre + '[' + k + ']' : k;
    if (v === null || v === undefined) return;
    if (typeof v === 'object') stripeForm_(v, key, out); else out.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(v)));
  });
  return out.join('&');
}
function stripeReq_(method, path, body) {
  var key = stripeKey_(); if (!key) return { err: 'NO_KEY' };
  var o = { method: method, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + key, 'Stripe-Version': '2024-06-20' } };
  if (body) { o.contentType = 'application/x-www-form-urlencoded'; o.payload = stripeForm_(body); }
  var r = UrlFetchApp.fetch(MEM26.api + path, o), code = r.getResponseCode(), j = {};
  try { j = JSON.parse(r.getContentText()); } catch (e) {}
  if (code >= 300) return { err: 'HTTP_' + code, msg: (j.error && j.error.message) || '' };
  return { data: j };
}
/** บัญชี Stripe พร้อมรับชำระหรือไม่ (charges_enabled) — เก็บแคช 10 นาที */
function stripeReady_() {
  if (!stripeKey_()) return { ready: false, why: 'NO_KEY' };
  var c = CacheService.getScriptCache(), h = c.get('stripe_ready'); if (h) return JSON.parse(h);
  var r = stripeReq_('get', 'account'), o;
  if (r.err) o = { ready: false, why: r.err };
  else o = { ready: r.data.charges_enabled === true, why: r.data.charges_enabled ? '' : 'CHARGES_DISABLED', live: /^(sk|rk)_live_/.test(stripeKey_()) };
  c.put('stripe_ready', JSON.stringify(o), 600);
  return o;
}

function apiMemInfo_(p, ctx) {
  var mc = mem26Cfg_(ctx.cfg), st = stripeReady_(), m = ctx.member;
  var mine = rows_('Payments').filter(function (r) { return r.memberId === m.memberId; }).slice(-10).reverse().map(function (r) { return { time: r.time, cycle: r.cycle, amount: r.amount, status: r.status, via: /^stripe:/.test(String(r.note || '')) ? 'stripe' : 'transfer' }; });
  return {
    on: mc.on, prices: mc.prices, names: MEM26.names, days: MEM26.days, trialDays: CONFIG.TRIAL_DAYS,
    locks: mc.locks.map(function (a) { return { action: a, name: MEM26.lockNames[a] || a }; }),
    plan: planState_(m), full: mem26Full_(m, ctx.cfg), stripe: { ready: st.ready, why: st.why || '' }, payments: mine
  };
}
function apiMemCheckout_(p, ctx) {
  var mc = mem26Cfg_(ctx.cfg), cycle = String(p.cycle || ''), price = mc.prices[cycle], m = ctx.member;
  if (!price) return fail_('INVALID', 'ไม่พบแพ็กเกจที่เลือก หรือยังไม่เปิดขายแพ็กเกจนี้');
  var st = stripeReady_();
  if (!st.ready) return fail_('PAY_OFF', st.why === 'NO_KEY' ? 'ระบบชำระเงินออนไลน์ยังไม่พร้อม (ผู้ดูแลระบบยังไม่ได้ตั้งค่า STRIPE_SECRET_KEY)' : 'บัญชีรับชำระเงิน Stripe ยังไม่เปิดรับชำระ (ผู้ดูแลระบบต้องยืนยันข้อมูลบัญชีกับ Stripe ให้ครบก่อน)');
  var open = rows_('Payments').filter(function (r) { return r.memberId === m.memberId && r.status === 'รอชำระ (Stripe)' && Date.now() - new Date(r.time).getTime() < 30 * 60000; });
  if (open.length >= 3) return fail_('RATE_LIMIT', 'มีรายการชำระเงินที่ยังไม่เสร็จหลายรายการ กรุณาตรวจสอบสถานะการชำระเงินก่อนสร้างรายการใหม่');
  var r = stripeReq_('post', 'checkout/sessions', {
    mode: 'payment', client_reference_id: m.memberId, locale: 'th',
    success_url: MEM26.site + '?paid=1', cancel_url: MEM26.site + '?paid=0',
    line_items: { 0: { quantity: 1, price_data: { currency: mc.currency, unit_amount: price * 100, product_data: { name: 'THAI LAW LIBRARY สมาชิก' + MEM26.names[cycle] + ' (' + MEM26.days[cycle] + ' วัน)' } } } },
    metadata: { memberId: m.memberId, cycle: cycle, amount: price },
    customer_email: (m.emailVerified === true || m.emailVerified === 'TRUE') && /@/.test(m.email || '') ? m.email : null
  });
  if (r.err) { logError_('stripeCheckout', new Error(r.err + ' ' + r.msg), m.memberId); return fail_('UPSTREAM', 'สร้างรายการชำระเงินกับ Stripe ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'); }
  var s = r.data; if (!s.id || !/^https:\/\/checkout\.stripe\.com\//.test(String(s.url || ''))) return fail_('UPSTREAM', 'Stripe ตอบกลับไม่ถูกต้อง กรุณาลองใหม่');
  appendRow_('Payments', { time: new Date().toISOString(), memberId: m.memberId, username: m.username, plan: 'member', cycle: cycle, amount: price, status: 'รอชำระ (Stripe)', note: 'stripe:' + s.id });
  return { url: s.url, id: s.id };
}
/** ตรวจสถานะการชำระเงินจาก Stripe โดยตรง แล้วเปิดสิทธิ์ครั้งเดียวต่อรายการ */
function mem26Verify_(row) {
  var sid = String(row.note || '').replace(/^stripe:/, '').split(' ')[0];
  if (!/^cs_(live|test)_[A-Za-z0-9]+$/.test(sid)) return 'bad';
  var r = stripeReq_('get', 'checkout/sessions/' + encodeURIComponent(sid)); if (r.err) return 'err';
  var s = r.data, exp = Math.round(Number(row.amount) * 100);
  if (s.status === 'expired') { updateRow_('Payments', row._row, { status: 'ยกเลิก/หมดเวลา (Stripe)' }); return 'expired'; }
  if (!(s.status === 'complete' && s.payment_status === 'paid')) return 'pending';
  if (s.client_reference_id !== row.memberId || (s.metadata || {}).memberId !== row.memberId || Number(s.amount_total) !== exp || String(s.currency).toLowerCase() !== 'thb' || (s.metadata || {}).cycle !== row.cycle) {
    updateRow_('Payments', row._row, { status: 'ข้อมูลไม่ตรงกัน รอผู้ดูแลตรวจสอบ' });
    raiseIncident_({ type: 'Payment mismatch', severity: 'HIGH', memberId: row.memberId, username: row.username, detail: 'รายการ Stripe ' + sid + ' ข้อมูลไม่ตรงกับคำสั่งซื้อ', action: 'ไม่เปิดสิทธิ์ รอผู้ดูแลตรวจสอบ' });
    return 'mismatch';
  }
  var m = findMemberById_(row.memberId); if (!m) return 'nomember';
  var base = Math.max(Date.now(), m.planExpires && m.plan ? new Date(m.planExpires).getTime() : 0);
  var until = new Date(base + (MEM26.days[row.cycle] || 30) * 864e5).toISOString();
  updateRow_('Members', m._row, { plan: 'member', planCycle: row.cycle, planExpires: until });
  updateRow_('Payments', row._row, { status: 'ชำระแล้ว (ยืนยันกับ Stripe)', note: 'stripe:' + sid + ' pi:' + (s.payment_intent || '') + ' ถึง ' + until });
  return 'paid';
}
function apiMemSync_(p, ctx) {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(15000)) return fail_('BUSY', 'ระบบกำลังตรวจสอบการชำระเงิน กรุณาลองอีกครั้ง');
  var res = [];
  try {
    delete _rowsCache.Payments;
    rows_('Payments').forEach(function (r) { if (r.memberId === ctx.member.memberId && r.status === 'รอชำระ (Stripe)') res.push(mem26Verify_(r)); });
  } finally { lock.releaseLock(); }
  delete _rowsCache.Members;
  var m = findMemberById_(ctx.member.memberId) || ctx.member;
  return { checked: res.length, paid: res.filter(function (x) { return x === 'paid'; }).length, plan: planState_(m), full: mem26Full_(m, ctx.cfg) };
}
/** ผู้ดูแลตั้ง Trigger รายชั่วโมงได้: ตรวจทุกรายการ Stripe ที่ค้าง (กรณีสมาชิกปิดหน้าเว็บก่อนกลับมา) */
function stripeReconcileAll() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return;
  try { rows_('Payments').forEach(function (r) { if (r.status === 'รอชำระ (Stripe)') mem26Verify_(r); }); } finally { lock.releaseLock(); }
}
/* การโอนเงิน/สลิป: เปิดสิทธิ์เฉพาะรายการที่ผู้ดูแลตรวจยอดแล้วเปลี่ยนสถานะเป็น “ชำระแล้ว” (รองรับรายสัปดาห์) */
activatePaidPlans = function () {
  rows_('Payments').forEach(function (r) {
    if (r.status !== 'ชำระแล้ว') return;
    var m = findMemberById_(r.memberId); if (!m) return;
    var base = Math.max(Date.now(), m.planExpires ? new Date(m.planExpires).getTime() : 0);
    var days = MEM26.days[r.cycle] || 30;
    updateRow_('Members', m._row, { plan: r.plan === 'member' || !r.plan ? 'member' : r.plan, planCycle: r.cycle, planExpires: new Date(base + days * 864e5).toISOString() });
    updateRow_('Payments', r._row, { status: 'เปิดสิทธิ์แล้ว', note: String(r.note || '') + ' | เปิดสิทธิ์โดยผู้ดูแล ' + new Date().toISOString() });
  });
};

ROUTES.memInfo = { fn: apiMemInfo_, auth: true, limit: 60 };
ROUTES.memCheckout = { fn: apiMemCheckout_, auth: true, limit: 10 };
ROUTES.memSync = { fn: apiMemSync_, auth: true, limit: 30 };

/* ล็อกที่เซิร์ฟเวอร์: ห่อคำสั่งที่อยู่ในรายการ locks (ตรวจทุกครั้งตามค่า Config ปัจจุบัน) */
(function () {
  Object.keys(MEM26.lockNames).concat(MEM26.defLocks).forEach(function (a) {
    if (!ROUTES[a] || ROUTES[a].__mem26) return;
    var f = ROUTES[a].fn;
    ROUTES[a].fn = function (p, ctx) {
      var cfg = (ctx && ctx.cfg) || getConfig_(), mc = mem26Cfg_(cfg);
      if (mc.on && mc.locks.indexOf(a) > -1) {
        var m = ctx && ctx.member;
        if (!m && ctx && ctx.token) try { m = sessionMember_(ctx.token); } catch (e) {}
        if (!mem26Full_(m, cfg)) return fail_('PLAN_LOCKED', '“' + (MEM26.lockNames[a] || a) + '” สำหรับสมาชิก — ช่วงทดลองใช้ ' + CONFIG.TRIAL_DAYS + ' วันของท่านสิ้นสุดแล้ว กรุณาสมัครสมาชิกที่เมนู “สมาชิกและการชำระเงิน”');
      }
      return f(p, ctx);
    };
    ROUTES[a].__mem26 = true;
  });
})();
