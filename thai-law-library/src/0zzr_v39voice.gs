/* ==========================================================================
   v39 — ระบบเสียงภาษาไทยเท่านั้น
   - ปฏิเสธการสร้าง/เล่นเสียงภาษาอังกฤษทุกเส้นทาง (v29Voice_)
   - ทยอยย้ายไฟล์เสียงภาษาอังกฤษเดิม (t29_en_*.wav) ในโฟลเดอร์แคชเสียงไปถังขยะ ครั้งละไม่เกิน 200 ไฟล์ ต่อรอบงานเบื้องหลัง
   ========================================================================== */
v29Voice_ = (function (base) {
  return function (lawId, secId, lang, opt) {
    if (lang === 'en') return { code: 'LANG_OFF', err: 'ระบบให้บริการเสียงภาษาไทยเท่านั้น' };
    return base.call(this, lawId, secId, 'th', opt);
  };
})(v29Voice_);

function v39PurgeEnglishAudio_(until) {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('V39_EN_PURGED') === '1') return 0;
  var n = 0, folder = v29AudioFolder_(), it = folder.searchFiles("title contains 't29_en_' and trashed = false");
  while (it.hasNext() && n < 200 && Date.now() < until) { try { it.next().setTrashed(true); n++; } catch (e) { break; } }
  if (!it.hasNext()) P.setProperty('V39_EN_PURGED', '1');
  P.setProperty('V39_EN_TRASHED', String(Number(P.getProperty('V39_EN_TRASHED') || 0) + n));
  return n;
}
v29VoiceWork_ = (function (base) {
  return function (st, until) {
    try { v39PurgeEnglishAudio_(Math.min(until - 25000, Date.now() + 20000)); } catch (e) {}
    return base.apply(this, arguments);
  };
})(v29VoiceWork_);
