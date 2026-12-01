/**
 * THAI LAW LIBRARY — ระบบหลังบ้านผู้ดูแล (Admin Console)
 * โปรเจกต์ Apps Script แยกต่างหาก ใช้ฐานข้อมูลชีตเดิม "Law" (ไม่สร้างชีตใหม่)
 *
 * ข้อมูลของระบบผู้ดูแลเก็บไว้ในชีต Config ที่มีอยู่แล้ว (แถวที่ขึ้นต้นด้วย ADMIN_)
 * เซสชันผู้ดูแลเก็บใน Script Properties (ส่วนตัว ไม่แสดงในชีต)
 */

var SPREADSHEET_ID = '1Pddk_3GswY2_kuSzuNGIP6KVBeeBnGOHcGCqUvag-7E';
var APP_VERSION = '8.2.0';
var APP_NAME = 'ระบบหลังบ้านผู้ดูแล';

/* ค่าเริ่มต้นครั้งแรก (ใช้เฉพาะตอนสร้างบัญชี CEO ครั้งแรก ระบบเก็บเป็นค่าแฮชเท่านั้น) */
var SEED = { loginPassword: '', drink: '', snack: '', editPass1: '', editPass2: '' }; // ฉบับเผยแพร่: ไม่มีรหัสผ่าน (บัญชีอยู่ในชีต Config แล้ว)

var CEO_PROFILE = {
  id: 'ADM-CEO',
  title: 'นาย',
  firstName: 'บุญจันทร์',
  lastName: 'พรีพรม',
  gender: 'ชาย',
  nickname: '',
  position: 'CEO ผู้พัฒนาระบบเว็บไซต์'
};

var PERMS = ['content', 'members', 'chat', 'map', 'security', 'config', 'stats', 'admins'];
var PERM_LABEL = {
  content: 'จัดการเนื้อหากฎหมาย/อนุสัญญา/ประกาศ',
  members: 'จัดการสมาชิก/บล็อก/รายงาน',
  chat: 'แชทสนทนากับผู้ใช้งาน',
  map: 'แผนที่และปฏิทินการเข้าใช้งาน',
  security: 'ความปลอดภัยและบันทึกระบบ',
  config: 'ตั้งค่าเว็บไซต์',
  stats: 'สถิติการใช้งาน',
  admins: 'จัดการผู้ดูแลระดับที่ต่ำกว่าตนเอง'
};
/* ระดับผู้ดูแล: CEO > พิเศษ (ผู้ใกล้ชิด/ไว้ใจ) > ทั่วไป (พนักงาน) */
var ROLE_RANK = { ceo: 3, special: 2, general: 1, admin: 1 };
var ROLE_LABEL = { ceo: 'CEO', special: 'ผู้ดูแลพิเศษ', general: 'ผู้ดูแลทั่วไป', admin: 'ผู้ดูแลทั่วไป' };
var ROLE_DEFAULT_PERMS = {
  special: ['content', 'members', 'chat', 'map', 'security', 'stats'],
  general: ['content', 'chat']
};
function roleOf_(a) { return a.role === 'admin' ? 'general' : a.role; }
function rank_(a) { return ROLE_RANK[roleOf_(a)] || 1; }

/* ฐานข้อมูลของระบบหลังบ้าน (ชีต "ระบบหลังบ้าน LAW." แผ่น Sheet1) ใช้เก็บข้อความแชท */
var ADMIN_DB_ID = '12xG6NbCfk8rdjHT2nqbsFpfXuWtyBUBFSxQmEMzTW5Q';
var CHAT_SHEET = 'Sheet1';
var CHAT_HEADERS = ['รหัสข้อความ (messageId)', 'วันเวลา (time)', 'รหัสสมาชิก (memberId)', 'ชื่อผู้ใช้งาน (username)', 'ผู้ส่ง (sender)',
  'รหัสผู้ดูแล (adminId)', 'ชื่อผู้ดูแล (adminName)', 'ข้อความ (text)', 'ส่งถึงกล่องแจ้งเตือนผู้ใช้ (delivered)', 'อ้างอิงรายงาน (reportTime)',
  'ไฟล์แนบ (attach)', 'อ่านแล้วเมื่อ (readAt)'];

var SEC_CLOSED = ['รับทราบ', 'แก้ไขแล้ว', 'ปิด', 'closed', 'resolved', 'ack'];
var HASH_ROUNDS = 300;

/* ======================== Web app ======================== */

/** เว็บไซต์ที่อนุญาตให้เปิดระบบหลังบ้านไว้ข้างใน (Vercel) — เพิ่มได้ที่ Script Properties: ADMIN_FRAME_ORIGINS (คั่นด้วยจุลภาค) */
var ADMIN_FRAME_DEFAULT = ['https://thailawlibrary-backoffice.vercel.app'];
function frameOrigins_() {
  var extra = String(props_().getProperty('ADMIN_FRAME_ORIGINS') || '').split(',').map(function (x) { return x.trim().replace(/\/+$/, ''); })
    .filter(function (x) { return /^https:\/\/[a-z0-9.-]+$/i.test(x); });
  return ADMIN_FRAME_DEFAULT.concat(extra);
}

/** ช่องทางเรียก API จากหน้าเว็บระบบหลังบ้านบน Vercel (เปิดบน Vercel โดยตรง ไม่เด้งไปหน้า Google)
    ทุกคำสั่งยังผ่าน api() เดิม: ตรวจ token / สิทธิ์ / รหัสแก้ไข เหมือนเดิมทุกประการ */
function doPost(e) {
  var body = (e && e.postData && e.postData.contents) || '';
  if (body.slice(0, 9) === 'TLLADMIN:') body = body.slice(9);
  var out;
  if (!body || body.length > 52428800) out = JSON.stringify({ ok: false, code: 'BAD_REQUEST', message: 'คำขอไม่ถูกต้อง' });
  else out = api(body);
  return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var prm = (e && e.parameter) || {};
  if (prm.addon) return addonScript_();
  if (prm.tll === 'version') return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'THAI LAW LIBRARY admin', version: APP_VERSION, vercel: true })).setMimeType(ContentService.MimeType.JSON);
  if (prm.tll) return siteEndpoint_(prm);
  ensureSeed_();
  return HtmlService.createHtmlOutputFromFile('Index')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .setTitle('THAI LAW LIBRARY — ' + APP_NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setFaviconUrl('https://ssl.gstatic.com/docs/script/images/favicon.ico');
}

/* ======================== Utilities ======================== */

var _ss = null;
function ss_() { if (!_ss) _ss = SpreadsheetApp.openById(SPREADSHEET_ID); return _ss; }
function tz_() { return 'Asia/Bangkok'; }
function nowIso_() { return new Date().toISOString(); }
function props_() { return PropertiesService.getScriptProperties(); }
function cache_() { return CacheService.getScriptCache(); }

function err_(code, message) { var e = new Error(message); e.code = code; return e; }

function hex_(bytes) {
  var s = '';
  for (var i = 0; i < bytes.length; i++) { var b = (bytes[i] + 256) % 256; s += (b < 16 ? '0' : '') + b.toString(16); }
  return s;
}
function sha_(s) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)); }
function hashSecret_(secret, salt) {
  var h = sha_(salt + '|' + secret);
  for (var i = 0; i < HASH_ROUNDS; i++) h = sha_(h + '|' + salt);
  return h;
}
function randId_(n) {
  var s = '';
  while (s.length < (n || 32)) s += Utilities.getUuid().replace(/-/g, '');
  return s.substring(0, n || 32);
}
function safeEq_(a, b) {
  a = String(a || ''); b = String(b || '');
  if (a.length !== b.length) return false;
  var r = 0;
  for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
/** ปรับคำตอบให้เทียบได้: ตัดช่องว่าง/อักขระล่องหน ตัวพิมพ์เล็ก */
function normAnswer_(s) {
  s = String(s || '');
  if (s.normalize) s = s.normalize('NFC');
  return s.replace(/[\s​‌‍﻿]+/g, '').toLowerCase();
}
function str_(v, max) {
  if (v === null || v === undefined) return '';
  v = String(v);
  return max && v.length > max ? v.substring(0, max) : v;
}
function thaiDigits_(s) { return String(s || '').replace(/[๐-๙]/g, function (d) { return String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d)); }); }
function parseJson_(s, d) { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } }
function toTime_(v) {
  if (v instanceof Date) return v.getTime();
  if (!v) return 0;
  var t = Date.parse(String(v));
  return isNaN(t) ? 0 : t;
}
function isTrue_(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }

/* ======================== Sheet helpers ======================== */

function keyOf_(h) {
  h = String(h || '').trim();
  var m = h.match(/\(([A-Za-z][A-Za-z0-9_]*)\)\s*$/);
  return m ? m[1] : h;
}

function table_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) throw err_('SHEET', 'ไม่พบชีต "' + name + '" ในฐานข้อมูล');
  var lastCol = Math.max(sh.getLastColumn(), 1);
  var headers = sh.getRange(1, 1, 1, lastCol).getValues()[0];
  while (headers.length && String(headers[headers.length - 1]).trim() === '') headers.pop();
  var keys = headers.map(keyOf_);
  var idx = {};
  keys.forEach(function (k, i) { if (k && idx[k] === undefined) idx[k] = i; });
  return { name: name, sh: sh, headers: headers, keys: keys, idx: idx, ncol: headers.length, lastRow: sh.getLastRow() };
}

function cellOut_(v) {
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return '';
    var hms = Utilities.formatDate(v, tz_(), 'HH:mm:ss');
    if (hms === '00:00:00') return Utilities.formatDate(v, tz_(), 'yyyy-MM-dd');
    return v.toISOString();
  }
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  return v === null || v === undefined ? '' : v;
}

function rowObj_(t, vals, rowNum, skip) {
  var o = { _row: rowNum };
  for (var i = 0; i < t.ncol; i++) {
    var k = t.keys[i];
    if (!k || (skip && skip[k])) continue;
    o[k] = cellOut_(vals[i]);
  }
  return o;
}

/** อ่านทุกแถว (หรือเฉพาะท้าย tail แถว) */
function readRows_(name, opt) {
  opt = opt || {};
  var t = table_(name);
  if (t.lastRow < 2) return { t: t, rows: [] };
  var start = 2, n = t.lastRow - 1;
  if (opt.tail && n > opt.tail) { start = t.lastRow - opt.tail + 1; n = opt.tail; }
  var vals = t.sh.getRange(start, 1, n, t.ncol).getValues();
  var rows = [];
  for (var i = 0; i < vals.length; i++) {
    var r = vals[i], empty = true;
    for (var j = 0; j < r.length; j++) { if (r[j] !== '' && r[j] !== null) { empty = false; break; } }
    if (empty) continue;
    rows.push(rowObj_(t, r, start + i, opt.skip));
  }
  return { t: t, rows: rows };
}

function findRow_(t, key, value) {
  var col = t.idx[key];
  if (col === undefined || t.lastRow < 2 || value === '' || value === null || value === undefined) return 0;
  var r = t.sh.getRange(2, col + 1, t.lastRow - 1, 1)
    .createTextFinder(String(value)).matchEntireCell(true).matchCase(true).findNext();
  return r ? r.getRow() : 0;
}

function findRows_(t, key, value) {
  var col = t.idx[key];
  if (col === undefined || t.lastRow < 2) return [];
  return t.sh.getRange(2, col + 1, t.lastRow - 1, 1)
    .createTextFinder(String(value)).matchEntireCell(true).matchCase(true).findAll()
    .map(function (r) { return r.getRow(); });
}

function getRowObj_(t, row) {
  return rowObj_(t, t.sh.getRange(row, 1, 1, t.ncol).getValues()[0], row);
}

/** แปลงค่าให้ชนิดเดียวกับค่าเดิมในเซลล์ เพื่อไม่ให้ข้อมูลเพี้ยน (เช่น 0 นำหน้าเบอร์โทร) */
function coerce_(sample, val) {
  if (val === null || val === undefined) return { v: '', text: false };
  if (typeof val === 'boolean') return { v: val, text: false };
  if (typeof val === 'number') return { v: val, text: false };
  val = String(val);
  if (sample instanceof Date && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
    var p = val.split('-');
    return { v: new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])), text: false };
  }
  if (typeof sample === 'boolean' && /^(true|false)$/i.test(val)) return { v: /^true$/i.test(val), text: false };
  if (typeof sample === 'number' && /^-?\d+(\.\d+)?$/.test(val) && !/^-?0\d/.test(val)) return { v: Number(val), text: false };
  if (val === '') return { v: '', text: false };
  return { v: val, text: true };
}

/** เขียนเฉพาะคอลัมน์ที่เปลี่ยน */
function updateRow_(t, row, patch) {
  var cur = t.sh.getRange(row, 1, 1, t.ncol).getValues()[0];
  Object.keys(patch).forEach(function (k) {
    var c = t.idx[k];
    if (c === undefined) return;
    var cv = coerce_(cur[c], patch[k]);
    var rg = t.sh.getRange(row, c + 1);
    if (cv.text) rg.setNumberFormat('@');
    rg.setValue(cv.v);
  });
}

function appendRow_(t, obj) {
  var sh = t.sh;
  var row = Math.max(sh.getLastRow(), 1) + 1;
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 10);
  var sample = row > 2 ? sh.getRange(row - 1, 1, 1, t.ncol).getValues()[0] : [];
  var vals = [], fmts = [];
  var baseFmts = row > 2 ? sh.getRange(row - 1, 1, 1, t.ncol).getNumberFormats()[0] : [];
  for (var i = 0; i < t.ncol; i++) {
    var k = t.keys[i];
    var cv = coerce_(sample[i], obj[k] === undefined ? '' : obj[k]);
    vals.push(cv.v);
    fmts.push(cv.text ? '@' : (baseFmts[i] && baseFmts[i] !== '@' ? baseFmts[i] : 'General'));
  }
  var rg = sh.getRange(row, 1, 1, t.ncol);
  rg.setNumberFormats([fmts]);
  rg.setValues([vals]);
  t.lastRow = row;
  return row;
}

function deleteRowsDesc_(sh, rows) {
  rows = rows.slice().sort(function (a, b) { return b - a; });
  var i = 0;
  while (i < rows.length) {
    var end = rows[i], start = end, j = i + 1;
    while (j < rows.length && rows[j] === start - 1) { start = rows[j]; j++; }
    sh.deleteRows(start, end - start + 1);
    i = j;
  }
}

function bgLock_() { try { return LockService.getUserLock(); } catch (e) { return LockService.getScriptLock(); } }
/** เขียนค่าสั้น ๆ: ถือกุญแจไม่เกินเวลาที่จำเป็น แล้วแจ้งทุกหน้าให้อัปเดต */
function quickWrite_(fn) { var r = withLock_(fn); bumpVersion_('data'); try { cache_().remove('PUBSTATE'); } catch (e) {} return r; }
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(28000)) throw err_('BUSY', 'ระบบกำลังบันทึกข้อมูลจากผู้ดูแลท่านอื่น กรุณาลองอีกครั้ง');
  try { return fn(); } finally { lock.releaseLock(); }
}

/* ======================== Config (key/value) ======================== */

var _cfgMemo = null;
function configRead_() {
  if (_cfgMemo) return _cfgMemo;
  var r = readRows_('Config');
  var map = {};
  r.rows.forEach(function (o) {
    var k = String(o.key || '').trim();
    if (k) map[k] = { row: o._row, value: o.value === undefined ? '' : o.value, note: o.note || '' };
  });
  _cfgMemo = { t: r.t, map: map };
  return _cfgMemo;
}

function configGet_(key, dflt) {
  var c = configRead_();
  return c.map[key] ? String(c.map[key].value) : dflt;
}

function configSet_(key, value, note) {
  _cfgMemo = null;
  try { cache_().remove('PUBSTATE'); } catch (e) {}
  var c = configRead_();
  _cfgMemo = null;
  var t = c.t;
  if (c.map[key]) {
    var patch = { value: value };
    if (note !== undefined) patch.note = note;
    updateRow_(t, c.map[key].row, patch);
  } else {
    appendRow_(t, { key: key, value: value, note: note || '' });
  }
}

/* ======================== Admin accounts ======================== */

function accountsLoad_() {
  var cached = cache_().get('ADM_ACC');
  if (cached) return JSON.parse(cached);
  var raw = configGet_('ADMIN_ACCOUNTS', '');
  var list = parseJson_(raw, []);
  if (!Array.isArray(list)) list = [];
  for (var pi = 2; pi < 500; pi++) {
    var more = configGet_('ADMIN_ACCOUNTS_' + pi, null);
    if (more === null) break;
    var arr = parseJson_(more, []);
    if (Array.isArray(arr)) list = list.concat(arr);
  }
  try { cache_().put('ADM_ACC', JSON.stringify(list), 60); } catch (e) {}
  return list;
}

function accountsSave_(list) {
  // เซลล์ชีตเก็บได้ไม่เกิน 50,000 ตัวอักษร จึงแบ่งเก็บเป็นหลายแถว (ADMIN_ACCOUNTS, ADMIN_ACCOUNTS_2, ...) เพื่อเพิ่มผู้ดูแลได้ไม่จำกัด
  var parts = [], cur = [], len = 2;
  list.forEach(function (a) {
    var l = JSON.stringify(a).length + 1;
    if (cur.length && len + l > 45000) { parts.push(cur); cur = []; len = 2; }
    cur.push(a); len += l;
  });
  parts.push(cur);
  parts.forEach(function (pt, i) {
    configSet_(i ? 'ADMIN_ACCOUNTS_' + (i + 1) : 'ADMIN_ACCOUNTS', JSON.stringify(pt), i ? 'บัญชีผู้ดูแลระบบหลังบ้าน (ส่วนที่ ' + (i + 1) + ')' : 'บัญชีผู้ดูแลระบบหลังบ้าน (เก็บเป็นค่าแฮช ห้ามแก้ไขด้วยมือ)');
  });
  var c = configRead_();
  for (var k = parts.length + 1; c.map['ADMIN_ACCOUNTS_' + k]; k++) configSet_('ADMIN_ACCOUNTS_' + k, '[]');
  cache_().remove('ADM_ACC');
}

function adminSettings_() {
  var d = { editUnlockMinutes: 10, onlineMinutes: 5, autoLock: false, loginAttempts: 5, loginLockMinutes: 15, pollSeconds: 5 };
  var s = parseJson_(configGet_('ADMIN_SETTINGS', ''), {});
  Object.keys(s || {}).forEach(function (k) { if (d[k] !== undefined) d[k] = s[k]; });
  return d;
}

function publicAccount_(a, extra) {
  var o = {
    id: a.id, role: roleOf_(a), roleLabel: ROLE_LABEL[roleOf_(a)] || '', rank: rank_(a), title: a.title, firstName: a.firstName, lastName: a.lastName,
    nickname: a.nickname || '', gender: a.gender || '', position: a.position || '', phone: a.phone || '', email: a.email || '',
    line: a.line || '', note: a.note || '', perms: a.role === 'ceo' ? PERMS.slice() : (a.perms || []),
    status: a.status, createdAt: a.createdAt, createdBy: a.createdBy || '', updatedAt: a.updatedAt || '',
    lastLogin: a.lastLogin || '', loginCount: a.loginCount || 0,
    fullName: (a.title || '') + ' ' + a.firstName + ' ' + a.lastName
  };
  if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
  return o;
}

/** สร้างบัญชี CEO และรหัสแก้ไขเว็บไซต์ครั้งแรก */
function ensureSeed_() {
  if (cache_().get('ADM_SEEDED')) return;
  withLock_(function () {
    var c = configRead_();
    if (SEED.loginPassword && (!c.map['ADMIN_ACCOUNTS'] || !String(c.map['ADMIN_ACCOUNTS'].value).trim())) {
      var salt = randId_(24);
      var ceo = {
        id: CEO_PROFILE.id, role: 'ceo', title: CEO_PROFILE.title, firstName: CEO_PROFILE.firstName,
        lastName: CEO_PROFILE.lastName, gender: CEO_PROFILE.gender, nickname: '', position: CEO_PROFILE.position,
        phone: '', email: '', line: '', note: 'ผู้ควบคุมระบบสูงสุด', perms: PERMS.slice(), status: 'active',
        salt: salt,
        passHash: hashSecret_(SEED.loginPassword, salt),
        drinkHash: hashSecret_(normAnswer_(SEED.drink), salt),
        snackHash: hashSecret_(normAnswer_(SEED.snack), salt),
        createdAt: nowIso_(), createdBy: 'system', updatedAt: nowIso_(), lastLogin: '', loginCount: 0
      };
      // ดึงช่องทางติดต่อของ CEO จากชีต Members (ถ้ามี)
      try {
        var m = readRows_('Members', { skip: { avatar: 1 } }).rows.filter(function (r) {
          return String(r.firstName).trim() === CEO_PROFILE.firstName && String(r.lastName).trim() === CEO_PROFILE.lastName;
        })[0];
        if (m) { ceo.phone = str_(m.phone); ceo.email = str_(m.email); ceo.memberId = m.memberId; }
      } catch (e) {}
      accountsSave_([ceo]);
    }
    if (SEED.editPass1 && (!c.map['ADMIN_EDIT_LOCK'] || !String(c.map['ADMIN_EDIT_LOCK'].value).trim())) {
      var s2 = randId_(24);
      configSet_('ADMIN_EDIT_LOCK', JSON.stringify({
        salt: s2, h1: hashSecret_(SEED.editPass1, s2), h2: hashSecret_(normAnswer_(SEED.editPass2), s2),
        updatedAt: nowIso_(), updatedBy: 'system'
      }), 'รหัสผ่าน 2 ชั้นสำหรับการแก้ไขเว็บไซต์ (แฮช) — ขอรับรหัสจาก CEO');
    }
    if (!c.map['ADMIN_SETTINGS']) {
      configSet_('ADMIN_SETTINGS', JSON.stringify(adminSettings_()), 'ตั้งค่าเฉพาะระบบหลังบ้านผู้ดูแล (ไม่มีผลกับหน้าเว็บไซต์)');
    }
  });
  cache_().put('ADM_SEEDED', '1', 600);
}

/* ======================== Sessions ======================== */

function sessAll_() { return parseJson_(props_().getProperty('ADMSESS'), {}) || {}; }
function sessSave_(m) { props_().setProperty('ADMSESS', JSON.stringify(m)); cache_().remove('ADMSESS'); }
function sessAllCached_() {
  var c = cache_().get('ADMSESS');
  if (c) return JSON.parse(c);
  var m = sessAll_();
  try { cache_().put('ADMSESS', JSON.stringify(m), 300); } catch (e) {}
  return m;
}
function lastSeen_(th, s) {
  var c = cache_().get('LS:' + th);
  return Math.max(c ? Number(c) : 0, s && s.lastSeen ? toTime_(s.lastSeen) : 0);
}

function sanitizeClient_(c) {
  c = c || {};
  return {
    deviceId: str_(c.deviceId, 64).replace(/[^A-Za-z0-9_-]/g, ''),
    device: str_(c.device, 40), os: str_(c.os, 40), browser: str_(c.browser, 40),
    ip: str_(c.ip, 64), location: str_(c.location, 120), isp: str_(c.isp, 120), ua: str_(c.ua, 300)
  };
}

function requireSession_(token, client) {
  if (!token || typeof token !== 'string' || token.length < 30) throw err_('AUTH', 'กรุณาเข้าสู่ระบบ');
  var th = sha_(token);
  var all = sessAllCached_();
  var s = all[th];
  if (!s) throw err_('AUTH', 'เซสชันสิ้นสุดแล้ว หรือถูกออกจากระบบโดยผู้ควบคุม กรุณาเข้าสู่ระบบใหม่');
  if (!client.deviceId || s.deviceId !== client.deviceId) throw err_('AUTH', 'เซสชันนี้ผูกกับอุปกรณ์อื่น กรุณาเข้าสู่ระบบใหม่');
  var acc = accountsLoad_().filter(function (a) { return a.id === s.adminId; })[0];
  if (!acc || acc.status !== 'active') throw err_('AUTH', 'บัญชีผู้ดูแลนี้ถูกระงับหรือถูกลบ');
  var now = Date.now();
  cache_().put('LS:' + th, String(now), 21600);
  // บันทึก lastSeen ถาวรทุก ๆ 10 นาที
  if (now - toTime_(s.lastSeen) > 600000) {
    var lock = bgLock_();
    if (lock.tryLock(1500)) {
      try {
        var m = sessAll_();
        if (m[th]) { m[th].lastSeen = new Date(now).toISOString(); m[th].ip = client.ip || m[th].ip; m[th].location = client.location || m[th].location; sessSave_(m); }
      } finally { lock.releaseLock(); }
    }
  }
  return { th: th, s: s, acc: acc };
}

/* ======================== Logging ======================== */

function audit_(adminOrId, action, detail) {
  try {
    var id = typeof adminOrId === 'string' ? adminOrId : ('ADMIN:' + adminOrId.id);
    appendRow_(table_('AuditLog'), { time: nowIso_(), memberId: id, action: action, detail: str_(detail, 5000) });
  } catch (e) {}
}

function logError_(where, e) {
  try {
    appendRow_(table_('ErrorLog'), {
      time: nowIso_(), memberId: 'ADMIN', where: 'admin:' + where, message: str_(e && e.message, 1000),
      stack: str_(e && e.stack, 3000), userAgent: '', version: 'admin-' + APP_VERSION
    });
  } catch (x) {}
}

/* ---------- แจ้งเตือนเหตุการณ์ร้ายแรงทางอีเมล (ส่งถึงอีเมลทางการเท่านั้น) ---------- */
var SECURITY_MAIL_TO = 'thailawlibrary.official@gmail.com';
function securityMail_(o) {
  try {
    var sev = String(o.severity || '');
    if (sev !== 'critical' && sev !== 'high') return false;
    var c = cache_(), key = 'SMAIL:' + String(o.type || '') + ':' + String(o.ip || o.memberId || '');
    if (c.get(key)) return false;                       // เหตุการณ์ชนิดเดียวกันจากแหล่งเดียวกัน ส่งไม่เกิน 1 ฉบับ / 10 นาที
    var day = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd'), dk = 'SMAILN_' + day;
    var n = Number(props_().getProperty(dk) || 0);
    if (n >= 40) return false;                          // ไม่เกิน 40 ฉบับ/วัน (กันโควตาอีเมลหมด)
    c.put(key, '1', 600);
    props_().setProperty(dk, String(n + 1));
    var subject = '⚠ [THAI LAW LIBRARY] แจ้งเตือนความปลอดภัย' + (sev === 'critical' ? 'ระดับวิกฤต' : 'ระดับสูง') + ': ' + str_(o.type, 60);
    var body = 'ระบบหลังบ้านคลังกฎหมาย ตรวจพบเหตุการณ์ผิดปกติ\n\n' +
      'ประเภท: ' + str_(o.type, 80) + '\nระดับ: ' + sev + '\nเวลา: ' + thDT_(nowIso_()) + '\n' +
      (o.username || o.memberId ? 'บัญชี: ' + str_([o.username, o.memberId].filter(String).join(' '), 300) + '\n' : '') +
      (o.ip ? 'IP: ' + str_(o.ip, 64) + '\n' : '') + (o.location ? 'ตำแหน่ง: ' + str_(o.location, 160) + '\n' : '') + (o.device ? 'อุปกรณ์: ' + str_(o.device, 160) + '\n' : '') +
      '\nรายละเอียด: ' + str_(o.detail, 1500) + '\nการดำเนินการของระบบ: ' + str_(o.action || '-', 300) +
      '\n\nตรวจสอบได้ที่ระบบหลังบ้าน › ความปลอดภัย & แจ้งเตือน\n(อีเมลอัตโนมัติ — ไม่มีรหัสผ่านหรือข้อมูลลับในอีเมลนี้)';
    var url = props_().getProperty('MAIL_RELAY_URL'), rk = props_().getProperty('MAIL_RELAY_KEY');
    if (url && rk) {   // ส่งในนามบัญชีทางการผ่านตัวส่งอีเมลเดียวกับเว็บไซต์หลัก
      var r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true, followRedirects: true,
        payload: JSON.stringify({ key: rk, to: SECURITY_MAIL_TO, subject: subject, body: body, name: 'ระบบหลังบ้าน คลังกฎหมาย' }) });
      if (parseJson_(r.getContentText(), {}).ok) return true;
    }
    if (typeof MailApp !== 'undefined') { MailApp.sendEmail({ to: SECURITY_MAIL_TO, subject: subject, body: body, name: 'ระบบหลังบ้าน คลังกฎหมาย' }); return true; }
  } catch (e) { logError_('securityMail', e); }
  return false;
}
function secEvent_(o) {
  try {
    var t = table_('Security');
    var id = o.reportId || ('SEC-' + Utilities.formatDate(new Date(), tz_(), 'yyMMdd') + '-' + randId_(6).toUpperCase());
    appendRow_(t, {
      reportId: id, time: nowIso_(), type: o.type, severity: o.severity || 'medium', memberId: o.memberId || '',
      username: o.username || '', ip: o.ip || '', location: o.location || '', device: o.device || '',
      detail: str_(o.detail, 3000), attempts: o.attempts || '', action: o.action || '', status: 'ใหม่', pdfUrl: ''
    });
    bumpVersion_('sec');
    securityMail_(o);
    return id;
  } catch (e) { return ''; }
}

function bumpVersion_(kind) {
  var c = cache_();
  var key = 'VER:' + (kind || 'data');
  var v = Number(c.get(key) || 0) + 1;
  c.put(key, String(v), 21600);
  return v;
}
function versions_() {
  var c = cache_().getAll(['VER:data', 'VER:sec']);
  return { data: Number(c['VER:data'] || 0), sec: Number(c['VER:sec'] || 0) };
}

/* ======================== API dispatcher ======================== */

/**
 * จุดเรียกเดียวจากหน้าเว็บ: api(JSON string) -> JSON string
 * req = { token, action, payload, client }
 */
function api(reqJson) {
  var req;
  try { req = typeof reqJson === 'string' ? JSON.parse(reqJson) : (reqJson || {}); } catch (e) { req = {}; }
  var action = String(req.action || '');
  _cfgMemo = null;
  try {
    ensureSeed_();
    var def = ACTIONS[action];
    if (!def) throw err_('BAD_ACTION', 'ไม่รู้จักคำสั่ง ' + action);
    var ctx = { client: sanitizeClient_(req.client) };
    if (!def.pub) {
      var sess = requireSession_(req.token, ctx.client);
      ctx.th = sess.th; ctx.session = sess.s; ctx.admin = sess.acc;
      if (def.ceo && ctx.admin.role !== 'ceo') throw err_('FORBIDDEN', 'เฉพาะ CEO นาย บุญจันทร์ พรีพรม เท่านั้นที่ทำรายการนี้ได้');
      if (def.perm && !hasPerm_(ctx.admin, def.perm)) throw err_('FORBIDDEN', 'บัญชีของท่านไม่มีสิทธิ์ "' + (PERM_LABEL[def.perm] || def.perm) + '" กรุณาติดต่อ CEO');
      if (def.edit) requireUnlock_(ctx);
    }
    var data = def.write ? withLock_(function () { return def.fn(req.payload || {}, ctx); }) : def.fn(req.payload || {}, ctx);
    if (def.write) bumpVersion_('data');
    return JSON.stringify({ ok: true, data: data === undefined ? null : data });
  } catch (e) {
    if (!e.code) logError_(action, e);
    return JSON.stringify({
      ok: false, code: e.code || 'ERROR',
      message: e.code ? e.message : ('เกิดข้อผิดพลาดภายในระบบ: ' + (e && e.message ? e.message : e))
    });
  }
}

function hasPerm_(acc, p) { return acc.role === 'ceo' || (acc.perms || []).indexOf(p) >= 0; }
function canManage_(me, target) { return me.role === 'ceo' || (hasPerm_(me, 'admins') && rank_(target) < rank_(me)); }

/* ======================== Auth: login 2 ชั้น ======================== */

function failKey_(client) { return 'LF:' + (client.deviceId || 'x'); }
function ipKey_(client) { return client.ip ? 'LFIP:' + sha_(client.ip).substring(0, 24) : ''; }

function checkLoginLock_(client) {
  var c = cache_();
  var a = c.get('LOCK:' + failKey_(client));
  var b = ipKey_(client) ? c.get('LOCK:' + ipKey_(client)) : null;
  var until = Math.max(Number(a || 0), Number(b || 0));
  if (until > Date.now()) {
    var min = Math.ceil((until - Date.now()) / 60000);
    throw err_('LOCKED', 'ระบบระงับการเข้าสู่ระบบจากอุปกรณ์นี้ชั่วคราว เนื่องจากกรอกรหัสผิดหลายครั้ง กรุณารอประมาณ ' + min + ' นาที');
  }
}

function registerLoginFail_(client, stage, adminId) {
  var st = adminSettings_();
  var c = cache_();
  var keys = [failKey_(client)];
  if (ipKey_(client)) keys.push(ipKey_(client));
  var maxN = 0;
  keys.forEach(function (k) {
    var n = Number(c.get(k) || 0) + 1;
    c.put(k, String(n), Number(st.loginLockMinutes) * 60);
    maxN = Math.max(maxN, n);
    if (n >= Number(st.loginAttempts)) {
      c.put('LOCK:' + k, String(Date.now() + Number(st.loginLockMinutes) * 60000), Number(st.loginLockMinutes) * 60);
    }
  });
  audit_('ADMIN:' + (adminId || 'unknown'), 'admin.login.fail', stage + ' | ' + clientStr_(client) + ' | ครั้งที่ ' + maxN);
  var locked = maxN >= Number(st.loginAttempts);
  if (maxN >= 3 || locked) {
    secEvent_({
      type: locked ? 'ADMIN_LOGIN_LOCKED' : 'ADMIN_LOGIN_FAIL', severity: locked ? 'critical' : 'high',
      memberId: adminId ? 'ADMIN:' + adminId : '', username: 'ระบบหลังบ้าน', ip: client.ip, location: client.location,
      device: [client.device, client.os, client.browser].join(' / '),
      detail: 'พยายามเข้าสู่ระบบหลังบ้านผิดพลาด (' + stage + ') ' + maxN + ' ครั้ง' + (locked ? ' — ระงับอุปกรณ์ชั่วคราว' : ''),
      attempts: maxN, action: locked ? 'ระงับอุปกรณ์ ' + st.loginLockMinutes + ' นาที' : 'เฝ้าระวัง'
    });
  }
  return { count: maxN, remain: Math.max(0, Number(st.loginAttempts) - maxN) };
}

function clientStr_(c) {
  return [c.device, c.os, c.browser].filter(String).join('/') + (c.ip ? ' IP ' + c.ip : '') + (c.location ? ' (' + c.location + ')' : '');
}

