/* =========================================================================
 *  v29 — การแจ้งเตือนทางอีเมล (ตามคำสั่งหน้า 12)
 *  - ส่งเฉพาะ: รหัสผ่าน/รหัสยืนยันตามที่ผู้ใช้ขอ (sendOtpMail_ เดิม ไม่เปลี่ยน) · แจ้งการปรับปรุงข้อมูลกฎหมายพร้อมรายละเอียด
 *    · แจ้งการปรับปรุงเว็บไซต์ (รายการที่ปรับปรุงและรายละเอียด จาก changelog.json ของเว็บไซต์)
 *  - ไม่ส่งแจ้งเตือนกฎหมายญี่ปุ่น (e-Gov) / การสร้างดัชนีใหม่ (ระบบไม่มีหมวดกฎหมายญี่ปุ่นแล้ว)
 *  - การแจ้งเตือนประเภทอื่นของ notifyAdmin_ บันทึกในบันทึกระบบแทนการส่งอีเมล
 * ========================================================================= */
var V29M = { site: 'https://thailawlibrary.vercel.app', drop: /ญี่ปุ่น|e-Gov|build-jp|ดัชนีญี่ปุ่น/i, allow: /ปรับปรุง|นำเข้า|อัปเดต/ };
function v29MailBody_(title, lines) {
  return title + '\n\nรายละเอียด:\n' + lines.map(function (l, i) { return (i + 1) + ') ' + l; }).join('\n') +
    '\n\nวันเวลา: ' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'd/M/yyyy HH:mm') + ' น. (เวลาประเทศไทย)\nเว็บไซต์: ' + V29M.site + '\n\nอีเมลฉบับนี้ส่งโดยระบบอัตโนมัติของเว็บไซต์คลังกฎหมาย (THAI LAW LIBRARY)';
}
notifyAdmin_ = function (title, lines) {
  lines = (lines || []).map(String).filter(function (l) { return l && !V29M.drop.test(l); });
  if (!lines.length) return;
  if (!V29M.allow.test(String(title))) { try { audit_('', 'notify.suppressed', String(title) + ': ' + lines.join(' | ').slice(0, 400)); } catch (e) {} return; }
  if (MailApp.getRemainingDailyQuota() < 1) return;
  try { mailSend14_({ to: adminEmail_(), name: 'คลังกฎหมาย THAI LAW LIBRARY', subject: 'คลังกฎหมาย: ' + title, body: v29MailBody_(title, lines) }); } catch (e) { logError_('notify.mail', e, ''); }
};
/** แจ้งการปรับปรุงเว็บไซต์ครั้งละหนึ่งรุ่น (อ่าน changelog.json ที่เผยแพร่พร้อมโค้ด) */
function v29SiteUpdateMail_() {
  var P = PropertiesService.getScriptProperties(), base = (typeof TLL_SRC !== 'undefined' && TLL_SRC) || 'https://raw.githubusercontent.com/buycanthrphriphrm186-sketch/JFCPA/claude/legal-ai-website-system-4h1org/thai-law-library/';
  var r = UrlFetchApp.fetch(base + 'changelog.json?t=' + Math.floor(Date.now() / 600000), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return;
  var j = json_(r.getContentText('UTF-8'), null);
  if (!j || !j.ver || !Array.isArray(j.items) || !j.items.length) return;
  if (P.getProperty('V29_SITE_VER') === String(j.ver)) return;
  P.setProperty('V29_SITE_VER', String(j.ver));
  notifyAdmin_('มีการปรับปรุงเว็บไซต์ (รุ่น ' + j.ver + ')', j.items.map(function (x) { return typeof x === 'string' ? x : (x.t + (x.d ? ' — ' + x.d : '')); }));
}
hourlyV6 = (function (base) { return function () { var r = base.apply(this, arguments); try { v29SiteUpdateMail_(); } catch (e) { logError_('v29.siteMail', e, ''); } return r; }; })(hourlyV6);
