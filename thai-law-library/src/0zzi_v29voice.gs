/* =========================================================================
 *  v29 — เสียงกฎหมายแบบ “อัดเสียงเก็บไว้ล่วงหน้า” ทีละมาตรา + ชื่อมาตราที่ตั้งตามความหมาย
 *  1) เสียงหนึ่งไฟล์ต่อหนึ่งมาตรา (ภาษาไทย / ภาษาอังกฤษ) เก็บใน Google Drive
 *     - เซิร์ฟเวอร์ประกอบข้อความอ่านเอง (ชื่อกฎหมาย ชื่อมาตรา เลขมาตรา วรรค อนุมาตรา) จากฐานข้อมูล
 *     - งานเบื้องหลัง (v29Tick ทุก 10 นาที) อัดเสียงมาตราที่ยังไม่มีไว้ล่วงหน้าตามลำดับ
 *       ประมวลกฎหมาย → รัฐธรรมนูญ → พระราชบัญญัติประกอบรัฐธรรมนูญ → พระราชบัญญัติ
 *     - กดฟังมาตราที่อัดแล้ว = เล่นทันที ไม่ต้องรอสร้างเสียง
 *  2) ภาษาไทยเท่านั้นเมื่อเลือก “เสียงภาษาไทย”: คำสั่งอ่านเป็นภาษาไทย + languageCode th-TH
 *     (สาเหตุเดิม: คำสั่งภาษาอังกฤษทำให้โมเดลเสียงรุ่นใหม่อ่าน/ออกสำเนียงเป็นภาษาอังกฤษ)
 *     “เสียงภาษาอังกฤษ”: แปลตัวบทเป็นภาษาอังกฤษแบบภาษากฎหมายก่อน แล้วอ่านด้วย en-US
 *  3) ปรับคำย่อและตัวเลขให้อ่านถูกหลักภาษาไทย (พ.ศ. → พุทธศักราช, ๔/๑ → สี่ทับหนึ่ง ฯลฯ)
 *  4) ชื่อมาตรา: ให้ Gemini อ่านตัวบทแล้วตั้งชื่อแบบหัวเรื่องตำรากฎหมาย (ไม่คัดลอกบรรทัดแรก)
 *     เก็บไว้ใน Google Drive ทีละฉบับ · หน้าเว็บโหลดผ่าน secTitles29
 * ========================================================================= */
var V29 = {
  ver: 'v29a', rms: 5200, gapMs: 700, headGapMs: 550, maxParts: 10,
  th: 'อ่านออกเสียงข้อความกฎหมายภาษาไทยต่อไปนี้เป็นภาษาไทยเท่านั้น ด้วยสำเนียงภาษาไทยกลางที่ถูกต้องตามหลักภาษาไทย ' +
      'ออกเสียง ร ล และคำควบกล้ำให้ชัดเจน เว้นจังหวะและวรรคตอนตามความหมายของประโยค ' +
      'น้ำเสียงผู้ชาย หนักแน่น นุ่มนวล ชัดเจน ดังพอฟังได้ชัดทุกคำ โทนเสียงเดียวกันตลอด ความเร็วปกติ ' +
      'อ่านทุกคำตามที่เขียนไว้ ห้ามแปล ห้ามเพิ่ม ห้ามข้ามคำ: ',
  en: 'Read the following English legal text aloud in clear, formal English, in the calm, firm and warm voice of a young man, ' +
      'same tone and steady pace throughout, every word exactly as written: ',
  order: ['K02', 'K01', 'K03', 'K04', 'K05', 'K06', 'K07', 'K08', 'C20']
};

