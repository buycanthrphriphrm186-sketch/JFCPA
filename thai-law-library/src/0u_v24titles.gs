/* =========================================================================
 *  v24 (แสดงผลเป็นเวอร์ชัน 1.0.0)
 *  1) ชื่อเรื่องคำพิพากษาศาลฎีกาไทยตามเนื้อหาจริง
 *     - ตั้งเมื่อมีผู้เปิดอ่านคำพิพากษาฉบับนั้นครั้งแรก: AI อ่านย่อสั้น/ข้อเท็จจริงตามต้นฉบับแล้วเสนอชื่อเรื่องตามประเด็นข้อกฎหมาย
 *     - ข้อมูลไม่พอ หรือ AI ระบุประเด็นไม่ได้ → ไม่สร้างชื่อขึ้นเอง ใช้เลขที่คำพิพากษาเป็นชื่อ
 *     - เก็บในชีต DekaTitles (docid, เลขที่, ชื่อเรื่อง, ที่มา, วันที่, ผู้แก้ไข, สถานะ) ผู้ดูแลแก้ชื่อในชีต/ระบบหลังบ้านได้ทันที
 *  2) ตรวจคำพิพากษาใหม่จากแหล่งต้นทางทุกวัน (ไทย ฝรั่งเศส ญี่ปุ่น) บันทึกในชีต ImportLog
 *     ติดตั้งครั้งเดียว: เลือกฟังก์ชัน installImportCheck24 แล้วกด เรียกใช้
 * ========================================================================= */
CONFIG.VERSION = '24.0.0';
var DT24 = { sheet: 'DekaTitles', head: ['docid', 'label', 'title', 'source', 'createdAt', 'editedBy', 'status'] };
function dt24Sheet_() {
  var ss = ss_(), sh = ss.getSheetByName(DT24.sheet);
  if (!sh) { sh = ss.insertSheet(DT24.sheet); sh.getRange(1, 1, 1, DT24.head.length).setValues([DT24.head]).setFontWeight('bold').setBackground('#EAF4FC'); sh.setFrozenRows(1); }
  return sh;
}
function dt24Find_(docid) {
  var c = CacheService.getScriptCache(), k = 'dt24_' + docid, hit = c.get(k);
  if (hit) return hit === '-' ? null : JSON.parse(hit);
  var sh = dt24Sheet_(), last = sh.getLastRow(), o = null;
  if (last > 1) { var cell = sh.getRange(2, 1, last - 1, 1).createTextFinder(String(docid)).matchEntireCell(true).findNext(); if (cell) { var v = sh.getRange(cell.getRow(), 1, 1, DT24.head.length).getValues()[0]; if (String(v[2] || '').trim()) o = { title: String(v[2]).trim(), source: String(v[3] || ''), status: String(v[6] || '') }; } }
  c.put(k, o ? JSON.stringify(o) : '-', o ? 21600 : 600);
  return o;
}
var DT24_PROMPT = 'คุณเป็นนักกฎหมายไทย อ่านข้อความคำพิพากษาศาลฎีกาที่ให้ (ย่อสั้นและข้อเท็จจริงตามต้นฉบับ) แล้วตั้ง "ชื่อเรื่อง" ภาษาไทยที่สะท้อนประเด็นข้อกฎหมายหลักของคดีนี้โดยตรง ' +
  'ยาวไม่เกิน 14 คำ เช่น "การตายพร้อมกันและสิทธิในการรับมรดก" ห้ามเพิ่มข้อเท็จจริงที่ไม่มีในข้อความ ห้ามใส่เลขที่คำพิพากษา ห้ามใส่เครื่องหมายคำพูด ' +
  'ถ้าข้อความไม่พอจะระบุประเด็นได้ ให้ตอบคำเดียวว่า ไม่ระบุ · ตอบเฉพาะชื่อเรื่องบรรทัดเดียว';