function actPing_() {
  var t0 = Date.now();
  var names = ss_().getSheets().map(function (s) { return s.getName(); });
  var need = ['Members', 'Sessions', 'Laws', 'Sections', 'Treaties', 'LoginLog', 'Security', 'AuditLog', 'Config', 'Announcements', 'Reports', 'Sources', 'Stats', 'ErrorLog', 'UserData'];
  var missing = need.filter(function (n) { return names.indexOf(n) < 0; });
  return { ok: missing.length === 0, missing: missing, sheets: names.length, ms: Date.now() - t0, version: APP_VERSION, title: ss_().getName(), frameOrigins: frameOrigins_() };
}

function actLogin1_(p, ctx) {
  var client = ctx.client;
  if (!client.deviceId) throw err_('VALIDATION', 'ไม่พบรหัสอุปกรณ์ กรุณาเปิดหน้าใหม่');
  checkLoginLock_(client);
  var pw1 = String(p.password || ''), pw2 = String(p.confirm || '');
  if (!pw1 || !pw2) throw err_('VALIDATION', 'กรุณากรอกรหัสผ่านให้ครบทั้ง 2 ช่อง');
  if (pw1 !== pw2) throw err_('VALIDATION', 'รหัสผ่านทั้ง 2 ช่องไม่ตรงกัน');
  var accs = accountsLoad_();
  var hit = null;
  accs.forEach(function (a) { if (!hit && safeEq_(hashSecret_(pw1.trim(), a.salt), a.passHash)) hit = a; });
  if (!hit) {
    var f = registerLoginFail_(client, 'รหัสผ่านชั้นที่ 1 ไม่ถูกต้อง', '');
    throw err_('BAD_PASSWORD', 'รหัสผ่านไม่ถูกต้อง' + (f.remain > 0 ? ' (เหลืออีก ' + f.remain + ' ครั้งก่อนถูกระงับชั่วคราว)' : ' — ระงับอุปกรณ์ชั่วคราว'));
  }
  if (hit.status !== 'active') {
    registerLoginFail_(client, 'บัญชีถูกระงับ', hit.id);
    throw err_('DISABLED', 'บัญชีผู้ดูแลนี้ถูกระงับการใช้งาน กรุณาติดต่อ CEO');
  }
  var chal = randId_(40);
  cache_().put('CH:' + chal, JSON.stringify({ adminId: hit.id, deviceId: client.deviceId, tries: 0 }), 300);
  return { challenge: chal };
}

function actLogin2_(p, ctx) {
  var client = ctx.client;
  checkLoginLock_(client);
  var key = 'CH:' + String(p.challenge || '');
  var raw = cache_().get(key);
  if (!raw) throw err_('EXPIRED', 'ขั้นตอนยืนยันตัวตนหมดเวลา กรุณากรอกรหัสผ่านใหม่อีกครั้ง');
  var ch = JSON.parse(raw);
  if (ch.deviceId !== client.deviceId) throw err_('EXPIRED', 'ขั้นตอนยืนยันตัวตนไม่ถูกต้อง กรุณาเริ่มใหม่');
  var acc = accountsLoad_().filter(function (a) { return a.id === ch.adminId; })[0];
  if (!acc || acc.status !== 'active') throw err_('DISABLED', 'บัญชีผู้ดูแลนี้ไม่พร้อมใช้งาน');
  var okDrink = safeEq_(hashSecret_(normAnswer_(p.drink), acc.salt), acc.drinkHash);
  var okSnack = safeEq_(hashSecret_(normAnswer_(p.snack), acc.salt), acc.snackHash);
  if (!okDrink || !okSnack) {
    ch.tries++;
    if (ch.tries >= 3) cache_().remove(key); else cache_().put(key, JSON.stringify(ch), 300);
    var f = registerLoginFail_(client, 'รหัสชั้นที่ 2 (อาหารที่ชอบ) ไม่ถูกต้อง', acc.id);
    throw err_(ch.tries >= 3 ? 'EXPIRED' : 'BAD_ANSWER', 'คำตอบรหัสชั้นที่ 2 ไม่ถูกต้อง' + (ch.tries >= 3 ? ' — กรุณาเริ่มกรอกรหัสผ่านใหม่' : '') + (f.remain > 0 ? ' (เหลืออีก ' + f.remain + ' ครั้ง)' : ''));
  }
  var st = adminSettings_();
  var all = sessAll_();
  var now = Date.now();
  // ผู้ดูแลหนึ่งคนเข้าใช้งานได้หลายอุปกรณ์ แต่ละเซสชันผูกกับอุปกรณ์ที่สร้างเท่านั้น (นำไปใช้ที่เครื่องอื่นไม่ได้)
  // เซสชันไม่มีวันหมดอายุเอง จนกว่าผู้ดูแลจะกดออกจากระบบ หรือ CEO สั่งออก
  Object.keys(all).forEach(function (th) {
    var s = all[th];
    if (s.adminId === acc.id && s.deviceId === client.deviceId) delete all[th];
  });
  if (Object.keys(all).length >= 25) {
    // กันพื้นที่ Script Properties เต็ม: ตัดเซสชันที่ไม่ได้ใช้งานนานที่สุดของผู้ดูแลคนนี้
    var mine = Object.keys(all).filter(function (th) { return all[th].adminId === acc.id; })
      .sort(function (x, y) { return lastSeen_(x, all[x]) - lastSeen_(y, all[y]); });
    while (Object.keys(all).length >= 25 && mine.length) delete all[mine.shift()];
  }
  var token = randId_(64);
  var th2 = sha_(token);
  all[th2] = {
    adminId: acc.id, deviceId: client.deviceId, device: client.device, os: client.os, browser: client.browser,
    ip: client.ip, location: client.location, createdAt: new Date(now).toISOString(), lastSeen: new Date(now).toISOString()
  };
  sessSave_(all);
  cache_().remove(key);
  cache_().put('LS:' + th2, String(now), 21600);
  cache_().remove(failKey_(client));
  var list = accountsLoad_();
  list.forEach(function (a) { if (a.id === acc.id) { a.lastLogin = new Date(now).toISOString(); a.loginCount = (a.loginCount || 0) + 1; } });
  accountsSave_(list);
  audit_(acc, 'admin.login', 'เข้าสู่ระบบหลังบ้านสำเร็จ | ' + clientStr_(client));
  return { token: token, me: publicAccount_(acc), settings: st };
}

function actResume_(p, ctx) {
  var s = requireSession_(p.token, ctx.client);
  return { me: publicAccount_(s.acc), settings: adminSettings_(), unlock: unlockInfo_(s.th) };
}

function actLogout_(p, ctx) {
  withLock_(function () {
    var all = sessAll_();
    delete all[ctx.th];
    sessSave_(all);
  });
  cache_().remove('UL:' + ctx.th);
  audit_(ctx.admin, 'admin.logout', 'ออกจากระบบ | ' + clientStr_(ctx.client));
  return true;
}

/* ======================== Edit password (2 ชั้น สำหรับแก้ไขเว็บไซต์) ======================== */

function unlockInfo_(th) {
  var u = Number(cache_().get('UL:' + th) || 0);
  return { unlocked: u > Date.now(), until: u > Date.now() ? new Date(u).toISOString() : '' };
}

function requireUnlock_(ctx) {
  if (!unlockInfo_(ctx.th).unlocked) throw err_('EDIT_LOCKED', 'การแก้ไขข้อมูลหน้าเว็บไซต์ต้องยืนยันรหัสผ่านแก้ไข 2 ชั้นก่อน');
}

function ceoContact_() {
  var ceo = accountsLoad_().filter(function (a) { return a.role === 'ceo'; })[0] || {};
  return {
    name: 'CEO ' + (ceo.title || 'นาย') + ' ' + (ceo.firstName || CEO_PROFILE.firstName) + ' ' + (ceo.lastName || CEO_PROFILE.lastName),
    phone: ceo.phone || '', email: ceo.email || '', line: ceo.line || ''
  };
}

function actEditStatus_(p, ctx) {
  var st = adminSettings_();
  return { unlock: unlockInfo_(ctx.th), minutes: st.editUnlockMinutes, contact: ceoContact_() };
}

function actEditUnlock_(p, ctx) {
  var c = cache_();
  var lk = 'ULF:' + ctx.th;
  var lockUntil = Number(c.get('ULLOCK:' + ctx.th) || 0);
  if (lockUntil > Date.now()) throw err_('LOCKED', 'ระงับการยืนยันรหัสแก้ไขชั่วคราว กรุณารอ ' + Math.ceil((lockUntil - Date.now()) / 60000) + ' นาที');
  var cfg = parseJson_(configGet_('ADMIN_EDIT_LOCK', ''), null);
  if (!cfg) throw err_('CONFIG', 'ยังไม่ได้ตั้งรหัสแก้ไขเว็บไซต์');
  var ok1 = safeEq_(hashSecret_(String(p.pass1 || '').trim(), cfg.salt), cfg.h1);
  var ok2 = safeEq_(hashSecret_(normAnswer_(p.pass2), cfg.salt), cfg.h2);
  if (!ok1 || !ok2) {
    var n = Number(c.get(lk) || 0) + 1;
    c.put(lk, String(n), 1800);
    audit_(ctx.admin, 'admin.edit.unlock.fail', 'กรอกรหัสแก้ไขเว็บไซต์ผิด ครั้งที่ ' + n + (ok1 ? ' (ชั้นที่ 2 ผิด)' : ' (ชั้นที่ 1 ผิด)'));
    if (n >= 5) {
      c.put('ULLOCK:' + ctx.th, String(Date.now() + 15 * 60000), 900);
      c.remove(lk);
      secEvent_({
        type: 'ADMIN_EDIT_PASSWORD_FAIL', severity: 'high', memberId: 'ADMIN:' + ctx.admin.id,
        username: ctx.admin.firstName + ' ' + ctx.admin.lastName, ip: ctx.client.ip, location: ctx.client.location,
        device: [ctx.client.device, ctx.client.os, ctx.client.browser].join(' / '),
        detail: 'กรอกรหัสแก้ไขเว็บไซต์ผิด 5 ครั้ง', attempts: n, action: 'ระงับสิทธิ์แก้ไข 15 นาที'
      });
      throw err_('LOCKED', 'กรอกรหัสผิดเกินกำหนด ระงับการแก้ไขชั่วคราว 15 นาที');
    }
    throw err_('BAD_PASSWORD', (ok1 ? 'รหัสชั้นที่ 2 ไม่ถูกต้อง' : 'รหัสชั้นที่ 1 ไม่ถูกต้อง') + ' (เหลืออีก ' + (5 - n) + ' ครั้ง)');
  }
  var st = adminSettings_();
  var mins = Math.max(1, Math.min(120, Number(st.editUnlockMinutes) || 10));
  var until = Date.now() + mins * 60000;
  c.put('UL:' + ctx.th, String(until), mins * 60);
  c.remove(lk);
  audit_(ctx.admin, 'admin.edit.unlock', 'ปลดล็อกการแก้ไขเว็บไซต์ ' + mins + ' นาที');
  return unlockInfo_(ctx.th);
}

function actEditLock_(p, ctx) {
  cache_().remove('UL:' + ctx.th);
  return unlockInfo_(ctx.th);
}

/* ======================== Pulse (real-time) ======================== */

function actPulse_(p, ctx) {
  var st = adminSettings_();
  var out = { now: nowIso_(), v: versions_(), unlock: unlockInfo_(ctx.th) };
  // สแกนความปลอดภัยอัตโนมัติทุก 60 วินาที
  if (!cache_().get('SCAN_THROTTLE')) {
    cache_().put('SCAN_THROTTLE', '1', 60);
    if (!cache_().get('SCAN_RUNNING')) {
      cache_().put('SCAN_RUNNING', '1', 120);
      try { scanSecurity_(false); } catch (e) { logError_('scan', e); } finally { cache_().remove('SCAN_RUNNING'); }
    }
    out.v = versions_();
  }
  var since = toTime_(p.since);
  var secC = cache_().get('SEC300:' + versions_().sec);
  var sec = secC ? JSON.parse(secC) : readRows_('Security', { tail: 300 }).rows.map(function (r) { return { time: r.time, status: r.status, type: r.type, severity: r.severity, detail: str_(r.detail, 300), username: r.username, reportId: r.reportId }; });
  if (!secC) { try { cache_().put('SEC300:' + versions_().sec, JSON.stringify(sec), 4); } catch (e) {} }
  var open = sec.filter(function (r) { return SEC_CLOSED.indexOf(String(r.status)) < 0; });
  out.secOpen = open.length;
  var seenSec = toTime_(readMarks_().sec[ctx.admin.id]);
  out.secUnread = open.filter(function (r) { return toTime_(r.time) > seenSec; }).length;
  try { out.chatUnread = hasPerm_(ctx.admin, 'chat') ? chatUnreadTotal_() : 0; } catch (e) { out.chatUnread = 0; }
  out.trial = trialActive_();
  var gn = guestNow_(); out.guests = out.trial ? gn.count : 0; out.guestSig = gn.sig + (out.trial ? 1 : 0);
  out.secNew = since ? open.filter(function (r) { return toTime_(r.time) > since; }).slice(-10) : [];
  out.secLatest = open.length ? open[open.length - 1].time : '';
  // ผู้ใช้งานออนไลน์
  var now = Date.now();
  var os = onlineSummary_();
  out.online = out.trial ? 0 : os.members; out.onlineSessions = out.trial ? 0 : os.sessions; out.onlineSig = os.sig; out.onlineSource = os.source;
  try { out.chatLatest = chatLatest_(); } catch (e) {}
  if (!cache_().get('REOPEN_THROTTLE')) { cache_().put('REOPEN_THROTTLE', '1', 20); try { autoReopen_(); } catch (e) { logError_('autoReopen', e); } }
  // ผู้ดูแลออนไลน์
  var all = sessAllCached_();
  out.adminsOnline = Object.keys(all).filter(function (th) { return now - lastSeen_(th, all[th]) < 120000; }).length;
  return out;
}

/* ======================== Dashboard ======================== */

function lawKpi_() {
  var lc = siteLawCounts_();
  if (lc && Number(lc.total)) return { laws: Number(lc.total), sections: Number(lc.totalSections) || 0, thai: Number(lc.thai) || 0, foreign: Number(lc.foreign) || 0, countries: Number(lc.countries) || 0, at: lc.updatedAt || '' };
  return { laws: countRows_('Laws'), sections: countRows_('Sections'), thai: 0, foreign: 0, countries: 0, at: '' };
}
function countRows_(name) { var sh = ss_().getSheetByName(name); return sh ? Math.max(0, sh.getLastRow() - 1) : 0; }

function actDashboard_(p, ctx) {
  var st = adminSettings_();
  var now = Date.now(), dayMs = 86400000;
  var members = readRows_('Members', { skip: { avatar: 1, educationJson: 1, workJson: 1, bio: 1, adminHash: 1, personalHash: 1, salt: 1, recoveryAHash: 1, otpHash: 1 } }).rows;
  var ses = readRows_('Sessions', { tail: 1000 }).rows;
  var logins = readRows_('LoginLog', { tail: 3000 }).rows;
  var sec = readRows_('Security', { tail: 500 }).rows;
  var reports = readRows_('Reports').rows;
  var stats = readRows_('Stats', { tail: 400 }).rows;
  var todayKey = Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
  var dayKey = function (v) { var t = toTime_(v); return t ? Utilities.formatDate(new Date(t), tz_(), 'yyyy-MM-dd') : ''; };
  var online = ses.filter(function (s) { return isOnline_(s); });
  var last14 = [];
  for (var i = 29; i >= 0; i--) {
    var k = Utilities.formatDate(new Date(now - i * dayMs), tz_(), 'yyyy-MM-dd');
    last14.push({ date: k, success: 0, fail: 0, visits: 0, signups: 0 });
  }
  var byDate = {}; last14.forEach(function (d) { byDate[d.date] = d; });
  logins.forEach(function (l) { var d = byDate[dayKey(l.time)]; if (d) { if (String(l.result) === 'SUCCESS') d.success++; else d.fail++; } });
  stats.forEach(function (s) { var d = byDate[dayKey(s.date) || String(s.date)]; if (d) d.visits = Number(s.visits) || 0; });
  members.forEach(function (m) { var d = byDate[dayKey(m.createdAt)]; if (d) d.signups++; });
  var types = {};
  members.forEach(function (m) { var k = m.memberType || 'ไม่ระบุ'; types[k] = (types[k] || 0) + 1; });
  return {
    kpi: {
      members: members.length,
      online: trialActive_() ? 0 : online.length,
      blocked: members.filter(function (m) { return isBlocked_(m); }).length,
      laws: lawKpi_().laws, sections: lawKpi_().sections, lawsThai: lawKpi_().thai, lawsForeign: lawKpi_().foreign, countries: lawKpi_().countries, lawsAt: lawKpi_().at, treaties: countRows_('Treaties'),
      trial: trialActive_(), guests: trialActive_() ? guestNow_().count : 0,
      reportsPending: reports.filter(function (r) { return /รอ/.test(String(r.status)); }).length,
      secOpen: sec.filter(function (r) { return SEC_CLOSED.indexOf(String(r.status)) < 0; }).length,
      loginsToday: logins.filter(function (l) { return dayKey(l.time) === todayKey && String(l.result) === 'SUCCESS'; }).length,
      failsToday: logins.filter(function (l) { return dayKey(l.time) === todayKey && String(l.result) !== 'SUCCESS'; }).length,
      maintenance: configGet_('MAINTENANCE', 'off')
    },
    trend: last14,
    types: types,
    devices: countBy_(ses.concat(logins), function (x) { return x.device || 'ไม่ทราบ'; }),
    browsers: countBy_(logins, function (x) { return x.browser || 'ไม่ทราบ'; }),
    places: countBy_(logins.filter(function (l) { return now - toTime_(l.time) < 30 * dayMs; }), function (x) { var p2 = String(x.location || '').split(','); return (p2.length > 1 ? p2[p2.length - 2] : p2[0]).trim() || 'ไม่ทราบ'; }),
    activeUsers: (function () {
      var seen = {};
      logins.slice().reverse().forEach(function (l) { if (String(l.result) === 'SUCCESS' && l.memberId && !seen[l.memberId]) seen[l.memberId] = l; });
      var full = membersMap_();
      return Object.keys(seen).slice(0, 12).map(function (id) {
        var mm = memberMini_(full, id); var l = seen[id];
        mm.time = l.time; mm.location = l.location || ''; mm.device = [l.device, l.os].filter(String).join(' / ');
        mm.online = online.some(function (s) { return s.memberId === id; });
        return mm;
      });
    })(),
    onlineList: online.slice(-20).reverse().map(function (s) {
      var m = members.filter(function (x) { return x.memberId === s.memberId; })[0] || {};
      return { memberId: s.memberId, username: m.username || '', displayName: m.displayName || '', device: s.device, os: s.os, browser: s.browser, ip: s.ip, location: s.location, lastSeen: s.lastSeen };
    }),
    recentLogins: logins.slice(-12).reverse(),
    recentSecurity: sec.slice(-8).reverse()
  };
}

function countBy_(arr, fn) { var o = {}; arr.forEach(function (x) { var k = fn(x); o[k] = (o[k] || 0) + 1; }); return o; }

function isBlocked_(m) {
  var b = String(m.blocked || '').trim();
  return (b && b !== 'ปกติ' && b !== 'FALSE') || /ระงับ|บล็อก/.test(String(m.accountStatus || ''));
}

/* ======================== Members ======================== */

var MEMBER_SECRET = { adminHash: 1, personalHash: 1, salt: 1, recoveryAHash: 1, otpHash: 1 };
var MEMBER_EDITABLE = ['title', 'firstName', 'lastName', 'displayName', 'birthDate', 'gender', 'memberType', 'phone', 'address', 'bio',
  'email', 'accountStatus', 'role', 'failCount', 'lockUntil', 'recoveryQ'];

function actMembersList_(p, ctx) {
  var skip = { avatar: 1, educationJson: 1, workJson: 1, socialJson: 1, privacyJson: 1, extraJson: 1 };
  Object.keys(MEMBER_SECRET).forEach(function (k) { skip[k] = 1; });
  var members = readRows_('Members', { skip: skip }).rows;
  var logins = readRows_('LoginLog', { tail: 5000 }).rows;
  var ses = readRows_('Sessions', { tail: 2000 }).rows;
  var st = adminSettings_(), now = Date.now();
  var cnt = {};
  logins.forEach(function (l) {
    var id = l.memberId || ('u:' + String(l.username).toLowerCase());
    var c = cnt[id] || (cnt[id] = { ok: 0, fail: 0 });
    if (String(l.result) === 'SUCCESS') c.ok++; else c.fail++;
  });
  return members.map(function (m) {
    var c = cnt[m.memberId] || { ok: 0, fail: 0 };
    var my = ses.filter(function (s) { return s.memberId === m.memberId && !isTrue_(s.revoked); });
    m.loginOk = c.ok; m.loginFail = c.fail;
    m.sessions = my.length;
    m.online = my.length > 0;
    m.devices = String(m.deviceIds || '').split(',').filter(String).length;
    m.isBlocked = isBlocked_(m);
    delete m.deviceIds;
    return m;
  });
}

function actMemberGet_(p, ctx) {
  var t = table_('Members');
  var row = findRow_(t, 'memberId', p.memberId);
  if (!row) throw err_('NOT_FOUND', 'ไม่พบสมาชิก ' + p.memberId);
  var m = getRowObj_(t, row);
  Object.keys(MEMBER_SECRET).forEach(function (k) { if (m[k] !== undefined) m[k] = m[k] ? '•••• (ซ่อน — เข้ารหัสแล้ว)' : ''; });
  m.education = parseJson_(m.educationJson, {});
  m.work = parseJson_(m.workJson, {});
  m.social = parseJson_(m.socialJson, {});
  m.privacy = parseJson_(m.privacyJson, {});
  m.extra = parseJson_(m.extraJson, {});
  if (m.avatar && String(m.avatar).length > 400000) m.avatar = '';
  // UserData (อาจแบ่งหลายส่วน)
  var ud = '';
  try {
    var ut = table_('UserData');
    var rows = findRows_(ut, 'memberId', p.memberId);
    var parts = rows.map(function (r) { return getRowObj_(ut, r); }).sort(function (a, b) { return Number(a.part) - Number(b.part); });
    ud = parts.map(function (x) { return String(x.json || ''); }).join('');
    m.userDataUpdatedAt = parts.length ? parts[parts.length - 1].updatedAt : '';
  } catch (e) {}
  var data = parseJson_(ud, null);
  if (data) {
    m.userData = {
      settings: data.settings || {},
      favorites: Object.keys(data.favorites || {}).length,
      folders: (data.folders || []).length,
      searches: (data.searches || []).slice(-30),
      history: (data.history || []).slice(-30),
      notes: (data.notes || []).map(function (n) { return { id: n.id, title: n.title, updated: n.u, html: str_(n.html, 4000) }; }),
      aiChats: (data.aiChats || []).map(function (c) { return { title: c.title, count: (c.msgs || []).length, msgs: (c.msgs || []).slice(-6).map(function (x) { return { role: x.role, text: str_(x.text, 800) }; }) }; }),
      time: data.time || {},
      opens: Object.keys(data.opens || {}).length,
      notices: (data.notices || []).slice(-15)
    };
  }
  m.sessionsList = readRows_('Sessions', { tail: 2000 }).rows.filter(function (s) { return s.memberId === p.memberId; })
    .map(function (s) { s.tokenHash = String(s.tokenHash || '').substring(0, 10) + '…'; return s; });
  m.loginList = readRows_('LoginLog', { tail: 5000 }).rows.filter(function (l) {
    return l.memberId === p.memberId || String(l.username).toLowerCase() === String(m.usernameLower || '').toLowerCase();
  }).slice(-100).reverse();
  m.auditList = readRows_('AuditLog', { tail: 3000 }).rows.filter(function (a) { return a.memberId === p.memberId || String(a.detail).indexOf(p.memberId) >= 0; }).slice(-60).reverse();
  m.reportsList = readRows_('Reports').rows.filter(function (x) { return x.memberId === p.memberId; }).reverse();
  return m;
}

function actMemberUpdate_(p, ctx) {
  var t = table_('Members');
  var row = findRow_(t, 'memberId', p.memberId);
  if (!row) throw err_('NOT_FOUND', 'ไม่พบสมาชิก');
  var before = getRowObj_(t, row);
  var patch = {}, changes = [];
  MEMBER_EDITABLE.forEach(function (k) {
    if (p.data && p.data[k] !== undefined && String(p.data[k]) !== String(before[k] === undefined ? '' : before[k])) {
      patch[k] = str_(p.data[k], 5000);
      changes.push(k + ': "' + str_(before[k], 60) + '" → "' + str_(p.data[k], 60) + '"');
    }
  });
  if (p.data && p.data.email !== undefined && p.data.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.data.email)) throw err_('VALIDATION', 'รูปแบบอีเมลไม่ถูกต้อง');
  if (!changes.length) return { changed: 0 };
  updateRow_(t, row, patch);
  audit_(ctx.admin, 'admin.member.update', p.memberId + ' | ' + changes.join(' ; '));
  return { changed: changes.length };
}

function revokeMemberSessions_(memberId) {
  var t = table_('Sessions');
  var rows = findRows_(t, 'memberId', memberId);
  var c = t.idx['revoked'];
  if (c === undefined) return 0;
  var n = 0;
  rows.forEach(function (r) {
    var cell = t.sh.getRange(r, c + 1);
    if (!isTrue_(cell.getValue())) { cell.setValue(true); n++; }
  });
  return n;
}

function actMemberBlock_(p, ctx) {
  var t = table_('Members');
  var row = findRow_(t, 'memberId', p.memberId);
  if (!row) throw err_('NOT_FOUND', 'ไม่พบสมาชิก');
  var m = getRowObj_(t, row);
  var reason = str_(p.reason, 500) || 'ไม่ระบุเหตุผล';
  var until = '';
  if (p.days && Number(p.days) > 0) until = new Date(Date.now() + Number(p.days) * 86400000).toISOString();
  var patch = { blocked: 'บล็อก', accountStatus: 'ระงับ', blockReason: reason };
  if (until) patch.lockUntil = until;
  var ex = parseJson_(m.extraJson, {}) || {};
  ex.adminBlock = { reason: reason, by: ctx.admin.firstName + ' ' + ctx.admin.lastName, at: nowIso_(), until: until };
  patch.extraJson = JSON.stringify(ex);
  updateRow_(t, row, patch);
  var n = revokeMemberSessions_(p.memberId);
  blocklistAdd_(m, reason, ctx.admin.firstName + ' ' + ctx.admin.lastName);
  audit_(ctx.admin, 'admin.member.block', p.memberId + ' (' + m.username + ') | เหตุผล: ' + reason + (until ? ' | ถึง ' + until : ' | ไม่มีกำหนด') + ' | ยกเลิกเซสชัน ' + n);
  return { revoked: n };
}

function actMemberUnblock_(p, ctx) {
  var t = table_('Members');
  var row = findRow_(t, 'memberId', p.memberId);
  if (!row) throw err_('NOT_FOUND', 'ไม่พบสมาชิก');
  var m = getRowObj_(t, row);
  var ex = parseJson_(m.extraJson, {}) || {};
  delete ex.adminBlock;
  updateRow_(t, row, { blocked: 'ปกติ', accountStatus: 'ปกติ', lockUntil: '', failCount: 0, blockReason: '', extraJson: JSON.stringify(ex) });
  blocklistRemove_(p.memberId);
  audit_(ctx.admin, 'admin.member.unblock', p.memberId + ' (' + m.username + ') | ' + str_(p.reason, 300));
  return true;
}

function actMemberUnlock_(p, ctx) {
  var t = table_('Members');
  var row = findRow_(t, 'memberId', p.memberId);
  if (!row) throw err_('NOT_FOUND', 'ไม่พบสมาชิก');
  updateRow_(t, row, { lockUntil: '', failCount: 0 });
  audit_(ctx.admin, 'admin.member.unlock', p.memberId + ' | ปลดล็อกการกรอกรหัสผิด');
  return true;
}

function actMemberLock_(p, ctx) {
  var t = table_('Members');
  var row = findRow_(t, 'memberId', p.memberId);
  if (!row) throw err_('NOT_FOUND', 'ไม่พบสมาชิก');
  var mins = Math.max(1, Math.min(60 * 24 * 30, Number(p.minutes) || 60));
  var c = t.sh.getRange(row, (t.idx['lockCount'] || 0) + 1).getValue();
  var patch = { lockUntil: new Date(Date.now() + mins * 60000).toISOString() };
  if (t.idx['lockCount'] !== undefined) patch.lockCount = (Number(c) || 0) + 1;
  updateRow_(t, row, patch);
  revokeMemberSessions_(p.memberId);
  audit_(ctx.admin, 'admin.member.lock', p.memberId + ' | ล็อกชั่วคราว ' + mins + ' นาที');
  return true;
}

function actMemberRevokeAll_(p, ctx) {
  var n = revokeMemberSessions_(p.memberId);
  audit_(ctx.admin, 'admin.member.revokeAll', p.memberId + ' | ออกจากระบบทุกอุปกรณ์ ' + n + ' เซสชัน');
  return { revoked: n };
}

/* ======================== Sessions (ผู้ใช้งานเว็บไซต์) ======================== */

function actSessionsList_(p, ctx) {
  var st = adminSettings_(), now = Date.now();
  var members = readRows_('Members', { skip: { avatar: 1, educationJson: 1, workJson: 1, adminHash: 1, personalHash: 1, salt: 1, recoveryAHash: 1, otpHash: 1, extraJson: 1 } }).rows;
  var mm = {}; members.forEach(function (m) { mm[m.memberId] = m; });
  return readRows_('Sessions', { tail: 2000 }).rows.map(function (s) {
    var m = mm[s.memberId] || {};
    var ago = now - toTime_(s.lastSeen);
    return {
      _row: s._row, id: String(s.tokenHash || '').substring(0, 16), memberId: s.memberId, username: m.username || '', displayName: m.displayName || '',
      createdAt: s.createdAt, lastSeen: s.lastSeen, device: s.device, os: s.os, browser: s.browser, ip: s.ip, location: s.location,
      revoked: isTrue_(s.revoked), online: isOnline_(s)
    };
  }).reverse();
}

function actSessionRevoke_(p, ctx) {
  var t = table_('Sessions');
  var row = Number(p.row);
  if (!row || row < 2 || row > t.lastRow) throw err_('NOT_FOUND', 'ไม่พบเซสชัน');
  var s = getRowObj_(t, row);
  if (String(s.tokenHash || '').substring(0, 16) !== String(p.id)) throw err_('CONFLICT', 'ข้อมูลเซสชันเปลี่ยนไปแล้ว กรุณากดรีเฟรช');
  updateRow_(t, row, { revoked: true });
  audit_(ctx.admin, 'admin.session.revoke', s.memberId + ' | ' + [s.device, s.os, s.browser, s.ip].join('/'));
  return true;
}

/* ======================== Block report (รายวัน/เดือน/ปี) ======================== */

function periodKey_(t, period) {
  var d = new Date(t);
  if (period === 'year') return Utilities.formatDate(d, tz_(), 'yyyy');
  if (period === 'month') return Utilities.formatDate(d, tz_(), 'yyyy-MM');
  return Utilities.formatDate(d, tz_(), 'yyyy-MM-dd');
}

function actBlocksReport_(p, ctx) {
  var period = ['day', 'month', 'year'].indexOf(p.period) >= 0 ? p.period : 'day';
  var audit = readRows_('AuditLog', { tail: 8000 }).rows;
  var logins = readRows_('LoginLog', { tail: 8000 }).rows;
  var sec = readRows_('Security', { tail: 2000 }).rows;
  var g = {};
  var bucket = function (t) { var k = periodKey_(t, period); return g[k] || (g[k] = { key: k, blocks: 0, unblocks: 0, locks: 0, denied: 0, failed: 0, security: 0, items: [] }); };
  audit.forEach(function (a) {
    var t = toTime_(a.time); if (!t) return;
    var act = String(a.action);
    if (act === 'admin.member.block') { var b = bucket(t); b.blocks++; b.items.push({ time: a.time, kind: 'บล็อก', detail: a.detail, by: a.memberId }); }
    else if (act === 'admin.member.unblock') { var b2 = bucket(t); b2.unblocks++; b2.items.push({ time: a.time, kind: 'ปลดบล็อก', detail: a.detail, by: a.memberId }); }
    else if (act === 'admin.member.lock') { var b3 = bucket(t); b3.locks++; b3.items.push({ time: a.time, kind: 'ล็อกชั่วคราว', detail: a.detail, by: a.memberId }); }
  });
  logins.forEach(function (l) {
    var t = toTime_(l.time); if (!t) return;
    if (String(l.result) === 'SUCCESS') return;
    var b = bucket(t);
    if (/บล็อก|ระงับ|ล็อก|ปฏิเสธ|block/i.test(String(l.reason) + String(l.result))) {
      b.denied++; b.items.push({ time: l.time, kind: 'ปฏิเสธการเข้าใช้', detail: l.username + ' — ' + l.reason + ' (' + l.ip + ')', by: 'ระบบ' });
    } else b.failed++;
  });
  sec.forEach(function (s) { var t = toTime_(s.time); if (t) bucket(t).security++; });
  var rows = Object.keys(g).sort().reverse().map(function (k) { g[k].items = g[k].items.slice(-50).reverse(); return g[k]; });
  var members = readRows_('Members', { skip: { avatar: 1, educationJson: 1, workJson: 1, adminHash: 1, personalHash: 1, salt: 1, recoveryAHash: 1, otpHash: 1 } }).rows;
  var blocked = members.filter(isBlocked_).map(function (m) {
    var ex = parseJson_(m.extraJson, {}) || {};
    return { memberId: m.memberId, username: m.username, name: [m.title, m.firstName, m.lastName].join(' '), blocked: m.blocked, accountStatus: m.accountStatus, lockUntil: m.lockUntil, info: ex.adminBlock || null };
  });
  var locked = members.filter(function (m) { return toTime_(m.lockUntil) > Date.now() && !isBlocked_(m); })
    .map(function (m) { return { memberId: m.memberId, username: m.username, lockUntil: m.lockUntil, failCount: m.failCount }; });
  return { period: period, rows: rows, blocked: blocked, locked: locked, generatedAt: nowIso_() };
}

/* ======================== Security & anomaly detection ======================== */

