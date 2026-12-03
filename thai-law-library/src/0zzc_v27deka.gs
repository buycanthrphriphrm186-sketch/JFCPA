/* =========================================================================
 *  v27 — คำพิพากษาศาลฎีกาไทย: แสดงเนื้อหาครบตามที่แหล่งข้อมูลมี ไม่มีหัวข้อว่าง
 *  ตรวจชุดข้อมูล korakot/deka-bulk (133,254 รายการ) พบว่าบางรายการ (เช่น คำวินิจฉัย
 *  คณะกรรมการวินิจฉัยชี้ขาดอำนาจหน้าที่ระหว่างศาล ปี 2568 และฎีกาเก่าบางเรื่อง)
 *  แหล่งข้อมูลเก็บข้อความทั้งหมดไว้ในช่อง short_text และช่อง long_text ว่าง
 *  → เดิมหน้าเว็บแสดง “ย่อสั้น” แล้วตามด้วยหัวข้อ “รายละเอียด” ที่ว่างเปล่า (ดูเหมือนไม่ครบ)
 *  → ปรับให้ข้อความนั้นเป็นเนื้อหาหลักของคำพิพากษา และส่งสถานะ textNote ให้หน้าเว็บแจ้งตามจริง
 *  ไม่สร้าง/ไม่เติมข้อความใด ๆ ที่ไม่มีในต้นฉบับ
 * ========================================================================= */
function deka27Norm_(r) {
  if (!r || typeof r !== 'object' || r.code) return r;
  var o = {}; for (var k in r) o[k] = r[k];
  var lt = String(o.longText || '').replace(/\n[ัิ-ฺ็-๎]\s*$/, '').trim();
  var st = String(o.shortText || '').trim();
  if (!lt && st) { o.longText = st; o.shortText = ''; o.textNote = 'single'; }
  else if (!lt && !st) { o.longText = ''; o.textNote = 'none'; }
  else o.longText = lt;
  return o;
}
var apiDekaGet27Base_ = ROUTES.dekaGet.fn;
ROUTES.dekaGet = Object.assign({}, ROUTES.dekaGet, { fn: function (p, ctx) { return deka27Norm_(apiDekaGet27Base_(p, ctx)); } });