function dt24Ai_(text) {
  var key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (key) {
    try {
      var r = geminiCall_(getConfig_().GEMINI_MODEL || 'gemini-2.5-flash', key, { contents: [{ role: 'user', parts: [{ text: DT24_PROMPT + '\n\n' + text }] }], generationConfig: { temperature: 0.2, maxOutputTokens: 80 } });
      if (r.ok) return { t: r.text, src: 'ai:gemini' };
    } catch (e) {}
  }
  if (String(getConfig_().EXPLAIN_FREE_AI || 'on') === 'off' || breakerOpen_('freeai')) return null;
  try {
    var x = UrlFetchApp.fetch('https://text.pollinations.ai/openai', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({ model: 'openai', messages: [{ role: 'system', content: DT24_PROMPT }, { role: 'user', content: text }], temperature: 0.2, private: true, referrer: 'thailawlibrary' }) });
    if (x.getResponseCode() !== 200) { breakerFail_('freeai'); return null; }
    var j = json_(x.getContentText(), {}), t = (((j.choices || [])[0] || {}).message || {}).content || '';
    breakerOk_('freeai'); return { t: t, src: 'ai:public' };
  } catch (e) { breakerFail_('freeai'); return null; }
}
function dt24Clean_(t) {
  t = String(t || '').split('\n')[0].replace(/^["'“”‘’\s]*(ชื่อเรื่อง\s*[:：]\s*)?/, '').replace(/["'“”‘’\s.]+$/, '').trim();
  if (!t || /ไม่ระบุ/.test(t) || t.length < 6 || t.length > 120 || !/[฀-๿]/.test(t) || /คำพิพากษาศาลฎีกาที่\s*\d/.test(t)) return '';
  return t;
}
function dt24Title_(out) {
  if (!out || !out.docid) return null;
  var hit = dt24Find_(out.docid); if (hit) return hit;
  var lock = CacheService.getScriptCache(); if (lock.get('dt24l_' + out.docid)) return null; lock.put('dt24l_' + out.docid, '1', 120);
  var short = String(out.shortText || '').trim(), facts = String(out.longText || '').slice(0, 1800).trim();
  if ((short + facts).replace(/\s/g, '').length < 120) return null;   // ข้อมูลไม่พอ → ใช้เลขที่คำพิพากษา
  var ai = dt24Ai_('ย่อสั้น: ' + (short || '(ไม่มี)') + '\n\nข้อเท็จจริงตอนต้น: ' + facts);
  var title = ai ? dt24Clean_(ai.t) : '';
  if (!title) return null;
  try { dt24Sheet_().appendRow([String(out.docid), String(out.label || ''), title, ai.src, new Date().toISOString(), '', 'auto']); } catch (e) {}
  var o = { title: title, source: ai.src, status: 'auto' };
  CacheService.getScriptCache().put('dt24_' + out.docid, JSON.stringify(o), 21600);
  return o;
}
var apiDekaGet24base_ = apiDekaGet20_;
apiDekaGet20_ = function (p) {
  var out = apiDekaGet24base_(p);
  try { if (out && out.docid && !out.error) { var t = dt24Title_(out); if (t) { out = JSON.parse(JSON.stringify(out)); out.subject = t.title; out.subjectSource = t.source; out.subjectStatus = t.status; } } } catch (e) {}
  return out;
};
ROUTES.dekaGet = Object.assign({}, ROUTES.dekaGet || {}, { fn: apiDekaGet20_ });

/* ---------- ตรวจคำพิพากษาใหม่จากแหล่งต้นทางทุกวัน ---------- */
function importCheck24() {
  var ss = ss_(), sh = ss.getSheetByName('ImportLog');
  if (!sh) { sh = ss.insertSheet('ImportLog'); sh.getRange(1, 1, 1, 7).setValues([['เวลา', 'แหล่งข้อมูล', 'จำนวนเดิม', 'จำนวนล่าสุด', 'รายการใหม่', 'สถานะ', 'หมายเหตุ']]).setFontWeight('bold').setBackground('#EAF4FC'); sh.setFrozenRows(1); }
  var P = PropertiesService.getScriptProperties(), now = new Date().toISOString();
  var check = function (name, key, fn) {
    var prev = Number(P.getProperty(key) || 0), cur = 0, status = 'ตรวจแล้ว', note = '';
    try { cur = Number(fn()) || 0; } catch (e) { status = 'เกิดข้อผิดพลาด'; note = String(e && e.message || e).slice(0, 200); }
    if (cur) { if (prev && cur > prev) status = 'มีรายการใหม่ (พร้อมเผยแพร่)'; P.setProperty(key, String(cur)); } else if (status === 'ตรวจแล้ว') status = 'เชื่อมต่อแหล่งข้อมูลไม่ได้ (จะลองใหม่รอบถัดไป)';
    sh.appendRow([now, name, prev || '', cur || '', prev && cur > prev ? cur - prev : 0, status, note]);
  };
  check('คำพิพากษาศาลฎีกาไทย (korakot/deka-bulk)', 'IMP_TH', function () { var r = UrlFetchApp.fetch(hfRowsUrl_('korakot/deka-bulk', 'default', 0, 1), { muteHttpExceptions: true, headers: hfHeaders_() }); return JSON.parse(r.getContentText()).num_rows_total; });
  check('Cour de cassation (Judilibre)', 'IMP_FR', function () { CacheService.getScriptCache().remove('fr23tot'); return fr23Total_(); });
  check('Supreme Court of Japan (courts.go.jp)', 'IMP_JP', function () { CacheService.getScriptCache().remove('jp24max'); return jp24MaxId_(); });
}
function installImportCheck24() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'importCheck24') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('importCheck24').timeBased().everyDays(1).atHour(3).create();
  importCheck24();
  Logger.log('ติดตั้งการตรวจคำพิพากษาใหม่ทุกวันเวลา 03:00 แล้ว (ผลอยู่ในชีต ImportLog)');
}