function scanSecurity_(force) {
  var st = adminSettings_();
  var lockAttempts = Number(configGet_('LOCK_ATTEMPTS', '5')) || 5;
  var logins = readRows_('LoginLog', { tail: 3000 }).rows;
  var now = Date.now();
  var recent = logins.filter(function (l) { return now - toTime_(l.time) < 86400000; })
    .map(function (l) { l._t = toTime_(l.time); l._fail = String(l.result) !== 'SUCCESS'; return l; })
    .sort(function (a, b) { return a._t - b._t; });
  var secT = table_('Security');
  var existing = {};
  readRows_('Security', { tail: 2000 }).rows.forEach(function (r) { existing[String(r.reportId)] = 1; });
  var found = [];
  var push = function (fp, o) {
    var id = 'SEC-A' + sha_(fp).substring(0, 10).toUpperCase();
    if (existing[id]) return;
    existing[id] = 1;
    o.reportId = id;
    found.push(o);
  };
  var dev = function (l) { return [l.device, l.os, l.browser].filter(String).join(' / '); };

  // 1) เดารหัสผ่านบัญชีเดียว (brute force)
  var byUser = {};
  recent.forEach(function (l) { if (l._fail) (byUser[String(l.username).toLowerCase()] = byUser[String(l.username).toLowerCase()] || []).push(l); });
  Object.keys(byUser).forEach(function (u) {
    var arr = byUser[u];
    for (var i = 0; i < arr.length; i++) {
      var win = arr.filter(function (x) { return x._t >= arr[i]._t && x._t - arr[i]._t <= 15 * 60000; });
      if (win.length >= lockAttempts) {
        var last = win[win.length - 1];
        push('BF|' + u + '|' + Math.floor(arr[i]._t / 3600000), {
          type: 'BRUTE_FORCE', severity: win.length >= lockAttempts * 2 ? 'critical' : 'high', memberId: last.memberId, username: last.username,
          ip: uniq_(win.map(function (x) { return x.ip; })).join(', '), location: last.location, device: dev(last),
          detail: 'กรอกรหัสผ่านผิด ' + win.length + ' ครั้งภายใน 15 นาที (บัญชี ' + last.username + ')', attempts: win.length,
          action: st.autoLock ? 'ล็อกบัญชีอัตโนมัติ' : 'แนะนำ: ตรวจสอบ/ล็อกบัญชี', _autoLock: last.memberId
        });
        break;
      }
    }
  });

  // 2) IP เดียวพยายามหลายบัญชี (password spraying)
  var byIp = {};
  recent.forEach(function (l) { if (l._fail && l.ip) (byIp[l.ip] = byIp[l.ip] || []).push(l); });
  Object.keys(byIp).forEach(function (ip) {
    var arr = byIp[ip];
    var users = uniq_(arr.filter(function (x) { return now - x._t < 3600000; }).map(function (x) { return String(x.username).toLowerCase(); }));
    if (users.length >= 3) {
      var last = arr[arr.length - 1];
      push('SPRAY|' + ip + '|' + Math.floor(now / 3600000), {
        type: 'PASSWORD_SPRAY', severity: 'critical', memberId: '', username: users.slice(0, 10).join(', '), ip: ip, location: last.location, device: dev(last),
        detail: 'IP เดียวกันพยายามเข้าสู่ระบบผิดพลาดกับ ' + users.length + ' บัญชีภายใน 1 ชั่วโมง', attempts: arr.length, action: 'แนะนำ: บล็อกบัญชีที่เกี่ยวข้อง/เฝ้าระวัง'
      });
    }
  });

  // 3) รูปแบบเดียวกันหลายบัญชี (ลายเซ็นอุปกรณ์ + ISP เดียวกัน)
  var bySig = {};
  recent.forEach(function (l) { if (l._fail && now - l._t < 30 * 60000) { var k = dev(l) + '|' + (l.isp || ''); (bySig[k] = bySig[k] || []).push(l); } });
  Object.keys(bySig).forEach(function (k) {
    var arr = bySig[k];
    var users = uniq_(arr.map(function (x) { return String(x.username).toLowerCase(); }));
    if (users.length >= 4) {
      push('PATTERN|' + k + '|' + Math.floor(now / 1800000), {
        type: 'SAME_PATTERN_ATTACK', severity: 'critical', username: users.slice(0, 10).join(', '),
        ip: uniq_(arr.map(function (x) { return x.ip; })).slice(0, 5).join(', '), location: arr[arr.length - 1].location, device: k.split('|')[0],
        detail: 'ตรวจพบการเข้าสู่ระบบผิดพลาดรูปแบบเดียวกัน (' + k.replace('|', ' • ISP ') + ') กับ ' + users.length + ' บัญชีภายใน 30 นาที', attempts: arr.length, action: 'แจ้งเตือนผู้ดูแลทุกคน'
      });
    }
  });

  // 4) เข้าสู่ระบบจากหลายพื้นที่ในเวลาใกล้กัน
  var okBy = {};
  recent.forEach(function (l) { if (!l._fail && l.memberId) (okBy[l.memberId] = okBy[l.memberId] || []).push(l); });
  Object.keys(okBy).forEach(function (mid) {
    var arr = okBy[mid].filter(function (x) { return now - x._t < 6 * 3600000; });
    var locs = uniq_(arr.map(function (x) { return String(x.location || '').split(',').slice(-2).join(',').trim(); }).filter(String));
    var countries = uniq_(arr.map(function (x) { return String(x.location || '').split(',').pop().trim(); }).filter(String));
    if (locs.length >= 3 || countries.length >= 2) {
      var last = arr[arr.length - 1];
      push('GEO|' + mid + '|' + Math.floor(now / (6 * 3600000)), {
        type: 'UNUSUAL_LOCATION', severity: countries.length >= 2 ? 'high' : 'medium', memberId: mid, username: last.username,
        ip: uniq_(arr.map(function (x) { return x.ip; })).slice(0, 5).join(', '), location: locs.join(' | '), device: dev(last),
        detail: 'เข้าสู่ระบบสำเร็จจาก ' + locs.length + ' พื้นที่' + (countries.length >= 2 ? ' / ' + countries.length + ' ประเทศ' : '') + ' ภายใน 6 ชั่วโมง', attempts: arr.length, action: 'แนะนำ: ออกจากระบบทุกอุปกรณ์'
      });
    }
  });

  // 5) สำเร็จหลังจากผิดหลายครั้ง (อาจถูกเจาะ)
  Object.keys(byUser).forEach(function (u) {
    var fails = byUser[u];
    var succ = recent.filter(function (x) { return !x._fail && String(x.username).toLowerCase() === u; });
    succ.forEach(function (s) {
      var before = fails.filter(function (f) { return f._t < s._t && s._t - f._t < 30 * 60000; });
      if (before.length >= 3) {
        push('SAF|' + u + '|' + s._t, {
          type: 'SUCCESS_AFTER_FAILURES', severity: 'high', memberId: s.memberId, username: s.username, ip: s.ip, location: s.location, device: dev(s),
          detail: 'เข้าสู่ระบบสำเร็จหลังกรอกผิด ' + before.length + ' ครั้งภายใน 30 นาที — อาจเป็นการเดารหัสสำเร็จ', attempts: before.length + 1, action: 'แนะนำ: ยืนยันกับเจ้าของบัญชี'
        });
      }
    });
  });

  // 6) อัตราการผิดพลาดรวมสูงผิดปกติ
  var fail10 = recent.filter(function (l) { return l._fail && now - l._t < 10 * 60000; });
  if (fail10.length >= 15) {
    push('RATE|' + Math.floor(now / 600000), {
      type: 'HIGH_FAILURE_RATE', severity: 'critical', username: uniq_(fail10.map(function (x) { return x.username; })).slice(0, 10).join(', '),
      ip: uniq_(fail10.map(function (x) { return x.ip; })).slice(0, 5).join(', '), detail: 'เข้าสู่ระบบผิดพลาดรวม ' + fail10.length + ' ครั้งใน 10 นาที (สูงผิดปกติ)',
      attempts: fail10.length, action: 'แจ้งเตือนผู้ดูแลทุกคน'
    });
  }

  // 7) เซสชันจำนวนมากต่อบัญชี
  var ses = readRows_('Sessions', { tail: 2000 }).rows.filter(function (s) { return !isTrue_(s.revoked) && now - toTime_(s.lastSeen) < 86400000; });
  var sBy = {};
  ses.forEach(function (s) { (sBy[s.memberId] = sBy[s.memberId] || []).push(s); });
  Object.keys(sBy).forEach(function (mid) {
    var arr = sBy[mid];
    var ips = uniq_(arr.map(function (x) { return x.ip; }));
    if (arr.length >= 5 || ips.length >= 4) {
      push('MANY|' + mid + '|' + Math.floor(now / 86400000), {
        type: 'MANY_SESSIONS', severity: 'medium', memberId: mid, ip: ips.slice(0, 5).join(', '),
        detail: 'บัญชีมีเซสชันที่ใช้งานใน 24 ชม. ' + arr.length + ' เซสชัน จาก ' + ips.length + ' IP — อาจมีการแชร์บัญชี', attempts: arr.length, action: 'แนะนำ: ตรวจสอบอุปกรณ์'
      });
    }
  });

  autoUnblock_();
  try { autoReopen_(); } catch (e) {}
  try { autoBlockReturning_(); } catch (e) { logError_('autoBlockReturning', e); }
  if (found.length) {
    var mt = st.autoLock ? table_('Members') : null;
    found.forEach(function (o) {
      if (mt && o._autoLock) {
        try {
          var r = findRow_(mt, 'memberId', o._autoLock);
          if (r) updateRow_(mt, r, { lockUntil: new Date(Date.now() + (Number(configGet_('LOCK_MINUTES', '15')) || 15) * 60000).toISOString() });
        } catch (e) {}
      }
      delete o._autoLock;
      appendRow_(secT, {
        reportId: o.reportId, time: nowIso_(), type: o.type, severity: o.severity, memberId: o.memberId || '', username: o.username || '',
        ip: o.ip || '', location: o.location || '', device: o.device || '', detail: o.detail, attempts: o.attempts || '',
        action: o.action || '', status: 'ใหม่', pdfUrl: ''
      });
      securityMail_(o);
    });
    bumpVersion_('sec');
  }
  return found.length;
}

/** ปลดบล็อกอัตโนมัติเมื่อครบกำหนดที่ผู้ดูแลตั้งไว้ */
function autoUnblock_() {
  var t = table_('Members');
  var rows = readRows_('Members', { skip: { avatar: 1, educationJson: 1, workJson: 1 } }).rows;
  var now = Date.now();
  rows.forEach(function (m) {
    var ex = parseJson_(m.extraJson, {}) || {};
    if (!ex.adminBlock || !ex.adminBlock.until || toTime_(ex.adminBlock.until) > now || !isBlocked_(m)) return;
    var info = ex.adminBlock;
    delete ex.adminBlock;
    updateRow_(t, m._row, { blocked: 'ปกติ', accountStatus: 'ปกติ', lockUntil: '', blockReason: '', extraJson: JSON.stringify(ex) });
    audit_('ADMIN:system', 'admin.member.unblock', m.memberId + ' (' + m.username + ') | ปลดบล็อกอัตโนมัติเมื่อครบกำหนด ' + info.until);
  });
}

function uniq_(a) { var s = {}, o = []; a.forEach(function (x) { x = String(x || ''); if (x && !s[x]) { s[x] = 1; o.push(x); } }); return o; }

