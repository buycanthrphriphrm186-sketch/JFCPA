/* =========================================================================
 *  v23: ช่องทางระบบหลังบ้านผู้ดูแล (https://thailawlibrary-backoffice.vercel.app) — เพิ่มเท่านั้น
 *  - หน้าเว็บระบบหลังบ้านส่งคำขอ POST ขึ้นต้นด้วย "TLLADMIN:" มาที่ URL ของเว็บไซต์หลักนี้
 *  - โหลดโค้ดระบบหลังบ้าน (admin/Admin.gs) จาก GitHub เฉพาะเมื่อมีคำขอของระบบหลังบ้านเท่านั้น
 *    ตรวจไวยากรณ์ก่อนใช้ · แคช 10 นาที · สำรองใน Google Drive (ถ้า GitHub ล่ม ใช้ฉบับสำรอง)
 *  - โค้ดระบบหลังบ้านทำงานในขอบเขตแยก (ฟังก์ชัน/ตัวแปรไม่ชนกับเว็บไซต์หลัก)
 *    แคชและ Script Properties ของระบบหลังบ้านใช้ชื่อขึ้นต้น "adm:" / "ADM_" แยกจากเว็บไซต์หลัก
 *  - คำขออื่นทั้งหมดของเว็บไซต์หลักทำงานเหมือนเดิมทุกประการ
 * ========================================================================= */
var TLLADM_SRC = 'https://raw.githubusercontent.com/buycanthrphriphrm186-sketch/JFCPA/claude/legal-ai-website-system-4h1org/thai-law-library/admin/Admin.gs';
var TLLADM_TTL = 600, TLLADM_CHUNK = 25000;
var _tllAdm = null;

function tllAdmValid_(txt) {
  if (!txt || txt.indexOf('function api(') < 0 || txt.indexOf('var ACTIONS') < 0) return false;
  try { new Function(txt); return true; } catch (e) { return false; }
}

function tllAdmSource_(force) {
  var c = CacheService.getScriptCache(), k = 'tlladmsrc1';
  if (!force) {
    try {
      var n = Number(c.get(k + '_n') || 0);
      if (n > 0) {
        var keys = [];
        for (var i = 0; i < n; i++) keys.push(k + '_' + i);
        var got = c.getAll(keys);
        if (Object.keys(got).length === n) return keys.map(function (x) { return got[x]; }).join('');
      }
    } catch (e) {}
  }
  var txt = null;
  try {
    var r = UrlFetchApp.fetch(TLLADM_SRC + '?t=' + Math.floor(Date.now() / 60000), { muteHttpExceptions: true, followRedirects: true });
    if (r.getResponseCode() === 200) txt = r.getContentText('UTF-8');
  } catch (e) { txt = null; }
  if (txt && !tllAdmValid_(txt)) txt = null;
  var backupName = 'TLL-source-Admin.gs.txt';
  try {
    if (txt) {
      var it = DriveApp.getFilesByName(backupName);
      if (it.hasNext()) { var f = it.next(); if (f.getSize() !== Utilities.newBlob(txt).getBytes().length) f.setContent(txt); }
      else DriveApp.createFile(backupName, txt, 'text/plain');
    } else {
      var it2 = DriveApp.getFilesByName(backupName);
      if (it2.hasNext()) { txt = it2.next().getBlob().getDataAsString('UTF-8'); if (!tllAdmValid_(txt)) txt = null; }
    }
  } catch (e) {}
  if (!txt) return null;
  try {
    var put = {}, parts = Math.ceil(txt.length / TLLADM_CHUNK);
    for (var j = 0; j < parts; j++) put[k + '_' + j] = txt.slice(j * TLLADM_CHUNK, (j + 1) * TLLADM_CHUNK);
    put[k + '_n'] = String(parts);
    var ks = Object.keys(put);
    for (var p = 0; p < ks.length; p += 30) { var part = {}; ks.slice(p, p + 30).forEach(function (x) { part[x] = put[x]; }); c.putAll(part, TLLADM_TTL); }
  } catch (e) {}
  return txt;
}

