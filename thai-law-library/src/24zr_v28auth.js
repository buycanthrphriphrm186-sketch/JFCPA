<script>
/* ==========================================================================
   v28 — สมัครสมาชิก / เข้าสู่ระบบด้วย Google / ออกจากระบบ
   - สมัครไม่สำเร็จ: แจ้งรายละเอียดเต็ม (สาเหตุ สิ่งที่ระบบเก็บไว้ สิ่งที่ควรทำ) และลองใหม่อัตโนมัติเมื่อระบบไม่ว่าง
   - Google: แจ้งสาเหตุตามรหัสข้อผิดพลาดจริง · บัญชีที่ยังไม่สมัคร → ป๊อปอัปรายละเอียด แล้วไปหน้าสมัครสมาชิก
   - ปุ่ม Google ห่างจากปุ่มเข้าสู่ระบบ คั่นด้วย “หรือ”
   - ออกจากระบบทุกจุด: ป๊อปอัปยืนยัน (ตกลง ขวาล่าง · ยกเลิก ซ้ายล่าง · กากบาท ขวาบน)
   ========================================================================== */
(function () {
  var st = document.createElement('style');
  st.textContent = '.auth-card .or.fb28-or{display:flex;margin:26px 0 18px}.fb28-list{margin:8px 0 4px;padding-left:1.3em}.fb28-list li{margin:0 0 6px}' +
    '.fb28-box{border:1px solid var(--line,#e5e7eb);border-radius:12px;padding:10px 12px;margin:10px 0 0;background:var(--surface-2,rgba(127,127,127,.06))}' +
    '.p11-wrap.fb28-lo .p11-actions{display:flex;justify-content:space-between;gap:12px}.p11-wrap.fb28-lo .p11-actions [data-c]{margin-right:auto}.p11-wrap.fb28-lo .p11-actions [data-ok]{margin-left:auto}';
  document.head.appendChild(st);
})();
function fb28Li(a) { return '<ol class="fb28-list">' + a.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>'; }

/* ---------- ปุ่ม Google ห่างจากปุ่มเข้าสู่ระบบ ---------- */
(function () {
  var base = socialButtons;
  socialButtons = function (mode) { var h0 = base.apply(this, arguments); return h0 && mode === 'login' ? '<div class="or fb28-or">หรือ</div>' + h0 : h0; };
})();

/* ---------- ข้อผิดพลาดจาก Google / Firebase พร้อมรายละเอียด ---------- */
var FB28_ERR = {
  'auth/popup-blocked': ['เบราว์เซอร์บล็อกหน้าต่างเข้าสู่ระบบของ Google', ['กรุณาอนุญาตป๊อปอัปสำหรับเว็บไซต์นี้ (บน iPad/iPhone: การตั้งค่า › Safari › ปิด “ปิดกั้นป๊อปอัป”)', 'แล้วกด “เข้าสู่ระบบด้วย Google” อีกครั้ง']],
  'auth/network-request-failed': ['เชื่อมต่อกับ Google ไม่ได้', ['ตรวจสอบสัญญาณอินเทอร์เน็ตหรือ Wi-Fi ของอุปกรณ์', 'หากใช้ VPN หรือโปรแกรมบล็อกโฆษณา กรุณาปิดชั่วคราว', 'แล้วลองใหม่อีกครั้ง']],
  'auth/unauthorized-domain': ['โดเมนของหน้านี้ยังไม่ได้รับอนุญาตใน Firebase', ['ผู้ดูแลระบบต้องเพิ่มโดเมนที่ Firebase Console › Authentication › Settings › Authorized domains', 'ระหว่างนี้กรุณาเข้าสู่ระบบด้วยชื่อผู้ใช้งานและรหัสผ่านตามปกติ']],
  'auth/operation-not-allowed': ['ระบบยังไม่ได้เปิดการเข้าสู่ระบบด้วย Google', ['ผู้ดูแลระบบต้องเปิด Google ที่ Firebase Console › Authentication › Sign-in method', 'ระหว่างนี้กรุณาเข้าสู่ระบบด้วยชื่อผู้ใช้งานและรหัสผ่านตามปกติ']],
  'auth/too-many-requests': ['มีการขอเข้าสู่ระบบด้วย Google จากอุปกรณ์นี้บ่อยเกินไป', ['Google ระงับคำขอจากอุปกรณ์นี้ชั่วคราวเพื่อความปลอดภัย', 'กรุณารอประมาณ 5–10 นาทีแล้วลองใหม่']],
  'auth/user-disabled': ['บัญชี Google นี้ถูกระงับการใช้งาน', ['กรุณาใช้บัญชี Google อื่น หรือเข้าสู่ระบบด้วยชื่อผู้ใช้งานและรหัสผ่าน']],
  'auth/internal-error': ['บริการเข้าสู่ระบบของ Google ขัดข้องชั่วคราว', ['กรุณาลองใหม่อีกครั้งในอีกสักครู่', 'หากยังไม่ได้ กรุณาเข้าสู่ระบบด้วยชื่อผู้ใช้งานและรหัสผ่านตามปกติ']],
  FEATURE_OFF: ['ผู้ดูแลระบบปิดการเข้าสู่ระบบด้วย Google ชั่วคราว', ['กรุณาเข้าสู่ระบบด้วยชื่อผู้ใช้งาน รหัสผ่านจากผู้ดูแลระบบ และรหัสผ่านส่วนตัวตามปกติ']],
  ACCOUNT_SUSPENDED: ['บัญชีสมาชิกที่ผูกกับอีเมลนี้ถูกระงับการใช้งาน', ['กรุณาติดต่อผู้ดูแลระบบที่ thailawlibrary.official@gmail.com เพื่อตรวจสอบ']],
  RATE_LIMIT: ['มีการขอเข้าสู่ระบบด้วย Google บ่อยเกินไป', ['ระบบจำกัดจำนวนครั้งเพื่อความปลอดภัย กรุณารอ 1–2 นาทีแล้วลองใหม่']],
  TIMEOUT: ['ระบบตอบสนองช้ากว่าปกติ', ['มีผู้ใช้งานพร้อมกันจำนวนมาก หรือสัญญาณอินเทอร์เน็ตไม่เสถียร', 'กรุณากด “เข้าสู่ระบบด้วย Google” อีกครั้ง']],
  NETWORK: ['ติดต่อเซิร์ฟเวอร์ของเว็บไซต์ไม่ได้', ['ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต แล้วลองใหม่อีกครั้ง']]
};
function fb28Fail(er) {
  er = er || {};
  var code = String(er.code || ''), d = FB28_ERR[code];
  var title = d ? d[0] : (er.msg || 'ยืนยันตัวตนกับ Google ไม่สำเร็จ');
  var steps = d ? d[1] : ['ตรวจสอบว่าเลือกบัญชี Google ที่ถูกต้องและอีเมลได้รับการยืนยันแล้ว', 'ปิดหน้าต่าง Google แล้วกด “เข้าสู่ระบบด้วย Google” อีกครั้ง', 'หากยังไม่ได้ กรุณาเข้าสู่ระบบด้วยชื่อผู้ใช้งานและรหัสผ่านตามปกติ'];
  popup11({ icon: 'alert', tone: 'bad', title: 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ', sub: title, ok: 'รับทราบ',
    html: '<p>' + esc(er.msg && d ? er.msg : title) + '</p><p><b>วิธีแก้ไข</b></p>' + fb28Li(steps) + (code ? '<p class="tiny muted">รหัสข้อผิดพลาด: ' + esc(code) + '</p>' : '') });
}
function fb28Prefill(soc) {
  REG.email = soc.email || REG.email; REG.emailFromGoogle = true;
  if (soc.name && !REG.firstName) { var nm = String(soc.name).split(' '); REG.firstName = nm[0]; REG.lastName = nm.slice(1).join(' '); }
  if (soc.name && !REG.displayName) REG.displayName = soc.name;
}

/* ---------- ออกจากระบบ: ป๊อปอัปยืนยันทุกจุด ---------- */
function fb28LogoutAsk() {
  var g = (typeof fb27Info === 'function' && fb27Info()) || null;
  return popup11({ cls: 'fb28-lo', icon: 'logout', title: 'ยืนยันการออกจากระบบ', sub: S.member ? (S.member.name || S.member.username || '') : '', ok: 'ตกลง', cancel: 'ยกเลิก',
    html: '<p>ท่านต้องการออกจากระบบคลังกฎหมายใช่หรือไม่</p>' + fb28Li(['ระบบจะบันทึกข้อมูลการใช้งานล่าสุด (บันทึก ไฮไลต์ โฟลเดอร์ การตั้งค่า) ก่อนออกจากระบบ', g ? 'ออกจากบัญชี Google (' + (g.email || g.name || '') + ') บนเว็บไซต์นี้ด้วย' : 'ครั้งถัดไปต้องเข้าสู่ระบบด้วยรหัสผ่านตามปกติ']) +
      '<p class="small muted">กด “ตกลง” เพื่อออกจากระบบ หรือ “ยกเลิก” / ✕ เพื่อใช้งานต่อ</p>' });
}
(function () {
  var base = doLogout;
  doLogout = function (skipConfirm) {
    if (skipConfirm === true) return base(true);
    fb28LogoutAsk().then(function (ok) { if (ok) base(true); });
  };
})();

/* ---------- สมัครสมาชิก: ลองใหม่อัตโนมัติ + รายละเอียดเมื่อไม่สำเร็จ ---------- */
function reg28Submit(form, n, afterTimeout) {
  var label = n ? 'ระบบไม่ว่างชั่วคราว กำลังลองสมัครให้อีกครั้งอัตโนมัติ (ครั้งที่ ' + (n + 1) + '/3)' : 'กำลังตรวจสอบข้อมูลและสร้างบัญชี';
  withLoading(label, api('register', { form: form, socialTicket: REG.socialTicket || '' }, { timeout: 60000, noRetry: true })).then(function (r) {
    REG = {}; renderRegSuccess(r.member);
  }).catch(function (er) {
    er = er || {};
    var retry = er.code === 'BUSY' || er.code === 'TIMEOUT' || er.code === 'NETWORK';
    if (retry && n < 2) { setTimeout(function () { reg28Submit(form, n + 1, afterTimeout || er.code !== 'BUSY'); }, 2500 + n * 2500); return; }
    if (er.code === 'DUP_USERNAME' && afterTimeout) {
      popup11({ icon: 'info', title: 'บัญชีของท่านอาจถูกสร้างเรียบร้อยแล้ว', sub: 'ชื่อผู้ใช้งาน ' + form.username, ok: 'ไปหน้าเข้าสู่ระบบ', cancel: 'กลับไปแก้ไข',
        html: '<p>คำขอสมัครครั้งก่อนใช้เวลานานจนหน้าเว็บไม่ได้รับคำตอบ แต่ระบบพบว่าชื่อผู้ใช้งาน <b>' + esc(form.username) + '</b> ถูกใช้แล้ว ซึ่งอาจเป็นบัญชีที่ท่านเพิ่งสมัคร</p>' +
          fb28Li(['ลองเข้าสู่ระบบด้วยชื่อผู้ใช้งานนี้และรหัสผ่านที่ท่านเพิ่งกำหนด', 'หากเข้าสู่ระบบไม่ได้ แสดงว่ามีผู้อื่นใช้ชื่อนี้ กรุณากลับไปเลือกชื่อผู้ใช้งานใหม่']) })
        .then(function (ok) { if (ok) { var u = form.username; REG = {}; renderLogin(u); } else regStep(3); });
      return;
    }
    var errs = er.errors && er.errors.length ? er.errors : null;
    var why = er.code === 'BUSY' ? 'ระบบมีผู้ใช้งานพร้อมกันจำนวนมาก' : er.code === 'TIMEOUT' ? 'ระบบตอบสนองช้ากว่าปกติ' : er.code === 'NETWORK' ? 'ติดต่อเซิร์ฟเวอร์ไม่ได้' : errs ? 'ข้อมูลบางรายการยังไม่ถูกต้อง (' + errs.length + ' รายการ)' : 'สมัครสมาชิกไม่สำเร็จ';
    var steps = er.detail || (errs ? errs.concat(['กด “รับทราบ” แล้วแก้ไขข้อมูลตามรายการข้างต้น ข้อมูลอื่นที่กรอกไว้ยังอยู่ครบ']) :
      retry ? ['ระบบลองส่งคำขอสมัครให้อัตโนมัติแล้ว 3 ครั้ง', 'ข้อมูลที่ท่านกรอกยังอยู่ครบ ไม่ต้องกรอกใหม่', 'กรุณารอประมาณ 1 นาที แล้วกด “ยืนยันการสมัครสมาชิก” อีกครั้ง', 'ตรวจสอบสัญญาณอินเทอร์เน็ตของอุปกรณ์'] :
      ['ข้อมูลที่ท่านกรอกยังอยู่ครบ', 'กรุณาลองกด “ยืนยันการสมัครสมาชิก” อีกครั้ง', 'หากยังไม่สำเร็จ กรุณาติดต่อผู้ดูแลระบบที่ thailawlibrary.official@gmail.com']);
    popup11({ icon: 'alert', tone: 'bad', title: 'ไม่สามารถสมัครสมาชิกได้', sub: why, ok: 'รับทราบ',
      html: (er.msg && !errs ? '<p>' + esc(er.msg) + '</p>' : '') + '<p><b>' + (errs ? 'รายการที่ต้องแก้ไข' : 'รายละเอียดและวิธีดำเนินการ') + '</b></p>' + fb28Li(steps) + (er.code ? '<p class="tiny muted">รหัสข้อผิดพลาด: ' + esc(er.code) + '</p>' : '') })
      .then(function () { if (er.code === 'DUP_USERNAME') regStep(3); });
  });
}
</script>