/** ตั้งให้สแกนอัตโนมัติทุก 5 นาที (รันครั้งเดียวจากหน้า Editor) */
function setupTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (['scheduledScan', 'scheduledDaily'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('scheduledScan').timeBased().everyMinutes(1).create();
  ScriptApp.newTrigger('scheduledDaily').timeBased().everyDays(1).atHour(0).nearMinute(15).create();
  try { reportFolder_(); } catch (e) {}
  ensureSeed_();
  return 'ok';
}
function scheduledScan() {
  _cfgMemo = null;
  try { processNoticeQueue_(); } catch (e) {}
  try { autoReopen_(); } catch (e) { logError_('autoReopen', e); }
  try { guestFlush_(true); } catch (e) {}
  try { recordPresence_(); } catch (e) { logError_('presence', e); }
  if (cache_().get('SCAN_RUNNING')) return;
  cache_().put('SCAN_RUNNING', '1', 120);
  try { scanSecurity_(true); } catch (e) { logError_('scheduledScan', e); } finally { cache_().remove('SCAN_RUNNING'); }
}

function actSecurityScan_(p, ctx) {
  var n = scanSecurity_(true);
  audit_(ctx.admin, 'admin.security.scan', 'สแกนความปลอดภัย พบเหตุการณ์ใหม่ ' + n + ' รายการ');
  return { found: n };
}

function actSecurityList_(p, ctx) {
  return readRows_('Security', { tail: 2000 }).rows.reverse();
}

function actSecurityUpdate_(p, ctx) {
  var t = table_('Security');
  var row = findRow_(t, 'reportId', p.reportId);
  if (!row) throw err_('NOT_FOUND', 'ไม่พบรายการ');
  var status = ['ใหม่', 'รับทราบ', 'กำลังตรวจสอบ', 'แก้ไขแล้ว'].indexOf(p.status) >= 0 ? p.status : 'รับทราบ';
  var cur = getRowObj_(t, row);
  var patch = { status: status };
  if (p.note) patch.action = str_((cur.action ? cur.action + ' | ' : '') + p.note + ' — ' + ctx.admin.firstName, 2000);
  updateRow_(t, row, patch);
  audit_(ctx.admin, 'admin.security.update', p.reportId + ' → ' + status);
  bumpVersion_('sec');
  return true;
}

function actSecurityAckAll_(p, ctx) {
  var t = table_('Security');
  var rows = readRows_('Security', { tail: 2000 }).rows.filter(function (r) { return String(r.status) === 'ใหม่' || !String(r.status); });
  rows.forEach(function (r) { updateRow_(t, r._row, { status: 'รับทราบ' }); });
  audit_(ctx.admin, 'admin.security.ackAll', 'รับทราบทั้งหมด ' + rows.length + ' รายการ');
  bumpVersion_('sec');
  return { count: rows.length };
}

function actLoginLog_(p, ctx) {
  return readRows_('LoginLog', { tail: Math.min(Number(p.limit) || 3000, 10000) }).rows.reverse();
}

/* ======================== Laws & Sections ======================== */

function actLawsList_(p, ctx) {
  var rows = readRows_('Laws').rows;
  var cats = {}, statuses = {};
  rows.forEach(function (r) { cats[r.category] = (cats[r.category] || 0) + 1; statuses[r.status] = (statuses[r.status] || 0) + 1; });
  var q = String(p.q || '').trim().toLowerCase();
  var f = rows.filter(function (r) {
    if (p.category && r.category !== p.category) return false;
    if (p.status && r.status !== p.status) return false;
    if (p.scope && lawScope_(r) !== p.scope) return false;
    if (q && (String(r.lawId) + ' ' + r.title + ' ' + r.shortName + ' ' + r.year + ' ' + r.note).toLowerCase().indexOf(q) < 0) return false;
    return true;
  });
  var size = Math.min(Math.max(Number(p.size) || 50, 10), 200);
  var pages = Math.max(1, Math.ceil(f.length / size));
  var page = Math.min(Math.max(Number(p.page) || 1, 1), pages);
  return { total: f.length, all: rows.length, page: page, pages: pages, size: size, rows: f.slice((page - 1) * size, page * size), categories: cats, statuses: statuses };
}

var LAW_FIELDS = ['lawId', 'category', 'title', 'shortName', 'year', 'sourceUrl', 'status', 'note'];

function actLawSave_(p, ctx) {
  var d = p.data || {};
  var t = table_('Laws');
  if (!String(d.title || '').trim()) throw err_('VALIDATION', 'กรุณากรอกชื่อกฎหมาย');
  if (!String(d.category || '').trim()) throw err_('VALIDATION', 'กรุณาระบุหมวดกฎหมาย');
  var obj = {};
  LAW_FIELDS.forEach(function (k) { if (d[k] !== undefined) obj[k] = str_(d[k], 5000).trim(); });
  obj.updatedAt = nowIso_();
  if (p.isNew) {
    obj.lawId = String(obj.lawId || '').replace(/[^A-Za-z0-9_.-]/g, '') || ('L' + Date.now().toString(36).toUpperCase());
    if (findRow_(t, 'lawId', obj.lawId)) throw err_('VALIDATION', 'รหัสกฎหมาย ' + obj.lawId + ' มีอยู่แล้ว');
    appendRow_(t, obj);
    audit_(ctx.admin, 'admin.law.create', obj.lawId + ' | ' + obj.title);
  } else {
    var row = findRow_(t, 'lawId', p.lawId);
    if (!row) throw err_('NOT_FOUND', 'ไม่พบกฎหมาย ' + p.lawId);
    delete obj.lawId;
    updateRow_(t, row, obj);
    audit_(ctx.admin, 'admin.law.update', p.lawId + ' | ' + obj.title);
  }
  return { lawId: obj.lawId || p.lawId };
}

function actLawDelete_(p, ctx) {
  var t = table_('Laws');
  var row = findRow_(t, 'lawId', p.lawId);
  if (!row) throw err_('NOT_FOUND', 'ไม่พบกฎหมาย');
  var law = getRowObj_(t, row);
  var n = 0;
  if (p.withSections) {
    var st = table_('Sections');
    var rows = findRows_(st, 'lawId', p.lawId);
    n = rows.length;
    if (rows.length) deleteRowsDesc_(st.sh, rows);
  }
  t.sh.deleteRow(row);
  audit_(ctx.admin, 'admin.law.delete', p.lawId + ' | ' + law.title + ' | ลบมาตรา ' + n);
  return { sections: n };
}

function secKey_(no) {
  var m = String(no || '').trim().match(/^(\d+)(?:\/(\d+))?\s*(.*)$/);
  return m ? [Number(m[1]), m[2] ? Number(m[2]) : 0, m[3] || ''] : [Infinity, 0, String(no || '')];
}
function sortSections_(a, b) {
  var ka = secKey_(a.sectionNo), kb = secKey_(b.sectionNo);
  if (ka[0] !== kb[0]) return ka[0] < kb[0] ? -1 : 1;
  if (ka[1] !== kb[1]) return ka[1] - kb[1];
  if (ka[2] !== kb[2]) return ka[2] === '' ? -1 : kb[2] === '' ? 1 : ka[2].localeCompare(kb[2], 'th');
  return a._row - b._row;
}

function actSectionsList_(p, ctx) {
  var t = table_('Sections');
  var rows = findRows_(t, 'lawId', p.lawId);
  if (!rows.length) return { rows: [], law: lawInfo_(p.lawId) };
  rows.sort(function (a, b) { return a - b; });
  var out = [];
  var i = 0;
  while (i < rows.length) {
    var start = rows[i], end = start, j = i + 1;
    while (j < rows.length && rows[j] - end <= 50) { end = rows[j]; j++; }
    var want = {}; rows.slice(i, j).forEach(function (r) { want[r] = 1; });
    var vals = t.sh.getRange(start, 1, end - start + 1, t.ncol).getValues();
    vals.forEach(function (v, k) { if (want[start + k]) out.push(rowObj_(t, v, start + k)); });
    i = j;
  }
  out.sort(sortSections_);
  return { rows: out, law: lawInfo_(p.lawId) };
}

function lawInfo_(lawId) {
  var t = table_('Laws');
  var r = findRow_(t, 'lawId', lawId);
  return r ? getRowObj_(t, r) : null;
}

function actSectionSave_(p, ctx) {
  var d = p.data || {};
  var t = table_('Sections');
  if (!String(d.sectionNo || '').trim()) throw err_('VALIDATION', 'กรุณาระบุเลขมาตรา');
  if (!String(d.text || '').trim()) throw err_('VALIDATION', 'กรุณากรอกตัวบทมาตรา');
  var obj = {
    sectionNo: thaiDigits_(str_(d.sectionNo, 50)).replace(/\s+/g, ' ').trim(), popularName: str_(d.popularName, 500).trim(), text: str_(d.text, 49000),
    tags: str_(d.tags, 1000).trim(), sourceUrl: str_(d.sourceUrl, 1000).trim(), updatedAt: nowIso_()
  };
  if (p.isNew) {
    var lawId = String(p.lawId || '');
    if (!lawId || !findRow_(table_('Laws'), 'lawId', lawId)) throw err_('VALIDATION', 'ไม่พบกฎหมายที่จะเพิ่มมาตรา');
    var base = lawId + '-' + obj.sectionNo.replace(/\s+/g, '').replace(/[^0-9A-Za-zก-๙/._-]/g, '');
    var id = base, n = 2;
    while (findRow_(t, 'sectionId', id)) { id = base + '_' + n; n++; }
    obj.sectionId = id; obj.lawId = lawId;
    appendRow_(t, obj);
    var lt = table_('Laws'); var lr = findRow_(lt, 'lawId', lawId);
    if (lr) updateRow_(lt, lr, { updatedAt: nowIso_() });
    audit_(ctx.admin, 'admin.section.create', id);
    return { sectionId: id };
  }
  var row = findRow_(t, 'sectionId', p.sectionId);
  if (!row) throw err_('NOT_FOUND', 'ไม่พบมาตรา ' + p.sectionId);
  updateRow_(t, row, obj);
  audit_(ctx.admin, 'admin.section.update', p.sectionId);
  return { sectionId: p.sectionId };
}

function actSectionDelete_(p, ctx) {
  var t = table_('Sections');
  var row = findRow_(t, 'sectionId', p.sectionId);
  if (!row) throw err_('NOT_FOUND', 'ไม่พบมาตรา');
  t.sh.deleteRow(row);
  audit_(ctx.admin, 'admin.section.delete', p.sectionId);
  return true;
}

/** เพิ่มหลายมาตราพร้อมกันจากข้อความ (รูปแบบ "มาตรา 1 ...") */
function actSectionsBulk_(p, ctx) {
  var lawId = String(p.lawId || '');
  if (!lawId || !findRow_(table_('Laws'), 'lawId', lawId)) throw err_('VALIDATION', 'ไม่พบกฎหมาย');
  var items = Array.isArray(p.items) ? p.items.slice(0, 2000) : [];
  if (!items.length) throw err_('VALIDATION', 'ไม่พบมาตราที่จะเพิ่ม');
  var t = table_('Sections');
  var existing = {};
  findRows_(t, 'lawId', lawId).forEach(function (r) { existing[String(t.sh.getRange(r, t.idx['sectionId'] + 1).getValue())] = 1; });
  var added = 0, now = nowIso_();
  var rowsOut = [];
  items.forEach(function (it) {
    var no = thaiDigits_(str_(it.sectionNo, 50)).trim(), text = str_(it.text, 49000).trim();
    if (!no || !text) return;
    var base = lawId + '-' + no.replace(/\s+/g, '').replace(/[^0-9A-Za-zก-๙/._-]/g, ''), id = base, n = 2;
    while (existing[id]) { id = base + '_' + n; n++; }
    existing[id] = 1;
    var o = { sectionId: id, lawId: lawId, sectionNo: no, popularName: str_(it.popularName, 500), text: text, tags: str_(it.tags, 1000), sourceUrl: '', updatedAt: now };
    rowsOut.push(t.keys.map(function (k) { return o[k] === undefined ? '' : o[k]; }));
    added++;
  });
  if (rowsOut.length) {
    var start = t.sh.getLastRow() + 1;
    var need = start + rowsOut.length - 1 - t.sh.getMaxRows();
    if (need > 0) t.sh.insertRowsAfter(t.sh.getMaxRows(), need + 10);
    var rg = t.sh.getRange(start, 1, rowsOut.length, t.ncol);
    rg.setNumberFormat('@');
    rg.setValues(rowsOut);
  }
  audit_(ctx.admin, 'admin.section.bulk', lawId + ' | เพิ่ม ' + added + ' มาตรา');
  return { added: added };
}

/* ======================== Generic simple tables ======================== */

var SIMPLE = {
  Treaties: { key: 'treatyId', fields: ['group', 'title', 'titleTh', 'date', 'sourceUrl', 'summary'], prefix: 'T', stamp: 'updatedAt', perm: 'content', label: 'อนุสัญญา' },
  Announcements: { key: 'id', fields: ['time', 'type', 'title', 'body', 'active'], prefix: 'A', perm: 'content', label: 'ประกาศ' },
  Sources: { key: '_row', fields: ['category', 'url', 'parser', 'enabled'], perm: 'content', label: 'แหล่งข้อมูล' },
  Reports: { key: '_row', fields: ['status'], perm: 'members', label: 'รายงาน/แจ้งปัญหา', noCreate: true }
};

function simpleDef_(name) { var d = SIMPLE[name]; if (!d) throw err_('BAD_ACTION', 'ไม่รองรับตาราง ' + name); return d; }

function simpleListFn_(name) {
  return function (p, ctx) { return readRows_(name).rows.reverse(); };
}

function locateSimple_(t, def, p) {
  if (def.key === '_row') {
    var row = Number(p.row);
    if (!row || row < 2 || row > t.sh.getLastRow()) throw err_('NOT_FOUND', 'ไม่พบรายการ (ข้อมูลอาจเปลี่ยนไป กรุณารีเฟรช)');
    if (p.check) {
      var cur = getRowObj_(t, row);
      var k = Object.keys(p.check)[0];
      if (String(cur[k]) !== String(p.check[k])) throw err_('CONFLICT', 'ข้อมูลในแถวนี้เปลี่ยนไปแล้ว กรุณากดรีเฟรชก่อนแก้ไข');
    }
    return row;
  }
  var r = findRow_(t, def.key, p.id);
  if (!r) throw err_('NOT_FOUND', 'ไม่พบรายการ ' + p.id);
  return r;
}

function simpleSaveFn_(name) {
  return function (p, ctx) {
    var def = simpleDef_(name);
    var t = table_(name);
    var d = p.data || {};
    var obj = {};
    def.fields.forEach(function (k) { if (d[k] !== undefined) obj[k] = typeof d[k] === 'boolean' ? d[k] : str_(d[k], 49000); });
    if (def.stamp) obj[def.stamp] = nowIso_();
    if (p.isNew) {
      if (def.noCreate) throw err_('FORBIDDEN', 'ไม่สามารถเพิ่มรายการในตารางนี้');
      if (def.key !== '_row') {
        obj[def.key] = def.prefix + Date.now().toString(36).toUpperCase();
      }
      if (name === 'Announcements' && !obj.time) obj.time = nowIso_();
      appendRow_(t, obj);
      audit_(ctx.admin, 'admin.' + name.toLowerCase() + '.create', (obj[def.key] || '') + ' | ' + str_(obj.title || obj.url || '', 200));
      return { id: obj[def.key] || '' };
    }
    var row = locateSimple_(t, def, p);
    updateRow_(t, row, obj);
    audit_(ctx.admin, 'admin.' + name.toLowerCase() + '.update', (p.id || ('แถว ' + row)) + ' | ' + JSON.stringify(obj).substring(0, 300));
    return true;
  };
}

function simpleDeleteFn_(name) {
  return function (p, ctx) {
    var def = simpleDef_(name);
    if (def.noCreate) throw err_('FORBIDDEN', 'ไม่สามารถลบรายการในตารางนี้ (เปลี่ยนสถานะแทน)');
    var t = table_(name);
    var row = locateSimple_(t, def, p);
    var cur = getRowObj_(t, row);
    t.sh.deleteRow(row);
    audit_(ctx.admin, 'admin.' + name.toLowerCase() + '.delete', (p.id || ('แถว ' + row)) + ' | ' + str_(cur.title || cur.url || '', 200));
    return true;
  };
}

/* ======================== Website config ======================== */

var CONFIG_READONLY = ['IMPORT_STATUS', 'LAST_HEALTH', 'ONLINE_NOW', 'LAW_COUNTS', 'GUEST_NOW', 'CREATOR_PROFILE'];

function actConfigList_(p, ctx) {
  return readRows_('Config').rows.filter(function (r) { return String(r.key).indexOf('ADMIN_') !== 0 && String(r.key).trim(); })
    .map(function (r) { r.readonly = CONFIG_READONLY.indexOf(String(r.key)) >= 0; return r; });
}

function actConfigSave_(p, ctx) {
  var key = String(p.key || '').trim();
  if (!/^[A-Z][A-Z0-9_]*$/.test(key)) throw err_('VALIDATION', 'ชื่อการตั้งค่าต้องเป็นตัวอักษรภาษาอังกฤษพิมพ์ใหญ่ ตัวเลข หรือ _ เท่านั้น');
  if (key.indexOf('ADMIN_') === 0) throw err_('FORBIDDEN', 'การตั้งค่านี้เป็นของระบบหลังบ้าน');
  if (CONFIG_READONLY.indexOf(key) >= 0) throw err_('FORBIDDEN', 'การตั้งค่านี้ระบบเป็นผู้บันทึก');
  var c = configRead_();
  if (p.isNew && c.map[key]) throw err_('VALIDATION', 'มีการตั้งค่า ' + key + ' อยู่แล้ว');
  var before = c.map[key] ? c.map[key].value : '(ใหม่)';
  configSet_(key, str_(p.value, 45000), p.note !== undefined ? str_(p.note, 1000) : undefined);
  audit_(ctx.admin, 'admin.config.update', key + ': "' + str_(before, 100) + '" → "' + str_(p.value, 100) + '"');
  return true;
}

function actConfigDelete_(p, ctx) {
  var key = String(p.key || '');
  if (key.indexOf('ADMIN_') === 0 || CONFIG_READONLY.indexOf(key) >= 0) throw err_('FORBIDDEN', 'ไม่สามารถลบการตั้งค่านี้');
  var c = configRead_();
  if (!c.map[key]) throw err_('NOT_FOUND', 'ไม่พบการตั้งค่า');
  c.t.sh.deleteRow(c.map[key].row);
  audit_(ctx.admin, 'admin.config.delete', key);
  return true;
}

/* ======================== Stats ======================== */

function actStatsReport_(p, ctx) {
  var period = ['day', 'month', 'year'].indexOf(p.period) >= 0 ? p.period : 'day';
  var g = {};
  var b = function (k) { return g[k] || (g[k] = { key: k, visits: 0, mobile: 0, tablet: 0, desktop: 0, chrome: 0, safari: 0, edge: 0, firefox: 0, other: 0, logins: 0, lawOpens: 0, loginOk: 0, loginFail: 0, signups: 0, reports: 0 }); };
  readRows_('Stats').rows.forEach(function (s) {
    var t = toTime_(s.date); if (!t) return;
    var r = b(periodKey_(t, period));
    ['visits', 'mobile', 'tablet', 'desktop', 'chrome', 'safari', 'edge', 'firefox', 'other', 'logins', 'lawOpens'].forEach(function (k) { r[k] += Number(s[k]) || 0; });
  });
  readRows_('LoginLog', { tail: 10000 }).rows.forEach(function (l) {
    var t = toTime_(l.time); if (!t) return;
    var r = b(periodKey_(t, period));
    if (String(l.result) === 'SUCCESS') r.loginOk++; else r.loginFail++;
  });
  readRows_('Members', { skip: { avatar: 1, educationJson: 1, workJson: 1, adminHash: 1, personalHash: 1, salt: 1, recoveryAHash: 1, otpHash: 1, extraJson: 1 } }).rows.forEach(function (m) {
    var t = toTime_(m.createdAt); if (t) b(periodKey_(t, period)).signups++;
  });
  readRows_('Reports').rows.forEach(function (x) { var t = toTime_(x.time); if (t) b(periodKey_(t, period)).reports++; });
  return { period: period, rows: Object.keys(g).sort().reverse().map(function (k) { return g[k]; }), generatedAt: nowIso_() };
}

/* ======================== Logs ======================== */

function actAuditLog_(p, ctx) {
  var rows = readRows_('AuditLog', { tail: Math.min(Number(p.limit) || 3000, 10000) }).rows.reverse();
  if (p.adminOnly) rows = rows.filter(function (r) { return String(r.memberId).indexOf('ADMIN') === 0; });
  return rows;
}
function actErrorLog_(p, ctx) { return readRows_('ErrorLog', { tail: 1000 }).rows.reverse(); }

/* ======================== Admin management (CEO only) ======================== */

function actAdminsList_(p, ctx) {
  var all = sessAll_(), now = Date.now();
  var accs = accountsLoad_();
  return accs.filter(function (a) { return ctx.admin.role === 'ceo' || a.id === ctx.admin.id || rank_(a) < rank_(ctx.admin); }).map(function (a) {
    var sess = Object.keys(all).filter(function (th) { return all[th].adminId === a.id; }).map(function (th) {
      var s = all[th]; var seen = lastSeen_(th, s);
      return { key: th.substring(0, 12), device: s.device, os: s.os, browser: s.browser, ip: s.ip, location: s.location, createdAt: s.createdAt, lastSeen: new Date(seen).toISOString(), online: now - seen < 120000, current: th === ctx.th };
    });
    return publicAccount_(a, { sessions: sess, online: sess.some(function (s) { return s.online; }), canManage: a.id !== ctx.admin.id && canManage_(ctx.admin, a) });
  });
}

function validateAdminInput_(d, accs, selfId, needSecrets) {
  var title = str_(d.title, 30).trim(), fn = str_(d.firstName, 80).trim(), ln = str_(d.lastName, 80).trim();
  if (!title || !fn || !ln) throw err_('VALIDATION', 'กรุณากรอกคำนำหน้า ชื่อ และนามสกุลให้ครบ');
  var dupName = accs.filter(function (a) { return a.id !== selfId && a.firstName === fn && a.lastName === ln; })[0];
  if (dupName) throw err_('VALIDATION', 'มีผู้ดูแลชื่อ "' + fn + ' ' + ln + '" อยู่แล้ว (ห้ามชื่อซ้ำกัน)');
  if (d.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(d.email))) throw err_('VALIDATION', 'รูปแบบอีเมลไม่ถูกต้อง');
  if (d.phone && !/^[0-9+\-\s()]{6,20}$/.test(String(d.phone))) throw err_('VALIDATION', 'รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง');
  var pw = String(d.password || '');
  if (needSecrets || pw) {
    if (pw.length < 8) throw err_('VALIDATION', 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร');
    if (pw !== String(d.passwordConfirm || '')) throw err_('VALIDATION', 'รหัสผ่านทั้ง 2 ช่องไม่ตรงกัน');
    var dupPw = accs.filter(function (a) { return a.id !== selfId && safeEq_(hashSecret_(pw.trim(), a.salt), a.passHash); })[0];
    if (dupPw) throw err_('VALIDATION', 'รหัสผ่านนี้ซ้ำกับผู้ดูแลท่านอื่น กรุณาตั้งรหัสผ่านใหม่ (ห้ามซ้ำกัน)');
    var ed = parseJson_(configGet_('ADMIN_EDIT_LOCK', ''), null);
    if (ed && safeEq_(hashSecret_(pw.trim(), ed.salt), ed.h1)) throw err_('VALIDATION', 'รหัสผ่านเข้าสู่ระบบต้องไม่ซ้ำกับรหัสแก้ไขเว็บไซต์');
  }
  if (needSecrets || d.drink || d.snack) {
    if (!normAnswer_(d.drink) || !normAnswer_(d.snack)) throw err_('VALIDATION', 'กรุณากรอกเครื่องดื่มที่ชอบและขนมที่ชอบ (รหัสชั้นที่ 2)');
  }
  return { title: title, firstName: fn, lastName: ln };
}

function actAdminSave_(p, ctx) {
  var d = p.data || {};
  var accs = accountsLoad_();
  var me = ctx.admin;
  var role = d.role === 'special' ? 'special' : 'general';
  if (me.role !== 'ceo' && ROLE_RANK[role] >= rank_(me)) throw err_('FORBIDDEN', 'ท่านเพิ่ม/แก้ไขได้เฉพาะผู้ดูแลที่มีระดับต่ำกว่าตนเองเท่านั้น');
  var perms = (Array.isArray(d.perms) ? d.perms : ROLE_DEFAULT_PERMS[role]).filter(function (x) {
    return PERMS.indexOf(x) >= 0 && (me.role === 'ceo' || hasPerm_(me, x)); // ให้สิทธิ์ได้ไม่เกินที่ตนเองมี ยกเว้น CEO
  });
  if (p.isNew) {
    var base = validateAdminInput_(d, accs, null, true);
    var salt = randId_(24);
    var a = {
      id: 'ADM-' + Date.now().toString(36).toUpperCase() + randId_(3).toUpperCase(), role: role,
      title: base.title, firstName: base.firstName, lastName: base.lastName, gender: str_(d.gender, 20), nickname: str_(d.nickname, 50),
      position: str_(d.position, 100), phone: str_(d.phone, 30), email: str_(d.email, 120), line: str_(d.line, 80), note: str_(d.note, 500),
      perms: perms, status: d.status === 'disabled' ? 'disabled' : 'active', salt: salt,
      passHash: hashSecret_(String(d.password).trim(), salt), drinkHash: hashSecret_(normAnswer_(d.drink), salt), snackHash: hashSecret_(normAnswer_(d.snack), salt),
      createdAt: nowIso_(), createdBy: ctx.admin.id, updatedAt: nowIso_(), lastLogin: '', loginCount: 0
    };
    accs.push(a);
    accountsSave_(accs);
    audit_(ctx.admin, 'admin.account.create', a.id + ' | ' + a.title + ' ' + a.firstName + ' ' + a.lastName + ' | สิทธิ์: ' + perms.join(','));
    return publicAccount_(a);
  }
  var target = accs.filter(function (x) { return x.id === p.id; })[0];
  if (!target) throw err_('NOT_FOUND', 'ไม่พบผู้ดูแล');
  if (target.id !== me.id && !canManage_(me, target)) throw err_('FORBIDDEN', 'ท่านไม่มีสิทธิ์แก้ไขผู้ดูแลระดับนี้');
  if (target.id === me.id && me.role !== 'ceo') { d.perms = target.perms; perms = target.perms || []; role = roleOf_(target); }
  var b2 = validateAdminInput_(d, accs, target.id, false);
  target.title = b2.title; target.firstName = b2.firstName; target.lastName = b2.lastName;
  ['gender', 'nickname', 'position', 'phone', 'email', 'line', 'note'].forEach(function (k) { if (d[k] !== undefined) target[k] = str_(d[k], k === 'note' ? 500 : 120); });
  if (target.role !== 'ceo') {
    target.perms = perms;
    target.role = role;
    if (d.status === 'disabled' || d.status === 'active') target.status = d.status;
  }
  if (d.password) { target.salt = target.salt || randId_(24); target.passHash = hashSecret_(String(d.password).trim(), target.salt); }
  if (d.drink && d.snack) { target.drinkHash = hashSecret_(normAnswer_(d.drink), target.salt); target.snackHash = hashSecret_(normAnswer_(d.snack), target.salt); }
  target.updatedAt = nowIso_();
  accountsSave_(accs);
  if (target.status === 'disabled') kickAdmin_(target.id);
  audit_(ctx.admin, 'admin.account.update', target.id + ' | ' + target.firstName + ' ' + target.lastName + (d.password ? ' | เปลี่ยนรหัสผ่าน' : '') + (d.drink ? ' | เปลี่ยนรหัสชั้นที่ 2' : ''));
  return publicAccount_(target);
}

function kickAdmin_(adminId, exceptTh) {
  var all = sessAll_(), n = 0;
  Object.keys(all).forEach(function (th) { if (all[th].adminId === adminId && th !== exceptTh) { delete all[th]; cache_().remove('UL:' + th); n++; } });
  sessSave_(all);
  return n;
}

function actAdminDelete_(p, ctx) {
  var accs = accountsLoad_();
  var target = accs.filter(function (x) { return x.id === p.id; })[0];
  if (!target) throw err_('NOT_FOUND', 'ไม่พบผู้ดูแล');
  if (target.role === 'ceo') throw err_('FORBIDDEN', 'ไม่สามารถลบบัญชี CEO ได้');
  if (!canManage_(ctx.admin, target)) throw err_('FORBIDDEN', 'ท่านไม่มีสิทธิ์ลบผู้ดูแลระดับนี้');
  accountsSave_(accs.filter(function (x) { return x.id !== p.id; }));
  kickAdmin_(p.id);
  audit_(ctx.admin, 'admin.account.delete', target.id + ' | ' + target.firstName + ' ' + target.lastName);
  return true;
}

function actAdminKick_(p, ctx) {
  var target = accountsLoad_().filter(function (x) { return x.id === p.id; })[0];
  if (!target) throw err_('NOT_FOUND', 'ไม่พบผู้ดูแล');
  if (p.id !== ctx.admin.id && !canManage_(ctx.admin, target)) throw err_('FORBIDDEN', 'ท่านไม่มีสิทธิ์สั่งผู้ดูแลระดับนี้ออกจากระบบ');
  var n = kickAdmin_(p.id, p.id === ctx.admin.id ? ctx.th : null);
  audit_(ctx.admin, 'admin.account.kick', p.id + ' | บังคับออกจากระบบ ' + n + ' อุปกรณ์');
  return { kicked: n };
}

function actEditPassChange_(p, ctx) {
  var me = accountsLoad_().filter(function (a) { return a.id === ctx.admin.id; })[0];
  if (!safeEq_(hashSecret_(String(p.myPassword || '').trim(), me.salt), me.passHash)) throw err_('BAD_PASSWORD', 'รหัสผ่านเข้าสู่ระบบของท่านไม่ถูกต้อง');
  var p1 = String(p.pass1 || '').trim(), p2 = String(p.pass2 || '');
  if (p1.length < 6) throw err_('VALIDATION', 'รหัสแก้ไขชั้นที่ 1 ต้องมีอย่างน้อย 6 ตัวอักษร');
  if (p1 !== String(p.pass1Confirm || '').trim()) throw err_('VALIDATION', 'รหัสชั้นที่ 1 ทั้ง 2 ช่องไม่ตรงกัน');
  if (normAnswer_(p2).length < 4) throw err_('VALIDATION', 'รหัสชั้นที่ 2 ต้องมีอย่างน้อย 4 ตัวอักษร');
  var accs = accountsLoad_();
  if (accs.some(function (a) { return safeEq_(hashSecret_(p1, a.salt), a.passHash); })) throw err_('VALIDATION', 'รหัสแก้ไขต้องไม่ซ้ำกับรหัสผ่านเข้าสู่ระบบของผู้ดูแลท่านใด');
  var s = randId_(24);
  configSet_('ADMIN_EDIT_LOCK', JSON.stringify({ salt: s, h1: hashSecret_(p1, s), h2: hashSecret_(normAnswer_(p2), s), updatedAt: nowIso_(), updatedBy: ctx.admin.id }));
  // ยกเลิกการปลดล็อกทั้งหมดของทุกคน
  Object.keys(sessAll_()).forEach(function (th) { cache_().remove('UL:' + th); });
  audit_(ctx.admin, 'admin.editpass.change', 'เปลี่ยนรหัสแก้ไขเว็บไซต์ 2 ชั้น');
  return true;
}

function actAdminSettingsSave_(p, ctx) {
  var cur = adminSettings_();
  var d = p.data || {};
  var clamp = function (v, lo, hi, df) { v = Number(v); return isNaN(v) ? df : Math.max(lo, Math.min(hi, Math.round(v))); };
  var next = {
    editUnlockMinutes: clamp(d.editUnlockMinutes, 1, 120, cur.editUnlockMinutes),
    onlineMinutes: clamp(d.onlineMinutes, 1, 60, cur.onlineMinutes),
    loginAttempts: clamp(d.loginAttempts, 3, 20, cur.loginAttempts),
    loginLockMinutes: clamp(d.loginLockMinutes, 1, 1440, cur.loginLockMinutes),
    pollSeconds: clamp(d.pollSeconds, 3, 120, cur.pollSeconds),
    autoLock: !!d.autoLock
  };
  configSet_('ADMIN_SETTINGS', JSON.stringify(next), 'ตั้งค่าเฉพาะระบบหลังบ้านผู้ดูแล (ไม่มีผลกับหน้าเว็บไซต์)');
  audit_(ctx.admin, 'admin.settings.update', JSON.stringify(next));
  return next;
}

/* ======================== My account ======================== */

function actMeChangePassword_(p, ctx) {
  var accs = accountsLoad_();
  var me = accs.filter(function (a) { return a.id === ctx.admin.id; })[0];
  if (!safeEq_(hashSecret_(String(p.current || '').trim(), me.salt), me.passHash)) throw err_('BAD_PASSWORD', 'รหัสผ่านปัจจุบันไม่ถูกต้อง');
  var d = { title: me.title, firstName: me.firstName, lastName: me.lastName, password: p.password, passwordConfirm: p.passwordConfirm, drink: p.drink, snack: p.snack };
  if (!p.password && !(p.drink && p.snack)) throw err_('VALIDATION', 'กรุณากรอกรหัสผ่านใหม่ หรือคำตอบรหัสชั้นที่ 2 ใหม่');
  validateAdminInput_(d, accs, me.id, false);
  if (p.password) me.passHash = hashSecret_(String(p.password).trim(), me.salt);
  if (p.drink && p.snack) { me.drinkHash = hashSecret_(normAnswer_(p.drink), me.salt); me.snackHash = hashSecret_(normAnswer_(p.snack), me.salt); }
  me.updatedAt = nowIso_();
  accountsSave_(accs);
  audit_(ctx.admin, 'admin.me.credentials', (p.password ? 'เปลี่ยนรหัสผ่าน ' : '') + (p.drink ? 'เปลี่ยนรหัสชั้นที่ 2' : ''));
  return true;
}

function actMeUpdate_(p, ctx) {
  var accs = accountsLoad_();
  var me = accs.filter(function (a) { return a.id === ctx.admin.id; })[0];
  var d = p.data || {};
  ['nickname', 'phone', 'email', 'line'].forEach(function (k) { if (d[k] !== undefined) me[k] = str_(d[k], 120).trim(); });
  if (me.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(me.email)) throw err_('VALIDATION', 'รูปแบบอีเมลไม่ถูกต้อง');
  me.updatedAt = nowIso_();
  accountsSave_(accs);
  audit_(ctx.admin, 'admin.me.update', 'แก้ไขข้อมูลติดต่อของตนเอง');
  return publicAccount_(me);
}

function actMeSessions_(p, ctx) {
  return actAdminsList_(p, ctx).filter(function (a) { return a.id === ctx.admin.id; })[0];
}

/* ======================== Global search ======================== */

function actSearch_(p, ctx) {
  var q = String(p.q || '').trim().toLowerCase();
  if (q.length < 2) return [];
  var out = [];
  if (hasPerm_(ctx.admin, 'members')) {
    readRows_('Members', { skip: { avatar: 1, educationJson: 1, workJson: 1, adminHash: 1, personalHash: 1, salt: 1, recoveryAHash: 1, otpHash: 1, extraJson: 1 } }).rows.forEach(function (m) {
      if ([m.memberId, m.username, m.firstName, m.lastName, m.displayName, m.email, m.phone].join(' ').toLowerCase().indexOf(q) >= 0)
        out.push({ kind: 'member', id: m.memberId, title: m.username + ' — ' + [m.title, m.firstName, m.lastName].join(' '), sub: m.memberId + ' • ' + (m.memberType || '') });
    });
  }
  if (hasPerm_(ctx.admin, 'content')) {
    var n = 0;
    readRows_('Laws').rows.forEach(function (l) {
      if (n < 20 && (String(l.lawId) + ' ' + l.title + ' ' + l.shortName).toLowerCase().indexOf(q) >= 0) { out.push({ kind: 'law', id: l.lawId, title: l.title, sub: l.lawId + ' • ' + l.category }); n++; }
    });
    readRows_('Treaties').rows.forEach(function (t) {
      if ((String(t.title) + ' ' + t.titleTh).toLowerCase().indexOf(q) >= 0) out.push({ kind: 'treaty', id: t.treatyId, title: t.titleTh || t.title, sub: t.treatyId + ' • ' + t.group });
    });
  }
  return out.slice(0, 50);
}


/* ======================== Law database overview ======================== */

var FOREIGN_RE = /ต่างประเทศ|foreign|international|ระหว่างประเทศ|อนุสัญญา|สนธิสัญญา|convention|treaty/i;
function lawScope_(r) { return FOREIGN_RE.test(String(r.category) + ' ' + String(r.note)) ? 'foreign' : 'thai'; }

function actLawsOverview_(p, ctx) {
  var laws = readRows_('Laws').rows;
  var thai = 0, foreign = 0, cats = {}, statuses = {};
  laws.forEach(function (r) {
    if (lawScope_(r) === 'foreign') foreign++; else thai++;
    cats[r.category] = (cats[r.category] || 0) + 1;
    statuses[r.status] = (statuses[r.status] || 0) + 1;
  });
  var treaties = readRows_('Treaties').rows;
  var tThai = treaties.filter(function (t) { return /ไทย|คำแปล/.test(String(t.group)) && !/ไม่มีคำแปล/.test(String(t.group)); }).length;
  var imp = configGet_('IMPORT_STATUS', '');
  var impJson = parseJson_(String(imp).replace(/^\S+\s/, ''), null);
  return {
    laws: laws.length, thai: thai, foreign: foreign, sections: countRows_('Sections'),
    treaties: treaties.length, treatiesThai: tThai, treatiesForeign: treaties.length - tThai,
    categories: cats, statuses: statuses,
    importStatus: { raw: str_(imp, 500), at: String(imp).split(' ')[0], data: impJson },
    sources: readRows_('Sources').rows
  };
}

function actSectionGet_(p, ctx) {
  var t = table_('Sections');
  var row = findRow_(t, 'sectionId', p.sectionId);
  if (!row) throw err_('NOT_FOUND', 'ไม่พบมาตรา');
  return getRowObj_(t, row);
}

/* ======================== Chat (ผู้ใช้งาน <-> ผู้ดูแล) ======================== */

function chatTable_() {
  var ss = SpreadsheetApp.openById(ADMIN_DB_ID);
  var sh = ss.getSheetByName(CHAT_SHEET) || ss.getSheets()[0];
  if (String(sh.getRange(1, 1).getValue()).trim() === '') {
    sh.getRange(1, 1, 1, CHAT_HEADERS.length).setValues([CHAT_HEADERS]);
    try { sh.setFrozenRows(1); } catch (e) {}
  }
  var lastRow = sh.getLastRow();
  var headers = sh.getRange(1, 1, 1, CHAT_HEADERS.length).getValues()[0];
  if (String(headers[CHAT_HEADERS.length - 1]).trim() === '' && !cache_().get('CHAT_HDR')) {
    if (sh.getMaxColumns() < CHAT_HEADERS.length) sh.insertColumnsAfter(sh.getMaxColumns(), CHAT_HEADERS.length - sh.getMaxColumns());
    for (var hi = 0; hi < CHAT_HEADERS.length; hi++) if (String(headers[hi]).trim() === '') { sh.getRange(1, hi + 1).setValue(CHAT_HEADERS[hi]); headers[hi] = CHAT_HEADERS[hi]; }
    cache_().put('CHAT_HDR', '1', 21600);
  }
  var keys = headers.map(keyOf_), idx = {};
  keys.forEach(function (k, i) { idx[k] = i; });
  return { name: CHAT_SHEET, sh: sh, headers: headers, keys: keys, idx: idx, ncol: CHAT_HEADERS.length, lastRow: lastRow };
}

function chatRows_() {
  var t = chatTable_();
  if (t.lastRow < 2) return [];
  var start = Math.max(2, t.lastRow - 5000 + 1);
  return t.sh.getRange(start, 1, t.lastRow - start + 1, t.ncol).getValues()
    .filter(function (r) { return r[0] !== ''; })
    .map(function (r, i) { return rowObj_(t, r, start + i); });
}

function memberMini_(members, id) {
  var m = members[id] || {};
  return { memberId: id, username: m.username || '', name: [m.title, m.firstName, m.lastName].filter(String).join(' '), displayName: m.displayName || '', avatar: smallAvatar_(m.avatar), memberType: m.memberType || '' };
}
function smallAvatar_(a) { a = String(a || ''); return a.indexOf('data:image') === 0 && a.length < 60000 ? a : ''; }
function membersMap_() {
  var m = {};
  readRows_('Members', { skip: { educationJson: 1, workJson: 1, adminHash: 1, personalHash: 1, salt: 1, recoveryAHash: 1, otpHash: 1, extraJson: 1, socialJson: 1, privacyJson: 1, bio: 1 } })
    .rows.forEach(function (r) { m[r.memberId] = r; });
  return m;
}

/* ======================== Map / location ======================== */

function geocode_(loc) {
  var key = 'GEO:' + sha_(loc).substring(0, 24);
  var c = cache_().get(key);
  if (c) return c === 'x' ? null : c.split(',').map(Number);
  var pv = props_().getProperty(key);
  if (pv) { cache_().put(key, pv, 21600); return pv === 'x' ? null : pv.split(',').map(Number); }
  return undefined; // ยังไม่ได้ค้นหา
}
function geocodeFetch_(loc) {
  var key = 'GEO:' + sha_(loc).substring(0, 24);
  var val = 'x';
  try {
    var r = Maps.newGeocoder().setLanguage('en').geocode(loc);
    if (r && r.status === 'OK' && r.results && r.results.length) {
      var g = r.results[0].geometry.location;
      val = Number(g.lat).toFixed(4) + ',' + Number(g.lng).toFixed(4);
    }
  } catch (e) { return undefined; }
  try { props_().setProperty(key, val); } catch (e) {}
  cache_().put(key, val, 21600);
  return val === 'x' ? null : val.split(',').map(Number);
}

function actGeoPoints_(p, ctx) {
  var days = Math.max(1, Math.min(365, Number(p.days) || 30));
  var since = Date.now() - days * 86400000;
  var st = adminSettings_(), now = Date.now();
  var members = membersMap_();
  var pts = {};
  var pt = function (loc) {
    loc = String(loc || '').replace(/\s*\(.*\)\s*$/, '').trim();
    if (!loc) return null;
    return pts[loc] || (pts[loc] = { loc: loc, logins: 0, fails: 0, online: 0, sessions: 0, users: {}, ips: {} });
  };
  readRows_('LoginLog', { tail: 8000 }).rows.forEach(function (l) {
    if (toTime_(l.time) < since) return;
    var q = pt(l.location); if (!q) return;
    if (String(l.result) === 'SUCCESS') q.logins++; else q.fails++;
    if (l.memberId) q.users[l.memberId] = Math.max(q.users[l.memberId] || 0, toTime_(l.time));
    if (l.ip) q.ips[l.ip] = 1;
  });
  readRows_('Sessions', { tail: 3000 }).rows.forEach(function (s) {
    if (isTrue_(s.revoked) && toTime_(s.lastSeen) < since) return;
    var q = pt(s.location); if (!q) return;
    q.sessions++;
    if (isOnline_(s)) q.online++;
    if (s.memberId) q.users[s.memberId] = Math.max(q.users[s.memberId] || 0, toTime_(s.lastSeen));
  });
  var budget = 20, pending = 0, t0 = Date.now();
  var out = Object.keys(pts).map(function (loc) {
    var q = pts[loc];
    var c = geocode_(loc);
    if (c === undefined) {
      if (budget > 0 && Date.now() - t0 < 15000) { budget--; c = geocodeFetch_(loc); }
      if (c === undefined) { pending++; c = null; }
    }
    var parts = loc.split(',').map(function (x) { return x.trim(); });
    return {
      loc: loc, lat: c ? c[0] : null, lng: c ? c[1] : null, country: parts[parts.length - 1] || '', region: parts.length > 1 ? parts[parts.length - 2] : parts[0],
      logins: q.logins, fails: q.fails, online: q.online, sessions: q.sessions, ips: Object.keys(q.ips).length,
      users: Object.keys(q.users).sort(function (a, b) { return q.users[b] - q.users[a]; }).slice(0, 30).map(function (id) { var mm = memberMini_(members, id); mm.lastSeen = new Date(q.users[id]).toISOString(); return mm; })
    };
  });
  out.sort(function (a, b) { return (b.logins + b.sessions) - (a.logins + a.sessions); });
  return { points: out, pending: pending, days: days, ipLookup: configGet_('FLAG_IP_LOOKUP', 'on') };
}

/* ======================== Calendar ======================== */

function actCalendarMonth_(p, ctx) {
  var y = Number(p.year), mo = Number(p.month);
  if (!y || !mo || mo < 1 || mo > 12) { var d0 = new Date(); y = Number(Utilities.formatDate(d0, tz_(), 'yyyy')); mo = Number(Utilities.formatDate(d0, tz_(), 'MM')); }
  var prefix = y + '-' + (mo < 10 ? '0' : '') + mo;
  var members = membersMap_();
  var days = {};
  var day = function (k) { return days[k] || (days[k] = { date: k, events: [], users: {}, fails: 0, signups: 0 }); };
  readRows_('LoginLog', { tail: 10000 }).rows.forEach(function (l) {
    var t = toTime_(l.time); if (!t) return;
    var k = Utilities.formatDate(new Date(t), tz_(), 'yyyy-MM-dd');
    if (k.indexOf(prefix) !== 0) return;
    var d = day(k);
    var ok = String(l.result) === 'SUCCESS';
    if (!ok) d.fails++;
    if (ok && l.memberId) d.users[l.memberId] = 1;
    d.events.push({ time: l.time, kind: ok ? 'login' : 'fail', memberId: l.memberId || '', username: l.username || '', reason: l.reason || '', device: [l.device, l.os, l.browser].filter(String).join(' / '), location: l.location || '', ip: l.ip || '' });
  });
  Object.keys(members).forEach(function (id) {
    var m = members[id]; var t = toTime_(m.createdAt); if (!t) return;
    var k = Utilities.formatDate(new Date(t), tz_(), 'yyyy-MM-dd');
    if (k.indexOf(prefix) !== 0) return;
    var d = day(k); d.signups++;
    d.events.push({ time: m.createdAt, kind: 'signup', memberId: id, username: m.username || '', reason: 'สมัครสมาชิกใหม่', device: '', location: '', ip: '' });
  });
  var people = {};
  Object.keys(days).forEach(function (k) {
    var d = days[k];
    d.events.sort(function (a, b) { return toTime_(a.time) - toTime_(b.time); });
    d.userCount = Object.keys(d.users).length;
    d.users = Object.keys(d.users);
    d.users.forEach(function (id) { people[id] = 1; });
    d.events.forEach(function (e) { if (e.memberId) people[e.memberId] = 1; });
    if (d.events.length > 200) d.events = d.events.slice(-200);
  });
  var profiles = {};
  Object.keys(people).forEach(function (id) { profiles[id] = memberMini_(members, id); });
  return { year: y, month: mo, days: days, profiles: profiles };
}


/* ========================================================================
   v3 — ผู้ใช้งานออนไลน์ตามจริง / แคชความเร็ว / แจ้งเตือน / แผนที่ต่ออุปกรณ์
        บล็อกตามอีเมล / คลังกฎหมาย / รายงาน PDF รายเดือน / ปิดปรับปรุง
   ======================================================================== */



/** แคชผลลัพธ์ฝั่งเซิร์ฟเวอร์ (หมดอายุทันทีเมื่อมีการแก้ไขข้อมูล) */
function cached_(key, ttl, fn) {
  var v = versions_();
  var k = 'C3:' + key + ':' + v.data + ':' + v.sec;
  var c = cache_().get(k);
  if (c) { try { return JSON.parse(c); } catch (e) {} }
  var out = fn();
  try { var s = JSON.stringify(out); if (s.length < 95000) cache_().put(k, s, ttl); } catch (e) {}
  return out;
}

/* ---------- UserData (กล่องแจ้งเตือนของสมาชิกบนเว็บไซต์) ---------- */
function rewriteUserData_(memberId, mutate) {
  var ut = table_('UserData');
  var rows = findRows_(ut, 'memberId', memberId);
  if (!rows.length) return false;
  var parts = rows.map(function (r) { return getRowObj_(ut, r); }).sort(function (a, b) { return Number(a.part) - Number(b.part); });
  var data = parseJson_(parts.map(function (x) { return String(x.json || ''); }).join(''), null);
  if (!data || typeof data !== 'object') return false;
  if (mutate(data) === false) return false;
  var out = JSON.stringify(data);
  var size = Math.max(45000, String(parts[0].json || '').length);
  var chunks = [];
  for (var i = 0; i < out.length; i += size) chunks.push(out.substring(i, i + size));
  var rev = (Number(parts[0].rev) || 0) + 1, now = nowIso_();
  chunks.forEach(function (c, i) {
    if (i < parts.length) updateRow_(ut, parts[i]._row, { rev: rev, updatedAt: now, part: i, json: c });
    else appendRow_(ut, { memberId: memberId, rev: rev, updatedAt: now, part: i, json: c });
  });
  if (parts.length > chunks.length) deleteRowsDesc_(ut.sh, parts.slice(chunks.length).map(function (x) { return x._row; }));
  return true;
}
function pushUserNotice_(memberId, notice) {
  return rewriteUserData_(memberId, function (d) { d.notices = Array.isArray(d.notices) ? d.notices : []; d.notices.push(notice); });
}
/** ลบการแจ้งเตือนออกจากกล่องของสมาชิกทุกคน (เมื่อผู้ดูแลปิด/ลบประกาศ) */
function removeNoticeFromAll_(noticeIds) {
  var ut = table_('UserData');
  if (ut.lastRow < 2) return 0;
  var ids = readRows_('UserData', { skip: { json: 1 } }).rows.map(function (r) { return String(r.memberId); });
  var seen = {}, n = 0;
  ids.forEach(function (id) {
    if (!id || seen[id]) return; seen[id] = 1;
    try {
      if (rewriteUserData_(id, function (d) {
        if (!Array.isArray(d.notices)) return false;
        var before = d.notices.length;
        d.notices = d.notices.filter(function (x) { return noticeIds.indexOf(String(x && x.id)) < 0; });
        if (d.notices.length === before) return false;
        n++;
      }) === false) {}
    } catch (e) { logError_('notice.remove', e); }
  });
  return n;
}
function annNoticeIds_(id) { return ['ann-' + id, String(id)]; }
function queueNoticeRemoval_(ids) {
  var q = parseJson_(props_().getProperty('NOTICE_RM'), []) || [];
  ids.forEach(function (x) { if (q.indexOf(String(x)) < 0) q.push(String(x)); });
  props_().setProperty('NOTICE_RM', JSON.stringify(q.slice(-200)));
  return 0;
}
function processNoticeQueue_() {
  var q = parseJson_(props_().getProperty('NOTICE_RM'), []) || [];
  if (!q.length) return;
  props_().deleteProperty('NOTICE_RM');
  try { removeNoticeFromAll_(q); } catch (e) { logError_('notice.queue', e); queueNoticeRemoval_(q); }
}
function actAnnSave_(p, ctx) {
  var r = simpleSaveFn_('Announcements')(p, ctx);
  if (!p.isNew && p.data && p.data.active !== undefined && !(p.data.active === true || String(p.data.active).toUpperCase() === 'TRUE')) {
    var n = queueNoticeRemoval_(annNoticeIds_(p.id));
    audit_(ctx.admin, 'admin.announcements.hide', p.id + ' | ซ่อนประกาศ (ลบออกจากกล่องแจ้งเตือนสมาชิกเบื้องหลัง)');
    return { removedFrom: n };
  }
  return r;
}
function actAnnDelete_(p, ctx) {
  simpleDeleteFn_('Announcements')(p, ctx);
  var n = queueNoticeRemoval_(annNoticeIds_(p.id));
  return { removedFrom: n };
}

/* ---------- แชท: รายชื่อสมาชิกแบบแบ่งหน้า (รองรับสมาชิกจำนวนมาก) ---------- */
function actChatContacts_(p, ctx) {
  var q = String(p.q || '').trim().toLowerCase();
  var offset = Math.max(0, Number(p.offset) || 0), limit = Math.min(100, Math.max(10, Number(p.limit) || 50));
  var t = table_('Members');
  if (t.lastRow < 2) return { rows: [], total: 0 };
  var cols = ['memberId', 'username', 'title', 'firstName', 'lastName', 'displayName', 'email', 'memberType', 'blocked', 'accountStatus'];
  var idx = cols.map(function (k) { return t.idx[k]; });
  var vals = t.sh.getRange(2, 1, t.lastRow - 1, t.ncol).getValues();
  var online = {};
  readRows_('Sessions', { tail: 5000 }).rows.forEach(function (s) { if (isOnline_(s)) online[s.memberId] = 1; });
  var out = [];
  vals.forEach(function (r) {
    var o = {}; cols.forEach(function (k, i) { o[k] = idx[i] === undefined ? '' : cellOut_(r[idx[i]]); });
    if (!o.memberId) return;
    if (q && [o.memberId, o.username, o.firstName, o.lastName, o.displayName, o.email].join(' ').toLowerCase().indexOf(q) < 0) return;
    out.push({ memberId: o.memberId, username: o.username, name: [o.title, o.firstName, o.lastName].filter(String).join(' '), memberType: o.memberType, online: !!online[o.memberId], blocked: isBlocked_(o) });
  });
  out.sort(function (a, b) { return (b.online - a.online) || String(a.username).localeCompare(String(b.username)); });
  return { rows: out.slice(offset, offset + limit), total: out.length, offset: offset, limit: limit, onlineCount: Object.keys(online).length };
}

/* ---------- แผนที่: 1 อุปกรณ์ = 1 จุด (ตำแหน่งล่าสุดของอุปกรณ์นั้น) ---------- */
function actGeoDevices_(p, ctx) {
  var days = Math.max(1, Math.min(365, Number(p.days) || 30));
  var since = Date.now() - days * 86400000;
  var members = membersMap_();
  var dev = {};
  var take = function (memberId, username, d, os, br, loc, ip, time, online, geo) {
    if (!memberId || (!loc && !(geo && geo.lat))) return;
    loc = loc || (geo.lat + ', ' + geo.lng);
    var key = memberId + '|' + [d, os, br].join('/');
    var t = toTime_(time);
    var cur = dev[key];
    if (cur && cur.t >= t && !(online && !cur.online)) { if (online) cur.online = true; return; }
    dev[key] = { key: key, memberId: memberId, username: username, device: d, os: os, browser: br, loc: String(loc), ip: ip, t: t, online: online || (cur && cur.online) || false, lat: geo && geo.lat, lng: geo && geo.lng, acc: geo && geo.acc };
  };
  readRows_('LoginLog', { tail: 8000 }).rows.forEach(function (l) {
    if (String(l.result) !== 'SUCCESS' || toTime_(l.time) < since) return;
    take(l.memberId, l.username, l.device, l.os, l.browser, l.location, l.ip, l.time, false);
  });
  readRows_('Sessions', { tail: 5000 }).rows.forEach(function (s) {
    var on = isOnline_(s);
    if (!on && Math.max(toTime_(s.lastSeen), toTime_(s.createdAt)) < since) return;
    var m = members[s.memberId] || {};
    var la = Number(s.lat), ln = Number(s.lng);
    var geo = (s.lat !== '' && s.lat !== undefined && !isNaN(la) && !isNaN(ln) && (la || ln)) ? { lat: la, lng: ln, acc: s.accuracy } : null;
    take(s.memberId, m.username, s.device, s.os, s.browser, s.location, s.ip, s.activeAt || s.lastSeen || s.createdAt, on, geo);
  });
  var budget = 20, pending = 0, t0 = Date.now();
  var list = Object.keys(dev).map(function (k) {
    var x = dev[k];
    var src = (x.lat !== undefined && x.lat !== null) || /อุปกรณ์|GPS|±/.test(x.loc) ? 'gps' : 'ip';
    var acc = x.acc ? '±' + Math.round(Number(x.acc)) + ' ม.' : ((x.loc.match(/±\s*([\d,.]+)\s*(ม|m|กม|km)/) || [])[0] || '');
    var clean = x.loc.replace(/\s*\(.*\)\s*$/, '').trim();
    var c = (x.lat !== undefined && x.lat !== null) ? [Number(x.lat), Number(x.lng)] : geocode_(clean);
    if (c === undefined) {
      if (budget > 0 && Date.now() - t0 < 15000) { budget--; c = geocodeFetch_(clean); }
      if (c === undefined) { pending++; c = null; }
    }
    var mm = memberMini_(members, x.memberId);
    return { key: k, memberId: x.memberId, username: mm.username || x.username || '', name: mm.name, avatar: mm.avatar, device: x.device, os: x.os, browser: x.browser,
      place: clean, accuracy: acc, source: src, ip: x.ip, time: new Date(x.t).toISOString(), online: !!x.online, lat: c ? c[0] : null, lng: c ? c[1] : null };
  });
  list.sort(function (a, b) { return (b.online - a.online) || (toTime_(b.time) - toTime_(a.time)); });
  return { devices: list, pending: pending, days: days, ipLookup: configGet_('FLAG_IP_LOOKUP', 'on') };
}

/* ---------- บล็อกอัตโนมัติเมื่อสมัครใหม่ด้วยอีเมลเดิมของบัญชีที่ถูกบล็อก ---------- */
function normEmail_(e) {
  e = String(e || '').trim().toLowerCase();
  var m = e.match(/^([^@+]+)(\+[^@]*)?@(gmail\.com|googlemail\.com)$/);
  if (m) return m[1].replace(/\./g, '') + '@gmail.com';
  return e;
}
function blocklist_() { var l = parseJson_(configGet_('ADMIN_BLOCKLIST', ''), []); return Array.isArray(l) ? l : []; }
function blocklistSave_(l) { configSet_('ADMIN_BLOCKLIST', JSON.stringify(l.slice(-2000)), 'ข้อมูลผู้ใช้ที่ถูกบล็อก (อีเมล/ชื่อ) สำหรับบล็อกอัตโนมัติเมื่อสมัครใหม่ — ระบบหลังบ้าน'); }
function blocklistAdd_(m, reason, by) {
  var l = blocklist_().filter(function (x) { return x.memberId !== m.memberId; });
  l.push({ memberId: m.memberId, email: normEmail_(m.email), username: String(m.username || ''), name: [m.firstName, m.lastName].join(' ').trim(), phone: String(m.phone || '').replace(/\D/g, ''), reason: reason, by: by, at: nowIso_() });
  blocklistSave_(l);
}
function blocklistRemove_(memberId) { blocklistSave_(blocklist_().filter(function (x) { return x.memberId !== memberId; })); }

function autoBlockReturning_() {
  var bl = blocklist_();
  var t = table_('Members');
  var rows = readRows_('Members', { skip: { avatar: 1, educationJson: 1, workJson: 1 } }).rows;
  rows.filter(isBlocked_).forEach(function (m) { if (m.email && !bl.some(function (x) { return x.memberId === m.memberId; })) bl.push({ memberId: m.memberId, email: normEmail_(m.email), username: m.username, name: [m.firstName, m.lastName].join(' ').trim(), phone: String(m.phone || '').replace(/\D/g, ''), reason: 'บัญชีถูกบล็อก', at: '' }); });
  if (!bl.length) return 0;
  var byEmail = {}; bl.forEach(function (x) { if (x.email) byEmail[x.email] = x; });
  var n = 0;
  rows.forEach(function (m) {
    if (isBlocked_(m)) return;
    var hit = m.email && byEmail[normEmail_(m.email)];
    if (hit && hit.memberId !== m.memberId) {
      var ex = parseJson_(m.extraJson, {}) || {};
      var reason = 'บล็อกอัตโนมัติ: สมัครใหม่ด้วยอีเมลเดียวกับบัญชีที่ถูกบล็อก (' + hit.memberId + (hit.reason ? ' — ' + hit.reason : '') + ')';
      ex.adminBlock = { reason: reason, by: 'ระบบอัตโนมัติ', at: nowIso_(), until: '' };
      updateRow_(t, m._row, { blocked: 'บล็อก', accountStatus: 'ระงับ', blockReason: reason, extraJson: JSON.stringify(ex) });
      revokeMemberSessions_(m.memberId);
      blocklistAdd_(m, reason, 'ระบบอัตโนมัติ');
      audit_('ADMIN:system', 'admin.member.block', m.memberId + ' (' + m.username + ') | เหตุผล: ' + reason);
      secEvent_({ reportId: 'SEC-B' + sha_('RB|' + m.memberId).substring(0, 10).toUpperCase(), type: 'BLOCKED_RETURNING_USER', severity: 'high', memberId: m.memberId, username: m.username, detail: reason, attempts: 1, action: 'บล็อกอัตโนมัติ' });
      n++;
      return;
    }
    var phone = String(m.phone || '').replace(/\D/g, ''), name = [m.firstName, m.lastName].join(' ').trim();
    var sim = bl.filter(function (x) { return x.memberId !== m.memberId && ((phone && x.phone === phone) || (name && x.name === name)); })[0];
    if (sim) {
      var id = 'SEC-S' + sha_('SIM|' + m.memberId + '|' + sim.memberId).substring(0, 10).toUpperCase();
      var exists = readRows_('Security', { tail: 2000 }).rows.some(function (r) { return r.reportId === id; });
      if (!exists) secEvent_({ reportId: id, type: 'SIMILAR_TO_BLOCKED', severity: 'medium', memberId: m.memberId, username: m.username, detail: 'ข้อมูล' + (phone && sim.phone === phone ? 'เบอร์โทร' : 'ชื่อ-นามสกุล') + 'ตรงกับบัญชีที่ถูกบล็อก ' + sim.memberId + ' — กรุณาตรวจสอบ', attempts: 1, action: 'แนะนำ: ตรวจสอบและบล็อก' });
    }
  });
  return n;
}

/* ---------- คลังกฎหมาย: แหล่งข้อมูล + สถิติจริง + ประวัติรายวัน ---------- */
var LAW_GROUPS = { thai: 'กฎหมายไทย', foreign: 'กฎหมายต่างประเทศ', treaty_thai: 'อนุสัญญา/สนธิสัญญา (ไทย)', treaty_foreign: 'อนุสัญญา/สนธิสัญญา (ต่างประเทศ)' };
function lawSources_() {
  var l = parseJson_(configGet_('ADMIN_LAW_SOURCES', ''), null);
  if (!Array.isArray(l)) {
    l = [
      { id: 'S-SHEET-THAI', group: 'thai', name: 'ฐานข้อมูลเว็บไซต์ (ชีต Laws / Sections)', country: 'ประเทศไทย', url: 'https://docs.google.com/spreadsheets/d/' + SPREADSHEET_ID, kind: 'sheet', builtin: true },
      { id: 'S-HF-THAILAW', group: 'thai', name: 'PyThaiNLP Thai Law (แหล่งนำเข้าอัตโนมัติของเว็บไซต์)', country: 'ประเทศไทย', url: 'https://huggingface.co/datasets/pythainlp/thailaw-v1.0', kind: 'hf', builtin: true },
      { id: 'S-SHEET-FOREIGN', group: 'foreign', name: 'ฐานข้อมูลเว็บไซต์ (หมวดต่างประเทศ)', country: 'ต่างประเทศ', url: 'https://docs.google.com/spreadsheets/d/' + SPREADSHEET_ID, kind: 'sheet', builtin: true },
      { id: 'S-SHEET-TT', group: 'treaty_thai', name: 'ฐานข้อมูลเว็บไซต์ (ชีต Treaties — ฉบับภาษาไทย)', country: 'ประเทศไทย', url: 'https://treaties.mfa.go.th/', kind: 'sheet', builtin: true },
      { id: 'S-SHEET-TF', group: 'treaty_foreign', name: 'ฐานข้อมูลเว็บไซต์ (ชีต Treaties — ฉบับต่างประเทศ)', country: 'ต่างประเทศ', url: 'https://treaties.mfa.go.th/', kind: 'sheet', builtin: true }
    ];
  }
  return l;
}
function lawSourcesSave_(l) { configSet_('ADMIN_LAW_SOURCES', JSON.stringify(l), 'แหล่งข้อมูลกฎหมาย (ลิงก์/API) สำหรับหน้าคลังกฎหมายในระบบหลังบ้าน'); }
function lawStats_() { var s = parseJson_(configGet_('ADMIN_LAW_STATS', ''), {}); s.days = s.days || {}; return s; }
function lawStatsSave_(s) {
  var keys = Object.keys(s.days).sort();
  while (keys.length > 120) delete s.days[keys.shift()];
  configSet_('ADMIN_LAW_STATS', JSON.stringify(s), 'ประวัติจำนวนกฎหมาย/มาตรารายวัน (ระบบหลังบ้าน)');
}

/** นับจากชีตจริง: จำนวนฉบับ, ฉบับที่มีตัวบทแยกมาตรา, ฉบับทั้งฉบับ, จำนวนมาตรา */
function sheetLawCounts_() {
  var c = cache_().get('LAWCOUNT3');
  if (c) return JSON.parse(c);
  var laws = readRows_('Laws').rows;
  var st = table_('Sections');
  var withSec = {}, secByLaw = {};
  if (st.lastRow >= 2) {
    var col = st.sh.getRange(2, st.idx['lawId'] + 1, st.lastRow - 1, 1).getValues();
    for (var i = 0; i < col.length; i++) { var id = String(col[i][0]); if (id) secByLaw[id] = (secByLaw[id] || 0) + 1; }
  }
  var g = { thai: { laws: 0, withSections: 0, whole: 0, sections: 0, byCategory: {} }, foreign: { laws: 0, withSections: 0, whole: 0, sections: 0, byCategory: {} } };
  laws.forEach(function (r) {
    var k = lawScope_(r) === 'foreign' ? 'foreign' : 'thai';
    var x = g[k]; x.laws++;
    var n = secByLaw[r.lawId] || 0;
    if (n) { x.withSections++; x.sections += n; } else x.whole++;
    x.byCategory[r.category || 'ไม่ระบุ'] = (x.byCategory[r.category || 'ไม่ระบุ'] || 0) + 1;
  });
  var treaties = readRows_('Treaties').rows;
  var tg = {};
  treaties.forEach(function (t) { tg[t.group || 'ไม่ระบุ'] = (tg[t.group || 'ไม่ระบุ'] || 0) + 1; });
  var tThai = treaties.filter(function (t) { return /ไทย|คำแปล/.test(String(t.group)) && !/ไม่มีคำแปล/.test(String(t.group)); }).length;
  var out = { thai: g.thai, foreign: g.foreign, treaty_thai: { laws: tThai, byCategory: {} }, treaty_foreign: { laws: treaties.length - tThai, byCategory: {} }, treatyGroups: tg, totalSections: Math.max(0, st.lastRow - 1), at: nowIso_() };
  treaties.forEach(function (t) { var k = (/ไทย|คำแปล/.test(String(t.group)) && !/ไม่มีคำแปล/.test(String(t.group))) ? 'treaty_thai' : 'treaty_foreign'; out[k].byCategory[t.group || 'ไม่ระบุ'] = (out[k].byCategory[t.group || 'ไม่ระบุ'] || 0) + 1; });
  try { cache_().put('LAWCOUNT3', JSON.stringify(out), 300); } catch (e) {}
  return out;
}

function fetchSourceCount_(src) {
  var t0 = Date.now();
  try {
    if (src.kind === 'hf') {
      var m = String(src.url).match(/huggingface\.co\/datasets\/([^/?#]+\/[^/?#]+)/);
      if (!m) return { ok: false, status: 'ลิงก์ Hugging Face ไม่ถูกต้อง' };
      var r = UrlFetchApp.fetch('https://datasets-server.huggingface.co/size?dataset=' + encodeURIComponent(m[1]), { muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) return { ok: false, status: 'HTTP ' + r.getResponseCode() };
      var j = JSON.parse(r.getContentText());
      var rows = j && j.size && j.size.dataset ? Number(j.size.dataset.num_rows) : NaN;
      return isNaN(rows) ? { ok: false, status: 'ไม่พบจำนวนข้อมูลในผลลัพธ์' } : { ok: true, count: rows, status: 'ok', ms: Date.now() - t0 };
    }
    if (src.kind === 'json') {
      var r2 = UrlFetchApp.fetch(src.url, { muteHttpExceptions: true });
      if (r2.getResponseCode() !== 200) return { ok: false, status: 'HTTP ' + r2.getResponseCode() };
      var v = JSON.parse(r2.getContentText());
      String(src.path || '').split('.').filter(String).forEach(function (k) { v = v == null ? v : v[k]; });
      var cnt = Array.isArray(v) ? v.length : Number(v);
      return isNaN(cnt) ? { ok: false, status: 'ไม่พบตัวเลขที่ path "' + (src.path || '') + '"' } : { ok: true, count: cnt, status: 'ok', ms: Date.now() - t0 };
    }
    if (src.kind === 'link') {
      var r3 = UrlFetchApp.fetch(src.url, { muteHttpExceptions: true, followRedirects: true });
      return { ok: r3.getResponseCode() < 400, count: null, status: 'HTTP ' + r3.getResponseCode(), ms: Date.now() - t0 };
    }
  } catch (e) { return { ok: false, status: 'เชื่อมต่อไม่สำเร็จ: ' + str_(e.message, 120) }; }
  return { ok: true, count: null, status: 'ok' };
}

function snapshotLaw_(counts, sources) {
  var s = lawStats_();
  var day = Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
  var srcCounts = {};
  sources.forEach(function (x) { if (x.lastCount !== undefined && x.lastCount !== null) srcCounts[x.id] = x.lastCount; });
  var lc = siteLawCounts_() || {};
  s.days[day] = { t: [counts.thai.laws, counts.thai.withSections, counts.thai.whole, counts.thai.sections], f: [counts.foreign.laws, counts.foreign.withSections, counts.foreign.whole, counts.foreign.sections], tt: counts.treaty_thai.laws, tf: counts.treaty_foreign.laws, s: srcCounts,
    w: [Number(lc.thai) || 0, Number(lc.foreign) || 0, Number(lc.thaiSections) || 0, Number(lc.foreignSections) || 0] };
  lawStatsSave_(s);
  return s;
}

function lawOverviewData_() {
  var counts = sheetLawCounts_();
  var sources = lawSources_();
  sources.forEach(function (x) { if (x.kind === 'sheet') { x.lastCount = x.group === 'thai' ? counts.thai.laws : x.group === 'foreign' ? counts.foreign.laws : counts[x.group].laws; x.lastRun = counts.at; x.lastStatus = 'ok'; } });
  var stats = lawStats_();
  var imp = configGet_('IMPORT_STATUS', '');
  return { site: siteLawCounts_(), counts: counts, sources: sources, groups: LAW_GROUPS, history: stats.days, lastRefresh: stats.lastRefresh || {}, importStatus: { raw: str_(imp, 500), at: String(imp).split(' ')[0], data: parseJson_(String(imp).replace(/^\S+\s/, ''), null) } };
}
function actLawDbOverview_(p, ctx) { return lawOverviewData_(); }

function actLawDbRefresh_(p, ctx) {
  var group = LAW_GROUPS[p.group] ? p.group : '';
  cache_().remove('LAWCOUNT3');
  var api = fetchSiteLawApi_();
  var counts = sheetLawCounts_();
  var sources = lawSources_();
  sources.forEach(function (x) {
    if (group && x.group !== group) return;
    if (x.kind === 'sheet') return;
    var r = fetchSourceCount_(x);
    x.lastRun = nowIso_(); x.lastStatus = r.status;
    if (r.ok && r.count !== null && r.count !== undefined) x.lastCount = r.count;
  });
  lawSourcesSave_(sources);
  var s = snapshotLaw_(counts, sources);
  s.lastRefresh = s.lastRefresh || {};
  (group ? [group] : Object.keys(LAW_GROUPS)).forEach(function (g) { s.lastRefresh[g] = nowIso_(); });
  lawStatsSave_(s);
  audit_(ctx.admin, 'admin.lawdb.refresh', (group ? LAW_GROUPS[group] : 'ทุกหมวด') + ' | API: ' + api.status);
  var out = lawOverviewData_();
  out.apiStatus = api.status;
  return out;
}

function actLawSourceSave_(p, ctx) {
  var d = p.data || {};
  if (!LAW_GROUPS[d.group]) throw err_('VALIDATION', 'กรุณาเลือกหมวด');
  if (!/^https?:\/\//i.test(String(d.url || ''))) throw err_('VALIDATION', 'ลิงก์ต้องขึ้นต้นด้วย http:// หรือ https://');
  if (!String(d.name || '').trim()) throw err_('VALIDATION', 'กรุณาระบุชื่อแหล่งข้อมูล');
  var kind = ['hf', 'json', 'link'].indexOf(d.kind) >= 0 ? d.kind : 'link';
  var l = lawSources_();
  var x = p.id ? l.filter(function (s) { return s.id === p.id; })[0] : null;
  if (x && x.builtin) throw err_('FORBIDDEN', 'แหล่งข้อมูลหลักของระบบแก้ไขไม่ได้');
  if (!x) { x = { id: 'S-' + Date.now().toString(36).toUpperCase() }; l.push(x); }
  x.group = d.group; x.name = str_(d.name, 200).trim(); x.country = str_(d.country, 100).trim(); x.url = str_(d.url, 1000).trim(); x.kind = kind; x.path = str_(d.path, 200).trim();
  var r = fetchSourceCount_(x);
  x.lastRun = nowIso_(); x.lastStatus = r.status; if (r.ok && r.count !== null && r.count !== undefined) x.lastCount = r.count;
  lawSourcesSave_(l);
  audit_(ctx.admin, 'admin.lawdb.source.save', x.id + ' | ' + x.name + ' | ' + x.url);
  return x;
}
function actLawSourceDelete_(p, ctx) {
  var l = lawSources_();
  var x = l.filter(function (s) { return s.id === p.id; })[0];
  if (!x) throw err_('NOT_FOUND', 'ไม่พบแหล่งข้อมูล');
  if (x.builtin) throw err_('FORBIDDEN', 'แหล่งข้อมูลหลักของระบบลบไม่ได้');
  lawSourcesSave_(l.filter(function (s) { return s.id !== p.id; }));
  audit_(ctx.admin, 'admin.lawdb.source.delete', x.id + ' | ' + x.name);
  return true;
}

/* ---------- ปิดปรับปรุงเว็บไซต์ พร้อมรายละเอียด ---------- */
function actMaintenanceSet_(p, ctx) {
  var on = !!p.on;
  var d = { reason: str_(p.reason, 2000).trim(), start: str_(p.start, 40), end: str_(p.end, 40), law: str_(p.law, 3000).trim(), contact: str_(p.contact, 500).trim(), by: ctx.admin.id, at: nowIso_() };
  if (on && !d.reason) throw err_('VALIDATION', 'กรุณาระบุสาเหตุการปิดปรับปรุง');
  var f = function (v) { var t = toTime_(v); return t ? Utilities.formatDate(new Date(t), tz_(), 'd/M/') + (Number(Utilities.formatDate(new Date(t), tz_(), 'yyyy')) + 543) + ' เวลา ' + Utilities.formatDate(new Date(t), tz_(), 'HH:mm') + ' น.' : ''; };
  if (on) {
    var msg = 'เว็บไซต์คลังกฎหมาย (THAI LAW LIBRARY) ปิดปรับปรุงระบบชั่วคราว\n\n' +
      'สาเหตุ: ' + d.reason + '\n' +
      (d.start ? 'ปิดใช้งานตั้งแต่: ' + f(d.start) + '\n' : '') +
      (d.end ? 'คาดว่าจะเปิดใช้งาน: ' + f(d.end) + '\n' : 'กำหนดเปิดใช้งาน: จะแจ้งให้ทราบอีกครั้ง\n') +
      (d.law ? '\nข้อกฎหมายที่เกี่ยวข้อง:\n' + d.law + '\n' : '') +
      '\nข้อมูลของท่านยังคงได้รับการเก็บรักษาไว้ครบถ้วน' +
      (d.contact ? '\nติดต่อผู้ดูแลระบบ: ' + d.contact : '');
    configSet_('MAINTENANCE_MESSAGE', msg);
  }
  // ตั้งเวลาเริ่มล่วงหน้า: เว็บไซต์ยังเปิดอยู่และแสดงนับถอยหลัง แล้วปิดเองเมื่อถึงเวลาเริ่ม
  d.scheduled = on && toTime_(d.start) > Date.now() + 10000;
  configSet_('MAINTENANCE', on && !d.scheduled ? 'on' : 'off');
  configSet_('ADMIN_MAINT', JSON.stringify(d), 'รายละเอียดการปิดปรับปรุงล่าสุด (ระบบหลังบ้าน)');
  autoAnnounce_('maint', on, 'แจ้งปิดปรับปรุงเว็บไซต์คลังกฎหมาย', on ? 'สาเหตุ: ' + d.reason + (d.start ? '\nเริ่มปิดปรับปรุง: ' + thDT_(d.start) : '') + (d.end ? '\nคาดว่าจะเปิดใช้งาน: ' + thDT_(d.end) : '') + '\nข้อมูลของท่านยังคงได้รับการเก็บรักษาไว้ครบถ้วน ขออภัยในความไม่สะดวก' : '');
  audit_(ctx.admin, on ? 'admin.maintenance.on' : 'admin.maintenance.off', d.reason + (d.end ? ' | เปิด ' + d.end : ''));
  return { on: on, scheduled: d.scheduled, message: configGet_('MAINTENANCE_MESSAGE', '') };
}
function actMaintenanceGet_(p, ctx) {
  return { on: configGet_('MAINTENANCE', 'off') === 'on', message: configGet_('MAINTENANCE_MESSAGE', ''), detail: parseJson_(configGet_('ADMIN_MAINT', ''), {}) };
}

/* ---------- รายงาน PDF รายเดือน + คลังรายงานย้อนหลัง ---------- */
var REPORT_TYPES = { logins: 'รายงานการเข้าใช้งานเว็บไซต์', presence: 'รายงานผู้กำลังใช้งานและผู้ทดลองใช้งานเว็บไซต์', blocks: 'รายงานการบล็อก/ปฏิเสธผู้ใช้งาน', security: 'รายงานความปลอดภัยของระบบ' };
var REPORT_TYPES_EN = { logins: 'Website Access Report', presence: 'Online Members & Trial Visitors Report', blocks: 'User Blocking Report', security: 'Security Report' };
function reportFolder_() {
  var name = 'THAI LAW LIBRARY – Admin Reports (PDF)';
  var id = props_().getProperty('REPORT_FOLDER');
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  var it = DriveApp.getFoldersByName(name);
  var folder = it.hasNext() ? it.next() : DriveApp.createFolder(name);
  props_().setProperty('REPORT_FOLDER', folder.getId());
  return folder;
}
function esc_(s) { return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function thDate_(v, time) {
  var t = toTime_(v); if (!t) return '-';
  var d = new Date(t);
  var M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var s = Number(Utilities.formatDate(d, tz_(), 'd')) + ' ' + M[Number(Utilities.formatDate(d, tz_(), 'M')) - 1] + ' ' + (Number(Utilities.formatDate(d, tz_(), 'yyyy')) + 543);
  return time ? s + ' ' + Utilities.formatDate(d, tz_(), 'HH:mm') + ' น.' : s;
}
function monthLabel_(ym) { var M = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม']; var p = ym.split('-'); return M[Number(p[1]) - 1] + ' ' + (Number(p[0]) + 543); }
function inMonth_(v, ym) { var t = toTime_(v); return t && Utilities.formatDate(new Date(t), tz_(), 'yyyy-MM') === ym; }

function reportHtml_(type, ym, by) {
  var head = '<div class="hd"><img src="' + LOGO_PDF + '" alt=""><div class="th">คลังกฎหมาย — ระบบหลังบ้านผู้ดูแล</div><div class="en">THAI LAW LIBRARY — Admin Console</div>' +
    '<h1>' + esc_(REPORT_TYPES[type]) + '</h1><div class="sub">' + esc_(REPORT_TYPES_EN[type]) + ' • ประจำเดือน ' + esc_(monthLabel_(ym)) + '</div></div>';
  var meta = '<table class="meta"><tr><td>ช่วงเวลา</td><td>1 – สิ้นเดือน ' + esc_(monthLabel_(ym)) + '</td><td>จัดทำเมื่อ</td><td>' + esc_(thDate_(new Date(), true)) + '</td></tr><tr><td>จัดทำโดย</td><td>' + esc_(by) + '</td><td>แหล่งข้อมูล</td><td>ฐานข้อมูลเว็บไซต์คลังกฎหมาย (Google Sheets)</td></tr></table>';
  var body = '';
  var row = function (cells) { return '<tr>' + cells.map(function (c) { return '<td>' + esc_(c) + '</td>'; }).join('') + '</tr>'; };
  var th = function (cells) { return '<tr>' + cells.map(function (c) { return '<th>' + esc_(c) + '</th>'; }).join('') + '</tr>'; };
  if (type === 'logins') {
    var logs = readRows_('LoginLog', { tail: 20000 }).rows.filter(function (l) { return inMonth_(l.time, ym); });
    var ok = logs.filter(function (l) { return String(l.result) === 'SUCCESS'; });
    var users = {}; ok.forEach(function (l) { users[l.memberId || l.username] = 1; });
    var byDay = {};
    logs.forEach(function (l) { var k = Utilities.formatDate(new Date(toTime_(l.time)), tz_(), 'yyyy-MM-dd'); var d = byDay[k] || (byDay[k] = { ok: 0, fail: 0, u: {} }); if (String(l.result) === 'SUCCESS') { d.ok++; d.u[l.memberId || l.username] = 1; } else d.fail++; });
    body += '<h2>สรุปภาพรวม</h2><table>' + th(['รายการ', 'จำนวน']) + row(['เข้าสู่ระบบสำเร็จ (ครั้ง)', ok.length]) + row(['เข้าสู่ระบบไม่สำเร็จ (ครั้ง)', logs.length - ok.length]) + row(['ผู้ใช้งานที่เข้าใช้ (คน)', Object.keys(users).length]) + '</table>';
    body += '<h2>สรุปรายวัน</h2><table>' + th(['วันที่', 'สำเร็จ', 'ไม่สำเร็จ', 'ผู้ใช้งาน (คน)']) + Object.keys(byDay).sort().map(function (k) { var d = byDay[k]; return row([thDate_(k + 'T12:00:00+07:00'), d.ok, d.fail, Object.keys(d.u).length]); }).join('') + '</table>';
    body += '<h2>รายละเอียดการเข้าใช้งาน</h2><table>' + th(['วันเวลา', 'ผู้ใช้งาน', 'ผล', 'รายละเอียด', 'อุปกรณ์', 'IP / ตำแหน่ง']) +
      logs.map(function (l) { return row([thDate_(l.time, true), l.username + (l.memberId ? ' (' + l.memberId + ')' : ''), String(l.result) === 'SUCCESS' ? 'สำเร็จ' : 'ไม่สำเร็จ', l.reason, [l.device, l.os, l.browser].filter(String).join(' / '), [l.ip, l.location].filter(String).join(' • ')]); }).join('') + '</table>';
  } else if (type === 'presence') {
    var pd = (parseJson_(configGet_('ADMIN_PRESENCE', ''), null) || { days: {} }).days;
    var ks = Object.keys(pd).filter(function (k) { return k.substring(0, 7) === ym; }).sort();
    var sum = function (f) { return ks.reduce(function (a, k) { return a + (Number(pd[k][f]) || 0); }, 0); };
    var mx = function (f) { return ks.reduce(function (a, k) { return Math.max(a, Number(pd[k][f]) || 0); }, 0); };
    body += '<h2>สรุปภาพรวม</h2><table>' + th(['รายการ', 'สมาชิก (เข้าสู่ระบบแล้ว)', 'ผู้ทดลองใช้งาน (ไม่ได้เข้าสู่ระบบ)']) +
      row(['จำนวนคนที่ใช้งาน รวมทั้งเดือน (นับรายวัน)', sum('mu'), sum('gu')]) + row(['ใช้งานพร้อมกันสูงสุด (คน)', mx('po'), mx('pg')]) + row(['จำนวนวันที่มีการใช้งาน', ks.filter(function (k) { return pd[k].mu; }).length, ks.filter(function (k) { return pd[k].gu; }).length]) + '</table>';
    body += '<h2>ตารางที่ 1 สมาชิกที่กำลังใช้งาน (รายวัน)</h2><table>' + th(['วันที่', 'จำนวนสมาชิกที่ใช้งาน (คน)', 'ใช้งานพร้อมกันสูงสุด (คน)']) + ks.map(function (k) { return row([thDate_(k + 'T12:00:00+07:00'), pd[k].mu || 0, pd[k].po || 0]); }).join('') + '</table>';
    body += '<h2>ตารางที่ 2 ผู้ทดลองใช้งานเว็บไซต์ (รายวัน)</h2><table>' + th(['วันที่', 'จำนวนผู้ทดลองใช้งาน (คน)', 'ใช้งานพร้อมกันสูงสุด (คน)']) + ks.map(function (k) { return row([thDate_(k + 'T12:00:00+07:00'), pd[k].gu || 0, pd[k].pg || 0]); }).join('') + '</table>';
  } else if (type === 'blocks') {
    var audit = readRows_('AuditLog', { tail: 20000 }).rows.filter(function (a) { return inMonth_(a.time, ym) && /^admin\.member\.(block|unblock|lock)$/.test(String(a.action)); });
    var denied = readRows_('LoginLog', { tail: 20000 }).rows.filter(function (l) { return inMonth_(l.time, ym) && String(l.result) !== 'SUCCESS' && /บล็อก|ระงับ|ล็อก|ปฏิเสธ|block/i.test(String(l.reason)); });
    var kind = { 'admin.member.block': 'บล็อก', 'admin.member.unblock': 'ปลดบล็อก', 'admin.member.lock': 'ล็อกชั่วคราว' };
    body += '<h2>สรุปภาพรวม</h2><table>' + th(['รายการ', 'จำนวน']) +
      row(['บล็อกผู้ใช้งาน', audit.filter(function (a) { return a.action === 'admin.member.block'; }).length]) + row(['ปลดบล็อก', audit.filter(function (a) { return a.action === 'admin.member.unblock'; }).length]) +
      row(['ล็อกชั่วคราว', audit.filter(function (a) { return a.action === 'admin.member.lock'; }).length]) + row(['ปฏิเสธการเข้าใช้งานของผู้ถูกบล็อก', denied.length]) + '</table>';
    body += '<h2>รายละเอียดการบล็อกและสาเหตุ</h2><table>' + th(['วันเวลา', 'ประเภท', 'รายละเอียด / สาเหตุ', 'ดำเนินการโดย']) + audit.map(function (a) { return row([thDate_(a.time, true), kind[a.action] || a.action, a.detail, a.memberId]); }).join('') + '</table>';
    var current = readRows_('Members', { skip: { avatar: 1, educationJson: 1, workJson: 1 } }).rows.filter(isBlocked_);
    body += '<h2>บัญชีที่ถูกบล็อกอยู่ ณ วันที่จัดทำ</h2><table>' + th(['รหัสสมาชิก', 'ชื่อผู้ใช้งาน', 'อีเมล', 'สาเหตุ', 'บล็อกเมื่อ', 'ถึง']) +
      current.map(function (m) { var b = (parseJson_(m.extraJson, {}) || {}).adminBlock || {}; return row([m.memberId, m.username, m.email, b.reason || '-', thDate_(b.at, true), b.until ? thDate_(b.until, true) : 'ไม่มีกำหนด']); }).join('') + '</table>';
    body += '<h2>การปฏิเสธการเข้าใช้งาน</h2><table>' + th(['วันเวลา', 'ผู้ใช้งาน', 'รายละเอียด', 'IP / ตำแหน่ง']) + denied.map(function (l) { return row([thDate_(l.time, true), l.username, l.reason, [l.ip, l.location].filter(String).join(' • ')]); }).join('') + '</table>';
  } else {
    var sec = readRows_('Security', { tail: 20000 }).rows.filter(function (r) { return inMonth_(r.time, ym); });
    var sev = { critical: 'วิกฤต', high: 'สูง', medium: 'ปานกลาง', low: 'ต่ำ' };
    var cnt = {}; sec.forEach(function (r) { cnt[r.severity] = (cnt[r.severity] || 0) + 1; });
    body += '<h2>สรุปภาพรวม</h2><table>' + th(['ระดับ', 'จำนวนเหตุการณ์']) + ['critical', 'high', 'medium', 'low'].map(function (k) { return row([sev[k], cnt[k] || 0]); }).join('') + row(['รวม', sec.length]) + '</table>';
    body += '<h2>รายละเอียดเหตุการณ์</h2><table>' + th(['วันเวลา', 'ระดับ', 'ประเภท', 'บัญชี', 'IP / ตำแหน่ง', 'รายละเอียด', 'การดำเนินการ', 'สถานะ']) +
      sec.map(function (r) { return row([thDate_(r.time, true), sev[r.severity] || r.severity, r.type, [r.username, r.memberId].filter(String).join(' '), [r.ip, r.location].filter(String).join(' • '), r.detail, r.action, r.status]); }).join('') + '</table>';
  }
  var css = '@page{size:A4;margin:14mm 12mm}body{font-family:"Sarabun","Tahoma",sans-serif;font-size:10.5pt;color:#111}' +
    '.hd{text-align:center;margin-bottom:10px}.hd img{width:64px;height:64px;display:block;margin:0 auto 6px}.th{font-size:13pt;font-weight:bold}.en{font-size:10pt;color:#555;letter-spacing:1px}' +
    'h1{font-size:15pt;margin:10px 0 2px}.sub{color:#555}h2{font-size:12pt;margin:16px 0 6px;border-bottom:1px solid #999;padding-bottom:3px}' +
    'table{width:100%;border-collapse:collapse;margin-bottom:6px;table-layout:auto}th,td{border:1px solid #bbb;padding:4px 6px;text-align:left;vertical-align:top;word-wrap:break-word}th{background:#eee}' +
    '.meta td{border:0;padding:2px 6px}.meta td:nth-child(odd){color:#555;width:16%}.foot{margin-top:14px;font-size:9pt;color:#666;text-align:center}';
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><style>' + css + '</style></head><body>' + head + meta + body + '<div class="foot">เอกสารนี้จัดทำโดยระบบหลังบ้านผู้ดูแล คลังกฎหมาย (THAI LAW LIBRARY) — ข้อมูลตามฐานข้อมูลจริง ณ เวลาที่จัดทำ</div></body></html>';
}

function makeReport_(type, ym, by) {
  var html = reportHtml_(type, ym, by);
  var name = 'TLL-' + type + '-' + ym + '.pdf';
  var pdf = Utilities.newBlob(html, 'text/html', name.replace('.pdf', '.html')).getAs('application/pdf').setName(name);
  var folder = reportFolder_();
  var it = folder.getFilesByName(name);
  while (it.hasNext()) it.next().setTrashed(true);
  var f = folder.createFile(pdf);
  f.setDescription(JSON.stringify({ type: type, month: ym, by: by, at: nowIso_() }));
  return f;
}

function actReportGenerate_(p, ctx) {
  var type = REPORT_TYPES[p.type] ? p.type : 'logins';
  var ym = /^\d{4}-\d{2}$/.test(String(p.month)) ? p.month : Utilities.formatDate(new Date(), tz_(), 'yyyy-MM');
  var f = makeReport_(type, ym, ctx.admin.title + ' ' + ctx.admin.firstName + ' ' + ctx.admin.lastName);
  audit_(ctx.admin, 'admin.report.pdf', type + ' ' + ym);
  return { id: f.getId(), name: f.getName(), url: f.getUrl(), data: Utilities.base64Encode(f.getBlob().getBytes()) };
}
function actReportList_(p, ctx) {
  var folder = reportFolder_();
  var it = folder.getFiles(), out = [];
  while (it.hasNext()) {
    var f = it.next();
    var m = f.getName().match(/^TLL-(\w+)-(\d{4}-\d{2})\.pdf$/);
    if (!m) continue;
    out.push({ id: f.getId(), name: f.getName(), type: m[1], typeLabel: REPORT_TYPES[m[1]] || m[1], month: m[2], size: f.getSize(), created: f.getDateCreated().toISOString(), url: f.getUrl() });
  }
  out.sort(function (a, b) { return a.month < b.month ? 1 : a.month > b.month ? -1 : String(a.type).localeCompare(b.type); });
  return out;
}
function reportFile_(id) {
  var folder = reportFolder_();
  var f = DriveApp.getFileById(String(id || ''));
  var parents = f.getParents(), ok = false;
  while (parents.hasNext()) if (parents.next().getId() === folder.getId()) ok = true;
  if (!ok) throw err_('FORBIDDEN', 'ไฟล์นี้ไม่ได้อยู่ในคลังรายงาน');
  return f;
}
function actReportDownload_(p, ctx) { var f = reportFile_(p.id); return { name: f.getName(), url: f.getUrl(), data: Utilities.base64Encode(f.getBlob().getBytes()) }; }
function actReportDelete_(p, ctx) {
  var f = reportFile_(p.id);
  var name = f.getName();
  f.setTrashed(true);
  audit_(ctx.admin, 'admin.report.delete', name);
  return true;
}
/** ทุกวัน: บันทึกสถิติคลังกฎหมาย และสร้างรายงานของเดือนที่แล้วอัตโนมัติ (ถ้ายังไม่มี) */
function scheduledDaily() {
  _cfgMemo = null;
  try { var c = sheetLawCounts_(); snapshotLaw_(c, lawSources_()); } catch (e) { logError_('daily.law', e); }
  try {
    var d = new Date(); d.setDate(1); d.setDate(0);
    var ym = Utilities.formatDate(d, tz_(), 'yyyy-MM');
    var folder = reportFolder_();
    Object.keys(REPORT_TYPES).forEach(function (t) { if (!folder.getFilesByName('TLL-' + t + '-' + ym + '.pdf').hasNext()) makeReport_(t, ym, 'ระบบอัตโนมัติ (สิ้นเดือน)'); });
  } catch (e) { logError_('daily.report', e); }
}

/* ========================================================================
   v4 — เชื่อมต่อเว็บไซต์หลักเวอร์ชัน 15
   ======================================================================== */

/** กำลังใช้งานจริง = เว็บหลักรายงานว่าออนไลน์ และมีการแตะ/เลื่อน/พิมพ์ภายใน 90 วินาที */
var ACTIVE_WINDOW_MS = 2 * 60000;
/** กำลังใช้งาน: เข้าสู่ระบบ/สมัครสมาชิกแล้ว (นับทันทีตั้งแต่เข้าสู่ระบบ) และยังไม่ออกจากหน้าเว็บไซต์
 *  ออกจากหน้าเว็บไซต์ = เว็บหลักบันทึก online = FALSE หรือไม่มีความเคลื่อนไหวใดเลยเกิน 10 นาที */
function isOnline_(s) {
  if (!s || !s.memberId || isTrue_(s.revoked)) return false;
  if (s.online !== undefined && s.online !== '' && !isTrue_(s.online)) return false;
  var last = Math.max(toTime_(s.activeAt), toTime_(s.lastSeen), toTime_(s.createdAt));
  return Date.now() - last < ACTIVE_WINDOW_MS;
}
/** โหมดทดลองใช้งานกำลังเปิดอยู่จริง (เปิด และอยู่ในช่วงเวลา) */
function trialActive_() {
  var g = parseJson_(configGet_('GUEST_MODE', ''), {}) || {};
  var now = Date.now();
  return !!g.on && (!g.from || toTime_(g.from) <= now) && (!g.to || toTime_(g.to) > now);
}
function onlineSummary_() {
  var ses = readRows_('Sessions', { tail: 5000 }).rows.filter(isOnline_);
  var members = {};
  ses.forEach(function (s) { members[s.memberId] = 1; });
  var site = parseJson_(configGet_('ONLINE_NOW', ''), null);
  var count = Object.keys(members).length, sessions = ses.length, src = 'sessions';
  var sig = sha_(count + '|' + ses.map(function (s) { return String(s.tokenHash).substring(0, 12) + (s.activeAt ? '' : ''); }).sort().join(',')).substring(0, 16);
  return { members: count, sessions: sessions, sig: sig, source: src, devices: site && site.devices || null };
}

/* ---------- แชท: รวมข้อความจากชีต Chat ของเว็บหลัก + Sheet1 ของระบบหลังบ้าน (ไม่ซ้ำ) ---------- */
function siteChatRows_() {
  var sh = ss_().getSheetByName('Chat');
  if (!sh) return [];
  return readRows_('Chat', { tail: 8000 }).rows.map(function (r) {
    return { id: String(r.id || ''), time: r.time, memberId: r.memberId, username: r.username, sender: r.sender === 'member' ? 'user' : (r.sender === 'admin' ? 'admin' : 'user'), adminName: r.adminName, text: r.text, status: r.status, attach: parseJson_(r.attach, null), editedAt: r.editedAt, readAt: r.readAt || (/อ่านแล้ว/.test(String(r.status)) ? (r.editedAt || r.time) : '') };
  });
}
function allChat_() {
  var by = {}, out = [];
  siteChatRows_().forEach(function (m) { if (!m.id || by[m.id]) return; by[m.id] = m; out.push(m); });
  chatRows_().forEach(function (c) {
    var id = String(c.messageId || '');
    if (!id || by[id]) return;
    var m = { id: id, time: c.time, memberId: c.memberId, username: c.username, sender: c.sender === 'admin' ? 'admin' : 'user', adminName: c.adminName, text: c.text, status: '', delivered: isTrue_(c.delivered), attach: parseJson_(c.attach, null), readAt: c.readAt || '' };
    by[id] = m; out.push(m);
  });
  return out;
}
function actChatThreads_(p, ctx) {
  var th = {};
  var marks = readMarks_().chat;
  var get = function (id) { return th[id] || (th[id] = { memberId: id, last: null, unread: 0, count: 0, lastAdmin: toTime_(marks[id]) }); };
  var all = allChat_();
  all.forEach(function (m) { if (m.sender === 'admin') { var t = get(m.memberId); t.lastAdmin = Math.max(t.lastAdmin, toTime_(m.time)); } });
  all.forEach(function (m) {
    if (!m.memberId) return;
    var t = get(m.memberId); t.count++;
    if (!t.last || toTime_(m.time) >= toTime_(t.last.time)) t.last = { time: m.time, sender: m.sender, text: m.attach ? '[รูปภาพ/ไฟล์แนบ] ' + (m.attach.name || '') : m.text };
    if (m.sender === 'user' && toTime_(m.time) > t.lastAdmin) t.unread++;
  });
  readRows_('Reports').rows.forEach(function (r) {
    if (!r.memberId) return;
    var t = get(r.memberId); t.count++;
    if (!t.last || toTime_(r.time) >= toTime_(t.last.time)) t.last = { time: r.time, sender: 'user', text: (r.subject ? r.subject + ' — ' : '') + (r.detail || '') };
    if (/รอ/.test(String(r.status || 'รอ')) && toTime_(r.time) > t.lastAdmin) t.unread++;
  });
  if (p && p.countOnly) return { unread: Object.keys(th).reduce(function (a, k) { return a + th[k].unread; }, 0) };
  var members = membersMap_();
  var online = {};
  readRows_('Sessions', { tail: 3000 }).rows.forEach(function (s) { if (isOnline_(s)) online[s.memberId] = 1; });
  var list = Object.keys(th).map(function (id) { var t = th[id]; var mm = memberMini_(members, id); Object.keys(mm).forEach(function (k) { t[k] = mm[k]; }); t.online = !!online[id]; delete t.lastAdmin; return t; });
  list.sort(function (a, b) { return toTime_(b.last && b.last.time) - toTime_(a.last && a.last.time); });
  return { threads: list };
}
function actChatThread_(p, ctx) {
  var id = String(p.memberId || '');
  var members = membersMap_();
  if (!members[id]) throw err_('NOT_FOUND', 'ไม่พบสมาชิก');
  var msgs = [];
  readRows_('Reports').rows.forEach(function (r) {
    if (r.memberId === id) msgs.push({ id: 'R' + r._row, time: r.time, sender: 'user', text: r.detail || '', subject: r.subject || '', kind: r.kind || '', status: r.status || '', row: r._row });
  });
  allChat_().forEach(function (m) {
    if (m.memberId !== id) return;
    msgs.push({ id: m.id, time: m.time, sender: m.sender, text: m.attach && m.sender === 'admin' ? stripAttachText_(m.text) : m.text, adminName: m.adminName, status: m.status, delivered: m.sender === 'admin' ? true : undefined, readAt: m.readAt || '',
      attach: m.attach && m.attach.fileId ? { fileId: m.attach.fileId, name: m.attach.name || '', mime: m.attach.mime || '', size: m.attach.size || 0 } : null });
  });
  msgs.sort(function (a, b) { return toTime_(a.time) - toTime_(b.time); });
  // อ่านแล้ว: สมาชิกเปิดอ่าน (เว็บหลักบันทึก readAt) หรือสมาชิกตอบกลับหลังข้อความนั้น
  var lastUser = 0;
  msgs.forEach(function (x) { if (x.sender === 'user') lastUser = Math.max(lastUser, toTime_(x.time)); });
  msgs.forEach(function (x) { if (x.sender === 'admin') x.read = !!x.readAt || lastUser > toTime_(x.time); });
  var lastT = msgs.length ? msgs[msgs.length - 1].time : '';
  if (lastT && p.markRead !== false) readMarkSet_('chat', id, lastT);
  var mm = memberMini_(members, id);
  var m = members[id];
  mm.email = m.email || ''; mm.phone = m.phone || ''; mm.lastLogin = m.lastLogin || ''; mm.blocked = isBlocked_(m);
  var online = readRows_('Sessions', { tail: 3000 }).rows.some(function (s) { return s.memberId === id && isOnline_(s); });
  mm.online = online;
  return { member: mm, messages: msgs.slice(-400) };
}
/** ส่งข้อความ: เขียนลง Sheet1 ทันที (เว็บหลักอ่านจากชีตนี้) — ไม่มีขั้นตอนหนักอื่น จึงไม่ค้าง */
function actChatSend_(p, ctx) {
  var id = String(p.memberId || '');
  var text = str_(p.text, 8000).replace(/\s+$/, '');
  var att = null;
  if (p.attach && p.attach.fileId) {
    var fid = String(p.attach.fileId);
    if (!/^[\w-]{10,}$/.test(fid)) throw err_('VALIDATION', 'รหัสไฟล์ไม่ถูกต้อง');
    var af = DriveApp.getFileById(fid);
    att = { fileId: fid, name: str_(af.getName(), 200), mime: af.getMimeType(), size: af.getSize(), url: 'https://drive.google.com/file/d/' + fid + '/view' };
  }
  if (!text.trim() && !att) throw err_('VALIDATION', 'กรุณาพิมพ์ข้อความ');
  // แนบลิงก์ไฟล์ไว้ในข้อความด้วย เพื่อให้เว็บไซต์หลักแสดงได้ทันทีแม้ยังไม่อ่านคอลัมน์ไฟล์แนบ
  var sendText = att ? (text ? text + '\n' : '') + ATTACH_MARK + (/^image\//.test(att.mime) ? 'รูปภาพ' : 'ไฟล์') + ': ' + att.name + '\n' + att.url : text;
  var t = table_('Members');
  var row = findRow_(t, 'memberId', id);
  if (!row) throw err_('NOT_FOUND', 'ไม่พบสมาชิก');
  var username = String(t.sh.getRange(row, t.idx['username'] + 1).getValue());
  var adminName = ctx.admin.title + ' ' + ctx.admin.firstName + ' ' + ctx.admin.lastName;
  var msgId = 'MSG-' + Date.now().toString(36).toUpperCase() + randId_(4).toUpperCase();
  var ct = chatTable_();
  var r = Math.max(ct.lastRow, 1) + 1;
  if (r > ct.sh.getMaxRows()) ct.sh.insertRowsAfter(ct.sh.getMaxRows(), 200);
  var rg = ct.sh.getRange(r, 1, 1, 12);
  rg.setNumberFormat('@');
  rg.setValues([[msgId, nowIso_(), id, username, 'admin', ctx.admin.id, adminName, sendText, 'TRUE', str_(p.reportTime, 40), att ? JSON.stringify(att) : '', '']]);
  if (p.reportRow) {
    try {
      var rt = table_('Reports'), rr = Number(p.reportRow);
      if (rr >= 2 && rr <= rt.sh.getLastRow()) { var cur = getRowObj_(rt, rr); if (cur.memberId === id && /รอ/.test(String(cur.status || 'รอ'))) updateRow_(rt, rr, { status: 'กำลังดำเนินการ' }); }
    } catch (e) {}
  }
  audit_(ctx.admin, 'admin.chat.send', id + ' | ' + str_(text, 200) + (att ? ' | ไฟล์แนบ ' + att.name : ''));
  cache_().remove('CHAT_UNREAD');
  return { messageId: msgId, delivered: true, time: nowIso_(), attach: att };
}
var ATTACH_MARK = '📎 ';
function stripAttachText_(t) { t = String(t || ''); var i = t.indexOf(ATTACH_MARK); return i >= 0 ? t.substring(0, i).replace(/\n$/, '') : t; }
function chatFolder_() {
  var id = props_().getProperty('CHAT_FOLDER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var f = DriveApp.createFolder('THAI LAW LIBRARY — ไฟล์แนบแชท (ระบบหลังบ้าน)');
  props_().setProperty('CHAT_FOLDER', f.getId());
  return f;
}
var CHAT_MIME_OK = /^(image\/(png|jpe?g|gif|webp|heic|heif|bmp)|application\/pdf)$/i;
/** เริ่มอัปโหลดไฟล์แนบ (รูปภาพ/PDF ทุกขนาด) แบบแบ่งส่งเป็นชิ้น ผ่าน Google Drive resumable upload */
function actCreatorUploadStart_(p, ctx) {
  if (!/^image\//i.test(String(p.mime || ''))) throw err_('VALIDATION', 'รองรับเฉพาะไฟล์รูปภาพ');
  return actChatUploadStart_(p, ctx);
}
function actChatUploadStart_(p, ctx) {
  var name = str_(p.name, 200).replace(/[\\/:*?"<>|]+/g, '_') || 'file';
  var mime = String(p.mime || '');
  if (!CHAT_MIME_OK.test(mime)) throw err_('VALIDATION', 'รองรับเฉพาะไฟล์รูปภาพและ PDF');
  var size = Number(p.size) || 0;
  if (size <= 0) throw err_('VALIDATION', 'ไฟล์ว่างเปล่า');
  var folder = chatFolder_();
  var res = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id', {
    method: 'post', contentType: 'application/json; charset=UTF-8', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(size) },
    payload: JSON.stringify({ name: name, mimeType: mime, parents: [folder.getId()] })
  });
  var loc = res.getHeaders()['Location'] || res.getHeaders()['location'];
  if (res.getResponseCode() >= 300 || !loc) throw err_('UPLOAD', 'เริ่มอัปโหลดไม่สำเร็จ (HTTP ' + res.getResponseCode() + ')');
  var uid = randId_(24);
  cache_().put('UP:' + uid, JSON.stringify({ url: loc, size: size, mime: mime, admin: ctx.admin.id, name: name }), 21600);
  return { uploadId: uid, chunk: 8 * 1024 * 1024 };
}
function actChatUploadChunk_(p, ctx) {
  var info = parseJson_(cache_().get('UP:' + String(p.uploadId || '')), null);
  if (!info || info.admin !== ctx.admin.id) throw err_('UPLOAD', 'การอัปโหลดหมดอายุ กรุณาเลือกไฟล์ใหม่');
  var bytes = Utilities.base64Decode(String(p.data || ''));
  var off = Number(p.offset) || 0, end = off + bytes.length - 1;
  var res = UrlFetchApp.fetch(info.url, { method: 'put', muteHttpExceptions: true, contentType: info.mime, payload: bytes,
    headers: { 'Content-Range': 'bytes ' + off + '-' + end + '/' + info.size } });
  var code = res.getResponseCode();
  if (code === 308) return { done: false, next: end + 1 };
  if (code !== 200 && code !== 201) throw err_('UPLOAD', 'อัปโหลดไม่สำเร็จ (HTTP ' + code + ')');
  var fid = parseJson_(res.getContentText(), {}).id;
  if (!fid) throw err_('UPLOAD', 'ไม่ได้รับรหัสไฟล์');
  cache_().remove('UP:' + p.uploadId);
  try { DriveApp.getFileById(fid).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  return { done: true, fileId: fid, name: info.name, mime: info.mime, size: info.size };
}
/** เปิดรูปภาพ/ไฟล์แนบที่สมาชิกส่งมา (ตรวจว่าไฟล์อ้างอิงอยู่ในแชทจริง) */
function actChatAttach_(p, ctx) {
  var fid = String(p.fileId || '');
  if (!/^[\w-]{10,}$/.test(fid)) throw err_('VALIDATION', 'รหัสไฟล์ไม่ถูกต้อง');
  var ok = allChat_().some(function (m) { return m.attach && m.attach.fileId === fid; });
  if (!ok) throw err_('FORBIDDEN', 'ไฟล์นี้ไม่ได้อยู่ในการสนทนา');
  var f = DriveApp.getFileById(fid);
  var mime = f.getMimeType();
  if (f.getSize() > 8 * 1024 * 1024) return { url: f.getUrl(), mime: mime, name: f.getName(), tooLarge: true };
  return { mime: mime, name: f.getName(), url: f.getUrl(), data: Utilities.base64Encode(f.getBlob().getBytes()) };
}
function chatLatest_() {
  var rows = siteChatRows_().filter(function (m) { return m.sender === 'user'; });
  var last = rows.length ? rows[rows.length - 1] : null;
  return last ? { id: last.id, time: last.time, memberId: last.memberId, username: last.username, text: last.attach ? '[รูปภาพ/ไฟล์แนบ]' : str_(last.text, 120) } : null;
}

/* ---------- เครื่องหมาย "อ่านแล้ว" ของผู้ดูแล (ซิงก์ทุกอุปกรณ์) ---------- */
function readMarks_() {
  var c = cache_().get('ADM_READ');
  if (!c) { c = props_().getProperty('ADM_READ') || '{}'; try { cache_().put('ADM_READ', c, 21600); } catch (e) {} }
  var m = parseJson_(c, null) || {};
  m.chat = m.chat || {}; m.sec = m.sec || {};
  return m;
}
function readMarkSet_(kind, id, time) {
  if (toTime_(readMarks_()[kind][id]) >= toTime_(time)) return;
  var lk = bgLock_();
  if (!lk.tryLock(3000)) return;
  try {
    var m = parseJson_(props_().getProperty('ADM_READ'), null) || {};
    m.chat = m.chat || {}; m.sec = m.sec || {};
    if (toTime_(m[kind][id]) >= toTime_(time)) return;
    m[kind][id] = time;
    var s = JSON.stringify(m);
    props_().setProperty('ADM_READ', s);
    try { cache_().put('ADM_READ', s, 21600); } catch (e) {}
    cache_().remove('CHAT_UNREAD');
  } finally { lk.releaseLock(); }
}
function actSecSeen_(p, ctx) { readMarkSet_('sec', ctx.admin.id, nowIso_()); return true; }
function chatUnreadTotal_() {
  var c = cache_().get('CHAT_UNREAD');
  if (c !== null) return Number(c);
  var n = actChatThreads_({ countOnly: true }, null).unread;
  cache_().put('CHAT_UNREAD', String(n), 6);
  return n;
}

/* ---------- ผู้ทดลองใช้งานเว็บไซต์ (ไม่ได้เข้าสู่ระบบ) — เว็บหลักเขียนลง Config GUEST_NOW ---------- */
var GUEST_WINDOW_MS = 90000;
function guestRaw_() {
  var c = parseJson_(cache_().get('GUESTS'), null) || {};
  var g = parseJson_(configGet_('GUEST_NOW', ''), null) || {};
  var by = {};
  [].concat(Array.isArray(g.visitors) ? g.visitors : [], Array.isArray(c.visitors) ? c.visitors : []).forEach(function (v) {
    if (!v || !v.id) return;
    var o = by[v.id];
    if (!o || toTime_(v.activeAt || v.lastSeen) >= toTime_(o.activeAt || o.lastSeen)) by[v.id] = v;
  });
  var list = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return toTime_(b.activeAt || b.lastSeen) - toTime_(a.activeAt || a.lastSeen); });
  return { at: toTime_(c.at) > toTime_(g.at) ? c.at : (g.at || ''), list: list };
}
/** เขียนรายชื่อผู้ทดลองใช้งานจากหน่วยความจำแคชลงชีต Config แถว GUEST_NOW (ไม่เกินทุก 15 วินาที) */
function guestFlush_(force) {
  if (!force && cache_().get('GUEST_FLUSH')) return;
  var c = parseJson_(cache_().get('GUESTS'), null);
  if (!c) return;
  cache_().put('GUEST_FLUSH', '1', 15);
  var lk = bgLock_();
  if (!lk.tryLock(800)) return;
  try { _cfgMemo = null; var mg = guestRaw_(); configSet_('GUEST_NOW', JSON.stringify({ at: mg.at, visitors: mg.list.filter(function (v) { return Date.now() - toTime_(v.activeAt || v.lastSeen) < 86400000; }).slice(0, 200) }), 'ผู้ทดลองใช้งานเว็บไซต์ (ไม่ได้เข้าสู่ระบบ) — บันทึกอัตโนมัติจากส่วนเสริมของเว็บไซต์'); }
  finally { lk.releaseLock(); }
}
function guestNow_() {
  var r = guestRaw_(), now = Date.now();
  var active = r.list.filter(function (v) { return v && now - toTime_(v.activeAt || v.lastSeen) < GUEST_WINDOW_MS; });
  var sig = active.map(function (v) { return String(v.id || '').substring(0, 10); }).sort().join(',');
  return { count: active.length, sig: sha_(active.length + '|' + sig).substring(0, 12), at: r.at };
}
function actTrialVisitors_(p, ctx) {
  var r = guestRaw_(), now = Date.now();
  var list = r.list.map(function (v) {
    return { id: str_(v.id, 40), firstAt: v.firstAt || '', activeAt: v.activeAt || v.lastSeen || '', device: str_(v.device, 40), os: str_(v.os, 40), browser: str_(v.browser, 40),
      ip: str_(v.ip, 64), location: str_(v.location, 160), lat: Number(v.lat) || null, lng: Number(v.lng) || null, accuracy: Number(v.accuracy) || null,
      page: str_(v.page, 120), views: Number(v.views) || 0, screen: str_(v.screen, 30), lang: str_(v.lang, 20), accepted: !!v.accepted,
      online: now - toTime_(v.activeAt || v.lastSeen) < GUEST_WINDOW_MS };
  }).sort(function (a, b) { return toTime_(b.activeAt) - toTime_(a.activeAt); });
  return { at: r.at, visitors: list, online: list.filter(function (v) { return v.online; }).length, total: list.length,
    configured: configGet_('GUEST_NOW', null) !== null, guest: parseJson_(configGet_('GUEST_MODE', ''), { on: false }) };
}

/* ---------- บันทึกสถิติผู้ใช้งาน/ผู้ทดลองใช้งานรายวัน (ทำงานเฉพาะเมื่อมีผู้ใช้งาน) ---------- */
function recordPresence_() {
  var ses = readRows_('Sessions', { tail: 5000 }).rows.filter(isOnline_);
  var gr = guestRaw_(), now = Date.now();
  var guests = gr.list.filter(function (v) { return v && now - toTime_(v.activeAt || v.lastSeen) < GUEST_WINDOW_MS; });
  if (!ses.length && !guests.length) return;
  var day = Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
  var setKey = 'PRES:' + day;
  var set = parseJson_(cache_().get(setKey), null) || { m: {}, g: {} };
  ses.forEach(function (s) { set.m[s.memberId] = 1; });
  guests.forEach(function (v) { set.g[String(v.id || '').substring(0, 16)] = 1; });
  try { cache_().put(setKey, JSON.stringify(set), 21600); } catch (e) {}
  var log = parseJson_(configGet_('ADMIN_PRESENCE', ''), null) || { days: {} };
  var d = log.days[day] || { po: 0, pg: 0, mu: 0, gu: 0 };
  var mem = {}; ses.forEach(function (s) { mem[s.memberId] = 1; });
  d.po = Math.max(d.po, trialActive_() ? 0 : Object.keys(mem).length);
  d.pg = Math.max(d.pg, guests.length);
  d.mu = Math.max(d.mu, Object.keys(set.m).length);
  d.gu = Math.max(d.gu, Object.keys(set.g).length);
  log.days[day] = d;
  var keys = Object.keys(log.days).sort();
  while (keys.length > 800) delete log.days[keys.shift()];
  configSet_('ADMIN_PRESENCE', JSON.stringify(log), 'สถิติผู้ใช้งาน/ผู้ทดลองใช้งานรายวัน (ระบบหลังบ้าน)');
}
function actPresenceList_(p, ctx) {
  var gr = guestRaw_(), now = Date.now();
  var ses = readRows_('Sessions', { tail: 5000 }).rows.filter(isOnline_);
  var members = membersMap_();
  var online = ses.map(function (s) { var mm = memberMini_(members, s.memberId); return { memberId: s.memberId, username: mm.username, name: mm.name, device: s.device, os: s.os, browser: s.browser, ip: s.ip, location: s.location, since: s.createdAt, last: maxIso_([s.activeAt, s.lastSeen, s.createdAt]) }; });
  var guests = gr.list.filter(function (v) { return v && now - toTime_(v.activeAt || v.lastSeen) < GUEST_WINDOW_MS; }).map(function (v) { return { id: str_(v.id, 40), device: v.device || '', os: v.os || '', browser: v.browser || '', ip: v.ip || '', location: v.location || '', since: v.firstAt || '', last: v.activeAt || v.lastSeen || '', page: v.page || '' }; });
  var log = parseJson_(configGet_('ADMIN_PRESENCE', ''), null) || { days: {} };
  var tr = trialActive_();
  return { trial: tr, online: tr ? [] : online, guests: tr ? guests : [], days: log.days, at: nowIso_() };
}
function maxIso_(arr) { var t = 0; arr.forEach(function (v) { t = Math.max(t, toTime_(v)); }); return t ? new Date(t).toISOString() : ''; }

/* ---------- ล้างข้อมูลสมาชิก (รายคน / ทั้งหมด) ---------- */
var PURGE_SHEETS = ['Members', 'Sessions', 'LoginLog', 'UserData', 'Chat', 'Ratings', 'Reports'];
function purgeMembers_(ids, usernames) {
  var idSet = {}, unSet = {};
  ids.forEach(function (x) { if (x) idSet[String(x)] = 1; });
  usernames.forEach(function (x) { if (x) unSet[String(x).toLowerCase()] = 1; });
  var out = {};
  PURGE_SHEETS.forEach(function (name) {
    var sh = ss_().getSheetByName(name); if (!sh) return;
    var t = table_(name); if (t.lastRow < 2) return;
    var ci = t.idx.memberId, ui = name === 'LoginLog' ? t.idx.username : undefined;
    if (ci === undefined && ui === undefined) return;
    var n = t.lastRow - 1;
    var a = ci !== undefined ? t.sh.getRange(2, ci + 1, n, 1).getValues() : null;
    var b = ui !== undefined ? t.sh.getRange(2, ui + 1, n, 1).getValues() : null;
    var rows = [];
    for (var i = 0; i < n; i++) {
      if ((a && idSet[String(a[i][0])]) || (b && String(b[i][0]) && unSet[String(b[i][0]).toLowerCase()])) rows.push(i + 2);
    }
    if (rows.length) { deleteRowsDesc_(t.sh, rows); out[name] = rows.length; }
  });
  try {
    var ct = chatTable_();
    if (ct.lastRow >= 2) {
      var v = ct.sh.getRange(2, 3, ct.lastRow - 1, 1).getValues(), rr = [];
      v.forEach(function (x, i) { if (idSet[String(x[0])]) rr.push(i + 2); });
      if (rr.length) { deleteRowsDesc_(ct.sh, rr); out.Sheet1 = rr.length; }
    }
  } catch (e) { logError_('purge.sheet1', e); }
  var bl = blocklist_(), bl2 = bl.filter(function (x) { return !idSet[x.memberId]; });
  if (bl2.length !== bl.length) blocklistSave_(bl2);
  var m = readMarks_();
  if (Object.keys(m.chat).some(function (k) { return idSet[k]; })) {
    Object.keys(idSet).forEach(function (k) { delete m.chat[k]; });
    props_().setProperty('ADM_READ', JSON.stringify(m)); cache_().remove('ADM_READ');
  }
  cache_().remove('CHAT_UNREAD');
  return out;
}
function actMemberPurge_(p, ctx) {
  var ids = (Array.isArray(p.memberIds) ? p.memberIds : [p.memberId]).map(String).filter(function (x) { return /^[\w-]{3,60}$/.test(x); });
  if (!ids.length) throw err_('VALIDATION', 'กรุณาเลือกสมาชิก');
  var mem = readRows_('Members', { skip: { avatar: 1, educationJson: 1, workJson: 1, bio: 1 } }).rows.filter(function (m) { return ids.indexOf(String(m.memberId)) >= 0; });
  if (!mem.length) throw err_('NOT_FOUND', 'ไม่พบสมาชิกที่เลือก');
  var out = purgeMembers_(mem.map(function (m) { return m.memberId; }), mem.map(function (m) { return m.username; }));
  audit_(ctx.admin, 'admin.member.purge', mem.map(function (m) { return m.memberId + ' (' + m.username + ')'; }).join(', ').substring(0, 3000) + ' | ' + JSON.stringify(out));
  return { deleted: mem.length, rows: out };
}
function actMembersPurgeAll_(p, ctx) {
  if (String(p.confirmText || '').trim() !== 'ลบข้อมูลสมาชิกทั้งหมด') throw err_('VALIDATION', 'กรุณาพิมพ์ "ลบข้อมูลสมาชิกทั้งหมด" ให้ถูกต้องเพื่อยืนยัน');
  var me = accountsLoad_().filter(function (a) { return a.id === ctx.admin.id; })[0];
  if (!safeEq_(hashSecret_(String(p.password || '').trim(), me.salt), me.passHash)) throw err_('BAD_PASSWORD', 'รหัสผ่านเข้าสู่ระบบของท่านไม่ถูกต้อง');
  var mem = readRows_('Members', { skip: { avatar: 1, educationJson: 1, workJson: 1, bio: 1 } }).rows;
  var out = purgeMembers_(mem.map(function (m) { return m.memberId; }), mem.map(function (m) { return m.username; }));
  audit_(ctx.admin, 'admin.member.purgeAll', 'ล้างข้อมูลสมาชิกทั้งหมด ' + mem.length + ' คน | ' + JSON.stringify(out));
  securityMail_({ type: 'ADMIN_PURGE_ALL', severity: 'critical', username: ctx.admin.firstName + ' ' + ctx.admin.lastName, memberId: ctx.admin.id, ip: ctx.client.ip, location: ctx.client.location, device: [ctx.client.device, ctx.client.os, ctx.client.browser].join(' / '), detail: 'ผู้ดูแลล้างข้อมูลสมาชิกทั้งหมด ' + mem.length + ' คน', action: 'บันทึกในประวัติผู้ดูแลแล้ว' });
  return { deleted: mem.length, rows: out };
}

/* ---------- แจ้งเตือนสมาชิกอัตโนมัติ (ประกาศบนเว็บไซต์) เมื่อเปิด/ปิดทดลองใช้งานหรือปิดปรับปรุง ---------- */
function thDT_(v) { var t = toTime_(v); return t ? Utilities.formatDate(new Date(t), tz_(), 'd/M/') + (Number(Utilities.formatDate(new Date(t), tz_(), 'yyyy')) + 543) + ' เวลา ' + Utilities.formatDate(new Date(t), tz_(), 'HH:mm') + ' น.' : ''; }
function autoAnnounce_(kind, on, title, body) {
  try {
    var t = table_('Announcements');
    var id = 'AUTO-' + kind.toUpperCase();
    var row = findRow_(t, 'id', id);
    var obj = { id: id, time: nowIso_(), type: kind === 'maint' ? 'maintenance' : 'news', title: title, body: body, active: !!on };
    if (row) updateRow_(t, row, obj); else if (on) appendRow_(t, obj);
    if (!on) { try { queueNoticeRemoval_(annNoticeIds_(id)); } catch (e) {} }
  } catch (e) { logError_('autoAnnounce', e); }
}
function trialAnnounce_(g) {
  autoAnnounce_('trial', !!g.on, g.on ? 'เปิดทดลองใช้งานเว็บไซต์คลังกฎหมาย' : 'ปิดการทดลองใช้งานเว็บไซต์',
    g.on ? 'ระบบจะเปิดทดลองใช้งานเว็บไซต์' + (g.from ? ' ตั้งแต่ ' + thDT_(g.from) : '') + (g.to ? ' ถึง ' + thDT_(g.to) : '') +
      '\nระหว่างทดลองใช้งาน หน้าเข้าสู่ระบบ/สมัครสมาชิก และการแชทกับผู้ดูแลระบบจะปิดชั่วคราว ข้อมูลบัญชีสมาชิกของท่านยังคงได้รับการเก็บรักษาไว้ครบถ้วน\n' + (g.notice || 'ขออภัยในความไม่สะดวก') : 'สิ้นสุดการทดลองใช้งานแล้ว ท่านสามารถเข้าสู่ระบบหรือสมัครสมาชิกได้ตามปกติ');
}

/* ---------- ส่วนเสริมหน้าเว็บไซต์หลัก (เพิ่มเท่านั้น ไม่แก้โค้ดเดิม) ----------
 * เว็บไซต์หลักเพิ่ม 1 บรรทัด: <script src="URL ระบบหลังบ้าน?addon=1"></script>
 * - ?tll=state : ข้อมูลสาธารณะ (เวลาเซิร์ฟเวอร์ โหมดทดลอง ปิดปรับปรุง) แบบอ่านอย่างเดียว ไม่มีข้อมูลส่วนบุคคล
 * - ?tll=ping  : ผู้ทดลองใช้งานแจ้งว่ายังอยู่บนเว็บไซต์ (จำกัดความถี่ ตรวจรูปแบบทุกช่อง เก็บในแคชก่อน)
 */
function jsonp_(cb, obj) {
  cb = String(cb || '');
  var body = JSON.stringify(obj).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  if (!/^[A-Za-z_$][\w$]{0,40}$/.test(cb)) return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
  return ContentService.createTextOutput(cb + '(' + body + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
}
function publicState_() {
  var c = cache_().get('PUBSTATE');
  if (c) { var o = JSON.parse(c); o.now = nowIso_(); return o; }
  var g = parseJson_(configGet_('GUEST_MODE', ''), {}) || {};
  var md = parseJson_(configGet_('ADMIN_MAINT', ''), {}) || {};
  var sm = parseJson_(configGet_('SECTION_MAINT', ''), {}) || {};
  var now = Date.now();
  var out = {
    v: APP_VERSION,
    guest: { on: !!g.on, from: g.from || '', to: g.to || '', title: str_(g.title, 300), message: str_(g.message, 20000), notice: str_(g.notice, 20000), endMessage: str_(g.endMessage, 5000),
      disabled: Array.isArray(g.disabled) ? g.disabled : ['login', 'signup', 'chat'], announcedAt: g.announcedAt || '', active: trialActive_() },
    maint: { on: configGet_('MAINTENANCE', 'off') === 'on', scheduled: !!md.scheduled, start: md.start || '', end: md.end || '', reason: str_(md.reason, 2000) },
    sections: Object.keys(sm).filter(function (k) { var x = sm[k] || {}; return x.on || (x.scheduled && toTime_(x.start) > now); })
      .map(function (k) { var x = sm[k]; return { key: k, on: !!x.on, scheduled: !!x.scheduled, start: x.start || '', end: x.end || '', reason: str_(x.reason, 500) }; }),
    ipLookup: String(configGet_('FLAG_IP_LOOKUP', 'on')).toLowerCase() === 'on'
  };
  try { cache_().put('PUBSTATE', JSON.stringify(out), 5); } catch (e) {}
  out.now = nowIso_();
  return out;
}
function siteEndpoint_(prm) {
  var cb = prm.callback;
  try {
    if (!cache_().get('REOPEN_THROTTLE')) { cache_().put('REOPEN_THROTTLE', '1', 20); try { autoReopen_(); cache_().remove('PUBSTATE'); } catch (e) {} }
    var st = publicState_(), nw = Date.now();
    var due = (st.maint.scheduled && toTime_(st.maint.start) <= nw) || (st.guest.on && st.guest.to && toTime_(st.guest.to) <= nw && st.guest.active) ||
      st.sections.some(function (x) { return (x.scheduled && toTime_(x.start) <= nw) || (x.on && x.end && toTime_(x.end) <= nw); });
    if (due && !cache_().get('DUE_THROTTLE')) { cache_().put('DUE_THROTTLE', '1', 3); try { autoReopen_(); } catch (e) {} cache_().remove('PUBSTATE'); _cfgMemo = null; st = publicState_(); }
    if (prm.tll === 'ping' && st.guest.active) guestPing_(prm);
    if (prm.tll === 'creator') return jsonp_(cb, { ok: true, creator: publicCreator_(), state: st });
    st.creatorAt = (function () { try { var x = publicCreator_(); return x.on ? (x.updatedAt || '1') : ''; } catch (e) { return ''; } })();
    return jsonp_(cb, { ok: true, state: st });
  } catch (e) { return jsonp_(cb, { ok: false }); }
}
function guestPing_(prm) {
  var id = String(prm.id || '');
  if (!/^G-[A-Za-z0-9]{8,32}$/.test(id)) return;
  var rk = 'GP:' + id;
  if (cache_().get(rk)) return; // จำกัด 1 ครั้งต่อ 4 วินาทีต่ออุปกรณ์
  cache_().put(rk, '1', 4);
  var clean = function (v, n) { return str_(v, n).replace(/[<>"'`\u0000-\u001f]/g, ''); };
  var num = function (v, lo, hi) { v = Number(v); return isFinite(v) && v >= lo && v <= hi ? v : null; };
  var lk = bgLock_();
  if (!lk.tryLock(1500)) return;
  try {
    var c = parseJson_(cache_().get('GUESTS'), null);
    if (!c) c = { at: '', visitors: [] };
    var now = nowIso_(), list = c.visitors.filter(function (v) { return v && v.id !== id && Date.now() - toTime_(v.activeAt) < 86400000; });
    var prev = c.visitors.filter(function (v) { return v && v.id === id; })[0] || {};
    list.unshift({ id: id, firstAt: prev.firstAt || now, activeAt: now, device: clean(prm.device, 40), os: clean(prm.os, 40), browser: clean(prm.browser, 40),
      ip: clean(prm.ip, 64) || prev.ip || '', location: clean(prm.loc, 160) || prev.location || '', lat: num(prm.lat, -90, 90), lng: num(prm.lng, -180, 180), accuracy: num(prm.acc, 0, 100000),
      page: clean(prm.page, 120), views: Math.max(Number(prev.views) || 0, num(prm.views, 0, 100000) || 0), screen: clean(prm.screen, 30), lang: clean(prm.lang, 20), accepted: prm.acc2 === '1' || !!prev.accepted });
    c = { at: now, visitors: list.slice(0, 300) };
    var j = JSON.stringify(c);
    while (j.length > 95000 && c.visitors.length > 10) { c.visitors = c.visitors.slice(0, Math.floor(c.visitors.length * 0.8)); j = JSON.stringify(c); }
    cache_().put('GUESTS', j, 21600);
  } finally { lk.releaseLock(); }
  guestFlush_(false);
}
var _addonJs = null;
function addonScript_() {
  var url = '';
  try { url = ScriptApp.getService().getUrl(); } catch (e) {}
  var js = '/* THAI LAW LIBRARY — ส่วนเสริมจากระบบหลังบ้าน v' + APP_VERSION + ' */\n(' + tllSiteAddon_.toString() + ')(' + JSON.stringify(url) + ');';
  return ContentService.createTextOutput(js).setMimeType(ContentService.MimeType.JAVASCRIPT);
}

/* ======================== ส่วนเสริมหน้าเว็บไซต์หลัก (โค้ดฝั่งเบราว์เซอร์) ========================
 * ฟังก์ชันนี้ไม่ทำงานบนเซิร์ฟเวอร์ — ระบบส่งข้อความของฟังก์ชันให้เบราว์เซอร์ของหน้าเว็บไซต์หลักเท่านั้น
 * ทำงานแยกใน Shadow DOM จึงไม่กระทบรูปแบบ/เนื้อหาเดิมของเว็บไซต์ และหยุดเงียบทันทีถ้าเกิดข้อผิดพลาด */
function tllSiteAddon_(API) {
  if (!API || window.__tllAddon) return;
  window.__tllAddon = 1;
  var W = window, D = document;
  var LS = { get: function (k) { try { return W.localStorage.getItem('tlladd.' + k); } catch (e) { return null; } }, set: function (k, v) { try { W.localStorage.setItem('tlladd.' + k, v); } catch (e) {} } };
  var creatorAt = null, creator = null, cHost = null;
  var st = null, skew = 0, host = null, root = null, ui = {}, tickT = null, pollT = null, cbN = 0, wasActive = false, endShown = false, hiddenEls = [], views = 1, ready = false;
  var gid = LS.get('gid');
  if (!gid || !/^G-[A-Za-z0-9]{8,32}$/.test(gid)) { gid = 'G-'; var c = 'abcdefghijklmnopqrstuvwxyz0123456789'; for (var i = 0; i < 20; i++) gid += c.charAt(Math.floor(Math.random() * c.length)); LS.set('gid', gid); }
  function safe(fn) { return function () { try { return fn.apply(this, arguments); } catch (e) { try { console.warn('TLL addon', e); } catch (x) {} } }; }
  function now() { return Date.now() + skew; }
  function t(v) { var x = Date.parse(v || ''); return isNaN(x) ? 0 : x; }
  function ua() {
    var u = navigator.userAgent || '', o = { device: 'คอมพิวเตอร์', os: '', browser: '' };
    if (/iPad|Tablet/i.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)) o.device = 'แท็บเล็ต'; else if (/Mobi|iPhone|Android/i.test(u)) o.device = 'โทรศัพท์มือถือ';
    o.os = /iPhone|iPad|iOS/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? 'iOS/iPadOS' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac OS/.test(u) ? 'macOS' : /Linux/.test(u) ? 'Linux' : '';
    o.browser = /Edg\//.test(u) ? 'Edge' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /FxiOS|Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : '';
    return o;
  }
  var net = { ip: '', loc: '' };
  function jsonp(params, cb) {
    var name = '__tllcb' + (++cbN) + '_' + Math.floor(Math.random() * 1e6), s = D.createElement('script'), done = false, t0 = Date.now();
    var q = []; for (var k in params) if (params[k] !== undefined && params[k] !== null && params[k] !== '') q.push(encodeURIComponent(k) + '=' + encodeURIComponent(params[k]));
    var fin = function (data) { if (done) return; done = true; try { delete W[name]; } catch (e) { W[name] = undefined; } if (s.parentNode) s.parentNode.removeChild(s); cb(data, (Date.now() - t0) / 2); };
    W[name] = fin;
    s.src = API + (API.indexOf('?') < 0 ? '?' : '&') + q.join('&') + '&callback=' + name;
    s.async = true; s.onerror = function () { fin(null); };
    setTimeout(function () { fin(null); }, 12000);
    (D.head || D.documentElement).appendChild(s);
  }
  function poll() {
    clearTimeout(pollT);
    var g = st && st.guest, p = { tll: 'state' };
    if (ready && g && g.active && !loggedInGuess()) { var o = ua(); p = { tll: 'ping', id: gid, device: o.device, os: o.os, browser: o.browser, ip: net.ip, loc: net.loc, page: (D.title || '').slice(0, 100), views: views, screen: (screen.width || 0) + 'x' + (screen.height || 0), lang: navigator.language || '', acc2: LS.get('acc.' + (g.announcedAt || g.from)) ? '1' : '' }; }
    jsonp(p, safe(function (r, half) {
      if (r && r.ok && r.state) { st = r.state; var sv = t(st.now); if (sv) skew = sv + half - Date.now(); render(); }
      pollT = setTimeout(poll, D.hidden ? 30000 : 4000);
      if (st && (st.creatorAt || '') !== creatorAt) { creatorAt = st.creatorAt || ''; loadCreator(); }
    }));
  }
  function loggedInGuess() { return false; }
  function fmtLeft(ms) { var s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400); s %= 86400; var h = Math.floor(s / 3600); s %= 3600; var m = Math.floor(s / 60); s %= 60; return (d ? d + ' วัน ' : '') + ('0' + h).slice(-2) + ':' + ('0' + m).slice(-2) + ':' + ('0' + s).slice(-2); }
  function fmtDT(v) { var x = t(v); if (!x) return '—'; try { return new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(x)) + ' น.'; } catch (e) { return new Date(x).toLocaleString(); } }
  var DIS = { login: 'เข้าสู่ระบบ', signup: 'สมัครสมาชิก', chat: 'แชท/สนทนากับผู้ดูแลระบบ', ai: 'ผู้ช่วย AI', save: 'บันทึก/รายการโปรด' };
  var SEC = { content: 'เนื้อหาทั้งหมด', thai: 'กฎหมายไทย', foreign: 'กฎหมายต่างประเทศ', deka: 'คำพิพากษาฎีกา', treaties: 'อนุสัญญา/สนธิสัญญา', tools: 'เครื่องมือ', ai: 'ผู้ช่วย AI', chat: 'แชทกับผู้ดูแล', horo: 'ดูดวงโหราศาสตร์', rating: 'ให้คะแนน' };
  function secName(k) { var p = String(k).split(':'); return (SEC[p[0]] || p[0]) + (p[1] ? ' (' + p.slice(1).join(':') + ')' : ''); }
  var CSS = ':host{all:initial}*{box-sizing:border-box;font-family:"Sarabun","Noto Sans Thai","Prompt",system-ui,-apple-system,sans-serif}' +
    '.dock{position:fixed;right:max(12px,env(safe-area-inset-right));top:calc(76px + env(safe-area-inset-top));z-index:2147483000;display:flex;flex-direction:column;align-items:flex-end;gap:8px;pointer-events:none}' +
    '.pill{pointer-events:auto;display:flex;align-items:center;gap:10px;background:#111113;color:#fff;border-radius:16px;padding:9px 14px;box-shadow:0 10px 30px rgba(0,0,0,.22);font-size:13px;line-height:1.25;border:1px solid #27272a;animation:in .45s cubic-bezier(.16,1,.3,1) both;max-width:min(360px,calc(100vw - 24px))}' +
    '.pill b{font-size:20px;font-variant-numeric:tabular-nums;color:#fb923c;letter-spacing:.02em;white-space:nowrap}.pill .l{opacity:.85}.pill.warn{background:#7c2d12;border-color:#9a3412}.pill.warn b{color:#fed7aa}' +
    '.next{pointer-events:auto;border:0;cursor:pointer;background:#f07c1e;color:#fff;font-weight:700;font-size:15px;border-radius:14px;padding:11px 18px;box-shadow:0 10px 26px rgba(240,124,30,.35);display:flex;align-items:center;gap:8px;animation:in .45s cubic-bezier(.16,1,.3,1) both}' +
    '.next:active,.btn:active{transform:scale(.97)}' +
    '@keyframes in{from{opacity:0;transform:translateY(-8px) scale(.97)}}' +
    '.ov{position:fixed;inset:0;z-index:2147483600;background:rgba(10,10,12,.5);display:flex;align-items:center;justify-content:center;padding:16px;animation:fade .25s ease both}@keyframes fade{from{opacity:0}}' +
    '.md{background:#fff;color:#18181b;border-radius:22px;width:min(620px,100%);max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);display:flex;flex-direction:column;box-shadow:0 30px 80px rgba(0,0,0,.35);animation:pop .35s cubic-bezier(.16,1,.3,1) both;overflow:hidden}@keyframes pop{from{opacity:0;transform:translateY(14px) scale(.97)}}' +
    '.hd{display:flex;align-items:flex-start;gap:12px;padding:18px 18px 10px}.hd h3{margin:0;font-size:18px;flex:1;line-height:1.35}.x{border:0;background:#f4f4f5;border-radius:12px;width:38px;height:38px;cursor:pointer;font-size:20px;line-height:1;color:#3f3f46;flex:none}' +
    '.bd{padding:4px 18px 12px;overflow:auto;-webkit-overflow-scrolling:touch;font-size:14.5px;line-height:1.7;white-space:pre-wrap;overscroll-behavior:contain}' +
    '.cd{background:#111113;color:#fff;border-radius:16px;padding:12px 14px;margin:6px 0 12px;display:flex;flex-wrap:wrap;gap:4px 14px;align-items:baseline;white-space:normal}.cd b{font-size:26px;color:#fb923c;font-variant-numeric:tabular-nums}' +
    '.kv{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:0 0 12px;white-space:normal}.kv span:nth-child(odd){color:#71717a}' +
    '.dis{background:#fff7ed;color:#9a3412;border-radius:14px;padding:10px 12px;margin:0 0 12px;white-space:normal}' +
    '.ft{display:flex;justify-content:space-between;gap:10px;padding:12px 18px 16px;border-top:1px solid #e4e4e7}' +
    '.btn{border:1px solid #d4d4d8;background:#fff;color:#18181b;border-radius:14px;padding:11px 18px;font-size:15px;font-weight:600;cursor:pointer;min-width:110px}.btn.pri{background:#111113;color:#fff;border-color:#111113}' +
    '@media (prefers-color-scheme:dark){.md{background:#18181b;color:#f4f4f5}.x{background:#27272a;color:#e4e4e7}.ft{border-color:#27272a}.btn{background:#27272a;color:#f4f4f5;border-color:#3f3f46}.btn.pri{background:#f4f4f5;color:#111;border-color:#f4f4f5}.dis{background:#431407;color:#fed7aa}.kv span:nth-child(odd){color:#a1a1aa}}' +
    '@media (max-width:600px){.dock{top:calc(64px + env(safe-area-inset-top))}.pill b{font-size:17px}.btn{min-width:0;flex:1}}' +
    '@media (prefers-reduced-motion:reduce){*{animation:none!important}}';
  function el(tag, cls, text) { var e = D.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function mount() {
    if (host && host.isConnected) return true;
    if (!D.body) return false;
    host = el('div'); host.id = 'tll-addon'; host.setAttribute('data-tll', '1');
    root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    var sty = el('style'); sty.textContent = CSS; root.appendChild(sty);
    ui.dock = el('div', 'dock'); root.appendChild(ui.dock);
    D.body.appendChild(host);
    return true;
  }
  var modalOpen = null;
  function modal(o) {
    if (modalOpen) return;
    var ov = el('div', 'ov'), md = el('div', 'md'), hd = el('div', 'hd'), x = el('button', 'x', '×'), bd = el('div', 'bd'), ft = el('div', 'ft');
    md.setAttribute('role', 'dialog'); md.setAttribute('aria-modal', 'true'); x.setAttribute('aria-label', 'ปิด');
    hd.appendChild(el('h3', '', o.title)); hd.appendChild(x);
    (o.body || []).forEach(function (n) { if (n) bd.appendChild(n); });
    var cancel = el('button', 'btn', o.cancel || 'ยกเลิก'), ok = el('button', 'btn pri', o.ok || 'ตกลง');
    if (o.noCancel) cancel.style.visibility = 'hidden';
    ft.appendChild(cancel); ft.appendChild(ok);
    md.appendChild(hd); md.appendChild(bd); md.appendChild(ft); ov.appendChild(md); root.appendChild(ov);
    modalOpen = ov;
    var close = function (res) { if (!modalOpen) return; modalOpen = null; if (ov.parentNode) ov.parentNode.removeChild(ov); if (o.onClose) safe(o.onClose)(res); };
    x.onclick = function () { close(false); }; cancel.onclick = function () { close(false); }; ok.onclick = function () { close(true); };
    ov.addEventListener('click', function (e) { if (e.target === ov && !o.sticky) close(false); });
    setTimeout(function () { try { ok.focus(); } catch (e) {} }, 50);
    return { close: close, bd: bd };
  }
  function countdownBox(label, target) {
    var b = el('div', 'cd'), v = el('b', '', fmtLeft(target - now()));
    b.appendChild(el('span', '', label)); b.appendChild(v);
    var iv = setInterval(function () { if (!b.isConnected) { clearInterval(iv); return; } v.textContent = fmtLeft(target - now()); }, 1000);
    return b;
  }
  function kv(rows) { var g = el('div', 'kv'); rows.forEach(function (r) { g.appendChild(el('span', '', r[0])); g.appendChild(el('span', '', r[1])); }); return g; }
  /* ---------- ซ่อนปุ่ม/ส่วนที่ปิดระหว่างทดลองใช้งาน (คืนค่าเดิมเมื่อสิ้นสุด) ---------- */
  var MATCH = { login: /^\s*(เข้าสู่ระบบ|ล็อกอิน|login|sign\s*in)\s*$/i, signup: /^\s*(สมัครสมาชิก|ลงทะเบียน|sign\s*up|register)\s*$/i, chat: /(แชท|สนทนากับผู้ดูแล|ติดต่อผู้ดูแล|chat)/i, ai: /ผู้ช่วย\s*AI/i, save: /^(บันทึก|รายการโปรด)$/ };
  function applyHide(list) {
    var want = {}; (list || []).forEach(function (k) { if (MATCH[k]) want[k] = 1; });
    var keys = Object.keys(want);
    hiddenEls = hiddenEls.filter(function (e) { if (!e.isConnected) return false; if (!keys.length) { e.style.display = e.getAttribute('data-tll-d') || ''; e.removeAttribute('data-tll-hide'); return false; } return true; });
    if (!keys.length) return;
    var cands = D.querySelectorAll('button,a,[role="button"],[role="tab"],[role="menuitem"]');
    for (var i = 0; i < cands.length; i++) {
      var e = cands[i]; if (e.getAttribute('data-tll-hide') || (host && host.contains(e))) continue;
      var txt = (e.textContent || '').replace(/\s+/g, ' ').trim(); if (!txt || txt.length > 40) continue;
      for (var j = 0; j < keys.length; j++) if (MATCH[keys[j]].test(txt)) { e.setAttribute('data-tll-hide', keys[j]); e.setAttribute('data-tll-d', e.style.display || ''); e.style.display = 'none'; hiddenEls.push(e); break; }
    }
  }
  var mo = null;
  function watchDom(on) {
    if (on && !mo && W.MutationObserver) { var tmo = null; mo = new MutationObserver(function () { clearTimeout(tmo); tmo = setTimeout(safe(function () { if (st && st.guest && st.guest.active) applyHide(st.guest.disabled); }), 120); }); mo.observe(D.body, { childList: true, subtree: true }); }
    if (!on && mo) { mo.disconnect(); mo = null; }
  }
  /* ---------- ป๊อปอัพ ---------- */
  function trialDetails() {
    var g = st.guest, key = 'acc.' + (g.announcedAt || g.from);
    var dis = (g.disabled || []).map(function (k) { return DIS[k] || k; });
    modal({ title: g.title || 'ทดลองใช้งานเว็บไซต์คลังกฎหมาย', ok: 'ยอมรับและเข้าใช้งาน', cancel: 'ยกเลิก',
      body: [countdownBox('เหลือเวลาทดลองใช้งาน', t(g.to)), kv([['เริ่มทดลองใช้งาน', fmtDT(g.from)], ['สิ้นสุดการทดลองใช้งาน', fmtDT(g.to)]]),
        dis.length ? el('div', 'dis', 'ส่วนที่ปิดชั่วคราวระหว่างทดลองใช้งาน: ' + dis.join(', ') + '\nเนื่องจากอยู่ในช่วงทดลองใช้งานเว็บไซต์ ซึ่งเปิดให้บุคคลทั่วไปเข้าชมโดยไม่ต้องเข้าสู่ระบบ ระบบจึงปิดการเข้าสู่ระบบ การสมัครสมาชิก และการสนทนากับผู้ดูแลระบบไว้ก่อน เพื่อความปลอดภัยของข้อมูลสมาชิก ส่วนนี้จะกลับมาใช้งานได้ตามปกติเมื่อสิ้นสุดการทดลองใช้งาน') : null,
        el('div', '', g.message || '')],
      onClose: function (ok) { if (ok) { LS.set(key, '1'); poll(); } render(); } });
  }
  function noticePopup(kind, title, text, target, label, key) {
    if (LS.get(key)) return;
    modal({ title: title, ok: 'ตกลง รับทราบ', cancel: 'ยกเลิก', body: [countdownBox(label, target), el('div', '', text)], onClose: function () { LS.set(key, '1'); } });
  }
  function endPopup() {
    var g = st.guest; endShown = true;
    modal({ title: 'หมดเวลาทดลองใช้งานเว็บไซต์แล้ว', ok: 'ตกลง', cancel: 'ยกเลิก', sticky: true,
      body: [el('div', '', g.endMessage || 'หมดเวลาทดลองใช้งานเว็บไซต์คลังกฎหมายแล้ว\n\nขอบคุณที่ร่วมทดลองใช้งาน หากต้องการใช้งานต่อ กรุณากด "สมัครสมาชิก" เพื่อขอรับรหัสผ่านจากผู้ดูแลระบบ หรือกด "เข้าสู่ระบบ" หากได้รับรหัสผ่านจากผู้ดูแลระบบเรียบร้อยแล้ว')],
      onClose: function () { try { W.location.reload(); } catch (e) {} } });
  }
  /* ---------- แสดงผลมุมขวาบน ---------- */
  function render() {
    if (!st || !mount()) return;
    var g = st.guest || {}, m = st.maint || {}, n = now();
    var items = [];
    var tFrom = t(g.from), tTo = t(g.to);
    var active = g.on && (!tFrom || tFrom <= n) && (!tTo || tTo > n);
    var pending = g.on && tFrom > n;
    if (active) {
      wasActive = true; applyHide(g.disabled); watchDom(true);
      var acc = LS.get('acc.' + (g.announcedAt || g.from));
      if (!acc) items.push({ next: true });
      else if (tTo) items.push({ label: 'เหลือเวลาทดลองใช้งาน', target: tTo });
    } else {
      if (hiddenEls.length) applyHide([]); watchDom(false);
      if (wasActive && !endShown && g.on !== undefined && (!g.on || (tTo && tTo <= n))) { endPopup(); }
    }
    if (pending) {
      items.push({ label: 'เริ่มทดลองใช้งานเว็บไซต์ในอีก', target: tFrom });
      noticePopup('trial', 'แจ้งล่วงหน้า: ทดลองใช้งานเว็บไซต์', (g.notice || 'เว็บไซต์จะเปิดโหมดทดลองใช้งานตามเวลาที่กำหนด ขออภัยในความไม่สะดวก') + '\n\nเริ่ม: ' + fmtDT(g.from) + '\nสิ้นสุด: ' + fmtDT(g.to), tFrom, 'เริ่มทดลองใช้งานในอีก', 'pre.' + (g.announcedAt || g.from));
    }
    if (m.scheduled && t(m.start) > n) {
      items.push({ label: 'ปิดปรับปรุงเว็บไซต์ในอีก', target: t(m.start), warn: true });
      noticePopup('maint', 'แจ้งปิดปรับปรุงเว็บไซต์', 'สาเหตุ: ' + (m.reason || '-') + '\nเริ่มปิดปรับปรุง: ' + fmtDT(m.start) + (m.end ? '\nคาดว่าจะเปิดใช้งาน: ' + fmtDT(m.end) : '') + '\n\nข้อมูลของท่านยังคงได้รับการเก็บรักษาไว้ครบถ้วน กรุณาบันทึกงานก่อนถึงเวลา ขออภัยในความไม่สะดวก', t(m.start), 'ปิดปรับปรุงในอีก', 'mt.' + m.start);
    }
    if (m.scheduled) W.__tllSawSched = 1;
    if (m.on && W.__tllSawSched && !W.__tllReloaded) { W.__tllReloaded = 1; try { W.location.reload(); } catch (e) {} }
    if (m.scheduled && t(m.start) && t(m.start) <= n && !W.__tllMaintWait) { W.__tllMaintWait = 1; var wq = 0; var wl = function () { if (W.__tllReloaded || ++wq > 30) return; poll(); setTimeout(wl, 2000); }; setTimeout(wl, 800); }
    (st.sections || []).forEach(function (x) {
      if (x.scheduled && t(x.start) > n) {
        items.push({ label: 'ปิดปรับปรุง "' + secName(x.key) + '" ในอีก', target: t(x.start), warn: true });
        noticePopup('sec', 'แจ้งปิดปรับปรุงบางส่วนของเว็บไซต์', 'ส่วนที่ปิดปรับปรุง: ' + secName(x.key) + '\nสาเหตุ: ' + (x.reason || '-') + '\nเริ่ม: ' + fmtDT(x.start) + (x.end ? '\nเปิดใช้งานอีกครั้ง: ' + fmtDT(x.end) : '') + '\n\nส่วนอื่นของเว็บไซต์ยังใช้งานได้ตามปกติ ขออภัยในความไม่สะดวก', t(x.start), 'ปิดปรับปรุงในอีก', 'sec.' + x.key + x.start);
      }
    });
    var sig = items.map(function (x) { return x.next ? 'N' : x.label + x.target; }).join('|');
    if (sig !== ui.sig) {
      ui.sig = sig; while (ui.dock.firstChild) ui.dock.removeChild(ui.dock.firstChild); ui.vals = [];
      items.forEach(function (x) {
        if (x.next) { var b = el('button', 'next', 'ถัดไป ›'); b.setAttribute('aria-label', 'ถัดไป: รายละเอียดการทดลองใช้งานเว็บไซต์'); b.onclick = safe(trialDetails); ui.dock.appendChild(b); return; }
        var p = el('div', 'pill' + (x.warn ? ' warn' : '')), v = el('b'); p.appendChild(el('span', 'l', x.label)); p.appendChild(v); p.setAttribute('role', 'timer'); ui.dock.appendChild(p); ui.vals.push([v, x.target]);
      });
    }
    (ui.vals || []).forEach(function (a) { a[0].textContent = fmtLeft(a[1] - n); });
  }
  /* ---------- แนะนำผู้สร้างเว็บไซต์ (แทรกใต้ส่วนหัวของหน้าแรก) ---------- */
  function loadCreator() {
    if (!creatorAt) { creator = null; placeCreator(); return; }
    jsonp({ tll: 'creator' }, safe(function (r) { if (r && r.ok) { creator = r.creator; placeCreator(); } }));
  }
  var CCSS = ':host{all:initial;display:block}*{box-sizing:border-box;font-family:"Sarabun","Noto Sans Thai","Prompt",system-ui,-apple-system,sans-serif}' +
    '.wrap{max-width:1180px;margin:28px auto;padding:0 16px;animation:in .5s cubic-bezier(.16,1,.3,1) both}@keyframes in{from{opacity:0;transform:translateY(10px)}}' +
    '.card{background:#fff;color:#18181b;border:1px solid #e4e4e7;border-radius:22px;box-shadow:0 10px 30px rgba(0,0,0,.06);padding:22px;display:grid;grid-template-columns:minmax(0,340px) minmax(0,1fr);gap:24px;align-items:start}' +
    '.ph{display:block;width:100%;height:auto;max-height:520px;border-radius:18px;object-fit:contain;background:#f4f4f5;box-shadow:0 6px 20px rgba(0,0,0,.12)}' +
    '.k{font-size:12px;letter-spacing:.18em;color:#1f5fa8;font-weight:700}.nm{font-size:24px;font-weight:800;margin:4px 0 2px;line-height:1.3}.rl{color:#f07c1e;font-weight:700;margin-bottom:10px;white-space:pre-wrap}' +
    '.bio{white-space:pre-wrap;line-height:1.75;font-size:15px;color:#3f3f46;overflow-wrap:anywhere}.bio.clip{max-height:11.5em;overflow:hidden;-webkit-mask-image:linear-gradient(#000 70%,transparent);mask-image:linear-gradient(#000 70%,transparent)}' +
    '.more{margin-top:8px;border:1px solid #d4d4d8;background:#fff;border-radius:12px;padding:8px 14px;font-weight:600;cursor:pointer;color:#18181b}' +
    '.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;margin-top:14px}.c{border:1px solid #e4e4e7;border-radius:16px;padding:14px;background:#fafafa}.c h4{margin:0 0 6px;font-size:15.5px}.c div{white-space:pre-wrap;font-size:14px;line-height:1.65;color:#3f3f46;overflow-wrap:anywhere}' +
    '@media (max-width:760px){.card{grid-template-columns:1fr}.ph{max-height:none}}' +
    '@media (prefers-color-scheme:dark){.card{background:#18181b;color:#f4f4f5;border-color:#27272a}.bio,.c div{color:#d4d4d8}.c{background:#111113;border-color:#27272a}.more{background:#27272a;color:#f4f4f5;border-color:#3f3f46}}';
  function homeAnchor() {
    var all = D.querySelectorAll('a,button');
    for (var i = 0; i < all.length; i++) { var x = (all[i].textContent || '').trim(); if (/^(นโยบายความเป็นส่วนตัว|ข้อกำหนดการใช้งาน)$/.test(x) && all[i].offsetParent !== null && !(cHost && cHost.contains(all[i]))) return all[i]; }
    return null;
  }
  function heroBlock(a) {
    var e = a;
    while (e && e !== D.body && e !== D.documentElement) {
      var hh = e.getBoundingClientRect().height;
      if (/^(SECTION|MAIN)$/.test(e.tagName) && hh > 250 && e.parentNode) return e;
      if (hh > 420 && e.nextElementSibling) return e;
      if (!e.parentElement || e.parentElement === D.body) return hh > 250 ? e : null;
      e = e.parentElement;
    }
    return null;
  }
  var statsEl = null, statsScanAt = 0;
  function statsBlock() {
    if (statsEl && statsEl.isConnected && statsEl.nextElementSibling) return statsEl;
    if (Date.now() - statsScanAt < 2500) return null;
    statsScanAt = Date.now();
    statsEl = statsScan();
    return statsEl;
  }
  function statsScan() {
    var hs = D.querySelectorAll('h1,h2,h3,h4,div,span,p');
    for (var i = 0; i < hs.length; i++) {
      var x = hs[i];
      if (x.children.length > 3 || (cHost && cHost.contains(x)) || (host && host.contains(x))) continue;
      if (!/สถิติผู้เข้าชมและฐานข้อมูล/.test(x.textContent || '') || (x.textContent || '').length > 80 || x.offsetParent === null) continue;
      var e = x;
      while (e && e !== D.body) {
        var hh = e.getBoundingClientRect().height;
        if (hh > 300 && e.nextElementSibling && e.parentNode) return e;
        if (!e.parentElement || e.parentElement === D.body) return hh > 300 ? e : null;
        e = e.parentElement;
      }
    }
    return null;
  }
  var cFirstTry = 0;
  function placeCreator() {
    if (!creator || !creator.on) { if (cHost && cHost.parentNode) cHost.parentNode.removeChild(cHost); return; }
    var a = homeAnchor(); if (!a) return;
    if (!cFirstTry) cFirstTry = Date.now();
    var blk = statsBlock();
    if (!blk) { if (Date.now() - cFirstTry < 12000) return; blk = heroBlock(a); }
    if (!blk || !blk.parentNode) return;
    if (!cHost) { cHost = el('div'); cHost.id = 'tll-creator'; cHost.attachShadow ? cHost.attachShadow({ mode: 'open' }) : 0; }
    var r = cHost.shadowRoot || cHost;
    var sig = JSON.stringify(creator);
    if (cHost.__sig !== sig) {
      cHost.__sig = sig; while (r.firstChild) r.removeChild(r.firstChild);
      var sty = el('style'); sty.textContent = CCSS; r.appendChild(sty);
      var w = el('div', 'wrap'), card = el('div', 'card'), right = el('div');
      w.id = 'intro';
      if (!creator.photoUrl) card.style.gridTemplateColumns = '1fr';
      if (creator.photoUrl) { var im = el('img', 'ph'); im.alt = creator.name || ''; im.loading = 'lazy'; im.decoding = 'async'; im.referrerPolicy = 'no-referrer'; im.src = creator.photoUrl; im.onerror = function () { im.style.display = 'none'; card.style.gridTemplateColumns = '1fr'; }; card.appendChild(im); }
      right.appendChild(el('div', 'k', 'ผู้สร้างเว็บไซต์คลังกฎหมาย'));
      right.appendChild(el('div', 'nm', creator.name || ''));
      if (creator.role) right.appendChild(el('div', 'rl', creator.role));
      if (creator.bio) {
        var bio = el('div', 'bio', creator.bio); right.appendChild(bio);
        if (creator.bio.length > 420 || (creator.bio.match(/\n/g) || []).length > 6) { bio.className = 'bio clip'; var mb = el('button', 'more', 'อ่านเพิ่มเติม'); mb.onclick = function () { var open = bio.className === 'bio'; bio.className = open ? 'bio clip' : 'bio'; mb.textContent = open ? 'อ่านเพิ่มเติม' : 'ย่อ'; }; right.appendChild(mb); }
      }
      if (creator.cards && creator.cards.length) { var cg = el('div', 'cards'); creator.cards.forEach(function (c) { var x = el('div', 'c'); if (c.title) x.appendChild(el('h4', '', c.title)); if (c.text) x.appendChild(el('div', '', c.text)); cg.appendChild(x); }); right.appendChild(cg); }
      card.appendChild(right); w.appendChild(card); r.appendChild(w);
    }
    if (cHost.previousElementSibling !== blk || !cHost.isConnected) blk.parentNode.insertBefore(cHost, blk.nextSibling);
  }
  /* ---------- เริ่มทำงานหลังหน้าโลโก้ของเว็บไซต์ (ไม่แสดงทับหน้าโหลด) ---------- */
  function siteReady() {
    var all = D.querySelectorAll('a,button,h1,h2');
    for (var i = 0; i < all.length; i++) { var x = (all[i].textContent || '').trim(); if (/^(เกี่ยวกับเรา|เข้าสู่ระบบ|เข้าสู่เว็บไซต์|สมัครสมาชิก)$/.test(x) && all[i].offsetParent !== null) {
        var r = all[i].getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > (W.innerHeight || 800)) continue;
        var hit = D.elementFromPoint(Math.min(Math.max(r.left + r.width / 2, 1), (W.innerWidth || 1) - 1), Math.min(Math.max(r.top + r.height / 2, 1), (W.innerHeight || 1) - 1));
        if (hit && (all[i] === hit || all[i].contains(hit) || hit.contains(all[i]))) return true;
      } }
    return false;
  }
  var t0 = Date.now();
  var waitT = setInterval(safe(function () {
    if (!D.body) return;
    if (siteReady() || Date.now() - t0 > 25000) { clearInterval(waitT); ready = true; mount(); render(); poll(); tickT = setInterval(safe(function () { render(); if (creator && creator.on) placeCreator(); }), 1000); }
  }), 400);
  D.addEventListener('click', function () { views++; }, { passive: true, capture: true });
  D.addEventListener('visibilitychange', safe(function () { if (!D.hidden && ready) poll(); }));
  // ตำแหน่งโดยประมาณจาก IP (เฉพาะเมื่อเว็บไซต์เปิด FLAG_IP_LOOKUP)
  setTimeout(safe(function () {
    if (!st || !st.ipLookup || !st.guest || !st.guest.on || !W.fetch) return;
    W.fetch('https://ipwho.is/?fields=ip,city,region,country,success').then(function (r) { return r.json(); }).then(function (j) { if (j && j.success !== false) { net.ip = j.ip || ''; net.loc = [j.city, j.region, j.country].filter(Boolean).join(', '); } }).catch(function () {});
  }), 6000);
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', function () {}); 
}

/* ---------- แนะนำผู้สร้างเว็บไซต์ (แสดงบนหน้าแรกของเว็บไซต์หลักผ่านส่วนเสริม) ---------- */
function bigConfigGet_(key) {
  var s = configGet_(key, '');
  for (var i = 2; i < 300; i++) { var more = configGet_(key + '_' + i, null); if (more === null) break; s += more; }
  return s;
}
function bigConfigSet_(key, str, note) {
  var parts = [], N = 45000;
  for (var i = 0; i < str.length; i += N) parts.push(str.substring(i, i + N));
  if (!parts.length) parts.push('');
  parts.forEach(function (pt, i) { configSet_(i ? key + '_' + (i + 1) : key, pt, i ? note + ' (ส่วนที่ ' + (i + 1) + ')' : note); });
  var c = configRead_();
  for (var k = parts.length + 1; c.map[key + '_' + k]; k++) configSet_(key + '_' + k, '');
}
function creatorGet_() {
  var c = cache_().get('CREATOR');
  if (c) return JSON.parse(c);
  var o = parseJson_(bigConfigGet_('CREATOR_PROFILE_FULL') || '', null) || parseJson_(configGet_('CREATOR_PROFILE', ''), null) || { on: false, name: '', role: '', photo: '', bio: '', cards: [] };
  if (o.photoId) o.photo = o.photoId;
  else if (/^https:/.test(String(o.photo || ''))) { var mm = String(o.photo).match(/[-\w]{25,}/); o.photo = mm ? mm[0] : ''; }
  try { cache_().put('CREATOR', JSON.stringify(o), 600); } catch (e) {}
  return o;
}
function creatorPhotoUrl_(id) { return id ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w1600' : ''; }
function actCreatorGet_(p, ctx) { var o = creatorGet_(); o.photoUrl = creatorPhotoUrl_(o.photo); return o; }
function actCreatorSave_(p, ctx) {
  var d = p.data || {};
  var prevPhoto = (creatorGet_() || {}).photo || '';
  var photo = String(d.photo || '');
  if (photo && !/^[\w-]{10,}$/.test(photo)) throw err_('VALIDATION', 'รูปภาพไม่ถูกต้อง');
  var o = { on: !!d.on, name: str_(d.name, 300).trim(), role: str_(d.role, 500).trim(), photo: photo, bio: str_(d.bio, 2000000),
    cards: (Array.isArray(d.cards) ? d.cards : []).map(function (c) { return { title: str_(c && c.title, 300).trim(), text: str_(c && c.text, 200000) }; }).filter(function (c) { return c.title || c.text; }).slice(0, 500),
    updatedAt: nowIso_(), by: ctx.admin.id };
  if (o.on && !o.name) throw err_('VALIDATION', 'กรุณากรอกชื่อผู้สร้างเว็บไซต์');
  // ฉบับเต็ม (แก้ไขในหลังบ้าน) + ฉบับที่เว็บไซต์หลักอ่าน (1 แถว รูปเป็นลิงก์ https ตามรูปแบบของเว็บหลัก)
  // ฉบับเต็มเก็บแยกเฉพาะเมื่อยาวเกินที่เว็บไซต์หลักแสดง (ลดขนาดชีต Config ให้เว็บไซต์หลักอ่านเร็ว)
  var needFull = o.bio.length > 20000 || o.cards.length > 30 || o.cards.some(function (c) { return c.text.length > 5000; });
  var cfgF = configRead_();
  if (needFull) bigConfigSet_('CREATOR_PROFILE_FULL', JSON.stringify(o), 'แนะนำผู้สร้างเว็บไซต์ (ฉบับเต็มสำหรับแก้ไขในระบบหลังบ้าน)');
  else if (cfgF.map['CREATOR_PROFILE_FULL'] && String(cfgF.map['CREATOR_PROFILE_FULL'].value)) bigConfigSet_('CREATOR_PROFILE_FULL', '', 'แนะนำผู้สร้างเว็บไซต์ (ฉบับเต็ม — ไม่ใช้ เพราะข้อมูลไม่เกินที่เว็บไซต์หลักแสดง)');
  var site = { on: o.on, name: o.name, role: o.role, photo: photo ? 'https://drive.google.com/thumbnail?id=' + photo + '&sz=w1600' : '', photoId: photo,
    bio: o.bio.substring(0, 20000), cards: o.cards.slice(0, 30).map(function (c) { return { title: c.title, text: str_(c.text, 5000) }; }), updatedAt: o.updatedAt };
  var sj = JSON.stringify(site);
  while (sj.length > 48000 && site.bio.length > 1000) { site.bio = site.bio.substring(0, Math.floor(site.bio.length * 0.8)); sj = JSON.stringify(site); }
  configSet_('CREATOR_PROFILE', sj, 'แนะนำผู้สร้างเว็บไซต์ (แสดงบนหน้าแรกของเว็บไซต์) — ระบบหลังบ้าน');
  var cfg = configRead_();
  for (var k2 = 2; cfg.map['CREATOR_PROFILE_' + k2]; k2++) configSet_('CREATOR_PROFILE_' + k2, '');
  cache_().remove('CREATOR'); cache_().remove('PUBCREATOR');
  if (photo && photo !== prevPhoto) { try { DriveApp.getFileById(photo).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {} }
  audit_(ctx.admin, 'admin.creator.save', (o.on ? 'แสดง' : 'ซ่อน') + ' | ' + o.name + ' | การ์ด ' + o.cards.length);
  return actCreatorGet_(p, ctx);
}
function publicCreator_() {
  var c = cache_().get('PUBCREATOR');
  if (c) return JSON.parse(c);
  var o = creatorGet_();
  var out = o.on ? { on: true, name: o.name, role: o.role, photoUrl: creatorPhotoUrl_(o.photo), bio: o.bio, cards: o.cards, updatedAt: o.updatedAt } : { on: false };
  try { cache_().put('PUBCREATOR', JSON.stringify(out), 600); } catch (e) {}
  return out;
}

/* ---------- ควบคุมหน้าเว็บไซต์หลัก (เว็บหลัก v22: Config LIVE_UI และคีย์ UI_*) + สวิตช์ฟีเจอร์ ---------- */
var LIVE_BLOCK_RE = /\/\*TLL:([a-z0-9-]+)\*\/[\s\S]*?\/\*\/TLL\*\//g;
function liveUiBlocks_(css) { var o = {}; String(css || '').replace(LIVE_BLOCK_RE, function (m, k) { o[k] = m; return m; }); return o; }
function liveUiUserCss_(css) { return String(css || '').replace(LIVE_BLOCK_RE, '').trim(); }
/** ใส่/ลบชุดคำสั่ง CSS ที่ระบบหลังบ้านจัดการเอง (เช่น ซ่อนปุ่มเสียงอ่านเฉพาะผู้ทดลองใช้งาน) */
function liveUiSetBlock_(name, css) {
  var live = parseJson_(configGet_('LIVE_UI', ''), {}) || {};
  var blocks = liveUiBlocks_(live.css);
  if (css) blocks[name] = '/*TLL:' + name + '*/' + css + '/*/TLL*/'; else delete blocks[name];
  var user = liveUiUserCss_(live.css);
  var all = (user ? user + '\n' : '') + Object.keys(blocks).map(function (k) { return blocks[k]; }).join('\n');
  if (all) live.css = all; else delete live.css;
  configSet_('LIVE_UI', JSON.stringify(live), 'คำสั่งจากระบบหลังบ้านถึงหน้าเว็บไซต์หลัก (ซ่อน/แสดงปุ่ม ประกาศ ข้อความ CSS โหลดหน้าใหม่) — เว็บไซต์หลัก v22');
}
var GUEST_TTS_CSS = 'body.guest .v18b,body.guest [data-v18],body.guest .v18-bar,body.guest .v18p,body.guest .menu-item[data-v="voice"]{display:none!important}';
function guestTtsSync_(disabled) { liveUiSetBlock_('guest-tts', (disabled || []).indexOf('tts') >= 0 ? GUEST_TTS_CSS : ''); }
function actTrialTts_(p, ctx) {
  var g = parseJson_(configGet_('GUEST_MODE', ''), {}) || {};
  var d = Array.isArray(g.disabled) ? g.disabled.slice() : ['login', 'signup', 'chat'];
  d = d.filter(function (x) { return x !== 'tts'; }); if (p.on) d.push('tts');
  g.disabled = d;
  configSet_('GUEST_MODE', JSON.stringify(g));
  guestTtsSync_(d);
  audit_(ctx.admin, 'admin.trial.tts', 'เสียงอ่านกฎหมายระหว่างทดลองใช้งาน: ' + (p.on ? 'ปิด' : 'เปิด'));
  return true;
}
function actLiveUiGet_(p, ctx) {
  var c = configRead_(), keys = Object.keys(c.map);
  var known = parseJson_(configGet_('ADMIN_KNOWN_KEYS', ''), null);
  var isSwitch = function (k) { var v = String(c.map[k].value).trim().toLowerCase(); return /^(FLAG_|UI_)/.test(k) || ((v === 'on' || v === 'off') && !/^ADMIN_/.test(k)); };
  var switches = keys.filter(function (k) { return !/^ADMIN_/.test(k) && k !== 'MAINTENANCE' && isSwitch(k); }).map(function (k) {
    return { key: k, value: String(c.map[k].value), note: str_(c.map[k].note, 300), isNew: !!known && known.indexOf(k) < 0 };
  });
  if (!known) { try { configSet_('ADMIN_KNOWN_KEYS', JSON.stringify(keys.filter(function (k) { return !/^ADMIN_/.test(k); })), 'รายชื่อการตั้งค่าที่ระบบหลังบ้านรู้จัก (ใช้ตรวจหาฟีเจอร์ใหม่ของเว็บไซต์หลัก)'); } catch (e) {} }
  var live0 = parseJson_(configGet_('LIVE_UI', ''), {}) || {};
  live0.css = liveUiUserCss_(live0.css);
  return { live: live0, switches: switches, newCount: switches.filter(function (x) { return x.isNew; }).length };
}
function actLiveUiSave_(p, ctx) {
  var d = p.live || {}, o = {};
  var sel = function (a) { return (Array.isArray(a) ? a : []).map(function (x) { return str_(x, 200).trim(); }).filter(function (x) { return x && !/[<>{}]/.test(x); }).slice(0, 60); };
  o.hide = sel(d.hide); o.show = sel(d.show);
  if (d.banner && String(d.banner.text || '').trim()) o.banner = { id: 'b' + Date.now().toString(36), text: str_(d.banner.text, 1000), type: /^(info|warn|bad|ok)$/.test(d.banner.type) ? d.banner.type : 'info' };
  if (d.text && typeof d.text === 'object') { o.text = {}; Object.keys(d.text).slice(0, 40).forEach(function (k) { var kk = str_(k, 200).trim(); if (kk && !/[<>{}]/.test(kk)) o.text[kk] = str_(d.text[k], 500); }); }
  var userCss = d.css ? liveUiUserCss_(str_(d.css, 8000)).replace(/<\/?style/gi, '').replace(/@import|expression\s*\(|javascript:/gi, '') : '';
  var keepBlocks = liveUiBlocks_((parseJson_(configGet_('LIVE_UI', ''), {}) || {}).css);
  var allCss = (userCss ? userCss + '\n' : '') + Object.keys(keepBlocks).map(function (k) { return keepBlocks[k]; }).join('\n');
  if (allCss) o.css = allCss;
  if (d.reload) o.reload = nowIso_();
  var j = JSON.stringify(o);
  if (j.length > 20000) throw err_('VALIDATION', 'ข้อมูลยาวเกิน 20,000 ตัวอักษร (เว็บไซต์หลักรับได้สูงสุดเท่านี้)');
  configSet_('LIVE_UI', j, 'คำสั่งจากระบบหลังบ้านถึงหน้าเว็บไซต์หลัก (ซ่อน/แสดงปุ่ม ประกาศ ข้อความ CSS โหลดหน้าใหม่) — เว็บไซต์หลัก v22');
  audit_(ctx.admin, 'admin.liveui.save', j.substring(0, 1000));
  return o;
}
function actFeatureSet_(p, ctx) {
  var key = String(p.key || '');
  if (!/^[A-Z][A-Z0-9_]{1,60}$/.test(key) || /^ADMIN_/.test(key) || key === 'MAINTENANCE' || CONFIG_READONLY.indexOf(key) >= 0) throw err_('VALIDATION', 'คีย์ไม่ถูกต้อง');
  if (!/^UI_/.test(key) && configGet_(key, null) === null) throw err_('NOT_FOUND', 'ไม่พบการตั้งค่านี้');
  var v = p.on ? 'on' : 'off';
  configSet_(key, v, configGet_(key, null) === null ? 'สวิตช์หน้าเว็บไซต์ (ระบบหลังบ้าน)' : undefined);
  var known = parseJson_(configGet_('ADMIN_KNOWN_KEYS', ''), []) || [];
  if (known.indexOf(key) < 0) { known.push(key); configSet_('ADMIN_KNOWN_KEYS', JSON.stringify(known)); }
  audit_(ctx.admin, 'admin.feature.set', key + ' = ' + v);
  return { key: key, value: v };
}
function actFeatureSeen_(p, ctx) {
  var keys = Object.keys(configRead_().map).filter(function (k) { return !/^ADMIN_/.test(k); });
  configSet_('ADMIN_KNOWN_KEYS', JSON.stringify(keys));
  return true;
}

/* ---------- ทดลองใช้งาน / ให้คะแนน / ปิดปรับปรุงเฉพาะส่วน ---------- */
function actTrialGet_(p, ctx) {
  var rt = ss_().getSheetByName('Ratings') ? readRows_('Ratings', { tail: 5000 }).rows : [];
  var dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, sum = 0;
  rt.forEach(function (r) { var s = Math.max(1, Math.min(5, Math.round(Number(r.stars) || 0))); if (Number(r.stars)) { dist[s]++; sum += Number(r.stars); } });
  var n = rt.filter(function (r) { return Number(r.stars); }).length;
  return { guest: parseJson_(configGet_('GUEST_MODE', ''), { on: false }), rating: parseJson_(configGet_('RATING_MODE', ''), { on: false }),
    ratings: rt.slice().reverse().slice(0, 500), dist: dist, avg: n ? sum / n : 0, count: n };
}
function modeObj_(d, strict) {
  var o = { on: !!d.on };
  ['from', 'to', 'title', 'message', 'notice', 'endMessage'].forEach(function (k) { if (d[k]) o[k] = str_(d[k], k === 'title' ? 300 : 20000); });
  if (Array.isArray(d.disabled)) o.disabled = d.disabled.map(function (x) { return str_(x, 40); }).slice(0, 30);
  if (d.on) o.announcedAt = nowIso_();
  if (o.on && o.to && toTime_(o.to) > Date.now()) delete o.endedAt;
  if (o.from && o.to && toTime_(o.to) <= toTime_(o.from)) throw err_('VALIDATION', 'เวลาสิ้นสุดต้องหลังเวลาเริ่ม');
  if (strict && o.on && o.to && toTime_(o.to) <= Date.now()) throw err_('VALIDATION', 'เวลาสิ้นสุดผ่านไปแล้ว กรุณาเลือกเวลาสิ้นสุดในอนาคต');
  if (o.from) o.from = new Date(toTime_(o.from)).toISOString();
  if (o.to) o.to = new Date(toTime_(o.to)).toISOString();
  return o;
}
/** สวิตช์เปิด/ปิดทันที: เปิด = เริ่มตอนนี้ (ถ้าเวลาสิ้นสุดผ่านไปแล้วจะต่อให้อีก 7 วัน) */
function actTrialQuick_(p, ctx) {
  var which = p.which === 'rating' ? 'RATING_MODE' : 'GUEST_MODE';
  var cur = parseJson_(configGet_(which, ''), {}) || {};
  var now = Date.now();
  cur.on = !!p.on;
  if (cur.on) {
    if (!cur.from || toTime_(cur.from) > now) cur.from = new Date(now - 60000).toISOString();
    if (!cur.to || toTime_(cur.to) <= now + 60000) cur.to = new Date(now + 7 * 86400000).toISOString();
    if (which === 'GUEST_MODE') { if (!cur.title) cur.title = 'ทดลองใช้งานเว็บไซต์คลังกฎหมาย'; }
  }
  if (cur.on) { cur.announcedAt = nowIso_(); delete cur.endedAt; }
  if (which === 'GUEST_MODE' && cur.on && !cur.disabled) cur.disabled = ['login', 'signup', 'chat'];
  configSet_(which, JSON.stringify(cur));
  if (which === 'GUEST_MODE') trialAnnounce_(cur);
  audit_(ctx.admin, 'admin.trial.quick', (which === 'GUEST_MODE' ? 'ทดลองใช้งาน: ' : 'ให้คะแนน: ') + (cur.on ? 'เปิด ถึง ' + cur.to : 'ปิด'));
  return true;
}
function actTrialSet_(p, ctx) {
  var prevG = parseJson_(configGet_('GUEST_MODE', ''), {}) || {};
  var prevR = parseJson_(configGet_('RATING_MODE', ''), {}) || {};
  // แก้ไขเฉพาะส่วนที่เลือก ส่วนอื่นคงค่าเดิมในฐานข้อมูล (ไม่ตรวจซ้ำ จึงไม่ถูกปฏิเสธเพราะค่าเก่า)
  var g = p.edit === 'rating' ? prevG : modeObj_(p.guest || {}, p.edit !== 'rating');
  var r = p.edit === 'guest' ? prevR : modeObj_(p.rating || {}, p.edit === 'rating');
  if (g !== prevG && Array.isArray(prevG.disabled) && prevG.disabled.indexOf('tts') >= 0) { g.disabled = (g.disabled || ['login', 'signup', 'chat']).filter(function (x) { return x !== 'tts'; }).concat(['tts']); }
  if (g.on && !g.disabled) g.disabled = prevG.disabled || ['login', 'signup', 'chat'];
  configSet_('GUEST_MODE', JSON.stringify(g));
  configSet_('RATING_MODE', JSON.stringify(r));
  try { guestTtsSync_(g.disabled); } catch (e) {}
  if (!!prevG.on !== !!g.on || g.on) trialAnnounce_(g);
  audit_(ctx.admin, 'admin.trial.set', 'ทดลองใช้งาน: ' + (g.on ? 'เปิด' : 'ปิด') + (g.to ? ' ถึง ' + g.to : '') + ' | ให้คะแนน: ' + (r.on ? 'เปิด' : 'ปิด'));
  return true;
}
function actSectionMaintGet_(p, ctx) { return parseJson_(configGet_('SECTION_MAINT', ''), {}) || {}; }
function actSectionMaintSet_(p, ctx) {
  var key = String(p.key || '').trim();
  if (!/^[A-Za-z]+(:[^\s"]{1,80})?$/.test(key)) throw err_('VALIDATION', 'รหัสส่วนไม่ถูกต้อง');
  var m = parseJson_(configGet_('SECTION_MAINT', ''), {}) || {};
  if (p.remove) delete m[key];
  else {
    if (p.on && !String(p.reason || '').trim()) throw err_('VALIDATION', 'กรุณาระบุสาเหตุ');
    m[key] = { on: !!p.on, reason: str_(p.reason, 2000), start: str_(p.start, 40), end: str_(p.end, 40) };
    if (m[key].on && toTime_(m[key].start) > Date.now() + 10000) { m[key].on = false; m[key].scheduled = true; }
  }
  configSet_('SECTION_MAINT', JSON.stringify(m));
  audit_(ctx.admin, 'admin.sectionmaint', key + ' ' + (p.remove ? 'ลบ' : (p.on ? 'ปิดปรับปรุง' : 'เปิดใช้งาน')));
  return m;
}
/** เปิดเว็บไซต์อัตโนมัติเมื่อครบเวลาที่ผู้ดูแลกำหนด (ปิดปรับปรุงทั้งเว็บและเฉพาะส่วน) */
function autoReopen_() {
  var now = Date.now();
  var gm = parseJson_(configGet_('GUEST_MODE', ''), {}) || {};
  if (gm.on && gm.to && toTime_(gm.to) <= now && !gm.endedAt) {
    gm.endedAt = nowIso_(); configSet_('GUEST_MODE', JSON.stringify(gm));
    autoAnnounce_('trial', false, 'ปิดการทดลองใช้งานเว็บไซต์', '');
    audit_('ADMIN:system', 'admin.trial.end', 'สิ้นสุดการทดลองใช้งานอัตโนมัติ ' + gm.to); bumpVersion_('data');
  }
  var sd = parseJson_(configGet_('ADMIN_MAINT', ''), {}) || {};
  if (sd.scheduled && toTime_(sd.start) <= now) {
    sd.scheduled = false; configSet_('ADMIN_MAINT', JSON.stringify(sd)); configSet_('MAINTENANCE', 'on');
    audit_('ADMIN:system', 'admin.maintenance.on', 'ปิดปรับปรุงอัตโนมัติเมื่อถึงเวลาเริ่ม ' + sd.start); bumpVersion_('data');
  }
  if (configGet_('MAINTENANCE', 'off') === 'on') {
    var d = parseJson_(configGet_('ADMIN_MAINT', ''), {}) || {};
    if (d.end && toTime_(d.end) && toTime_(d.end) <= now) { configSet_('MAINTENANCE', 'off'); autoAnnounce_('maint', false, 'แจ้งปิดปรับปรุงเว็บไซต์คลังกฎหมาย', ''); audit_('ADMIN:system', 'admin.maintenance.off', 'เปิดเว็บไซต์อัตโนมัติเมื่อครบกำหนด ' + d.end); bumpVersion_('data'); }
  }
  var m = parseJson_(configGet_('SECTION_MAINT', ''), {}) || {}, ch = false;
  Object.keys(m).forEach(function (k) {
    if (m[k] && m[k].scheduled && toTime_(m[k].start) <= now) { m[k].on = true; m[k].scheduled = false; ch = true; }
    if (m[k] && m[k].on && m[k].end && toTime_(m[k].end) <= now) { m[k].on = false; ch = true; }
  });
  if (ch) configSet_('SECTION_MAINT', JSON.stringify(m));
}

/* ---------- จำนวนกฎหมายจริงจากเว็บหลัก (LAW_COUNTS + API) ---------- */
function siteLawCounts_() { return parseJson_(configGet_('LAW_COUNTS', ''), null); }
function fetchSiteLawApi_() {
  var lc = siteLawCounts_();
  if (!lc || !lc.api) return { ok: false, status: 'ยังไม่มีลิงก์ API ใน LAW_COUNTS' };
  try {
    var r = UrlFetchApp.fetch(lc.api, { muteHttpExceptions: true, followRedirects: true });
    var code = r.getResponseCode();
    if (code !== 200) return { ok: false, status: 'HTTP ' + code };
    var txt = r.getContentText();
    var j = parseJson_(txt, null);
    if (!j) return { ok: false, status: 'API ไม่ได้ตอบกลับเป็น JSON' };
    try { cache_().put('LAWAPI4', JSON.stringify(j).substring(0, 95000), 300); } catch (e) {}
    return { ok: true, data: j, status: 'ok' };
  } catch (e) { return { ok: false, status: 'เชื่อมต่อไม่สำเร็จ: ' + str_(e.message, 160) }; }
}
function actLawApiView_(p, ctx) {
  var c = cache_().get('LAWAPI4');
  if (c && !p.fresh) return { ok: true, data: JSON.parse(c), status: 'ok (แคช 5 นาที)' };
  return fetchSiteLawApi_();
}

var LOGO_PDF = 'data:image/png;base64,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';

/* ======================== Action registry ======================== */

var ACTIONS = {
  'ping': { pub: true, fn: actPing_ },
  'login1': { pub: true, fn: actLogin1_ },
  'login2': { pub: true, fn: function (p, ctx) { return withLock_(function () { return actLogin2_(p, ctx); }); } },
  'resume': { pub: true, fn: actResume_ },
  'logout': { fn: actLogout_ },
  'pulse': { fn: actPulse_ },
  'search': { fn: actSearch_ },
  'dashboard': { fn: function (p, ctx) { return cached_('dash', 15, function () { return actDashboard_(p, ctx); }); } },

  'edit.status': { fn: actEditStatus_ },
  'edit.unlock': { fn: actEditUnlock_ },
  'edit.lock': { fn: actEditLock_ },

  'members.list': { perm: 'members', fn: function (p, ctx) { return cached_('members', 15, function () { return actMembersList_(p, ctx); }); } },
  'member.get': { perm: 'members', fn: actMemberGet_ },
  'member.update': { perm: 'members', edit: true, write: true, fn: actMemberUpdate_ },
  'member.block': { perm: 'members', edit: true, write: true, fn: actMemberBlock_ },
  'member.unblock': { perm: 'members', edit: true, write: true, fn: actMemberUnblock_ },
  'member.unlock': { perm: 'members', edit: true, write: true, fn: actMemberUnlock_ },
  'member.lock': { perm: 'members', edit: true, write: true, fn: actMemberLock_ },
  'member.revokeAll': { perm: 'members', edit: true, write: true, fn: actMemberRevokeAll_ },
  'sessions.list': { perm: 'members', fn: actSessionsList_ },
  'session.revoke': { perm: 'members', edit: true, write: true, fn: actSessionRevoke_ },
  'blocks.report': { perm: 'members', fn: actBlocksReport_ },

  'security.list': { perm: 'security', fn: actSecurityList_ },
  'security.scan': { perm: 'security', write: true, fn: actSecurityScan_ },
  'security.update': { perm: 'security', write: true, fn: actSecurityUpdate_ },
  'security.ackAll': { perm: 'security', write: true, fn: actSecurityAckAll_ },
  'loginlog.list': { perm: 'security', fn: actLoginLog_ },
  'audit.list': { perm: 'security', fn: actAuditLog_ },
  'error.list': { perm: 'security', fn: actErrorLog_ },

  'laws.list': { perm: 'content', fn: actLawsList_ },
  'law.save': { perm: 'content', edit: true, write: true, fn: actLawSave_ },
  'law.delete': { perm: 'content', edit: true, write: true, fn: actLawDelete_ },
  'sections.list': { perm: 'content', fn: actSectionsList_ },
  'section.save': { perm: 'content', edit: true, write: true, fn: actSectionSave_ },
  'section.delete': { perm: 'content', edit: true, write: true, fn: actSectionDelete_ },
  'sections.bulk': { perm: 'content', edit: true, write: true, fn: actSectionsBulk_ },

  'treaties.list': { perm: 'content', fn: simpleListFn_('Treaties') },
  'treaty.save': { perm: 'content', edit: true, write: true, fn: simpleSaveFn_('Treaties') },
  'treaty.delete': { perm: 'content', edit: true, write: true, fn: simpleDeleteFn_('Treaties') },
  'ann.list': { perm: 'content', fn: simpleListFn_('Announcements') },
  'ann.save': { perm: 'content', edit: true, write: true, fn: actAnnSave_ },
  'ann.delete': { perm: 'content', edit: true, write: true, fn: actAnnDelete_ },
  'sources.list': { perm: 'content', fn: simpleListFn_('Sources') },
  'source.save': { perm: 'content', edit: true, write: true, fn: simpleSaveFn_('Sources') },
  'source.delete': { perm: 'content', edit: true, write: true, fn: simpleDeleteFn_('Sources') },
  'reports.list': { perm: 'members', fn: simpleListFn_('Reports') },
  'report.save': { perm: 'members', edit: true, write: true, fn: simpleSaveFn_('Reports') },

  'config.list': { perm: 'config', fn: actConfigList_ },
  'config.save': { perm: 'config', edit: true, write: true, fn: actConfigSave_ },
  'config.delete': { perm: 'config', edit: true, write: true, fn: actConfigDelete_ },

  'stats.report': { perm: 'stats', fn: function (p, ctx) { return cached_('stats' + p.period, 60, function () { return actStatsReport_(p, ctx); }); } },

  'admins.list': { perm: 'admins', fn: actAdminsList_ },
  'admin.save': { perm: 'admins', write: true, fn: actAdminSave_ },
  'admin.delete': { perm: 'admins', write: true, fn: actAdminDelete_ },
  'admin.kick': { perm: 'admins', write: true, fn: actAdminKick_ },
  'adminlog.list': { perm: 'admins', fn: function (p, ctx) { p.adminOnly = true; return actAuditLog_(p, ctx); } },

  'chat.threads': { perm: 'chat', fn: actChatThreads_ },
  'chat.thread': { perm: 'chat', fn: actChatThread_ },
  'chat.send': { perm: 'chat', write: true, fn: actChatSend_ },
  'chat.contacts': { perm: 'chat', fn: actChatContacts_ },
  'chat.attach': { perm: 'chat', fn: actChatAttach_ },
  'trial.get': { perm: 'config', fn: actTrialGet_ },
  'trial.set': { perm: 'config', fn: function (p, ctx) { quickWrite_(function () { actTrialSet_(p, ctx); }); return actTrialGet_(p, ctx); } },
  'trial.quick': { perm: 'config', fn: function (p, ctx) { quickWrite_(function () { actTrialQuick_(p, ctx); }); return actTrialGet_(p, ctx); } },
  'trial.visitors': { perm: 'config', fn: actTrialVisitors_ },
  'trial.tts': { perm: 'config', fn: function (p, ctx) { quickWrite_(function () { actTrialTts_(p, ctx); }); return actTrialGet_(p, ctx); } },
  'sec.seen': { perm: 'security', fn: actSecSeen_ },
  'liveui.get': { perm: 'config', fn: actLiveUiGet_ },
  'liveui.save': { perm: 'config', edit: true, fn: function (p, ctx) { return quickWrite_(function () { return actLiveUiSave_(p, ctx); }); } },
  'feature.set': { perm: 'config', edit: true, fn: function (p, ctx) { return quickWrite_(function () { return actFeatureSet_(p, ctx); }); } },
  'feature.seen': { perm: 'config', fn: function (p, ctx) { return quickWrite_(function () { return actFeatureSeen_(p, ctx); }); } },
  'presence.list': { perm: 'members', fn: actPresenceList_ },
  'member.purge': { perm: 'members', edit: true, write: true, fn: actMemberPurge_ },
  'members.purgeAll': { ceo: true, edit: true, write: true, fn: actMembersPurgeAll_ },
  'chat.upload.start': { perm: 'chat', fn: actChatUploadStart_ },
  'chat.upload.chunk': { perm: 'chat', fn: actChatUploadChunk_ },
  'creator.get': { perm: 'config', fn: actCreatorGet_ },
  'creator.save': { perm: 'config', fn: function (p, ctx) { return quickWrite_(function () { return actCreatorSave_(p, ctx); }); } },
  'creator.upload.start': { perm: 'config', fn: actCreatorUploadStart_ },
  'creator.upload.chunk': { perm: 'config', fn: actChatUploadChunk_ },
  'sectionmaint.get': { perm: 'config', fn: actSectionMaintGet_ },
  'sectionmaint.set': { perm: 'config', edit: true, write: true, fn: actSectionMaintSet_ },
  'lawapi.view': { perm: 'content', fn: actLawApiView_ },
  'geo.devices': { perm: 'map', fn: function (p, ctx) { return cached_('geo' + p.days, 20, function () { return actGeoDevices_(p, ctx); }); } },
  'lawdb.overview': { perm: 'content', fn: actLawDbOverview_ },
  'lawdb.refresh': { perm: 'content', fn: actLawDbRefresh_ },
  'lawdb.source.save': { perm: 'content', write: true, fn: actLawSourceSave_ },
  'lawdb.source.delete': { perm: 'content', write: true, fn: actLawSourceDelete_ },
  'maintenance.get': { perm: 'config', fn: actMaintenanceGet_ },
  'maintenance.set': { perm: 'config', edit: true, write: true, fn: actMaintenanceSet_ },
  'reports.list': { perm: 'security', fn: actReportList_ },
  'reports.generate': { perm: 'security', fn: actReportGenerate_ },
  'reports.download': { perm: 'security', fn: actReportDownload_ },
  'reports.delete': { perm: 'security', write: true, fn: actReportDelete_ },
  'geo.points': { perm: 'map', fn: actGeoPoints_ },
  'calendar.month': { perm: 'map', fn: function (p, ctx) { return cached_('cal' + p.year + '-' + p.month, 20, function () { return actCalendarMonth_(p, ctx); }); } },
  'laws.overview': { perm: 'content', fn: actLawsOverview_ },
  'section.get': { perm: 'content', fn: actSectionGet_ },
  'editpass.change': { ceo: true, write: true, fn: actEditPassChange_ },
  'adminsettings.save': { ceo: true, write: true, fn: actAdminSettingsSave_ },

  'me.password': { write: true, fn: actMeChangePassword_ },
  'me.update': { write: true, fn: actMeUpdate_ },
  'me.sessions': { fn: actMeSessions_ }
};

/* ======================== Emergency (รันจาก Editor เท่านั้น) ======================== */

/** ล้างเซสชันผู้ดูแลทั้งหมด กรณีอุปกรณ์หาย/เข้าใช้งานไม่ได้ */
function emergencyResetAdminSessions() {
  props_().deleteProperty('ADMSESS');
  cache_().remove('ADMSESS');
  audit_('ADMIN:system', 'admin.emergency.reset', 'ล้างเซสชันผู้ดูแลทั้งหมดจาก Script Editor');
  return 'ล้างเซสชันผู้ดูแลทั้งหมดแล้ว';
}
