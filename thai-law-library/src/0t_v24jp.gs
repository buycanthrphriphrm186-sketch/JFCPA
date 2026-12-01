/* =========================================================================
 *  v24 (แสดงผลเป็นเวอร์ชัน 1.0.0)
 *  คำพิพากษาศาลฎีกาประเทศญี่ปุ่น — Supreme Court of Japan (courts.go.jp/english)
 *  ฉบับแปลภาษาอังกฤษที่ศาลฎีกาญี่ปุ่นเผยแพร่ (ศาลระบุว่าเป็นคำแปลไม่เป็นทางการ) · ดึงจากเว็บไซต์ศาลโดยตรงทุกครั้ง (มีแคช)
 *  - รายการล่าสุดก่อน: ไล่เลขหน้าคำพิพากษาของเว็บไซต์ศาลจากเลขล่าสุด (คำพิพากษาใหม่ปรากฏอัตโนมัติ)
 *  - ข้อความตามต้นฉบับของศาล ไม่แก้ไข ไม่ตัดทอน
 * ========================================================================= */
var JP24 = {
  base: 'https://www.courts.go.jp/english/Judgments/search/',
  recent: ['(Civil%20Case)&filter[recent]=1&filter[bench][]=Grand', '(Civil%20Case)&filter[recent]=1&filter[bench][]=Petty', '(Criminal%20case)&filter[recent]=1&filter[bench][]=Grand', '(Criminal%20case)&filter[recent]=1&filter[bench][]=Petty'],
  labels: ['Date of the judgment (decision)', 'Case Number', 'Reporter', 'Title', 'Case name', 'Result', 'Court of the Prior Instance', 'Summary of the judgment (decision)', 'References', 'Main text of the judgment (decision)', 'Reasons', 'Presiding Judge', 'Justice', 'Opinions', 'Concurring opinion', 'Dissenting opinion', 'Supplementary opinion'],
  keys: { 'Date of the judgment (decision)': 'date', 'Case Number': 'caseNo', 'Reporter': 'reporter', 'Title': 'title', 'Case name': 'caseName', 'Result': 'result', 'Court of the Prior Instance': 'prior', 'Summary of the judgment (decision)': 'summary', 'References': 'references', 'Main text of the judgment (decision)': 'mainText', 'Reasons': 'reasons', 'Presiding Judge': 'judges' },
  page: 20, imported: '2026-12-01'
};
function jp24Text_(html) {
  var h = String(html || '').replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, '');
  var a = h.indexOf('Search Results'); if (a > -1) h = h.slice(a + 14);
  var b = h.search(/ページ上部に戻る|id="footer"|<footer/i); if (b > -1) h = h.slice(0, b);
  h = h.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|dt|dd|li|h\d|tr|th|td|section|article)>/gi, '\n').replace(/<[^>]+>/g, '');
  h = h.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); });
  return h.split('\n').map(function (s) { return s.replace(/[ \t ]+/g, ' ').trim(); }).filter(Boolean);
}
function jp24Meta_(html, name) { var m = String(html).match(new RegExp('<meta[^>]+name="' + name + '"[^>]+content="([^"]*)"', 'i')) || String(html).match(new RegExp('<meta[^>]+content="([^"]*)"[^>]+name="' + name + '"', 'i')); return m ? m[1] : ''; }
function jp24Parse_(html, id) {
  var lines = jp24Text_(html), out = { id: id, fields: {} }, cur = null;
  lines.forEach(function (ln) {
    if (JP24.labels.indexOf(ln) > -1) { cur = ln; out.fields[cur] = out.fields[cur] || []; return; }
    if (ln === 'Back' || ln === '- Back') return;
    if (cur) out.fields[cur].push(ln);
  });
  var f = function (k) { return (out.fields[k] || []).join('\n'); };
  var o = { id: id, caseNo: jp24Meta_(html, 'composite_jiken_number_en') || f('Case Number'), date: (jp24Meta_(html, 'judge_date_format') || f('Date of the judgment (decision)')).replace(/\//g, '.'),
    bench: jp24Meta_(html, 'bench_type'), priorCourt: [jp24Meta_(html, 'original_court'), jp24Meta_(html, 'original_court_type')].filter(String).join(' '),
    reporter: f('Reporter'), title: f('Title'), caseName: f('Case name'), result: f('Result'), prior: f('Court of the Prior Instance'), summary: f('Summary of the judgment (decision)'),
    references: f('References'), mainText: f('Main text of the judgment (decision)'), reasons: f('Reasons'), judges: f('Presiding Judge') + (out.fields['Justice'] ? '\n' + f('Justice') : ''),
    opinions: ['Opinions', 'Concurring opinion', 'Dissenting opinion', 'Supplementary opinion'].filter(function (k) { return out.fields[k]; }).map(function (k) { return k + '\n' + f(k); }).join('\n\n'),
    source: JP24.base + id + '/index.html', imported: JP24.imported };
  o.ok = !!(o.caseNo && (o.title || o.summary || o.reasons));
  return o;
}
function jp24MaxId_() {
  var c = CacheService.getScriptCache(), hit = c.get('jp24max'); if (hit) return Number(hit);
  var res = UrlFetchApp.fetchAll(JP24.recent.map(function (q) { return { url: JP24.base + 'index.html?query1=' + q, muteHttpExceptions: true }; })), max = 0;
  res.forEach(function (r) { if (r.getResponseCode() !== 200) return; var m, re = /Judgments\/search\/(\d+)\/index\.html/g, t = r.getContentText('UTF-8'); while ((m = re.exec(t))) max = Math.max(max, Number(m[1])); });
  if (max) c.put('jp24max', String(max), 21600);
  return max;
}
function jp24Fetch_(ids) {
  var c = CacheService.getScriptCache(), out = {}, need = [];
  ids.forEach(function (id) { var h = cacheGetBig_('jp24d_' + id); if (h) out[id] = h; else need.push(id); });
  for (var i = 0; i < need.length; i += 20) {
    var part = need.slice(i, i + 20);
    var res = UrlFetchApp.fetchAll(part.map(function (id) { return { url: JP24.base + id + '/index.html', muteHttpExceptions: true }; }));
    res.forEach(function (r, k) {
      var id = part[k];
      if (r.getResponseCode() !== 200) { out[id] = { id: id, ok: false }; return; }
      var o = jp24Parse_(r.getContentText('UTF-8'), id); out[id] = o;
      try { cachePutBig_('jp24d_' + id, o, 21600); } catch (e) {}
    });
  }
  return out;
}
function apiJpList24_(p) {
  var max = jp24MaxId_(); if (!max) return fail_('UPSTREAM', 'เว็บไซต์ศาลฎีกาญี่ปุ่นตอบสนองช้าชั่วคราว กรุณาลองอีกครั้ง');
  var page = Math.max(0, Math.floor(Number(p.page) || 0)), top = max - page * JP24.page, ids = [];
  for (var id = top; id > top - JP24.page && id > 0; id--) ids.push(id);
  var got = jp24Fetch_(ids);
  return { max: max, page: page, imported: JP24.imported, items: ids.map(function (i) { return got[i]; }).filter(function (o) { return o && o.ok; }).map(function (o) {
    return { id: o.id, caseNo: o.caseNo, date: o.date, title: o.title, caseName: o.caseName, result: o.result, bench: o.bench, summary: String(o.summary || '').slice(0, 400) };
  }), more: top - JP24.page > 0 };
}
function apiJpGet24_(p) {
  var id = Math.max(1, Math.floor(Number(p.id) || 0)), o = jp24Fetch_([id])[id];
  if (!o || !o.ok) return fail_('NOT_FOUND', 'ไม่พบคำพิพากษานี้บนเว็บไซต์ศาลฎีกาญี่ปุ่น');
  return o;
}
ROUTES.jpList = Object.assign({}, ROUTES.dekaGet || {}, { fn: apiJpList24_, limit: 600 });
ROUTES.jpGet = Object.assign({}, ROUTES.dekaGet || {}, { fn: apiJpGet24_, limit: 600 });
