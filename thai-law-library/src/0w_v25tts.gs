/* =========================================================================
 *  v25 — เสียงอ่านกฎหมายด้วย Gemini (Google AI Studio) · เสียงผู้ชายวัยหนุ่มเท่านั้น
 *  ตั้งค่าใน Script Properties:
 *    GEMINI_API_KEY   (จำเป็น — คีย์ชื่อ “Gemini API Key” จาก aistudio.google.com/api-keys)
 *    GEMINI_TTS_VOICE (ไม่บังคับ ค่าเริ่มต้น Puck = เสียงผู้ชายวัยหนุ่ม) · GEMINI_TTS_MODEL (ไม่บังคับ)
 *  - อ่านทีละวรรคพร้อมกัน (fetchAll) แล้วต่อเสียงเป็นไฟล์เดียว โดยเว้นช่วงเงียบระหว่างวรรคอย่างแน่นอน
 *  - เก็บไฟล์เสียงที่สร้างแล้วไว้ใน Google Drive (โฟลเดอร์เดิมของเสียงอ่าน) ไม่ต้องสร้างซ้ำ
 *  - ใช้เสียงจาก Gemini API (คีย์ใน Script Properties) เท่านั้น · ไม่มีเสียงสำรองจากอุปกรณ์หรือเสียงผู้หญิง
 *  - ถ้าโมเดลหลักใช้ไม่ได้ (404/500) ลองโมเดล TTS ของ Gemini รุ่นถัดไปด้วยเสียงเดิม (Puck) — ไม่เปลี่ยนเสียง
 * ========================================================================= */
var TTS25 = { model: 'gemini-2.5-flash-preview-tts', models: ['gemini-2.5-flash-preview-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-pro-preview-tts'], voice: 'Puck', rate: 24000, gapMs: 750, headGapMs: 500, maxParts: 10,
  style: 'Read the following Thai legal text aloud in Thai, in the natural, warm and clear voice of a young Thai man, at a calm natural pace like a real person reading — not robotic. Read every word exactly as written, do not add or skip anything:\n' };