/* ---------- การอ่านให้ถูกหลักภาษาไทย ---------- */
var V29_ABBR = [
  [/ป\.พ\.พ\./g, 'ประมวลกฎหมายแพ่งและพาณิชย์'], [/ป\.วิ\.พ\./g, 'ประมวลกฎหมายวิธีพิจารณาความแพ่ง'], [/ป\.วิ\.อ\./g, 'ประมวลกฎหมายวิธีพิจารณาความอาญา'],
  [/ป\.อ\./g, 'ประมวลกฎหมายอาญา'], [/พ\.ร\.บ\./g, 'พระราชบัญญัติ'], [/พ\.ร\.ก\./g, 'พระราชกำหนด'], [/พ\.ร\.ฎ\./g, 'พระราชกฤษฎีกา'],
  [/พ\.ร\.ป\./g, 'พระราชบัญญัติประกอบรัฐธรรมนูญ'], [/รธน\./g, 'รัฐธรรมนูญ'], [/พ\.ศ\./g, 'พุทธศักราช'], [/ค\.ศ\./g, 'คริสต์ศักราช'],
  [/ร\.ศ\./g, 'รัตนโกสินทรศก'], [/จ\.ศ\./g, 'จุลศักราช'], [/ฯลฯ/g, 'ละ'], [/กรุงเทพฯ/g, 'กรุงเทพมหานคร'], [/ทูลเกล้าฯ/g, 'ทูลเกล้าทูลกระหม่อม'],
  [/โปรดเกล้าฯ/g, 'โปรดเกล้าโปรดกระหม่อม'], [/%/g, ' เปอร์เซ็นต์'], [/[“”"«»]/g, ''], [/[‘’]/g, ''], [/\s*—\s*/g, ' '], [/…/g, ' ']
];
function v29Dig_(s) { return String(s || '').replace(/[๐-๙]/g, function (d) { return String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d)); }); }
var V29_N = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
/** อ่านเลขเป็นคำไทย (ใช้กับเลขมาตรา/อนุมาตราเพื่อไม่ให้อ่านเพี้ยน เช่น 4/1 → สี่ทับหนึ่ง) */
function v29Num_(n) {
  n = Number(n); if (!isFinite(n)) return String(n); if (n === 0) return 'ศูนย์';
  var U = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'], out = '';
  if (n >= 1e6) { out = v29Num_(Math.floor(n / 1e6)) + 'ล้าน'; n = n % 1e6; if (!n) return out; }
  var s = String(Math.floor(n)), L = s.length;
  for (var i = 0; i < L; i++) {
    var d = +s[i], p = L - i - 1; if (!d) continue;
    if (p === 1 && d === 1) out += 'สิบ'; else if (p === 1 && d === 2) out += 'ยี่สิบ';
    else if (p === 0 && d === 1 && L > 1) out += 'เอ็ด'; else out += V29_N[d] + U[p];
  }
  return out;
}
function v29SecNo_(no) {
  return v29Dig_(no).replace(/(\d+)\s*\/\s*(\d+)/g, function (m, a, b) { return v29Num_(a) + 'ทับ' + v29Num_(b); })
    .replace(/\d+/g, function (d) { return v29Num_(d); });
}
function v29Norm_(t) {
  var s = String(t || '');
  V29_ABBR.forEach(function (r) { s = s.replace(r[0], r[1]); });
  s = v29Dig_(s).replace(/มาตรา\s*(\d+(?:\s*\/\s*\d+)?)/g, function (m, n) { return 'มาตรา ' + v29SecNo_(n); });
  return s.replace(/[ \t ]+/g, ' ').trim();
}
var V29_ORD = ['', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า', 'สิบ', 'สิบเอ็ด', 'สิบสอง', 'สิบสาม', 'สิบสี่', 'สิบห้า'];
/** ประกอบข้อความอ่าน (บรรทัดแรก = ชื่อกฎหมาย ชื่อมาตรา เลขมาตรา · บรรทัดต่อไป = วรรค/อนุมาตรา) */
function v29Lines_(lawTitle, s, title) {
  var raw = String(s.text || '').replace(/(\S)[ \t\u00a0]+\(\s*([0-9๐-๙]{1,3}|[ก-ฮ])\s*\)[ \t\u00a0]+/g, function (m, prev, k, off, all) { return /[0-9๐-๙]/.test(prev) && /(มาตรา|วรรค|ข้อ|อนุมาตรา)\s*[0-9๐-๙\/]+$/.test(all.slice(Math.max(0, off - 40), off + 1)) ? m : prev + '\n(' + k + ') '; });
  var lines = raw.split(/\n+/).map(function (x) { return x.trim(); }).filter(String);
  var nPara = lines.filter(function (x) { return !/^\(\s*([0-9๐-๙]{1,3}|[ก-ฮ])\s*\)/.test(x); }).length;
  var out = [[String(lawTitle || '').trim(), String(title || '').trim(), 'มาตรา ' + v29Dig_(s.no)].filter(String).join(' ')], p = 0, cur = null;
  lines.forEach(function (ln) {
    var m1 = ln.match(/^\(\s*([0-9๐-๙]{1,3})\s*\)\s*(.*)$/), m2 = ln.match(/^\(\s*([ก-ฮ])\s*\)\s*(.*)$/);
    if (m1) { cur = v29Dig_(m1[1]); out.push('อนุมาตรา ' + cur + ' ' + m1[2]); }
    else if (m2) out.push('อนุมาตรา ' + (cur ? cur + ' ' : '') + m2[1] + ' ' + m2[2]);
    else { p++; cur = null; out.push((nPara > 1 ? 'วรรค' + (V29_ORD[p] || v29Num_(p)) + ' ' : '') + ln); }
  });
  out = v29MergeLines_(out.filter(String)).map(function (x) { return x.slice(0, 4200); });
  return { read: out.map(v29Norm_), show: out.map(function (x) { return v29Dig_(x).replace(/[ \t\u00a0]+/g, ' ').trim(); }) };
}

/* ---------- ที่เก็บ (Google Drive) ---------- */
function v29Folder_(prop, name) {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty(prop);
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var f = DriveApp.createFolder(name); try { P.setProperty(prop, f.getId()); } catch (e) {} return f;
}
function v29AudioFolder_() { return ttsFolder18_(); }
function v29TitleFolder_() { return v29Folder_('V29_TITLE_FOLDER', 'TLL-SectionTitles (ชื่อมาตรากฎหมาย)'); }
function v29Find_(folder, name) { var it = folder.getFilesByName(name); return it.hasNext() ? it.next() : null; }
function v29Law_(lawId) {
  var cat = (apiGetCatalog_({}).catalog || { laws: [] }).laws, L = null;
  for (var i = 0; i < cat.length; i++) if (String(cat[i].id) === String(lawId)) { L = cat[i]; break; }
  return L;
}

/* ---------- ชื่อมาตรา ---------- */
function v29Titles_(lawId) {
  var c = CacheService.getScriptCache(), k = 't29t_' + lawId, hit = c.get(k);
  if (hit) return JSON.parse(hit);
  var out = {};
  try { var f = v29Find_(v29TitleFolder_(), lawId + '.json'); if (f) out = json_(f.getBlob().getDataAsString('UTF-8'), {}) || {}; } catch (e) {}
  try { c.put(k, JSON.stringify(out), 21600); } catch (e) {}
  return out;
}
function v29SaveTitles_(lawId, map) {
  var folder = v29TitleFolder_(), f = v29Find_(folder, lawId + '.json'), body = JSON.stringify(map);
  if (f) f.setContent(body); else folder.createFile(lawId + '.json', body, 'application/json');
  try { CacheService.getScriptCache().put('t29t_' + lawId, body, 21600); } catch (e) {}
}
function v29BadTitle_(title, text) {
  var t = String(title || '').replace(/\s+/g, ''), x = String(text || '').replace(/\s+/g, '');
  if (t.length < 4 || t.length > 70) return true;
  if (/^มาตรา|หมายความว่า$|^\(/.test(title)) return true;
  return x.indexOf(t) === 0 || (t.length >= 10 && x.slice(0, t.length + 4).indexOf(t.slice(0, 10)) === 0);
}
var V29_TITLE_PROMPT = [
  'ท่านเป็นนักนิติศาสตร์ผู้เรียบเรียงตำรากฎหมายไทย หน้าที่คือ “ตั้งชื่อมาตรา” (หัวเรื่องย่อของมาตรา) ให้มาตรากฎหมายทุกมาตราที่ให้มา',
  'หลักการตั้งชื่อ:',
  '1) อ่านและวิเคราะห์ตัวบททั้งมาตราก่อน แล้วสรุปสาระสำคัญเป็นนามวลีภาษากฎหมาย ยาว 3–12 คำ เช่น “บทนิยาม”, “เขตอำนาจศาลในการรับคำฟ้อง”, “ศาลที่มีเขตอำนาจเมื่อมูลคดีเกิดในเรือไทยหรืออากาศยานไทย”, “อายุความฟ้องร้องคดีละเมิด”, “ความผิดฐานลักทรัพย์”',
  '2) ห้ามคัดลอกถ้อยคำบรรทัดแรกหรือต้นมาตรามาเป็นชื่อ (เช่น ห้ามใช้ “ห้ามมิให้เสนอคำฟ้องต่อศาลใด” “ถ้าคู่ความฝ่ายใด” “ในประมวลกฎหมายนี้”) และห้ามขึ้นต้นด้วยคำว่า มาตรา',
  '3) ชื่อต้องเฉพาะเจาะจงกับมาตรานั้น ไม่ซ้ำกับมาตราอื่นในชุดเดียวกัน ถ้าสาระคล้ายกันให้ระบุจุดต่าง',
  '4) มาตราที่ถูกยกเลิกให้ตั้งชื่อว่า “(ยกเลิก)”',
  'ตอบเป็น JSON เท่านั้น รูปแบบ {"เลขมาตรา":"ชื่อมาตรา", ...} โดยใช้เลขมาตราตามที่ให้มาทุกตัวอักษร'
].join('\n');
function v29GenTitles_(L, secs, key) {
  var body = { contents: [{ parts: [{ text: V29_TITLE_PROMPT + '\n\nกฎหมาย: ' + L.title + '\n\n' + secs.map(function (s) { return '[มาตรา ' + s.no + '] ' + (s.name && !/^มาตรา/.test(s.name) ? '(อยู่ใน ' + s.name + ') ' : '') + String(s.text || '').replace(/\s+/g, ' ').slice(0, 900); }).join('\n') }] }],
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json' } };
  var r = geminiCall_(G28.text[0], key, body);
  if (!r.ok) return { err: r.msg };
  var j = json_(String(r.text).replace(/^```(?:json)?|```$/g, '').trim(), null);
  if (!j || typeof j !== 'object') return { err: 'bad json' };
  var out = {};
  secs.forEach(function (s) { var t = j[s.no] || j[v29Dig_(s.no)] || j['มาตรา ' + s.no]; t = String(t || '').replace(/^[“"]|[”"]$/g, '').trim(); if (t && !v29BadTitle_(t, s.text)) out[s.no] = t; });
  return { map: out };
}
function apiSecTitles29_(p) {
  var law = String(p.law || '').slice(0, 40);
  if (!law) return fail_('INVALID', 'ไม่ได้ระบุกฎหมาย');
  var m = v29Titles_(law);
  // ขอให้งานเบื้องหลังตั้งชื่อฉบับนี้ก่อน (ถ้ายังไม่ครบ)
  try { var c = CacheService.getScriptCache(), q = json_(c.get('t29_want'), []) || []; if (q.indexOf(law) < 0) { q.unshift(law); c.put('t29_want', JSON.stringify(q.slice(0, 30)), 21600); } } catch (e) {}
  return { law: law, titles: m, n: Object.keys(m).length };
}
ROUTES.secTitles29 = { fn: apiSecTitles29_, limit: 400 };

/* ---------- สร้างเสียง ---------- */
function v29Req_(key, model, voice, txt, lang, withLang) {
  var sc = { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } };
  if (withLang) sc.languageCode = lang === 'en' ? 'en-US' : 'th-TH';
  return {
    url: 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent',
    method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key }, muteHttpExceptions: true,
    payload: JSON.stringify({ contents: [{ parts: [{ text: (lang === 'en' ? V29.en : V29.th) + txt }] }], generationConfig: { temperature: TTS25.temperature, seed: TTS25.seed, responseModalities: ['AUDIO'], speechConfig: sc } })
  };
}
/** ปรับความดังของทั้งไฟล์ให้เท่ากัน (ฟังชัดทุกอุปกรณ์) */
function v29Level_(b) { var keep = TTS25.rms; TTS25.rms = V29.rms; try { return tts27Level_(b); } finally { TTS25.rms = keep; } }
/** สร้างเสียงจากบรรทัดข้อความ · คืน { bytes(wav), marks:[วินาทีเริ่มของแต่ละบรรทัด], dur } หรือ { err, code } */
function v29Synth_(lines, lang, budgetMs) {
  var key = tts25Key_(); if (!key) return { err: 'ระบบเสียงอ่านยังไม่พร้อม (ยังไม่ได้ตั้งค่า GEMINI_API_KEY)', code: 'TTS_OFF' };
  var P = PropertiesService.getScriptProperties(), voice = P.getProperty('GEMINI_TTS_VOICE') || TTS25.voice;
  var models = g28List_(P.getProperty('GEMINI_TTS_MODEL') || G28.tts[0], G28.tts), mi = 0, withLang = P.getProperty('V29_NO_LANGCODE') !== '1';
  var out = new Array(lines.length), todo = lines.map(function (x, i) { return i; }), rate = TTS25.rate, lastErr = null, q429 = false, t0 = Date.now();
  for (var round = 0; round < 8 && todo.length && mi < models.length; round++) {
    if (budgetMs && Date.now() - t0 > budgetMs) break;
    lastErr = null;
    var rs = UrlFetchApp.fetchAll(todo.map(function (i) { return v29Req_(key, models[mi], voice, lines[i], lang, withLang); })), left = [];
    rs.forEach(function (r, k) { var i = todo[k], o = tts25Pcm_(r); if (o.bytes) { out[i] = o.bytes; rate = o.rate; } else { lastErr = o; left.push(i); } });
    todo = left;
    if (!todo.length) break;
    if (lastErr.err === 401 || lastErr.err === 403) break;
    if (lastErr.err === 400 && withLang && /language/i.test(lastErr.msg || '')) { withLang = false; continue; }
    if (lastErr.err === 429) { q429 = true; g28Mark_(models[mi], 90); mi++; continue; }
    if (lastErr.err === 404 || lastErr.err === 400) { g28Mark_(models[mi], 21600); mi++; continue; }
    if (round % 2) { g28Mark_(models[mi], 30); mi++; } else Utilities.sleep(700);
  }
  if (todo.length) {
    try { logError_('tts29', new Error((lastErr && lastErr.err) + ' ' + (lastErr && lastErr.msg)), models.join(',')); } catch (e) {}
    return { code: q429 ? 'TTS_QUOTA' : 'TTS_FAIL', err: lastErr && (lastErr.err === 401 || lastErr.err === 403) ? 'คีย์ Gemini ไม่ถูกต้องหรือยังไม่เปิดใช้งาน' :
      q429 ? 'มาตรานี้ยังไม่ได้อัดเสียงไว้ และโควตาสร้างเสียงของ Gemini ในนาทีนี้เต็ม ระบบจะลองใหม่ให้อัตโนมัติ' : 'สร้างเสียงมาตรานี้ไม่สำเร็จ ระบบจะลองใหม่ให้อัตโนมัติ' };
  }
  var segs = [], marks = [], pos = 0;
  out.forEach(function (b, i) {
    if (i) { var g = tts25Silence_(i === 1 ? V29.headGapMs : V29.gapMs, rate); segs.push(g); pos += g.length; }
    marks.push(Math.round(pos / 2 / rate * 100) / 100); segs.push(b); pos += b.length;
  });
  segs.push(tts25Silence_(300, rate));
  var pcm = v29Level_(Array.prototype.concat.apply([], segs));
  return { bytes: tts25Wav_(pcm, rate), marks: marks, dur: Math.round(pcm.length / 2 / rate * 100) / 100 };
}
/** แปลมาตราเป็นภาษาอังกฤษ (แคชใน Drive) */
function v29English_(L, s, title) {
  var src = (L.title || '') + '\nSection ' + v29Dig_(s.no) + (title ? ' (' + title + ')' : '') + '\n' + String(s.text || '');
  var name = 't29tr_' + sha256Hex_(V29.ver + src).slice(0, 32) + '.txt', folder = v29AudioFolder_(), f = v29Find_(folder, name);
  if (f) return f.getBlob().getDataAsString('UTF-8').split('\n').filter(String);
  var key = tts25Key_(); if (!key) return null;
  var r = geminiCall_(G28.text[0], key, { contents: [{ parts: [{ text: 'Translate the following Thai statutory provision into formal English legal language as used in official English translations of Thai law. ' +
    'Line 1: the English name of the law followed by "Section <number>" and the section heading in brackets if given. Then one line per paragraph and per numbered sub-section, keeping the numbering like (1), (2). ' +
    'Output only the translation, no notes.\n\n' + src }] }], generationConfig: { temperature: 0.2 } });
  if (!r.ok || !r.text) return null;
  var lines = String(r.text).replace(/[*#`]/g, '').split(/\n+/).map(function (x) { return x.trim(); }).filter(String).slice(0, 40);
  try { folder.createFile(name, lines.join('\n'), 'text/plain'); } catch (e) {}
  return lines;
}
function v29MergeLines_(lines) {
  lines = lines.slice();
  while (lines.length > V29.maxParts) { var best = 1, bl = 1e9; for (var i = 1; i < lines.length - 1; i++) { var l = lines[i].length + lines[i + 1].length; if (l < bl) { bl = l; best = i; } } lines.splice(best, 2, lines[best] + ' ' + lines[best + 1]); }
  return lines;
}
/** หา/สร้างเสียงของมาตรา · opt.onlyCached = ไม่สร้างใหม่ */
function v29Voice_(lawId, secId, lang, opt) {
  opt = opt || {};
  lang = lang === 'en' ? 'en' : 'th';
  var L = v29Law_(lawId); if (!L) return { code: 'NOT_FOUND', err: 'ไม่พบกฎหมายฉบับนี้' };
  var secs = sectionsOfLaw_(lawId), s = null;
  for (var i = 0; i < secs.length; i++) if (secs[i].id === secId) { s = secs[i]; break; }
  if (!s) return { code: 'NOT_FOUND', err: 'ไม่พบมาตรานี้ในฐานข้อมูล' };
  var title = v29Titles_(lawId)[s.no] || '';
  var lines, show;
  if (lang === 'th') { var lx = v29Lines_(L.title, s, title); lines = lx.read; show = lx.show; }
  else { lines = v29English_(L, s, title); if (!lines) return { code: 'TTS_FAIL', err: 'แปลมาตรานี้เป็นภาษาอังกฤษไม่สำเร็จ ระบบจะลองใหม่ให้อัตโนมัติ' }; lines = v29MergeLines_(lines); show = lines; }
  var voice = PropertiesService.getScriptProperties().getProperty('GEMINI_TTS_VOICE') || TTS25.voice;
  var name = 't29_' + lang + '_' + sha256Hex_(V29.ver + '|' + voice + '|' + lines.join('\n')).slice(0, 40) + '.wav', folder = v29AudioFolder_();
  var f = v29Find_(folder, name);
  if (f) { var meta = json_(f.getDescription(), {}) || {}; return { file: f, lines: lines, show: show, marks: meta.marks || [], dur: meta.dur || 0, cached: true, law: L, sec: s }; }
  if (opt.onlyCached) return { code: 'NOT_CACHED', lines: lines, show: show };
  var g = v29Synth_(lines, lang, opt.budgetMs);
  if (g.err) return g;
  var blob = Utilities.newBlob(g.bytes, 'audio/wav', name), nf = null;
  try { nf = folder.createFile(blob); nf.setDescription(JSON.stringify({ marks: g.marks, dur: g.dur, law: lawId, sec: secId, lang: lang })); } catch (e) {}
  return { blob: blob, file: nf, lines: lines, show: show, marks: g.marks, dur: g.dur, cached: false, law: L, sec: s };
}
function apiTts29_(p) {
  var law = String(p.law || ''), id = String(p.id || ''), lang = p.lang === 'en' ? 'en' : 'th';
  if (!law || !id) return fail_('INVALID', 'ไม่ได้ระบุมาตรา');
  var r = v29Voice_(law, id, lang, { budgetMs: 80000 });
  if (r.err) return fail_(r.code || 'TTS_FAIL', r.err);
  var bytes = r.blob ? r.blob.getBytes() : r.file.getBlob().getBytes();
  return { b64: Utilities.base64Encode(bytes), mime: 'audio/wav', lines: r.show || r.lines, marks: r.marks, dur: r.dur, cached: r.cached, lang: lang, engine: 'gemini' };
}
ROUTES.tts29 = { fn: apiTts29_, auth: true, limit: 600 };

/* ---------- งานเบื้องหลัง: ตั้งชื่อมาตรา + อัดเสียงล่วงหน้า ---------- */
function v29Queue_() {
  var c = CacheService.getScriptCache(), hit = c.get('v29q');
  if (hit) return JSON.parse(hit);
  var laws = (apiGetCatalog_({}).catalog || { laws: [] }).laws.filter(function (l) { return l.n > 0; });
  var rank = function (l) {
    var i = V29.order.indexOf(String(l.id)); if (i > -1) return i;
    if (l.cat === 'ประมวลกฎหมาย') return 20; if (l.cat === 'รัฐธรรมนูญ') return 30 + (3000 - (+l.year || 0)) / 10000;
    if (l.cat === 'พระราชบัญญัติประกอบรัฐธรรมนูญ') return 40; if (/^พระราชบัญญัติ/.test(String(l.title || ''))) return 50; return 60;
  };
  var ids = laws.map(function (l) { return [rank(l), String(l.title || ''), String(l.id)]; }).sort(function (a, b) { return a[0] - b[0] || a[1].localeCompare(b[1], 'th'); }).map(function (x) { return x[2]; });
  try { c.put('v29q', JSON.stringify(ids), 21600); } catch (e) {}
  return ids;
}
function v29State_(v) { var P = PropertiesService.getScriptProperties(); if (v === undefined) return json_(P.getProperty('V29_STATE'), {}) || {}; P.setProperty('V29_STATE', JSON.stringify(v)); return v; }
function v29TitleWork_(st, until, key) {
  var q = v29Queue_(), c = CacheService.getScriptCache(), want = json_(c.get('t29_want'), []) || [], calls = 0;
  st.t = st.t || { li: 0 };
  while (Date.now() < until && calls < 25) {
    var lawId = want.length ? want[0] : q[st.t.li];
    if (!lawId) break;
    var have = v29Titles_(lawId), secs = sectionsOfLaw_(lawId), miss = secs.filter(function (s) { return !have[s.no]; });
    if (!miss.length) { if (want.length) { want.shift(); c.put('t29_want', JSON.stringify(want), 21600); } else st.t.li++; continue; }
    var r = v29GenTitles_(v29Law_(lawId) || { title: lawId }, miss.slice(0, 30), key); calls++;
    if (r.err) { st.t.err = String(r.err).slice(0, 200); break; }
    var add = 0; Object.keys(r.map).forEach(function (no) { have[no] = r.map[no]; add++; });
    if (!add) { miss.slice(0, 30).forEach(function (s) { if (!have[s.no]) have[s.no] = ''; }); } // ข้ามมาตราที่ตั้งชื่อไม่ได้ ไม่วนซ้ำ
    v29SaveTitles_(lawId, have); st.t.done = (st.t.done || 0) + add; st.t.err = '';
  }
  return st;
}
function v29VoiceWork_(st, until) {
  var q = v29Queue_(); st.v = st.v || { li: 0, si: 0 };
  var P = PropertiesService.getScriptProperties(), day = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd');
  if (st.v.day !== day) { st.v.day = day; st.v.today = 0; }
  var cap = Number(P.getProperty('V29_PRERECORD_DAILY') || 2500);
  while (Date.now() < until && st.v.today < cap) {
    var lawId = q[st.v.li]; if (!lawId) { st.v.all = true; break; }
    var secs = sectionsOfLaw_(lawId);
    if (st.v.si >= secs.length) { st.v.li++; st.v.si = 0; continue; }
    var s = secs[st.v.si];
    var r = v29Voice_(lawId, s.id, 'th', { budgetMs: Math.max(5000, until - Date.now()) });
    if (r.err) { st.v.err = String(r.err).slice(0, 160); break; }  // โควตาเต็ม → รอรอบถัดไป
    if (!r.cached) { st.v.today++; st.v.made = (st.v.made || 0) + 1; }
    st.v.si++; st.v.err = '';
  }
  return st;
}
/** ทำงานทุก 10 นาที (ติดตั้งอัตโนมัติ) */
function v29Tick() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(500)) return 'busy';
  var start = Date.now(), st = v29State_(), key = tts25Key_();
  try {
    if (!key) return 'no key';
    st = v29TitleWork_(st, start + 100000, key);
    st = v29VoiceWork_(st, start + 290000);
    st.at = new Date().toISOString();
  } catch (e) { st.fatal = String(e && e.message || e).slice(0, 200); }
  finally { v29State_(st); lock.releaseLock(); }
  return st;
}
function v29EnsureTrigger_() {
  try {
    var c = CacheService.getScriptCache(); if (c.get('v29trig')) return;
    var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'v29Tick'; });
    if (!has) ScriptApp.newTrigger('v29Tick').timeBased().everyMinutes(10).create();
    c.put('v29trig', '1', 21600);
  } catch (e) {}
}
importTick = (function (base) { return function () { var r = base.apply(this, arguments); v29EnsureTrigger_(); return r; }; })(importTick);
hourlyV6 = (function (base) { return function () { var r = base.apply(this, arguments); v29EnsureTrigger_(); return r; }; })(hourlyV6);

