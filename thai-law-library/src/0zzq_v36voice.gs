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
    opt = opt || {};
    var t0 = Date.now(), r = base.call(this, lawId, secId, 'th', opt);
    if (v36StaleGemini_(r)) {
      try { r.file.setName(r.file.getName() + '.old36'); } catch (e) {}
      if (opt.onlyCached) return { code: 'NOT_CACHED', lines: r.lines, show: r.show };
      /* ใช้เวลาที่เหลือของคำขอเดิม (ไม่เริ่มนับเวลาใหม่) */
      var o2 = {}; for (var k in opt) o2[k] = opt[k];
      if (opt.budgetMs) o2.budgetMs = Math.max(5000, opt.budgetMs - (Date.now() - t0));
      r = base.call(this, lawId, secId, 'th', o2);
    }
    if (r && !r.cached && r.file && (r.prov === 'gemini' || !r.prov)) {
      try { var m = json_(r.file.getDescription(), {}) || {}; m.v36 = 1; r.file.setDescription(JSON.stringify(m)); } catch (e) {}
    }
    return r;
  };
})(v29Voice_);
/* ---------- เวลาตอบสนองของเสียง (สาเหตุข้อความ “ระบบใช้เวลาตอบสนองนานผิดปกติ”) ----------
 * เดิม: งบเวลา 80 วินาทีถูกตรวจ “ก่อนเริ่ม” เรียกผู้ให้บริการเสียงแต่ละรอบเท่านั้น รอบสุดท้ายที่เริ่มก่อนหมดงบ
 * อาจใช้เวลาเพิ่มอีกหลายสิบวินาที + เขียนไฟล์ + แปลง base64 → รวมเกิน 120 วินาทีที่หน้าเว็บรอ → หมดเวลา
 * แก้: งบเริ่มเรียกใหม่ไม่เกิน 40 วินาที (คำขอทั้งหมดจบภายในเวลาที่หน้าเว็บรอได้) · ขอเฉพาะไฟล์ที่อัดไว้แล้ว
 * (p.only) สำหรับการโหลดล่วงหน้า เพื่อไม่ให้แย่งโควตากับมาตราที่สมาชิกกำลังกดฟัง · บันทึกเวลาตอบสนอง (ไม่มีคีย์) */
var V36T = { budget: 40000, logMax: 60 };
function v36TtsLog_(o) {
  try {
    var c = CacheService.getScriptCache(), a = json_(c.get('v36tts'), []) || [];
    a.unshift(o); c.put('v36tts', JSON.stringify(a.slice(0, V36T.logMax)), 21600);
  } catch (e) {}
}
apiTts29_ = function (p) {
  p = p || {};
  var law = String(p.law || ''), id = String(p.id || ''), t0 = Date.now();
  if (!law || !id) return fail_('INVALID', 'ไม่ได้ระบุมาตรา');
  var r = v29Voice_(law, id, 'th', p.only ? { onlyCached: true } : { budgetMs: V36T.budget });
  if (r.err || r.code === 'NOT_CACHED') {
    if (!p.only) v36TtsLog_({ t: new Date().toISOString(), law: law, id: id, ms: Date.now() - t0, ok: 0, code: r.code || 'TTS_FAIL' });
    return fail_(r.code || 'TTS_FAIL', r.err || 'มาตรานี้ยังไม่ได้อัดเสียงไว้');
  }
  var bytes = r.blob ? r.blob.getBytes() : r.file.getBlob().getBytes();
  if (!p.only || !r.cached) v36TtsLog_({ t: new Date().toISOString(), law: law, id: id, ms: Date.now() - t0, ok: 1, cached: r.cached ? 1 : 0, prov: r.prov || 'gemini', kb: Math.round(bytes.length / 1024) });
  return { b64: Utilities.base64Encode(bytes), mime: r.mime || 'audio/wav', lines: r.show || r.lines, marks: r.marks, dur: r.dur, cached: r.cached, lang: 'th', engine: r.prov || '', pace: r.pace || 1 };
};
if (typeof ROUTES !== 'undefined' && ROUTES.tts29) ROUTES.tts29.fn = apiTts29_;
/* ผู้ดูแลระบบ: voice32 { a:'log' } → เวลาตอบสนอง/ข้อผิดพลาดของเสียงล่าสุด + สถานะผู้ให้บริการ (ไม่เปิดเผยคีย์) */
apiVoice32_ = (function (base) {
  return function (p) {
    p = p || {};
    if (p.a !== 'log') return base.apply(this, arguments);
    var c = CacheService.getScriptCache(), log = json_(c.get('v36tts'), []) || [], prov = {};
    ['botnoi', 'eleven', 'openai', 'gemini'].forEach(function (k) { prov[k] = { key: !!v30Key_(k), down: v30IsDown_(k) }; });
    var ok = log.filter(function (x) { return x.ok; }), ms = ok.map(function (x) { return x.ms; }).sort(function (a, b) { return a - b; });
    return { at: new Date().toISOString(), chainTh: v30Chain_('th'), primary: v30Chain_('th')[0] || '', providers: prov, budgetMs: V36T.budget,
      n: log.length, fail: log.length - ok.length, p50: ms.length ? ms[Math.floor(ms.length / 2)] : null, max: ms.length ? ms[ms.length - 1] : null,
      log: log, searchMiss: json_(c.get('v36miss'), []) || [] };
  };
})(apiVoice32_);
ROUTES.voice32.fn = apiVoice32_;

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

/* คำค้นที่ไม่พบผล (สำหรับผู้ดูแลระบบปรับปรุงการค้นหา) · เก็บเฉพาะคำค้น ไม่เก็บข้อมูลส่วนตัว */
function apiMiss36_(p) {
  var q = String((p && p.q) || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 80), where = String((p && p.w) || '').slice(0, 20);
  if (q.length < 2) return { ok: true };
  try {
    var c = CacheService.getScriptCache(), a = json_(c.get('v36miss'), []) || [];
    a.unshift({ t: new Date().toISOString(), q: q, w: where }); c.put('v36miss', JSON.stringify(a.slice(0, 100)), 21600);
  } catch (e) {}
  return { ok: true };
}
ROUTES.miss36 = { fn: apiMiss36_, auth: true, limit: 30 };