function tts25Key_() { return PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY') || ''; }
/** แบ่งข้อความเป็นวรรค (บรรทัด) · บรรทัดแรก = ชื่อกฎหมาย ชื่อมาตรา และเลขมาตรา · รวมบรรทัดสั้นเมื่อมีวรรคมากเกินไป */
function tts25Parts_(text) {
  var lines = String(text || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(String);
  while (lines.length > TTS25.maxParts) {
    var best = 1, bl = 1e9;
    for (var i = 1; i < lines.length - 1; i++) { var l = lines[i].length + lines[i + 1].length; if (l < bl) { bl = l; best = i; } }
    lines.splice(best, 2, lines[best] + ' ' + lines[best + 1]);
  }
  return lines;
}
/** ส่วนหัวไฟล์ WAV (PCM 16 บิต โมโน) — ไบต์ใน Apps Script เป็นค่ามีเครื่องหมาย (-128..127) */
function tts25Wav_(pcmBytes, rate) {
  var n = pcmBytes.length, h = [];
  var s = function (str) { for (var i = 0; i < str.length; i++) h.push(str.charCodeAt(i)); };
  var u32 = function (v) { h.push(v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255); };
  var u16 = function (v) { h.push(v & 255, (v >>> 8) & 255); };
  s('RIFF'); u32(36 + n); s('WAVE'); s('fmt '); u32(16); u16(1); u16(1); u32(rate); u32(rate * 2); u16(2); u16(16); s('data'); u32(n);
  return h.map(function (b) { return b > 127 ? b - 256 : b; }).concat(pcmBytes);
}
function tts25Silence_(ms, rate) { var n = Math.round(rate * ms / 1000) * 2, a = new Array(n); for (var i = 0; i < n; i++) a[i] = 0; return a; }
function tts25Req_(key, model, voice, txt) {
  return {
    url: 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent',
    method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key }, muteHttpExceptions: true,
    payload: JSON.stringify({ contents: [{ parts: [{ text: TTS25.style + txt }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } })
  };
}
/** อ่านเสียง PCM จากคำตอบของ Gemini · คืน { bytes, rate } หรือ { err } */
function tts25Pcm_(res) {
  var code = res.getResponseCode();
  if (code !== 200) return { err: code, msg: String(res.getContentText() || '').slice(0, 300) };
  try {
    var j = JSON.parse(res.getContentText()), parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
    for (var i = 0; i < parts.length; i++) {
      var d = parts[i].inlineData || parts[i].inline_data;
      if (d && d.data) { var m = String(d.mimeType || d.mime_type || '').match(/rate=(\d+)/); return { bytes: Utilities.base64Decode(d.data), rate: m ? +m[1] : TTS25.rate }; }
    }
  } catch (e) {}
  return { err: 'noaudio', msg: 'no audio' };
}
function apiTts25_(p, ctx) {
  var key = tts25Key_();
  if (!key) return fail_('TTS_OFF', 'ระบบเสียงอ่านยังไม่พร้อม (ผู้ดูแลระบบต้องตั้งค่า GEMINI_API_KEY ใน Script Properties)');
  var P = PropertiesService.getScriptProperties();
  var text = String(p.text || '').replace(/[ \t ]+/g, ' ').replace(/\s+\n/g, '\n').trim().slice(0, 4800);
  if (!text) return fail_('EMPTY', 'ไม่มีข้อความสำหรับอ่าน');
  var model = P.getProperty('GEMINI_TTS_MODEL') || TTS25.model, voice = P.getProperty('GEMINI_TTS_VOICE') || TTS25.voice, mi = 0;
  var models = [model].concat(TTS25.models.filter(function (x) { return x !== model; }));
  var hsh = sha256Hex_('g25|' + model + '|' + voice + '|' + TTS25.gapMs + '|' + text).slice(0, 40), name = hsh + '.wav', folder = null;
  try { folder = ttsFolder18_(); var it = folder.getFilesByName(name); if (it.hasNext()) return { b64: Utilities.base64Encode(it.next().getBlob().getBytes()), mime: 'audio/wav', cached: true, engine: 'gemini' }; } catch (e) {}
  var c = CacheService.getScriptCache(), day = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd'), used = Number(c.get('ttsd_' + day) || 0), cap = Number(P.getProperty('TTS_DAILY_CHARS') || TTS18.daily);
  if (used + text.length > cap) return fail_('TTS_LIMIT', 'วันนี้ใช้เสียงอ่านครบโควตาแล้ว กรุณาลองใหม่พรุ่งนี้ (มาตราที่เคยเปิดฟังแล้วยังฟังได้ตามปกติ)');
  var parts = tts25Parts_(text), out = new Array(parts.length), todo = parts.map(function (x, i) { return i; }), rate = TTS25.rate, lastErr = null;
  for (var round = 0; round < 4 && todo.length; round++) {
    if (round) Utilities.sleep(1200 * round);
    lastErr = null;
    var rs = UrlFetchApp.fetchAll(todo.map(function (i) { return tts25Req_(key, models[mi], voice, parts[i]); })), left = [];
    rs.forEach(function (r, k) { var i = todo[k], o = tts25Pcm_(r); if (o.bytes) { out[i] = o.bytes; rate = o.rate; } else { lastErr = o; left.push(i); } });
    todo = left;
    if (lastErr && (lastErr.err === 401 || lastErr.err === 403)) break;
    // โมเดลใช้ไม่ได้ (ไม่พบ/ปิดให้บริการ/ขัดข้อง) → ใช้โมเดล TTS รุ่นถัดไป ด้วยเสียงเดิม
    if (lastErr && (lastErr.err === 400 || lastErr.err === 404 || lastErr.err >= 500 || lastErr.err === 'noaudio') && mi < models.length - 1) mi++;
  }
  if (todo.length) {
    logError_('tts.gemini', new Error(lastErr.err + ' ' + lastErr.msg), '');
    return fail_('TTS_FAIL', lastErr.err === 401 || lastErr.err === 403 ? 'คีย์ Gemini ไม่ถูกต้องหรือยังไม่เปิดใช้งาน' : lastErr.err === 429 ? 'บริการเสียง Gemini มีผู้ใช้จำนวนมาก กรุณาลองอีกครั้ง' : 'สร้างเสียงไม่สำเร็จ กรุณาลองอีกครั้ง');
  }
  var segs = [];
  out.forEach(function (b, i) { if (i) segs.push(tts25Silence_(i === 1 ? TTS25.headGapMs : TTS25.gapMs, rate)); segs.push(b); });
  segs.push(tts25Silence_(250, rate));
  var pcm = Array.prototype.concat.apply([], segs);
  var blob = Utilities.newBlob(tts25Wav_(pcm, rate), 'audio/wav', name);
  c.put('ttsd_' + day, String(used + text.length), 90000);
  try { if (folder) folder.createFile(blob); } catch (e) {}
  return { b64: Utilities.base64Encode(blob.getBytes()), mime: 'audio/wav', cached: false, engine: 'gemini' };
}
ROUTES.tts = { fn: apiTts25_, auth: true, limit: 300 };
ROUTES.ttsStatus = { fn: function () { var on = !!tts25Key_(); return { on: on, engine: on ? 'gemini' : 'off' }; }, limit: 300 };
