/* =========================================================================
 *  v27 — ให้หน้าเว็บ (Apps Script / Vercel) แสดงข้อมูลตรงกับ Google ชีทภายในประมาณ 5 วินาที
 *  1) onEdit (simple trigger ไม่ใช้โควตาทริกเกอร์): เมื่อมีคนแก้ไขชีทด้วยมือ
 *     → ล้างแคชของกฎหมาย/มาตราที่ถูกแก้ และเปลี่ยนเลขรุ่นข้อมูล (CATALOG_VERSION)
 *     → หน้าเว็บที่เปิดอยู่เห็นเลขรุ่นใหม่ในรอบ ping/pulse ถัดไป (ทุก ~5 วินาที) แล้วโหลดข้อมูลใหม่เอง
 *  2) ping ของผู้ที่ยังไม่เข้าสู่ระบบส่งเลขรุ่นข้อมูล (cv) ด้วย (เดิมมีเฉพาะ pulse ของสมาชิก)
 *  3) แก้ "too many triggers": ทริกเกอร์ formatWorkbook แบบครั้งเดียวสะสมจนเต็มโควตา
 *     → formatWorkbook ลบทริกเกอร์ของตัวเองหลังทำงาน และล้างที่ค้างอยู่ (วันละครั้ง)
 * ========================================================================= */

function onEdit(e) {
  try {
    var P = PropertiesService.getScriptProperties(), c = CacheService.getScriptCache();
    var r = e && e.range, sh = r ? r.getSheet() : null, name = sh ? sh.getName() : '';
    if (name === 'Sections' && r) {
      var n = Math.min(r.getNumRows(), 500);
      var ids = sh.getRange(r.getRow(), 2, n, 1).getValues().map(function (v) { return String(v[0] || ''); });
      var seen = {};
      ids.forEach(function (id) { if (id && !seen[id]) { seen[id] = 1; c.remove('secs_' + id + '_n'); } });
    }
    if (name === 'Config') c.remove('cfg');
    c.removeAll(['pubstats', 'lawcounts10', 'catalog_meta']);
    P.setProperty('SHEET_EDIT_AT', String(Date.now()) + '|' + name);
  } catch (err) {}
}

var dataVersionV10_ = dataVersion_;
dataVersion_ = function () {
  var P = PropertiesService.getScriptProperties(), ed = P.getProperty('SHEET_EDIT_AT') || '';
  if (ed && P.getProperty('SHEET_EDIT_SEEN') !== ed) {
    P.setProperty('SHEET_EDIT_SEEN', ed);
    bumpCatalogVersion_();
  }
  try { cleanupFormatTriggers27_(false); } catch (e) {}
  return dataVersionV10_();
};

var pingFnV26_ = ROUTES.ping.fn;
ROUTES.ping.fn = function (p, ctx) {
  var o = pingFnV26_(p, ctx);
  try { if (o && typeof o === 'object' && !o.cv) o.cv = dataVersion_(); } catch (e) {}
  return o;
};

/** ลบทริกเกอร์ formatWorkbook ที่ค้าง (force = ทันที, ไม่งั้นวันละครั้ง) */
function cleanupFormatTriggers27_(force) {
  var P = PropertiesService.getScriptProperties(), day = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd');
  if (!force && P.getProperty('TRIG_CLEAN_DAY') === day) return 0;
  P.setProperty('TRIG_CLEAN_DAY', day);
  var n = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'formatWorkbook') { try { ScriptApp.deleteTrigger(t); n++; } catch (e) {} }
  });
  return n;
}

function formatWorkbook() {
  try { cleanupFormatTriggers27_(true); } catch (e) {}
  formatWorkbookV6_();
}
