/* =========================================================================
 *  v28 — Gemini ทำงานได้จริงเมื่อโมเดลใดโมเดลหนึ่งเต็มโควตา/ปิดให้บริการ
 *  สาเหตุที่พบ (ทดสอบกับคีย์จริง 3 ธ.ค. 2569):
 *   - gemini-2.5-flash ตอบ 404 “no longer available to new users” → ผู้ช่วย AI / คำอธิบาย / ชื่อเรื่องคำพิพากษาใช้ไม่ได้
 *   - gemini-2.5-flash-preview-tts และ 2.5-pro-tts ตอบ 429 (โควตาเต็ม) → เสียงอ่านขึ้น “มีผู้ใช้จำนวนมาก” ทุกครั้ง
 *   - Google Search grounding ตอบ 429 (โควตาเต็ม) ขณะที่โมเดลเดียวกันไม่ใช้ search ตอบได้ปกติ
 *   - โมเดลเสียงรุ่นใหม่ (3.8-flash-tts / 3.8-flash-lite-tts) ส่งไฟล์ WAV ที่มีส่วนหัว ไม่ใช่ PCM ล้วน
 *  วิธีแก้: ลำดับโมเดลสำรองอัตโนมัติ · จำโมเดลที่เต็มโควตาไว้ชั่วคราวเพื่อข้ามทันที (ไม่หน่วง)
 *           · ตัดส่วนหัว WAV ก่อนต่อเสียง · เสียงผู้ชาย Puck เท่านั้นเหมือนเดิม
 * ========================================================================= */
var G28 = {
  text: ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3-flash-preview', 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-flash-latest'],
  tts: ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts'],
  dead: /^gemini-(1\.|2\.0-|2\.5-flash$|2\.5-pro$|2\.5-flash-lite$)/
};
function g28Bad_(m) { try { return !!CacheService.getScriptCache().get('g28bad_' + m); } catch (e) { return false; } }
function g28Mark_(m, sec) { try { CacheService.getScriptCache().put('g28bad_' + m, '1', sec); } catch (e) {} }
function g28List_(first, pool) {
  var seen = {}, out = [];
  [first].concat(pool).forEach(function (m) { if (m && !seen[m] && !G28.dead.test(m)) { seen[m] = 1; out.push(m); } });
  var ok = out.filter(function (m) { return !g28Bad_(m); });
  return ok.length ? ok : out; // ทุกโมเดลถูกพักไว้ → ลองตามลำดับอีกครั้ง
}
function g28Parse_(j) {
  var cand = (j.candidates || [])[0] || {};
  var text = ((cand.content || {}).parts || []).map(function (x) { return x.text || ''; }).join('');
  var sources = [], gm = cand.groundingMetadata || {};
  (gm.groundingChunks || []).forEach(function (c) { if (c.web && c.web.uri) sources.push({ title: c.web.title || c.web.uri, url: c.web.uri }); });
  return { text: text, sources: sources.slice(0, 8) };
}
/** เรียก Gemini (ข้อความ) พร้อมโมเดลสำรอง — ใช้แทนของเดิมทุกจุด (ผู้ช่วย AI, คำอธิบายมาตรา, ชื่อเรื่องคำพิพากษา) */
geminiCall_ = function (model, key, body) {
  var list = g28List_(model, G28.text), last = '', tries = 0;
  for (var i = 0; i < list.length && tries < 5; i++) {
    var m = list[i], b = body;
    for (var pass = 0; pass < 2; pass++) {
      tries++;
      var r, code, j;
      try {
        r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(m) + ':generateContent', { method: 'post', contentType: 'application/json', payload: JSON.stringify(b), headers: { 'x-goog-api-key': key }, muteHttpExceptions: true });
        code = r.getResponseCode(); j = json_(r.getContentText(), {});
      } catch (e) { code = 599; j = {}; }
      if (code === 200) {
        var o = g28Parse_(j);
        if (o.text) return { ok: true, text: o.text, sources: o.sources, model: m };
        last = 'empty'; break;
      }
      var msg = String((j.error && j.error.message) || '');
      // ค้นหาเว็บ (Google Search) เต็มโควตา → ตอบด้วยโมเดลเดียวกันโดยไม่ค้นเว็บ
      if (code === 429 && b.tools && pass === 0) { b = JSON.parse(JSON.stringify(body)); delete b.tools; last = 'search-quota'; continue; }
      if (code === 401 || code === 403) return { ok: false, msg: 'คีย์ Gemini ไม่ถูกต้องหรือยังไม่เปิดใช้งาน (ผู้ดูแลระบบตรวจ GEMINI_API_KEY ใน Script Properties)' };
      if (code === 404 || (code === 400 && /model|not (found|supported)|no longer/i.test(msg))) { g28Mark_(m, 21600); last = 'model'; break; }
      if (code === 429) { g28Mark_(m, 90); last = 'quota'; break; }
      if (code >= 500) { g28Mark_(m, 30); last = 'busy'; break; }
      logError_('gemini', new Error(code + ' ' + msg.slice(0, 300)), m);
      return { ok: false, msg: 'บริการ AI ปฏิเสธคำขอ กรุณาปรับคำถามแล้วลองใหม่' };
    }
  }
  logError_('gemini', new Error('all models failed: ' + last), list.join(','));
  return { ok: false, msg: last === 'quota' ? 'โควตาการใช้งาน Gemini ของเว็บไซต์ในช่วงนี้เต็มทุกโมเดล กรุณาลองใหม่ในอีก 1–2 นาที' : 'บริการ AI ขัดข้องชั่วคราว ระบบลองโมเดลสำรองครบแล้ว กรุณาลองใหม่อีกครั้ง' };
};

