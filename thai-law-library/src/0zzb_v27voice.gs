/* =========================================================================
 *  v27 — เสียงอ่านกฎหมาย (Gemini เสียงผู้ชาย Puck เท่านั้น) ให้โทนเสียงเดียวกันทุกวรรค ทุกมาตรา
 *  - temperature ต่ำ + seed คงที่ → น้ำเสียง จังหวะ และระดับเสียงสม่ำเสมอ (ไม่เพี้ยนระหว่างวรรค)
 *  - ปรับความดังทุกช่วงให้เท่ากัน (RMS) ก่อนต่อเสียง → ไม่มีช่วงที่ดัง/เบาผิดปกติ
 *  - ไฟล์เสียงที่สร้างด้วยค่าใหม่ใช้ชื่อแคชใหม่ (g27) จึงไม่ปนกับเสียงเดิม
 *  - หน้าเว็บขอเสียงทีละวรรคพร้อมกัน แล้วเริ่มเล่นทันทีที่วรรคแรกพร้อม (เร็วขึ้น)
 * ========================================================================= */
TTS25.temperature = 0.3; TTS25.seed = 2553; TTS25.rms = 3600;
TTS25.style = 'Read the following Thai legal text aloud in Thai, always in the same calm, steady and clear voice of a young Thai man — same pitch, same tone and same speaking pace for every passage, like one person reading continuously. Read every word exactly as written, do not add, skip or repeat anything:\n';
tts25Req_ = function (key, model, voice, txt) {
  return {
    url: 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent',
    method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': key }, muteHttpExceptions: true,
    payload: JSON.stringify({ contents: [{ parts: [{ text: TTS25.style + txt }] }], generationConfig: { temperature: TTS25.temperature, seed: TTS25.seed, responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } })
  };
};
/** ปรับระดับความดังของเสียง PCM 16 บิต (ไบต์มีเครื่องหมาย) ให้เท่ากันทุกช่วง */
function tts27Level_(b) {
  var n = b.length >> 1; if (!n) return b;
  var sum = 0, peak = 1, i, v;
  for (i = 0; i < n; i++) { v = (b[2 * i] & 255) | (b[2 * i + 1] << 8); sum += v * v; if (v < 0) v = -v; if (v > peak) peak = v; }
  var rms = Math.sqrt(sum / n); if (rms < 50) return b;
  var g = Math.min(TTS25.rms / rms, 30000 / peak, 4);
  if (Math.abs(g - 1) < 0.05) return b;
  var out = new Array(b.length);
  for (i = 0; i < n; i++) {
    v = Math.round(((b[2 * i] & 255) | (b[2 * i + 1] << 8)) * g);
    if (v > 32767) v = 32767; else if (v < -32768) v = -32768;
    var lo = v & 255, hi = (v >> 8) & 255;
    out[2 * i] = lo > 127 ? lo - 256 : lo; out[2 * i + 1] = hi > 127 ? hi - 256 : hi;
  }
  return out;
}
var tts25PcmV25_ = tts25Pcm_;
tts25Pcm_ = function (res) { var o = tts25PcmV25_(res); if (o && o.bytes) { try { o.bytes = tts27Level_(o.bytes); } catch (e) {} } return o; };
