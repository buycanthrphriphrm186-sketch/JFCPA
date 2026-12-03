/* =========================================================================
 *  v27 — เข้าสู่ระบบด้วย Google ผ่าน Firebase Authentication (โปรเจกต์ thailawlibrary-df560)
 *  - หน้าเว็บส่ง Firebase ID token มา → เซิร์ฟเวอร์ตรวจกับ Google (identitytoolkit accounts:lookup)
 *    ต้องเป็นผู้ให้บริการ google.com และอีเมลได้รับการยืนยันแล้วเท่านั้น
 *  - พบสมาชิก (อีเมลตรงกัน หรือบัญชี Google ที่ผูกไว้) → ออกตั๋วเข้าสู่ระบบแบบเดิม แล้วยืนยัน
 *    รหัสผ่านส่วนตัว + รหัสทางอีเมล (ความปลอดภัยเท่ากับการเข้าสู่ระบบปกติ)
 *  - ไม่พบสมาชิก → แจ้งให้สมัครสมาชิก โดยกรอกอีเมล/ชื่อจาก Google ไว้ให้
 *  apiKey ของ Firebase เป็นค่าสาธารณะของหน้าเว็บ (ไม่ใช่คีย์ลับ)
 * ========================================================================= */
var FB27 = { apiKey: 'AIzaSyCuWj5Smmy2cS7m7awcyOqSdx9Be4xRgbU', project: 'thailawlibrary-df560' };
function apiFirebaseLogin27_(p) {
  var tok = String(p.idToken || '');
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(tok) || tok.length > 4096) return fail_('INVALID', 'ข้อมูลยืนยันตัวตนจาก Google ไม่ถูกต้อง');
  var cl = {}; try { cl = decodeJwtPayload_(tok) || {}; } catch (e) {}
  if (cl.aud !== FB27.project || cl.iss !== 'https://securetoken.google.com/' + FB27.project) return fail_('INVALID', 'ข้อมูลยืนยันตัวตนไม่ได้มาจากระบบของเว็บไซต์');
  var res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FB27.apiKey, { method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: tok }), muteHttpExceptions: true });
  var j = json_(res.getContentText(), {}), u = (j.users || [])[0];
  if (res.getResponseCode() >= 300 || !u) return fail_('INVALID', 'การยืนยันตัวตนกับ Google หมดอายุหรือไม่ถูกต้อง กรุณาลองใหม่');
  var g = (u.providerUserInfo || []).filter(function (x) { return x.providerId === 'google.com'; })[0];
  var email = String(u.email || (g && g.email) || '').toLowerCase().trim();
  if (!g || !email) return fail_('INVALID', 'กรุณาเข้าสู่ระบบด้วยบัญชี Google');
  if (u.emailVerified !== true) return fail_('INVALID', 'บัญชี Google นี้ยังไม่ได้ยืนยันอีเมล');
  var sub = String(g.rawId || u.localId), name = String(u.displayName || g.displayName || '').slice(0, 120), photo = /^https:\/\//.test(String(u.photoUrl || g.photoUrl || '')) ? String(u.photoUrl || g.photoUrl).slice(0, 500) : '';
  var found = null;
  rows_('Members').some(function (m) {
    var s = json_(m.socialJson, {});
    if ((s.google && s.google.sub === sub) || String(m.email || '').toLowerCase().trim() === email) { found = m; return true; }
    return false;
  });
  if (!found) return { ok: false, notRegistered: true, provider: 'Google', email: email, name: name };
  if (found.accountStatus === 'ระงับ') return fail_('ACCOUNT_SUSPENDED', 'บัญชีของท่านถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ');
  var soc = json_(found.socialJson, {});
  if (!soc.google || soc.google.sub !== sub || soc.google.photo !== photo) { soc.google = { sub: sub, email: email, name: name, photo: photo, via: 'firebase', linkedAt: new Date().toISOString() }; updateRow_('Members', found._row, { socialJson: JSON.stringify(soc) }); }
  var ticket = randomToken_(40);
  CacheService.getScriptCache().put('ticket_' + ticket, JSON.stringify({ provider: 'Google', sub: sub, name: name, memberId: found.memberId, email: email }), 900);
  return { ok: true, provider: 'Google', ticket: ticket, linked: true, username: found.username, name: name, photo: photo, email: email };
}
ROUTES.firebaseLogin = { fn: apiFirebaseLogin27_, limit: 20, flag: 'FLAG_SOCIAL_LOGIN' };
