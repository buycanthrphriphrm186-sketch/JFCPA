/**
 * คลังกฎหมาย (THAI LAW LIBRARY) — ไฟล์โหลดระบบ (รุ่น 25)
 * ------------------------------------------------------------------
 * วิธีติดตั้ง: ในโปรเจกต์ Apps Script ต้องมีไฟล์สคริปต์ (.gs) เพียงไฟล์เดียว คือ Code.gs ที่มีเนื้อหาเท่ากับไฟล์นี้
 *   - ลบเนื้อหาเดิมทั้งหมดใน Code.gs แล้ววางไฟล์นี้แทน
 *   - ถ้ามีไฟล์ .gs อื่น (เช่น Code เดิม, Loader, โค้ดเวอร์ชันเก่า) ให้ลบออก ไฟล์เก่าที่ค้างอยู่จะทับโค้ดใหม่ ทำให้เว็บไซต์เป็นเวอร์ชันเก่า
 *   - ไฟล์ Index.html เก็บไว้ได้ (ใช้เป็นสำรองเท่านั้น)
 * ระบบจะดึงโค้ดเวอร์ชันล่าสุด (Code.gs และ Index.html) จาก GitHub ของเว็บไซต์โดยอัตโนมัติ
 * - ตรวจว่ามีโค้ดใหม่ทุก 15 วินาที (อ่านไฟล์ build.json ขนาดเล็ก) ถ้ามี จะโหลดโค้ดใหม่ทันที
 * - ตรวจไวยากรณ์ก่อนใช้ทุกครั้ง ถ้าโค้ดใหม่มีปัญหา จะใช้ฉบับล่าสุดที่ใช้งานได้ (สำรองไว้ใน Google Drive) แทน → เว็บไซต์ไม่ล่ม
 * - ตรวจสถานะได้ที่ <URL ของเว็บแอป>?api=version (บอกเวอร์ชันและแหล่งที่โหลดโค้ด)
 * ห้ามมีไฟล์ MailRelay.gs อยู่ในโปรเจกต์นี้ (ไฟล์นั้นเป็นของโปรเจกต์ตัวส่งอีเมลแยกต่างหาก)
 */
var TLL_SRC = 'https://raw.githubusercontent.com/buycanthrphriphrm186-sketch/JFCPA/claude/legal-ai-website-system-4h1org/thai-law-library/';
var TLL_SRC_CDN = 'https://cdn.jsdelivr.net/gh/buycanthrphriphrm186-sketch/JFCPA@claude/legal-ai-website-system-4h1org/thai-law-library/';
var TLL_TTL = 21600;      // เนื้อหาโค้ดในแคช (ถูกแทนทันทีเมื่อ build.json เปลี่ยน)
var TLL_STAMP_TTL = 15;   // วินาที: ความถี่ในการตรวจว่ามีโค้ดใหม่
var TLL_CHUNK = 25000;
var TLL_INFO = { loader: 25, build: '', src: { 'Code.gs': '', 'Index.html': '' }, err: '' };

function tllProp_(k, v) { try { var P = PropertiesService.getScriptProperties(); if (v === undefined) return P.getProperty(k); P.setProperty(k, String(v).slice(0, 8000)); } catch (e) {} return null; }

/** เลข build ล่าสุดบน GitHub (แคช 15 วินาที) */
function tllStamp_() {
  var c = CacheService.getScriptCache(), hit = c.get('tll4_stamp');
  if (hit) return hit;
  var s = '';
  try {
    var r = UrlFetchApp.fetch(TLL_SRC + 'build.json?t=' + Math.floor(Date.now() / 15000), { muteHttpExceptions: true, followRedirects: true });
    if (r.getResponseCode() === 200) s = String(JSON.parse(r.getContentText('UTF-8')).build || '');
  } catch (e) { s = ''; }
  if (!s) s = tllProp_('TLL_LAST_BUILD') || 'unknown';
  try { c.put('tll4_stamp', s, TLL_STAMP_TTL); } catch (e) {}
  return s;
}

function tllDownload_(name, stamp) {
  var urls = [TLL_SRC + name + '?b=' + encodeURIComponent(stamp) + '&t=' + Math.floor(Date.now() / 15000), TLL_SRC_CDN + name], errs = [];
  for (var i = 0; i < urls.length; i++) {
    try {
      var r = UrlFetchApp.fetch(urls[i], { muteHttpExceptions: true, followRedirects: true });
      if (r.getResponseCode() !== 200) { errs.push((i ? 'cdn ' : 'github ') + r.getResponseCode()); continue; }
      var txt = r.getContentText('UTF-8'), bad = tllCheck_(name, txt);
      if (bad) { errs.push((i ? 'cdn ' : 'github ') + bad); continue; }
      return { txt: txt, src: i ? 'cdn' : 'github' };
    } catch (e) { errs.push((i ? 'cdn ' : 'github ') + String(e && e.message || e).slice(0, 200)); }
  }
  return { txt: null, err: errs.join(' | ') };
}

