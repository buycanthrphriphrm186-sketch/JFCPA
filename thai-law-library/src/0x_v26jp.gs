/* =========================================================================
 *  v26 — คำพิพากษาศาลฎีกาญี่ปุ่น ฉบับต้นฉบับภาษาญี่ปุ่น (最高裁判所 · courts.go.jp/hanrei)
 *  - รายการล่าสุดจากหน้า “最近の最高裁判例” ของศาล (20 รายการล่าสุด) + โหลดเพิ่ม (ไล่เลขเอกสารของศาลย้อนหลัง เฉพาะศาลฎีกา)
 *  - เปิดอ่าน: ข้อมูลคดีตามต้นฉบับ + ไฟล์คำพิพากษาฉบับเต็ม (PDF ของศาล) ส่งให้หน้าเว็บแสดงข้อความต้นฉบับ
 *  - แปลญี่ปุ่น → ไทย เมื่อผู้ใช้กดปุ่มเท่านั้น: Gemini API (GEMINI_API_KEY) → สำรอง Google Translate (LanguageApp)
 *    ข้อความต้นฉบับไม่ถูกแก้ไข คำแปลแสดงแยกต่างหาก
 * ========================================================================= */
var JP26 = {
  base: 'https://www.courts.go.jp',
  recent: '/hanrei/search2/index.html?courtCaseType=1&filter[recent]=1',
  scan: 240, ttl: 21600,
  trModels: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-latest', 'gemini-3.5-flash'],
  trSys: 'You are a professional legal translator from Japanese to Thai (ภาษาไทย). Always answer in Thai script only. Translate faithfully and completely, keep the numbering, headings and line breaks of the source, keep names and case numbers, do not summarise, do not add commentary. Never convert Japanese era years to another calendar: write 令和8年 as "ปีเรวะที่ 8", 平成9年 as "ปีเฮเซที่ 9", 昭和32年 as "ปีโชวะที่ 32" (days and months may be translated). Terms: 主文 = "ข้อความส่วนวินิจฉัย (主文)", 理由 = "เหตุผล (理由)", 最高裁判所 = "ศาลฎีกา", 第一小法廷 = "องค์คณะย่อยที่หนึ่ง", 大法廷 = "องค์คณะใหญ่", 原決定 = "คำสั่งศาลชั้นก่อน", 原々裁判 = "คำสั่งศาลชั้นต้นเดิม", 刑訴法 = "ประมวลกฎหมายวิธีพิจารณาความอาญา", 憲法 = "รัฐธรรมนูญ"; keep 事件番号 such as 令和８年（し）第７９７号 unchanged in Japanese.'
};
function jp26Metas_(html) {
  var o = {}, re = /<meta\s+([^>]*?)\/?>/gi, m;
  while ((m = re.exec(html))) {
    var a = m[1], n = /\bname="([^"]*)"/i.exec(a), c = /\bcontent="([^"]*)"/i.exec(a);
    if (n && c && !(n[1] in o)) o[n[1]] = jp26Ent_(c[1]);
  }
  return o;
}
function jp26Ent_(s) { return String(s || '').replace(/&#x([0-9a-f]+);/gi, function (x, h) { return String.fromCharCode(parseInt(h, 16)); }).replace(/&#(\d+);/g, function (x, d) { return String.fromCharCode(+d); }).replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&'); }
/** ตารางข้อมูลคดี <dt>หัวข้อ</dt><dd>ข้อความ</dd> ตามที่ศาลแสดง */
function jp26Dl_(html) {
  var o = {}, re = /<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi, m;
  while ((m = re.exec(html))) {
    var k = jp26Ent_(m[1].replace(/<[^>]+>/g, '')).trim(), v = jp26Ent_(m[2].replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (k && !(k in o)) o[k] = v.split('\n').map(function (x) { return x.trim(); }).join('\n').trim();
  }
  return o;
}
function jp26Parse_(html, id) {
  var mt = jp26Metas_(html), dl = jp26Dl_(html);
  if (!mt.composite_jiken_number && !dl['事件番号']) return { id: id, ok: false };
  var pdf = (mt.pdf_url || '').replace(/\/\/+hanrei-pdf/, '/hanrei-pdf') || (JP26.base + '/assets/hanrei/hanrei-pdf-' + id + '.pdf');
  var o = {
    id: id, sc: String(mt.court_case_type || '') === '1' || /最高裁判所/.test(mt.court_name || dl['法廷名'] || ''),
    caseNo: mt.composite_jiken_number || dl['事件番号'] || '', caseName: mt.jiken_name || dl['事件名'] || '',
    date: String(mt.judge_date || '').slice(0, 10), dateJa: mt.judge_date_wareki || dl['裁判年月日'] || '',
    court: mt.court_name || dl['法廷名'] || '', kind: mt.judge_type_name || dl['裁判種別'] || '', result: mt.judge_result_name || dl['結果'] || '',
    reporter: dl['判例集等巻・号・頁'] || '',
    prior: [mt.genshin_court_name, mt.genshin_branch_name].filter(String).join(' ') || dl['原審裁判所名'] || '',
    priorNo: mt.genshin_composite_jiken_number || dl['原審事件番号'] || '', priorDate: mt.genshin_judge_date_wareki || dl['原審裁判年月日'] || '',
    issues: dl['判示事項'] || mt.note_1 || '', gist: dl['裁判要旨'] || '', refs: dl['参照法条'] || mt.reference || '',
    pdf: pdf, source: JP26.base + '/hanrei/' + id + '/detail2/index.html'
  };
  o.ok = !!o.caseNo;
  return o;
}
function jp26Fetch_(ids) {
  var out = {}, need = [];
  ids.forEach(function (id) { var h = cacheGetBig_('jp26d_' + id); if (h) out[id] = h; else need.push(id); });
  for (var i = 0; i < need.length; i += 60) {
    var part = need.slice(i, i + 60);
    var res = UrlFetchApp.fetchAll(part.map(function (id) { return { url: JP26.base + '/hanrei/' + id + '/detail2/index.html', muteHttpExceptions: true, followRedirects: true }; }));
    res.forEach(function (r, k) {
      var id = part[k], code = r.getResponseCode(), o;
      if (code === 404) o = { id: id, ok: false };
      else if (code !== 200) { out[id] = { id: id, ok: false, retry: true }; return; }
      else o = jp26Parse_(r.getContentText('UTF-8'), id);
      out[id] = o;
      try { cachePutBig_('jp26d_' + id, o, JP26.ttl); } catch (e) {}
    });
  }
  return out;
}
function jp26Recent_() {
  var hit = cacheGetBig_('jp26recent'); if (hit && hit.length) return hit;
  var r = UrlFetchApp.fetch(JP26.base + JP26.recent, { muteHttpExceptions: true, followRedirects: true });
  if (r.getResponseCode() !== 200) return [];
  var t = r.getContentText('UTF-8'), re = /\/hanrei\/(\d+)\/detail2\/index\.html/g, m, ids = [];
  while ((m = re.exec(t))) { var n = Number(m[1]); if (ids.indexOf(n) < 0) ids.push(n); }
  if (ids.length) try { cachePutBig_('jp26recent', ids, 3600); } catch (e) {}
  return ids;
}
function jp26Item_(o) { return { id: o.id, caseNo: o.caseNo, caseName: o.caseName, date: o.date, dateJa: o.dateJa, court: o.court, kind: o.kind, result: o.result, issues: String(o.issues || '').slice(0, 500) }; }
function apiJp26List_(p) {
  var before = Math.floor(Number(p.before) || 0), ids;
  if (!before) {
    ids = jp26Recent_();
    if (!ids.length) return fail_('UPSTREAM', 'เว็บไซต์ศาลฎีกาญี่ปุ่นตอบสนองช้าชั่วคราว กรุณาลองอีกครั้ง');
  } else { ids = []; for (var id = before - 1; id > before - 1 - JP26.scan && id > 0; id--) ids.push(id); }
  var got = jp26Fetch_(ids);
  var items = ids.map(function (i) { return got[i]; }).filter(function (o) { return o && o.ok && o.sc; }).map(jp26Item_);
  items.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)) || b.id - a.id; });
  var minId = ids.reduce(function (a, b) { return Math.min(a, b); }, Infinity);
  return { items: items, next: minId > 1 ? minId : 0, scanned: ids.length, source: JP26.base + JP26.recent };
}
function apiJp26Get_(p) {
  var id = Math.max(1, Math.floor(Number(p.id) || 0)), o = jp26Fetch_([id])[id];
  if (!o || !o.ok) return fail_('NOT_FOUND', 'ไม่พบคำพิพากษานี้บนเว็บไซต์ศาลญี่ปุ่น');
  var res = Object.assign({}, o);
  if (p.pdf !== false) {
    try {
      var r = UrlFetchApp.fetch(o.pdf, { muteHttpExceptions: true, followRedirects: true });
      var b = r.getResponseCode() === 200 ? r.getBlob().getBytes() : null;
      if (b && b.length > 4 && b[0] === 37 && b[1] === 80 && b.length < 9 * 1024 * 1024) res.pdfB64 = Utilities.base64Encode(b);
      else res.pdfErr = 'ไฟล์ฉบับเต็มของศาลยังโหลดไม่ได้ในขณะนี้';
    } catch (e) { res.pdfErr = 'ไฟล์ฉบับเต็มของศาลยังโหลดไม่ได้ในขณะนี้'; }
  }
  return res;
}
/* ---------- แปลญี่ปุ่น → ไทย (เมื่อผู้ใช้กดปุ่มเท่านั้น) ---------- */
function jp26Chunks_(text, max) {
  var out = [], cur = '';
  String(text || '').split('\n').forEach(function (ln) {
    while (ln.length > max) { if (cur) { out.push(cur); cur = ''; } out.push(ln.slice(0, max)); ln = ln.slice(max); }
    if ((cur + '\n' + ln).length > max && cur) { out.push(cur); cur = ln; } else cur = cur ? cur + '\n' + ln : ln;
  });
  if (cur) out.push(cur);
  return out;
}
function jp26Gemini_(key, chunks) {
  var out = new Array(chunks.length), todo = chunks.map(function (x, i) { return i; }), last = '';
  for (var mi = 0; mi < JP26.trModels.length && todo.length; mi++) {
    for (var round = 0; round < 2 && todo.length; round++) {
      if (round) Utilities.sleep(1500);
      var rs = UrlFetchApp.fetchAll(todo.map(function (i) {
        return { url: 'https://generativelanguage.googleapis.com/v1beta/models/' + JP26.trModels[mi] + ':generateContent', method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key },
          payload: JSON.stringify({ systemInstruction: { parts: [{ text: JP26.trSys }] }, contents: [{ parts: [{ text: 'แปลข้อความภาษาญี่ปุ่นต่อไปนี้เป็นภาษาไทย:\n\n' + chunks[i] }] }], generationConfig: { temperature: 0 } }) };
      })), left = [];
      rs.forEach(function (r, k) {
        var i = todo[k], t = '';
        if (r.getResponseCode() === 200) { try { var j = JSON.parse(r.getContentText()); t = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(function (x) { return x.text || ''; }).join('').trim(); } catch (e) {} }
        else last = r.getResponseCode() + ' ' + String(r.getContentText() || '').slice(0, 160);
        // ต้องเป็นภาษาไทยจริง (ไม่ใช่ส่งข้อความญี่ปุ่นกลับมา)
        if (t && /[฀-๿]/.test(t) && (t.match(/[฀-๿]/g) || []).length > (t.match(/[぀-ヿ一-鿿]/g) || []).length) out[i] = t; else left.push(i);
      });
      todo = left;
    }
  }
  if (todo.length) throw new Error('gemini ' + last);
  return out;
}
function apiJp26Tr_(p) {
  var text = String(p.text || '').replace(/\r/g, '').trim().slice(0, 24000);
  if (!text) return fail_('EMPTY', 'ไม่มีข้อความสำหรับแปล');
  var hsh = sha256Hex_('jp26tr|' + text).slice(0, 40), c = CacheService.getScriptCache(), hit = cacheGetBig_('jp26tr_' + hsh);
  if (hit) return hit;
  var chunks = jp26Chunks_(text, 3500), th = null, engine = '', key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (key) { try { th = jp26Gemini_(key, chunks); engine = 'gemini'; } catch (e) { logError_('jp26.tr.gemini', e, ''); } }
  if (!th) {
    try { th = chunks.map(function (x) { return LanguageApp.translate(x, 'ja', 'th'); }); engine = 'google'; }
    catch (e) { logError_('jp26.tr.google', e, ''); return fail_('TR_FAIL', 'ระบบแปลภาษาไม่ตอบสนองในขณะนี้ กรุณากดแปลอีกครั้ง'); }
  }
  var out = { th: th.join('\n'), engine: engine, chars: text.length };
  try { cachePutBig_('jp26tr_' + hsh, out, JP26.ttl); } catch (e) {}
  return out;
}
ROUTES.jp26List = Object.assign({}, ROUTES.dekaGet || {}, { fn: apiJp26List_, limit: 600 });
ROUTES.jp26Get = Object.assign({}, ROUTES.dekaGet || {}, { fn: apiJp26Get_, limit: 600 });
ROUTES.jp26Tr = Object.assign({}, ROUTES.dekaGet || {}, { fn: apiJp26Tr_, limit: 120 });