/* ---------- เสียงอ่าน ---------- */
/** โมเดลเสียงรุ่นใหม่ส่ง WAV (มีส่วนหัว 44 ไบต์) → ตัดส่วนหัวและอ่าน sample rate จากไฟล์ */
var tts28PcmBase_ = tts25PcmV25_;
tts25PcmV25_ = function (res) {
  var o = tts28PcmBase_(res);
  if (o && o.bytes && o.bytes.length > 44 && o.bytes[0] === 82 && o.bytes[1] === 73 && o.bytes[2] === 70 && o.bytes[3] === 70) {
    var b = o.bytes, rate = (b[24] & 255) | ((b[25] & 255) << 8) | ((b[26] & 255) << 16), p = 12;
    while (p + 8 < b.length) {
      var id = String.fromCharCode(b[p], b[p + 1], b[p + 2], b[p + 3]), n = (b[p + 4] & 255) | ((b[p + 5] & 255) << 8) | ((b[p + 6] & 255) << 16) | ((b[p + 7] & 255) << 24);
      if (id === 'data') { o.bytes = b.slice(p + 8, Math.min(b.length, p + 8 + n)); break; }
      p += 8 + n + (n & 1);
    }
    if (rate >= 8000 && rate <= 48000) o.rate = rate;
  }
  return o;
};
function apiTts28_(p, ctx) {
  var key = tts25Key_();
  if (!key) return fail_('TTS_OFF', 'ระบบเสียงอ่านยังไม่พร้อม: ผู้ดูแลระบบต้องตั้งค่า GEMINI_API_KEY ใน Script Properties');
  var P = PropertiesService.getScriptProperties();
  var text = String(p.text || '').replace(/[ \t ]+/g, ' ').replace(/\s+\n/g, '\n').trim().slice(0, 4800);
  if (!text) return fail_('EMPTY', 'ไม่มีข้อความสำหรับอ่าน');
  var voice = P.getProperty('GEMINI_TTS_VOICE') || TTS25.voice;
  var name = sha256Hex_('g28|' + voice + '|' + TTS25.gapMs + '|' + text).slice(0, 40) + '.wav';
  var oldName = sha256Hex_('g27|gemini-2.5-flash-preview-tts|' + voice + '|' + TTS25.gapMs + '|' + text).slice(0, 40) + '.wav', folder = null;
  try {
    folder = ttsFolder18_();
    var hit = [name, oldName].map(function (n) { var it = folder.getFilesByName(n); return it.hasNext() ? it.next() : null; }).filter(Boolean)[0];
    if (hit) return { b64: Utilities.base64Encode(hit.getBlob().getBytes()), mime: 'audio/wav', cached: true, engine: 'gemini' };
  } catch (e) {}
  var c = CacheService.getScriptCache(), day = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd'), used = Number(c.get('ttsd_' + day) || 0), cap = Number(P.getProperty('TTS_DAILY_CHARS') || TTS18.daily);
  if (used + text.length > cap) return fail_('TTS_LIMIT', 'วันนี้เว็บไซต์ใช้เสียงอ่านครบโควตารายวันแล้ว (' + cap.toLocaleString() + ' ตัวอักษร) กรุณาลองใหม่พรุ่งนี้ · มาตราที่เคยเปิดฟังแล้วยังฟังได้ตามปกติ');
  var models = g28List_(P.getProperty('GEMINI_TTS_MODEL') || G28.tts[0], G28.tts), mi = 0;
  var parts = tts25Parts_(text), out = new Array(parts.length), todo = parts.map(function (x, i) { return i; }), rate = TTS25.rate, lastErr = null, used429 = false;
  for (var round = 0; round < 6 && todo.length && mi < models.length; round++) {
    lastErr = null;
    var rs = UrlFetchApp.fetchAll(todo.map(function (i) { return tts25Req_(key, models[mi], voice, parts[i]); })), left = [];
    rs.forEach(function (r, k) { var i = todo[k], o = tts25Pcm_(r); if (o.bytes) { out[i] = o.bytes; rate = o.rate; } else { lastErr = o; left.push(i); } });
    todo = left;
    if (!todo.length) break;
    if (lastErr.err === 401 || lastErr.err === 403) break;
    if (lastErr.err === 429) { used429 = true; g28Mark_(models[mi], 90); mi++; continue; }
    if (lastErr.err === 404 || lastErr.err === 400) { g28Mark_(models[mi], 21600); mi++; continue; }
    if (lastErr.err >= 500 || lastErr.err === 'noaudio') { if (round % 2) { g28Mark_(models[mi], 30); mi++; } else Utilities.sleep(600); continue; }
  }
  if (todo.length) {
    logError_('tts.gemini', new Error((lastErr && lastErr.err) + ' ' + (lastErr && lastErr.msg)), models.join(','));
    return fail_('TTS_FAIL', lastErr && (lastErr.err === 401 || lastErr.err === 403) ? 'คีย์ Gemini ไม่ถูกต้องหรือยังไม่เปิดใช้งาน (ผู้ดูแลระบบตรวจ GEMINI_API_KEY)' :
      used429 ? 'โควตาเสียงอ่านของ Gemini ในนาทีนี้เต็มทุกโมเดล (' + models.length + ' โมเดล) ระบบจะลองใหม่ให้อัตโนมัติ' : 'สร้างเสียงไม่สำเร็จ ระบบจะลองใหม่ให้อัตโนมัติ');
  }
  var segs = [];
  out.forEach(function (b, i) { if (i) segs.push(tts25Silence_(i === 1 ? TTS25.headGapMs : TTS25.gapMs, rate)); segs.push(b); });
  segs.push(tts25Silence_(250, rate));
  var blob = Utilities.newBlob(tts25Wav_(Array.prototype.concat.apply([], segs), rate), 'audio/wav', name);
  c.put('ttsd_' + day, String(used + text.length), 90000);
  try { if (folder) folder.createFile(blob); } catch (e) {}
  return { b64: Utilities.base64Encode(blob.getBytes()), mime: 'audio/wav', cached: false, engine: 'gemini', model: models[mi] };
}
if (ROUTES.tts.__base) ROUTES.tts.__base = apiTts28_; else ROUTES.tts.fn = apiTts28_;
