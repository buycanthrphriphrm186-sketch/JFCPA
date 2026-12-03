<script>
/* ==========================================================================
   v27 — ปุ่ม Google (Firebase Authentication)
   - หน้าเข้าสู่ระบบ: “เข้าสู่ระบบด้วย Google” ใต้แบบฟอร์ม (ตำแหน่งเดิม คั่นด้วย “หรือ”)
     ยืนยันกับ Google แล้วยังต้องใส่รหัสผ่านส่วนตัว + รหัสทางอีเมล เหมือนการเข้าสู่ระบบปกติ
   - หน้าสมัครสมาชิก (ขั้นที่ 1): “กรอกข้อมูลจากบัญชี Google” เติมอีเมลที่ยืนยันแล้วและชื่อให้
   - ใช้ได้ทั้งเว็บไซต์บน Google Apps Script และ thailawlibrary.vercel.app
     (หน้าต่างยืนยันตัวตนเปิดที่ thailawlibrary.vercel.app/auth ซึ่งเป็นโดเมนที่อนุญาตใน Firebase)
   ========================================================================== */
var FB27C = { url: 'https://thailawlibrary.vercel.app/auth', origin: 'https://thailawlibrary.vercel.app', mode: '', w: null };
(function () { var st = document.createElement('style'); st.textContent = '.fb27{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:11px 14px;border-radius:12px;border:1px solid var(--line,#e5e7eb);background:#fff;color:#111;font-weight:600;cursor:pointer}.fb27 svg{width:20px;height:20px}.fb27-note{text-align:center;margin:6px 0 0}.fb27-reg{margin:0 0 14px}'; document.head.appendChild(st); })();
var FB27_G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
socialButtons = function (mode) {
  if (mode !== 'login') return '';
  return '<button type="button" class="fb27" data-fb27="login">' + FB27_G + '<span>เข้าสู่ระบบด้วย Google</span></button><p class="tiny muted fb27-note">สำหรับสมาชิกที่ใช้อีเมลเดียวกับบัญชี Google · ยังต้องยืนยันรหัสผ่านส่วนตัวและรหัสทางอีเมล</p>';
};
function fb27Open(mode) {
  FB27C.mode = mode;
  var w = 480, h = 640, l = Math.max(0, (screen.width - w) / 2), t = Math.max(0, (screen.height - h) / 2);
  FB27C.w = window.open(FB27C.url + '?o=' + encodeURIComponent(location.origin), 'tll_google', 'popup,width=' + w + ',height=' + h + ',left=' + l + ',top=' + t);
  if (!FB27C.w) alertBox('เบราว์เซอร์บล็อกหน้าต่าง', 'กรุณาอนุญาตป๊อปอัปสำหรับเว็บไซต์นี้ แล้วกด “เข้าสู่ระบบด้วย Google” อีกครั้ง');
}
on(document, 'click', '[data-fb27]', function (e, b) { e.preventDefault(); tap(); fb27Open(b.getAttribute('data-fb27')); });
window.addEventListener('message', function (e) {
  if (e.origin !== FB27C.origin || !e.data || e.data.type !== 'tll-firebase') return;
  if (e.data.signedOut) return;
  if (e.data.error) { if (!/closed-by-user|cancelled/.test(e.data.error)) fb28Fail({ code: e.data.error }); return; }
  var mode = FB27C.mode || 'login';
  withLoading('กำลังยืนยันตัวตนกับ Google', api('firebaseLogin', { idToken: e.data.idToken }, { noRetry: true })).then(function (soc) {
    if (mode === 'register' && soc.notRegistered) {
      REG.email = soc.email || REG.email; REG.emailFromGoogle = true;
      if (soc.name && !REG.firstName) { var nm = String(soc.name).split(' '); REG.firstName = nm[0]; REG.lastName = nm.slice(1).join(' '); }
      REG.step = 1; renderRegister(); toast('ดึงข้อมูลจากบัญชี Google แล้ว', 'กรุณากรอกข้อมูลส่วนที่เหลือให้ครบ', 'ok');
      return;
    }
    if (soc && soc.ok) store.set('g27', { name: soc.name || e.data.name || '', photo: soc.photo || e.data.photo || '', email: soc.email || e.data.email || '', u: soc.username || '' });
    handleSocialBoot(soc);
  }).catch(function (er) {
    // บัญชี Google ที่ยังไม่ได้สมัครสมาชิก: ระบบตอบ ok:false + notRegistered → ไม่ใช่ข้อผิดพลาด ให้ไปขั้นตอนสมัครสมาชิก
    if (er && er.notRegistered) {
      if (mode === 'register') { fb28Prefill(er); REG.step = 1; renderRegister(); toast('ดึงข้อมูลจากบัญชี Google แล้ว', 'กรุณากรอกข้อมูลส่วนที่เหลือให้ครบ', 'ok'); }
      else handleSocialBoot(er);
      return;
    }
    fb28Fail(er);
  });
});
/* บัญชี Google ที่ใช้เข้าสู่ระบบ: รูปโปรไฟล์ ชื่อ และปุ่มออกจากระบบ (ในเมนูสามขีด) · จำไว้หลังรีเฟรช */
function fb27Info() { var g = store.get('g27'); if (!g || !S.member) return null; if (g.u && S.member.username && g.u !== S.member.username) return null; return g; }
function fb27SignOut() { try { window.open(FB27C.url + '?signout=1&o=' + encodeURIComponent(location.origin), 'tll_google', 'popup,width=420,height=360'); } catch (e) {} }
(function () {
  var st = document.createElement('style'); st.textContent = '.fb27-me{display:flex;align-items:center;gap:12px;padding:12px;margin:0 0 10px;border:1px solid var(--line,#e5e7eb);border-radius:14px}.fb27-me img{width:44px;height:44px;border-radius:50%;object-fit:cover;flex:none}.fb27-me .grow{min-width:0}.fb27-me b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'; document.head.appendChild(st);
  var baseMenu = openMainMenu;
  openMainMenu = function () {
    var r = baseMenu.apply(this, arguments), g = fb27Info(), body = document.querySelector('.drawer .drawer-body');
    if (g && body && !body.querySelector('.fb27-me')) {
      body.insertAdjacentHTML('afterbegin', '<div class="fb27-me"><img alt="" referrerpolicy="no-referrer" src="' + esc(/^https:\/\//.test(g.photo) ? g.photo : LOGO) + '"><div class="grow"><b>' + esc(g.name || 'บัญชี Google') + '</b><div class="tiny muted ellipsis">บัญชี Google' + (g.email ? ' · ' + esc(g.email) : '') + '</div></div><button class="btn sm" data-fb27out>' + ic('logout') + ' ออกจากระบบ</button></div>');
      body.querySelector('[data-fb27out]').onclick = function () { fb28LogoutAsk().then(function (ok) { if (!ok) return; fb27SignOut(); store.set('g27', null); doLogout(true); }); };
    }
    return r;
  };
  var baseClear = clearSession;
  clearSession = function () { try { store.set('g27', null); } catch (e) {} return baseClear.apply(this, arguments); };
})();
(function () {
  var base = renderRegister;
  renderRegister = function () {
    var r = base.apply(this, arguments);
    try {
      var head = document.querySelector('.auth-card .auth-head');
      if (head && (REG.step || 1) === 1 && !document.querySelector('.fb27-reg')) head.insertAdjacentHTML('afterend', '<div class="fb27-reg"><button type="button" class="fb27" data-fb27="register">' + FB27_G + '<span>กรอกข้อมูลจากบัญชี Google</span></button><p class="tiny muted fb27-note">ระบบใช้เฉพาะอีเมลที่ Google ยืนยันแล้วและชื่อ — ข้อมูลอื่นกรอกตามแบบฟอร์ม</p></div>');
    } catch (e) {}
    return r;
  };
})();
</script>