function tllFetch_(name) {
  var c = CacheService.getScriptCache(), k = 'tll4_' + name.replace(/\W/g, '_'), stamp = tllStamp_();
  try {
    var meta = c.get(k + '_m');
    if (meta) {
      var m = JSON.parse(meta);
      if (m.b === stamp || stamp === 'unknown') {
        var keys = []; for (var i = 0; i < m.n; i++) keys.push(k + '_' + i);
        var got = c.getAll(keys);
        if (Object.keys(got).length === m.n) { TLL_INFO.src[name] = 'cache:' + m.s; if (name === 'Code.gs') TLL_INFO.build = m.b; return keys.map(function (x) { return got[x]; }).join(''); }
      }
    }
  } catch (e) {}
  var d = tllDownload_(name, stamp), txt = d.txt, src = d.src;
  var backupName = 'TLL-source-' + name + '.txt';
  try {
    if (txt) {
      var it = DriveApp.getFilesByName(backupName);
      if (it.hasNext()) { var f = it.next(); if (f.getSize() !== Utilities.newBlob(txt).getBytes().length) f.setContent(txt); }
      else DriveApp.createFile(backupName, txt, 'text/plain');
      tllProp_('TLL_LAST_BUILD', stamp);
    } else {
      TLL_INFO.err = name + ': ' + d.err; tllProp_('TLL_LAST_ERR', new Date().toISOString() + ' ' + TLL_INFO.err);
      var it2 = DriveApp.getFilesByName(backupName);
      if (it2.hasNext()) { txt = it2.next().getBlob().getDataAsString('UTF-8'); if (tllCheck_(name, txt)) txt = null; else src = 'drive-backup'; }
    }
  } catch (e) { if (!TLL_INFO.err) TLL_INFO.err = 'drive: ' + String(e && e.message || e).slice(0, 200); }
  if (!txt) return null;
  TLL_INFO.src[name] = src; if (name === 'Code.gs') TLL_INFO.build = src === 'drive-backup' ? 'backup' : stamp;
  try {
    var put = {}, parts = Math.ceil(txt.length / TLL_CHUNK);
    for (var j = 0; j < parts; j++) put[k + '_' + j] = txt.slice(j * TLL_CHUNK, (j + 1) * TLL_CHUNK);
    var ks = Object.keys(put);
    for (var p = 0; p < ks.length; p += 30) { var part = {}; ks.slice(p, p + 30).forEach(function (x) { part[x] = put[x]; }); c.putAll(part, TLL_TTL); }
    // ฉบับสำรองจาก Drive ใช้ชั่วคราว 60 วินาทีแล้วลองโหลดจาก GitHub ใหม่
    c.put(k + '_m', JSON.stringify({ n: parts, b: src === 'drive-backup' ? 'backup' : stamp, s: src }), src === 'drive-backup' ? 60 : TLL_TTL);
  } catch (e) {}
  return txt;
}

/** คืนข้อความข้อผิดพลาด หรือ '' ถ้าไฟล์ใช้ได้ */
function tllCheck_(name, txt) {
  if (!txt) return 'empty';
  if (name === 'Code.gs') {
    if (txt.indexOf('function renderIndex_') < 0) return 'missing renderIndex_';
    try { new Function(txt); return ''; } catch (e) { return 'syntax: ' + String(e && e.message || e).slice(0, 200); }
  }
  // หน้าเว็บต้องมีแท็กแม่แบบ <? ของ Apps Script เพียงจุดเดียว (ค่าเริ่มต้นของหน้าเว็บ) ถ้ามีมากกว่านี้ HtmlService จะแสดง SyntaxError
  if (!(txt.indexOf('window.__BOOT__') > -1 && txt.indexOf('</html>') > -1)) return 'incomplete html';
  return txt.split('<' + '?').length === 2 ? '' : 'extra template tags';
}
function tllValid_(name, txt) { return !tllCheck_(name, txt); }

/** ล้างแคชให้ดึงโค้ดล่าสุดทันที (เลือกฟังก์ชันนี้แล้วกด เรียกใช้) */
function tllRefresh() {
  var c = CacheService.getScriptCache();
  ['Code.gs', 'Index.html'].forEach(function (name) { var b = name.replace(/\W/g, '_'); ['tllsrc2_', 'tllsrc3_'].forEach(function (p) { c.remove(p + b + '_n'); }); c.remove('tll4_' + b + '_m'); });
  c.remove('tll4_stamp');
  var a = tllFetch_('Code.gs'), b2 = tllFetch_('Index.html');
  Logger.log('build ' + TLL_INFO.build + ' · Code.gs ' + (a ? '✓ ' + TLL_INFO.src['Code.gs'] : '✗') + ' · Index.html ' + (b2 ? '✓ ' + TLL_INFO.src['Index.html'] : '✗') + (TLL_INFO.err ? ' · ปัญหา: ' + TLL_INFO.err : ''));
}

(function () {
  var src = tllFetch_('Code.gs');
  if (!src) throw new Error('ยังโหลดโค้ดของเว็บไซต์ไม่สำเร็จ กรุณาลองใหม่อีกครั้งในอีกสักครู่');
  (0, eval)(src);
})();
