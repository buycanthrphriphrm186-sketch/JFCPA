/* =========================================================================
 *  v36 — เสียงกฎหมาย: ภาษาไทยเท่านั้น + ไม่อ่านข้อความแนะนำก่อนตัวบท
 *  1) สาเหตุที่สมาชิกได้ยิน “อ่านออกเสียงภาษาไทย … โทนเสียงผู้ชายนุ่มนวล” ก่อนตัวบท:
 *     ระบบส่งคำสั่งกำกับเสียง (V29.th) ต่อหน้าข้อความกฎหมายในช่องเดียวกัน → โมเดลเสียง
 *     บางครั้งอ่านคำสั่งออกมาด้วย · แก้: ส่งเฉพาะข้อความกฎหมาย (ภาษา/เสียงกำหนดผ่าน
 *     speechConfig: languageCode th-TH + เสียงผู้ชายตัวเดิม) และไม่ใช้ไฟล์เสียงเก่าที่สร้างด้วย
 *     คำสั่งแบบเดิม (เปลี่ยนชื่อไฟล์เก่าเป็น .old36 ไม่ลบ แล้วสร้างใหม่เมื่อมีผู้กดฟัง)
 *  2) ยกเลิกเสียงภาษาอังกฤษทั้งหมด: ไม่รับคำขอ/ไม่อัดล่วงหน้า/ย้ายไฟล์เสียงอังกฤษเดิมไปถังขยะ
 *     (กู้คืนได้ 30 วันตามนโยบาย Google Drive) · ไฟล์เสียงภาษาไทยไม่ถูกแตะต้อง
 * ========================================================================= */
V29.th = '';
V29.en = '';
V29.ver = 'v36a';
/* อัดล่วงหน้าแบบเร่งด่วน: เหลือเฉพาะภาษาไทย */
try { V33P.phases = V33P.phases.filter(function (p) { return p[1] === 'th'; }); } catch (e) {}

/* ไฟล์ที่สร้างผ่าน Gemini ก่อน v36 อาจมีคำสั่งกำกับเสียงปนอยู่ → ไม่ใช้ (เปลี่ยนชื่อเก็บไว้) */
function v36StaleGemini_(r) {
  if (!r || !r.cached || !r.file) return false;
  var meta = {}; try { meta = json_(r.file.getDescription(), {}) || {}; } catch (e) {}
  var prov = String(meta.prov || r.prov || ''), name = '';
  try { name = r.file.getName(); } catch (e) {}
  var gem = prov === 'gemini' || /^t29_/.test(name);
  return gem && meta.v36 !== 1;
}
v29Voice_ = (function (base) {
  return function (lawId, secId, lang, opt) {
    if (lang === 'en') return { code: 'LANG_OFF', err: 'ระบบให้บริการเสียงภาษาไทยเท่านั้น' };
    var r = base.call(this, lawId, secId, 'th', opt);
    if (v36StaleGemini_(r)) {
      try { r.file.setName(r.file.getName() + '.old36'); } catch (e) {}
      if (opt && opt.onlyCached) return { code: 'NOT_CACHED', lines: r.lines, show: r.show };
      r = base.call(this, lawId, secId, 'th', opt);
    }
    if (r && !r.cached && r.file && (r.prov === 'gemini' || !r.prov)) {
      try { var m = json_(r.file.getDescription(), {}) || {}; m.v36 = 1; r.file.setDescription(JSON.stringify(m)); } catch (e) {}
    }
    return r;
  };
})(v29Voice_);
apiTts29_ = (function (base) {
  return function (p) { p = p || {}; p.lang = 'th'; return base.call(this, p); };
})(apiTts29_);
if (typeof ROUTES !== 'undefined' && ROUTES.tts29) ROUTES.tts29.fn = apiTts29_;

/* ย้ายไฟล์เสียงภาษาอังกฤษเดิมไปถังขยะ (ทำทีละชุดในงานเบื้องหลัง จนหมด) */
function v36PurgeEnglish_(until) {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('V36_EN_PURGED') === '1') return { done: true };
  var folder = v29AudioFolder_(), n = 0, more = false;
  ['t29_en_', 't30_en_', 't29tr_'].forEach(function (pre) {
    if (more) return;
    var it = folder.searchFiles('title contains "' + pre + '" and trashed = false');
    while (it.hasNext()) {
      if (Date.now() > until) { more = true; return; }
      var f = it.next(); if (f.getName().indexOf(pre) !== 0) continue;
      try { f.setTrashed(true); n++; } catch (e) {}
    }
  });
  var done = !more;
  P.setProperty('V36_EN_TRASHED', String(Number(P.getProperty('V36_EN_TRASHED') || 0) + n));
  if (done) P.setProperty('V36_EN_PURGED', '1');
  return { done: done, trashed: n };
}
v29Tick = (function (base) {
  return function () {
    try { v36PurgeEnglish_(Date.now() + 40000); } catch (e) { try { logError_('v36.purgeEn', e, ''); } catch (x) {} }
    return base.apply(this, arguments);
  };
})(v29Tick);
