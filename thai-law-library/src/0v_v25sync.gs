/* =========================================================================
 *  v25 (แสดงผลเป็นเวอร์ชัน 1.0.0) — ให้เว็บไซต์ทุกหน้า (Apps Script / Vercel) ใช้โค้ดล่าสุดตรงกันเสมอ
 *  - CONFIG.BUILD (เลข build ต่อท้ายไฟล์) ส่งไปกับ ping/pulse ทุก 2–5 วินาที → หน้าเว็บที่เปิดอยู่โหลดใหม่เองเมื่อมีโค้ดใหม่
 *  - ?api=version บอกเวอร์ชัน เลข build และแหล่งที่ตัวโหลดใช้ (ตรวจได้ว่าเว็บไซต์ใช้โค้ดล่าสุดหรือไม่)
 * ========================================================================= */
CONFIG.VERSION = '25.0.0';
var liveModesV24_ = liveModes_;
liveModes_ = function (cfg) {
  var m = liveModesV24_(cfg);
  try { m.build = CONFIG.BUILD || ''; } catch (e) {}
  return m;
};
function tllInfo25_() {
  var o = { v: CONFIG.VERSION, build: CONFIG.BUILD || '', loader: null, lastError: '' };
  try { if (typeof TLL_INFO !== 'undefined') o.loader = TLL_INFO; } catch (e) {}
  try { o.lastError = PropertiesService.getScriptProperties().getProperty('TLL_LAST_ERR') || ''; } catch (e) {}
  return o;
}
var apiHttpV24_ = apiHttp_;
apiHttp_ = function (p) {
  if (String(p.api || '') === 'version') {
    var u = ''; try { u = ScriptApp.getService().getUrl(); } catch (e) {}
    var o = tllInfo25_(); o.ok = true; o.label = CONFIG.VERSION_LABEL || CONFIG.VERSION; o.url = u;
    return jsonOut_(o);
  }
  return apiHttpV24_(p);
};
