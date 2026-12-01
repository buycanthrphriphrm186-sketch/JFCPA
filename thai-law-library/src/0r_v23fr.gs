/* =========================================================================
 *  v23 (แสดงผลเป็นเวอร์ชัน 1.0.0)
 *  คำพิพากษาศาลฝรั่งเศส — Cour de cassation
 *  แหล่งข้อมูล: Judilibre (ข้อมูลเปิดของ Cour de cassation, Licence Ouverte 2.0) ผ่านชุดข้อมูล antoinejeannot/jurisprudence
 *  เรียงตามวันที่มีคำพิพากษา (เก่า → ใหม่) · ไม่แก้ไขข้อความต้นฉบับ · ชื่อเรื่องใช้ "themes" (หัวเรื่องทางการของศาล) ตามต้นฉบับ
 * ========================================================================= */
CONFIG.VERSION = '23.0.0';
CONFIG.VERSION_LABEL = '1.0.0';
var FR23 = { ds: 'antoinejeannot/jurisprudence', cfg: 'cour_de_cassation', imported: '2026-12-01', page: 20 };

function fr23Fetch_(url) {
  var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: hfHeaders_() });
  var code = r.getResponseCode(), txt = r.getContentText('UTF-8'), j = null;
  try { j = JSON.parse(txt); } catch (e) {}
  if (code !== 200 || !j || j.error) return { error: (j && j.error) || ('HTTP ' + code), code: code };
  return j;
}
function fr23Card_(row, idx) {
  return { row: idx, id: String(row.id || ''), date: String(row.decision_date || ''), number: String(row.number || ''), chamber: String(row.chamber || ''),
    solution: String(row.solution || ''), type: String(row.type || ''), themes: (row.themes || []).slice(0, 6).map(String),
    summary: String(row.summary || '').slice(0, 420), publication: (row.publication || []).map(String), ecli: String(row.ecli || '') };
}
function fr23Total_() {
  var c = CacheService.getScriptCache(), hit = c.get('fr23tot');
  if (hit) return Number(hit);
  var j = fr23Fetch_(hfRowsUrl_(FR23.ds, FR23.cfg, 0, 1));
  var n = Number(j.num_rows_total || 0); if (n) c.put('fr23tot', String(n), 21600);
  return n;
}
function fr23DateAt_(off) {
  var c = CacheService.getScriptCache(), k = 'fr23d_' + off, hit = c.get(k);
  if (hit) return hit;
  var j = fr23Fetch_(hfRowsUrl_(FR23.ds, FR23.cfg, off, 1));
  var d = j.rows && j.rows[0] ? String(j.rows[0].row.decision_date || '') : '';
  if (d) c.put(k, d, 21600);
  return d;
}
/* ตำแหน่งแรกของปีที่เลือก (ค้นหาแบบแบ่งครึ่ง เพราะข้อมูลเรียงตามวันที่) */
function fr23YearOffset_(year, total) {
  var c = CacheService.getScriptCache(), k = 'fr23y_' + year, hit = c.get(k);
  if (hit) return Number(hit);
  var lo = 0, hi = total - 1, want = String(year) + '-01-01';
  while (lo < hi) { var mid = Math.floor((lo + hi) / 2), d = fr23DateAt_(mid); if (d && d < want) lo = mid + 1; else hi = mid; }
  c.put(k, String(lo), 21600);
  return lo;
}
function apiFrList23_(p) {
  var total = fr23Total_(); if (!total) return fail_('UPSTREAM', 'แหล่งข้อมูลคำพิพากษาศาลฝรั่งเศสตอบสนองช้าชั่วคราว กรุณาลองอีกครั้ง');
  var q = String(p.q || '').trim().slice(0, 120), out = { total: total, imported: FR23.imported, items: [] };
  if (q) {
    var isNo = /^\d{2}-\d{2}\.\d{3}$/.test(q);
    var url = isNo
      ? 'https://datasets-server.huggingface.co/filter?dataset=' + encodeURIComponent(FR23.ds) + '&config=' + FR23.cfg + '&split=train&where=' + encodeURIComponent('"number"=\'' + q.replace(/'/g, '') + '\'') + '&offset=0&length=20'
      : 'https://datasets-server.huggingface.co/search?dataset=' + encodeURIComponent(FR23.ds) + '&config=' + FR23.cfg + '&split=train&query=' + encodeURIComponent(q) + '&offset=' + (Math.max(0, Number(p.page) || 0) * FR23.page) + '&length=' + FR23.page;
    var j = fr23Fetch_(url);
    if (j.error) { out.searchPending = true; out.msg = /loading/i.test(j.error) ? 'ระบบค้นหาข้อความของแหล่งข้อมูลกำลังจัดทำดัชนี (ทำครั้งเดียว) ระหว่างนี้เลือกดูตามปีได้' : 'ค้นหาไม่สำเร็จชั่วคราว'; return out; }
    out.found = Number(j.num_rows_total || 0);
    out.items = (j.rows || []).map(function (x) { return fr23Card_(x.row, x.row_idx); });
    return out;
  }
  var page = Math.max(0, Math.floor(Number(p.page) || 0)), year = Number(p.year) || 0, start;
  if (year >= 1800 && year <= 2100) { start = fr23YearOffset_(year, total) + page * FR23.page; out.year = year; }
  else start = Math.max(0, total - (page + 1) * FR23.page);   // ล่าสุดก่อน
  var key = 'fr23p_' + start, hit = cacheGetBig_(key);
  var rows = hit;
  if (!rows) { try { rows = hfRows_(FR23.ds, FR23.cfg, start, Math.min(FR23.page, total - start)).map(function (r, i) { return fr23Card_(r, start + i); }); } catch (e) { return fail_('UPSTREAM', 'แหล่งข้อมูลคำพิพากษาศาลฝรั่งเศสตอบสนองช้าชั่วคราว กรุณาลองอีกครั้ง'); } }
  if (!hit) cachePutBig_(key, rows, 21600);
  out.items = year ? rows : rows.slice().reverse();
  out.page = page; out.start = start;
  return out;
}
function apiFrGet23_(p) {
  var off = Math.max(0, Math.floor(Number(p.row) || 0)), key = 'fr23g_' + off, hit = cacheGetBig_(key);
  if (hit) return hit;
  var r; try { r = hfRows_(FR23.ds, FR23.cfg, off, 1)[0]; } catch (e) { return fail_('UPSTREAM', 'แหล่งข้อมูลคำพิพากษาศาลฝรั่งเศสตอบสนองช้าชั่วคราว กรุณาลองอีกครั้ง'); }
  if (!r) return fail_('NOT_FOUND', 'ไม่พบคำพิพากษานี้ในแหล่งข้อมูล');
  var o = fr23Card_(r, off);
  o.summary = String(r.summary || '');
  o.text = String(r.text || '');
  o.visa = (r.visa || []).map(function (v) { return String((v && v.title) || ''); }).filter(String);
  o.contested = r.contested ? String(r.contested.title || '') : '';
  o.formation = String(r.formation || ''); o.jurisdiction = String(r.jurisdiction || 'Cour de cassation');
  o.source = o.id ? 'https://www.courdecassation.fr/decision/' + o.id : 'https://www.courdecassation.fr';
  o.imported = FR23.imported;
  cachePutBig_(key, o, 21600);
  return o;
}
ROUTES.frList = Object.assign({}, ROUTES.dekaGet || {}, { fn: apiFrList23_, limit: 600 });
ROUTES.frGet = Object.assign({}, ROUTES.dekaGet || {}, { fn: apiFrGet23_, limit: 600 });
