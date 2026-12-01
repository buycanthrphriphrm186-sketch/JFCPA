/* =========================================================================
 *  v24 (แสดงผลเป็นเวอร์ชัน 1.0.0)
 *  แบบพิมพ์ศาล / แบบพิมพ์เอกสารราชการ — ดึงไฟล์ต้นฉบับจริงให้หน้าเว็บ (ไม่สร้างไฟล์ขึ้นเอง)
 *  - ไฟล์ PDF แบบพิมพ์ศาล: ไฟล์ ZIP ทางการของสำนักงานศาลยุติธรรม (coj.go.th) เก็บสำรองใน Google Drive แล้วแตกเฉพาะไฟล์ที่ขอ
 *  - ไฟล์อื่น: ดึงจากโดเมนที่อนุญาตเท่านั้น (หน่วยงานต้นทางในรายการ db/forms/forms.json)
 * ========================================================================= */
var FORMS24 = {
  cojZip: 'https://www.coj.go.th/th/file/get/file/2025031869e835c9f3bde39914f5054398719674091227.zip',
  hosts: /^https:\/\/(secretary\.mots\.go\.th|e-cms\.rmutl\.ac\.th|www\.sea12\.go\.th|drive\.google\.com|docs\.google\.com|www\.coj\.go\.th)\//,
  maxBytes: 15 * 1024 * 1024
};
function forms24CojBlobs_() {
  var name = 'TLL-coj-forms-pdf.zip', blob = null;
  try { var it = DriveApp.getFilesByName(name); if (it.hasNext()) blob = it.next().getBlob(); } catch (e) {}
  if (!blob) {
    var r = UrlFetchApp.fetch(FORMS24.cojZip, { muteHttpExceptions: true, followRedirects: true });
    if (r.getResponseCode() !== 200) throw new Error('COJ ' + r.getResponseCode());
    blob = r.getBlob().setName(name);
    try { DriveApp.createFile(blob); } catch (e) {}
  }
  blob.setContentType('application/zip');
  return Utilities.unzip(blob);
}
/* จับคู่เลขแบบพิมพ์ (เช่น "แบบ 15 ทวิ", "แบบ ข.1", "แบบ ค.ป.3") กับชื่อไฟล์ใน ZIP */
function forms24Key_(s) {
  s = String(s || '').replace(/\.pdf$/i, '').replace(/^.*\//, '');
  var thd = '๐๑๒๓๔๕๖๗๘๙'; s = s.replace(/[๐-๙]/g, function (c) { return String(thd.indexOf(c)); });
  var pre = /ค\.?\s*ป\.?/.test(s) ? 'คป' : /(^|[^ก-ฮ])ข\.?\s*\d/.test(s) ? 'ข' : '';
  var m = s.match(/(\d{1,3})/), n = m ? String(Number(m[1])) : '';
  var suf = /ทวิ/.test(s) ? 'ทวิ' : /ตรี/.test(s) ? 'ตรี' : /\d\s*ก\.?(\s|$)/.test(s) ? 'ก' : /\d\s*พ\.?(\s|$)/.test(s) ? 'พ' : '';
  return pre + n + suf;
}
function apiFormFile24_(p) {
  var c = CacheService.getScriptCache();
  if (p.coj) {
    var want = forms24Key_(String(p.coj)), key = 'f24coj_' + Utilities.base64EncodeWebSafe(want).slice(0, 60), hit = cacheGetBig_(key);
    if (hit) return hit;
    var files; try { files = forms24CojBlobs_(); } catch (e) { return fail_('UPSTREAM', 'ยังดึงไฟล์ PDF จากสำนักงานศาลยุติธรรมไม่สำเร็จ กรุณาลองอีกครั้ง'); }
    var f = files.filter(function (b) { return /\.pdf$/i.test(b.getName()) && forms24Key_(b.getName()) === want; })[0];
    if (!f) return { notFound: true, msg: 'ไฟล์ PDF ทางการของสำนักงานศาลยุติธรรมไม่มีแบบนี้' };
    var out = { name: f.getName().replace(/^.*\//, ''), mime: 'application/pdf', b64: Utilities.base64Encode(f.getBytes()), src: 'สำนักงานศาลยุติธรรม (coj.go.th)' };
    try { cachePutBig_(key, out, 21600); } catch (e) {}
    return out;
  }
  var url = String(p.url || '');
  if (p.drive) url = 'https://drive.google.com/uc?export=download&id=' + String(p.drive).replace(/[^\w-]/g, '');
  if (p.gdoc) url = 'https://docs.google.com/document/d/' + String(p.gdoc).replace(/[^\w-]/g, '') + '/export?format=' + (p.fmt === 'pdf' ? 'pdf' : 'docx');
  if (!FORMS24.hosts.test(url)) return fail_('FORBIDDEN', 'ไม่อนุญาตให้ดึงไฟล์จากแหล่งนี้');
  var k2 = 'f24u_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, url)), hit2 = cacheGetBig_(k2);
  if (hit2) return hit2;
  var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
  if (r.getResponseCode() !== 200) return fail_('UPSTREAM', 'หน่วยงานต้นทางไม่ตอบสนอง (' + r.getResponseCode() + ') กรุณาลองอีกครั้ง หรือเปิดจากเว็บไซต์ต้นทาง');
  var b = r.getBlob(), bytes = b.getBytes();
  if (bytes.length > FORMS24.maxBytes) return fail_('TOO_BIG', 'ไฟล์ใหญ่เกินกว่าจะเปิดในเว็บไซต์ กรุณาเปิดจากเว็บไซต์ต้นทาง');
  var mime = String(b.getContentType() || ''), head = bytes.slice(0, 4).map(function (x) { return (x + 256) % 256; });
  if (head[0] === 0x25 && head[1] === 0x50) mime = 'application/pdf';
  else if (head[0] === 0x50 && head[1] === 0x4B) mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  else if (head[0] === 0xD0 && head[1] === 0xCF) mime = 'application/msword';
  else if (/text\/html/.test(mime)) return fail_('UPSTREAM', 'หน่วยงานต้นทางไม่ได้ส่งไฟล์ (อาจต้องเปิดจากเว็บไซต์ต้นทาง)');
  var o = { name: url.split('?')[0].split('/').pop(), mime: mime, b64: Utilities.base64Encode(bytes), src: url };
  try { cachePutBig_(k2, o, 21600); } catch (e) {}
  return o;
};
ROUTES.formFile = { fn: apiFormFile24_, auth: true, limit: 300 };