/* ---------- ตรวจสอบสาธารณะ (ไม่มีข้อมูลส่วนตัว): ?api=voice29 ---------- */
function v29Check_() {
  var c = CacheService.getScriptCache(), hit = c.get('v29chk');
  if (hit) return JSON.parse(hit);
  var o = { ok: true };
  v29EnsureTrigger_();
  try {
    var r = v29Voice_('K02', 'K02-1', 'th', { budgetMs: 60000 });
    o.sample = 'ประมวลกฎหมายอาญา มาตรา 1'; o.lines = r.lines; o.cached = r.cached; o.err = r.err || '';
    if (!r.err) {
      var bytes = r.blob ? r.blob.getBytes() : r.file.getBlob().getBytes();
      o.dur = r.dur; o.kb = Math.round(bytes.length / 1024);
      var t = geminiCall_(G28.text[0], tts25Key_(), { contents: [{ parts: [{ inlineData: { mimeType: 'audio/wav', data: Utilities.base64Encode(bytes) } }, { text: 'ถอดเสียงนี้เป็นข้อความตามที่ได้ยินจริงทุกคำ แล้วขึ้นบรรทัดใหม่ระบุภาษาที่ได้ยินเป็นคำเดียว (Thai หรือ English หรืออื่น ๆ)' }] }] });
      o.transcript = t.ok ? String(t.text).slice(0, 1500) : ('ถอดเสียงไม่สำเร็จ: ' + t.msg);
      var th = (o.transcript.match(/[ก-๙]/g) || []).length, en = (o.transcript.match(/[A-Za-z]/g) || []).length;
      o.thaiRatio = Math.round(th / Math.max(1, th + en) * 100) / 100;
    }
  } catch (e) { o.err = String(e && e.message || e).slice(0, 200); }
  var st = v29State_(); o.prerecord = { lawIndex: (st.v || {}).li || 0, section: (st.v || {}).si || 0, made: (st.v || {}).made || 0, today: (st.v || {}).today || 0, note: (st.v || {}).err || '', titlesMade: (st.t || {}).done || 0, titleLaw: (st.t || {}).li || 0, titleNote: (st.t || {}).err || '', at: st.at || '' };
  try { o.queueTop = v29Queue_().slice(0, 12); } catch (e) {}
  try { c.put('v29chk', JSON.stringify(o), o.err ? 300 : 1800); } catch (e) {}
  return o;
}
apiHttp_ = (function (base) {
  return function (p) {
    var a = String(p.api || '');
    if (a === 'voice29') return jsonOut_(v29Check_());
    if (a === 'titles29') { var law = String(p.law || 'K03').slice(0, 40), m = v29Titles_(law), ks = Object.keys(m); return jsonOut_({ ok: true, law: law, n: ks.length, sample: ks.slice(0, 40).reduce(function (o, k) { o[k] = m[k]; return o; }, {}) }); }
    return base(p);
  };
})(apiHttp_);