/* แคช / Script Properties / ScriptApp เฉพาะของระบบหลังบ้าน (แยกชื่อจากเว็บไซต์หลัก) */
function tllAdmServices_() {
  var CP = 'adm:', PP = 'ADM_';
  var SHARED = { MAIL_RELAY_URL: 1, MAIL_RELAY_KEY: 1, ADMIN_FRAME_ORIGINS: 1 };
  var cacheObj = null, propsObj = null;
  function cache() {
    if (cacheObj) return cacheObj;
    var real = CacheService.getScriptCache();
    var pre = function (k) { return CP + k; };
    cacheObj = {
      get: function (k) { return real.get(pre(k)); },
      put: function (k, v, t) { return t === undefined ? real.put(pre(k), v) : real.put(pre(k), v, t); },
      remove: function (k) { return real.remove(pre(k)); },
      getAll: function (keys) { var g = real.getAll(keys.map(pre)), o = {}; keys.forEach(function (k) { if (g[pre(k)] !== undefined && g[pre(k)] !== null) o[k] = g[pre(k)]; }); return o; },
      putAll: function (m, t) { var o = {}; Object.keys(m).forEach(function (k) { o[pre(k)] = m[k]; }); return t === undefined ? real.putAll(o) : real.putAll(o, t); },
      removeAll: function (keys) { return real.removeAll(keys.map(pre)); }
    };
    return cacheObj;
  }
  function props() {
    if (propsObj) return propsObj;
    var real = PropertiesService.getScriptProperties();
    propsObj = {
      getProperty: function (k) { var v = real.getProperty(PP + k); if ((v === null || v === undefined) && SHARED[k]) v = real.getProperty(k); return v; },
      setProperty: function (k, v) { real.setProperty(PP + k, v); return propsObj; },
      deleteProperty: function (k) { real.deleteProperty(PP + k); return propsObj; },
      getKeys: function () { return real.getKeys().filter(function (k) { return k.indexOf(PP) === 0; }).map(function (k) { return k.slice(PP.length); }); },
      getProperties: function () { var all = real.getProperties(), o = {}; Object.keys(all).forEach(function (k) { if (k.indexOf(PP) === 0) o[k.slice(PP.length)] = all[k]; }); return o; }
    };
    return propsObj;
  }
  var noopTrig = { timeBased: function () { return noopTrig; }, everyMinutes: function () { return noopTrig; }, everyHours: function () { return noopTrig; }, everyDays: function () { return noopTrig; }, atHour: function () { return noopTrig; }, nearMinute: function () { return noopTrig; }, after: function () { return noopTrig; }, at: function () { return noopTrig; }, create: function () { return null; } };
  return {
    CacheService: { getScriptCache: cache, getUserCache: cache, getDocumentCache: cache },
    PropertiesService: { getScriptProperties: props, getUserProperties: props, getDocumentProperties: props },
    ScriptApp: {
      getService: function () { return ScriptApp.getService(); },
      getOAuthToken: function () { return ScriptApp.getOAuthToken(); },
      getProjectTriggers: function () { return []; },
      deleteTrigger: function () {},
      newTrigger: function () { return noopTrig; },
      AuthMode: ScriptApp.AuthMode
    }
  };
}

function tllAdmModule_() {
  if (_tllAdm) return _tllAdm;
  var src = tllAdmSource_(false);
  if (!src) return null;
  var s = tllAdmServices_();
  var make = new Function('CacheService', 'PropertiesService', 'ScriptApp',
    src + '\n;return { api: api, version: (typeof APP_VERSION === "string" ? APP_VERSION : ""),' +
    ' scan: (typeof scheduledScan === "function" ? scheduledScan : null), daily: (typeof scheduledDaily === "function" ? scheduledDaily : null) };');
  _tllAdm = make(s.CacheService, s.PropertiesService, s.ScriptApp);
  _tllAdm.cache = s.CacheService.getScriptCache();
  return _tllAdm;
}

/* งานตามเวลาของระบบหลังบ้าน (แทนทริกเกอร์): ทำแบบหน่วงเวลาระหว่างคำขอของผู้ดูแล */
function tllAdmHousekeep_(m) {
  try {
    var c = m.cache;
    if (m.scan && !c.get('HK_SCAN')) { c.put('HK_SCAN', '1', 60); m.scan(); }
    if (m.daily && !c.get('HK_DAILY')) { c.put('HK_DAILY', '1', 21600); m.daily(); }
  } catch (e) {}
}

function tllAdmPost_(body) {
  var out;
  try {
    var m = tllAdmModule_();
    if (!m) out = JSON.stringify({ ok: false, code: 'BUSY', message: 'ระบบกำลังโหลด กรุณาลองใหม่อีกครั้ง' });
    else {
      out = m.api(body);
      var act = ''; try { act = String(JSON.parse(body).action || ''); } catch (e) {}
      if (act === 'pulse' || act === 'ping') tllAdmHousekeep_(m);
    }
  } catch (e) {
    try { logError_('admin23', e, ''); } catch (x) {}
    out = JSON.stringify({ ok: false, code: 'BUSY', message: 'ระบบกำลังประมวลผล กรุณาลองใหม่อีกครั้ง' });
  }
  return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
}

var doPostV22_ = doPost;
doPost = function (e) {
  var pd = e && e.postData, txt = pd && pd.contents ? String(pd.contents) : '';
  if (txt.slice(0, 9) === 'TLLADMIN:' && txt.length < 52428800) return tllAdmPost_(txt.slice(9));
  return doPostV22_.apply(this, arguments);
};

var doGetV22_ = doGet;
doGet = function (e) {
  var p = (e && e.parameter) || {};
  if (p.tlladm === 'version') {
    var v = '';
    try { var m = tllAdmModule_(); v = m ? m.version : ''; } catch (x) {}
    return ContentService.createTextOutput(JSON.stringify({ ok: !!v, admin: v, site: CONFIG.VERSION })).setMimeType(ContentService.MimeType.JSON);
  }
  return doGetV22_.apply(this, arguments);
};

/** ล้างแคชให้โหลดโค้ดระบบหลังบ้านล่าสุดทันที (เลือกฟังก์ชันนี้แล้วกด เรียกใช้) */
function tllAdminRefresh() {
  var c = CacheService.getScriptCache(); c.remove('tlladmsrc1_n');
  Logger.log('ระบบหลังบ้าน: ' + (tllAdmSource_(true) ? 'โหลดสำเร็จ ✓' : 'โหลดไม่สำเร็จ ✗'));
}
