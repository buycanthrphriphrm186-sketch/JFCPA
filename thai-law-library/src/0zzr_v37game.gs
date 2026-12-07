/* ==========================================================================
   v37 — ศาลจำลอง (THAI COURT SIMULATOR) · ระบบหลังบ้านของเกม
   หน้าเกมอยู่ที่ Vercel /court-sim (แยกจากหน้าเว็บหลัก) จึงคุยกับระบบนี้ผ่าน doPost แบบ text/plain JSON {"game": ...}
   - gameTicket (ผ่าน api เดิม ต้องเข้าสู่ระบบ): ออกตั๋วใช้ครั้งเดียว อายุ 2 นาที ให้เว็บหลักเปิด /court-sim#t=<ตั๋ว>
   - redeem: แลกตั๋ว → รหัสเกมชั่วคราว (อายุ 6 ชั่วโมง) · ไม่ส่งโทเค็นเข้าสู่ระบบของเว็บหลักออกไปนอกหน้าเว็บหลัก
   - save / load: บันทึกเกมรายสมาชิกเป็นไฟล์ JSON ใน Google Drive
   - npc: ให้พยานตอบคำถามด้วย AI โดยยึดข้อเท็จจริงในคำพิพากษาเท่านั้น (ข้อมูลคดีโหลดจากไฟล์ใน GitHub ไม่รับจากหน้าเว็บ)
   - tts: เสียงพูดของตัวละคร (Gemini TTS เสียงสำเร็จรูป แยกเสียงตามตัวละคร) — ไม่เกี่ยวกับเสียงอ่านตัวบทหลักของเว็บไซต์
   - review: AI วิจารณ์ร่างคำพิพากษา/คำแถลงปิดคดีเทียบกับผลคดีจริง
   ========================================================================== */
var G37 = {
  caseUrl: 'https://raw.githubusercontent.com/buycanthrphriphrm186-sketch/JFCPA/claude/legal-ai-website-system-4h1org/thai-law-library/game/cases/',
  voices: ['Charon', 'Orus', 'Kore', 'Algenib', 'Puck', 'Aoede'],
  limits: { save: 60, load: 30, npc: 40, tts: 60, review: 10 },
  maxTokens: 1500
};

/* ---------- ตั๋วจากเว็บหลัก ---------- */
function apiGameTicket37_(p, ctx) {
  var t = randomToken_(32).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  CacheService.getScriptCache().put('g37t_' + t, String(ctx.member.memberId), 120);
  return { t: t };
}
ROUTES.gameTicket = { fn: apiGameTicket37_, auth: true, limit: 30 };

/* ---------- ทางเข้า doPost ของเกม ---------- */
var doPostV36_ = doPost;
doPost = function (e) {
  var pd = e && e.postData, txt = pd && pd.contents ? String(pd.contents) : '';
  if (txt && txt.length < 300000 && /^\s*\{\s*"game"\s*:/.test(txt)) {
    var out;
    try { out = g37Handle_(JSON.parse(txt)); }
    catch (x) { try { logError_('game37', x, ''); } catch (y) {} out = fail_('SERVER_ERROR', 'ระบบเกมขัดข้องชั่วคราว'); }
    if (out.ok === undefined) out.ok = true;
    return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
  }
  return doPostV36_.apply(this, arguments);
};

function g37Handle_(j) {
  var op = String(j.game || ''), c = CacheService.getScriptCache();
  var cfg = getConfig_(); if (cfg.MAINTENANCE === 'on') return fail_('MAINTENANCE', cfg.MAINTENANCE_MESSAGE);
  if (op === 'redeem') {
    var t = String(j.t || ''); if (!/^[A-Za-z0-9_-]{16,80}$/.test(t)) return fail_('INVALID', 'ตั๋วไม่ถูกต้อง');
    var mid = c.get('g37t_' + t); if (!mid) return fail_('EXPIRED', 'ตั๋วหมดอายุหรือถูกใช้ไปแล้ว กรุณาเปิดเกมจากเมนูของเว็บไซต์อีกครั้ง');
    c.remove('g37t_' + t);
    var m = findMemberById_(mid); if (!m || m.accountStatus === 'ระงับ' || isBlocked_(m)) return fail_('FORBIDDEN', 'บัญชีนี้ใช้งานเกมไม่ได้');
    var g = randomToken_(40).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48);
    c.put('g37g_' + g, String(mid), 21600);
    return { g: g, name: String(m.displayName || m.firstName || '') };
  }
  var gt = String(j.g || ''), mid2 = /^[A-Za-z0-9_-]{20,80}$/.test(gt) ? c.get('g37g_' + gt) : null;
  if (!mid2) return fail_('NO_SESSION', 'ต้องเปิดเกมจากเมนูของเว็บไซต์หลักหลังเข้าสู่ระบบ');
  if (!G37.limits[op]) return fail_('BAD_ACTION', 'ไม่พบคำสั่งของเกม');
  if (!rateLimit_('g37' + op, gt, G37.limits[op])) return fail_('RATE_LIMIT', 'ส่งคำขอถี่เกินกำหนด กรุณารอสักครู่');
  if (op === 'save') return g37Save_(mid2, j.data);
  if (op === 'load') return g37Load_(mid2);
  if (op === 'npc') return g37Npc_(j);
  if (op === 'tts') return g37Tts_(j);
  if (op === 'review') return g37Review_(j);
  return fail_('BAD_ACTION', 'ไม่พบคำสั่งของเกม');
}

/* ---------- บันทึกเกม (ไฟล์ละสมาชิก) ---------- */
function g37Folder_() { return v29Folder_('G37_SAVE_FOLDER', 'TLL-CourtSim-Saves (บันทึกเกมศาลจำลอง)'); }
function g37Save_(mid, data) {
  if (!data || typeof data !== 'object' || data.v !== 1) return fail_('INVALID', 'ข้อมูลบันทึกไม่ถูกต้อง');
  var s = JSON.stringify(data); if (s.length > 200000) return fail_('TOO_LARGE', 'ข้อมูลบันทึกใหญ่เกินกำหนด');
  var f = g37Folder_(), name = 'cs_' + String(mid).replace(/[^\w-]/g, '') + '.json', it = f.getFilesByName(name);
  if (it.hasNext()) it.next().setContent(s); else f.createFile(name, s, 'application/json');
  return { saved: true, at: data.at || Date.now() };
}
function g37Load_(mid) {
  var it = g37Folder_().getFilesByName('cs_' + String(mid).replace(/[^\w-]/g, '') + '.json');
  if (!it.hasNext()) return { data: null };
  return { data: json_(it.next().getBlob().getDataAsString('UTF-8'), null) };
}

/* ---------- ข้อมูลคดี (จากไฟล์ในโครงการเท่านั้น) ---------- */
function g37Case_(id) {
  id = String(id || ''); if (!/^[a-z0-9-]{3,60}$/.test(id)) return null;
  var c = CacheService.getScriptCache(), k = 'g37c_' + id, hit = c.get(k);
  if (hit) return json_(hit, null);
  var r = UrlFetchApp.fetch(G37.caseUrl + id + '.json', { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return null;
  var txt = r.getContentText('UTF-8'), o = json_(txt, null);
  if (o && txt.length < 95000) c.put(k, txt, 21600);
  return o;
}

/* ---------- เรียกโมเดลภาษา (Claude → OpenAI → Gemini) ---------- */
function g37Ai_(sys, user) {
  var P = PropertiesService.getScriptProperties(), errs = [];
  var ak = String(P.getProperty('ANTHROPIC_API_KEY') || '').trim();
  if (ak && !v30IsDown_('anthropic')) {
    var r = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-api-key': ak, 'anthropic-version': '2023-06-01' },
      payload: JSON.stringify({ model: P.getProperty('EX30_CLAUDE_MODEL') || EX30.claude, max_tokens: G37.maxTokens, system: sys, messages: [{ role: 'user', content: user }] }) });
    var j = json_(r.getContentText(), {}) || {};
    if (r.getResponseCode() === 200) { var o = ex30Json_((j.content || []).map(function (x) { return x.text || ''; }).join('')); if (o) return o; errs.push('claude json'); }
    else { errs.push('claude ' + r.getResponseCode()); v30Down_('anthropic', v30Err_(r.getResponseCode())); }
  }
  var ok = v30Key_('openai');
  if (ok && !v30IsDown_('openai-text')) {
    var r2 = UrlFetchApp.fetch('https://api.openai.com/v1/chat/completions', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + ok },
      payload: JSON.stringify({ model: P.getProperty('EX30_OPENAI_MODEL') || EX30.openai, max_tokens: G37.maxTokens, temperature: 0.4, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: sys }, { role: 'user', content: user }] }) });
    var j2 = json_(r2.getContentText(), {}) || {};
    if (r2.getResponseCode() === 200) { var o2 = ex30Json_((((j2.choices || [])[0] || {}).message || {}).content); if (o2) return o2; errs.push('openai json'); }
    else { errs.push('openai ' + r2.getResponseCode()); v30Down_('openai-text', v30Err_(r2.getResponseCode())); }
  }
  var gk = v30Key_('gemini');
  if (gk) {
    var models = g28List_(P.getProperty('EX30_GEMINI_MODEL') || EX30.gemini[0], EX30.gemini.concat(G28.text));
    for (var i = 0; i < models.length && i < 4; i++) {
      var g = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(models[i]) + ':generateContent', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': gk },
        payload: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.4, maxOutputTokens: G37.maxTokens } }) });
      var code = g.getResponseCode();
      if (code === 200) { var o3 = ex30Json_(g28Parse_(json_(g.getContentText(), {}) || {}).text); if (o3) return o3; errs.push(models[i] + ' json'); continue; }
      errs.push(models[i] + ' ' + code); if (code === 429) g28Mark_(models[i], 90); else if (code === 404 || code === 400) g28Mark_(models[i], 21600);
    }
  }
  return { _err: errs.length ? errs.join(' · ') : 'NO_KEY' };
}
function g37AiFail_(r) {
  try { logError_('game37ai', new Error(r._err), ''); } catch (e) {}
  return /NO_KEY/.test(r._err) ? fail_('NOT_CONFIGURED', 'ยังไม่ได้ตั้งค่าคีย์บริการ AI') : fail_('AI_ERROR', 'บริการ AI ไม่ว่างชั่วคราว กรุณาลองใหม่');
}

/* ---------- พยานตอบคำถาม ---------- */
var G37_MODE = { exam: 'ซักถาม/ถามติง โดยคู่ความฝ่ายที่อ้างพยาน', cross: 'ถามค้าน โดยคู่ความอีกฝ่าย', court: 'ศาลถามพยาน' };
function g37Npc_(j) {
  var cs = g37Case_(j.caseId); if (!cs) return fail_('NOT_FOUND', 'ไม่พบข้อมูลคดี');
  var w = null; (cs.witnesses || []).forEach(function (x) { if (x.id === j.wid) w = x; }); if (!w) return fail_('NOT_FOUND', 'ไม่พบพยาน');
  var q = String(j.q || '').replace(/\s+/g, ' ').trim().slice(0, 500); if (!q) return fail_('EMPTY', 'ไม่มีคำถาม');
  var hist = (Array.isArray(j.hist) ? j.hist : []).slice(-6).map(function (h) { return 'ถาม: ' + String(h.q || '').slice(0, 500) + '\nตอบ: ' + String(h.a || '').slice(0, 800); }).join('\n');
  var sys = 'คุณสวมบทบาทพยานในเกมจำลองการพิจารณาคดีเพื่อการศึกษากฎหมายไทย พยานคือ: ' + w.label + '\n' +
    'กติกาที่ต้องปฏิบัติอย่างเคร่งครัด:\n' +
    '1) ตอบเป็นภาษาไทยในฐานะพยาน (บุรุษที่หนึ่ง) สุภาพแบบเบิกความในศาล ไม่เกิน 3 ประโยค\n' +
    '2) ใช้เฉพาะข้อเท็จจริงในหัวข้อ “ข้อเท็จจริงที่ยืนยันได้” เท่านั้น ห้ามแต่งชื่อบุคคล วันเวลา สถานที่ จำนวนเงิน หรือเหตุการณ์ใดเพิ่ม\n' +
    '3) ถ้าคำถามถามเรื่องที่ไม่มีในข้อเท็จจริงที่ยืนยันได้ ให้ตอบว่าเรื่องนั้นไม่ปรากฏในคำพิพากษาที่ใช้จำลองคดีนี้ จึงตอบไม่ได้\n' +
    '4) ถ้าข้อเท็จจริงขัดกันเอง (เช่นคำเบิกความกับบันทึกคำให้การ) ให้ตอบตามที่บันทึกไว้ตามจริง ไม่ปรับให้กลมกลืน\n' +
    '5) ห้ามให้คำแนะนำทางกฎหมาย ห้ามพูดถึงผลคำพิพากษาของศาลใด\n' +
    'ตอบกลับเป็น JSON เท่านั้น รูปแบบ {"a":"คำตอบ"}';
  var user = 'คดี: ' + cs.caseNo + ' (' + cs.title + ')\nฟ้องโดยย่อ: ' + String(cs.indictment || '').slice(0, 1500) +
    '\n\nข้อเท็จจริงที่ยืนยันได้:\n' + w.grounded + '\n\nสิ่งที่ไม่ทราบ: ' + (w.unknown || '') +
    '\n\nช่วงการถาม: ' + (G37_MODE[j.mode] || 'ถามพยาน') + ' · ผู้ถาม: ' + ({ judge: 'ศาล', prosecutor: 'พนักงานอัยการ', lawyer: 'ทนายจำเลย' }[j.role] || '') +
    (hist ? '\n\nคำถาม-คำตอบก่อนหน้า:\n' + hist : '') + '\n\nคำถามใหม่: ' + q;
  var r = g37Ai_(sys, user); if (r._err) return g37AiFail_(r);
  var a = String(r.a || '').trim().slice(0, 1200); if (!a) return fail_('AI_ERROR', 'AI ไม่ได้ส่งคำตอบ');
  return { a: a };
}

/* ---------- เสียงตัวละคร ---------- */
function g37Tts_(j) {
  var key = tts25Key_(); if (!key) return fail_('TTS_OFF', 'ระบบเสียงยังไม่ได้ตั้งค่า');
  var text = String(j.text || '').replace(/\s+/g, ' ').trim().slice(0, 1500); if (!text) return fail_('EMPTY', 'ไม่มีข้อความ');
  var voice = G37.voices.indexOf(j.voice) >= 0 ? j.voice : 'Charon';
  var style = 'Read the following Thai text aloud in natural, clear Thai as a person speaking in a Thai courtroom. Read every word exactly as written:\n';
  for (var i = 0; i < TTS25.models.length; i++) {
    var rq = tts25Req_(key, TTS25.models[i], voice, text); rq.payload = JSON.stringify({ contents: [{ parts: [{ text: style + text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } });
    var res = UrlFetchApp.fetch(rq.url, rq), pcm = tts25Pcm_(res);
    if (pcm.bytes) return { wav: Utilities.base64Encode(tts25Wav_(pcm.bytes, pcm.rate)) };
    if (pcm.err !== 404 && pcm.err !== 400 && pcm.err !== 429) break;
  }
  return fail_('TTS_ERROR', 'สร้างเสียงไม่สำเร็จ');
}

/* ---------- วิจารณ์ร่าง ---------- */
function g37Review_(j) {
  var cs = g37Case_(j.caseId); if (!cs) return fail_('NOT_FOUND', 'ไม่พบข้อมูลคดี');
  var d = j.draft && typeof j.draft === 'object' ? j.draft : {}, txt = Object.keys(d).sort().map(function (k) { return k + ': ' + String(d[k] || '').slice(0, 3000); }).join('\n');
  if (txt.replace(/\w+:\s*/g, '').trim().length < 20) return fail_('EMPTY', 'ร่างของท่านยังสั้นเกินไปสำหรับการวิจารณ์');
  var kind = j.kind === 'judgment' ? 'ร่างคำพิพากษาของผู้เล่นในบทผู้พิพากษา (ช่อง f1–f9 ตาม ป.วิ.อ. มาตรา 186 (๑)–(๙))' : 'ร่างคำแถลงปิดคดีของผู้เล่นในบท' + (j.role === 'prosecutor' ? 'พนักงานอัยการ (โจทก์)' : 'ทนายจำเลย');
  var sys = 'คุณเป็นผู้ช่วยสอนการเขียนเอกสารทางคดีในเกมจำลองเพื่อการศึกษากฎหมายไทย วิจารณ์ร่างของผู้เล่นอย่างตรงไปตรงมาและสุภาพ เป็นภาษาไทย ' +
    'โดยเทียบกับคำพิพากษาจริงที่ให้มาเท่านั้น ห้ามอ้างคำพิพากษาฎีกาอื่นหรือตัวบทที่ไม่ได้ให้มา ระบุ (1) จุดที่ดี (2) สิ่งที่ขาดหรือคลาดเคลื่อน (3) ประเด็นข้อกฎหมายที่ศาลฎีกาใช้วินิจฉัย ' +
    'ตอนท้ายเตือนว่านี่คือความเห็นของ AI เพื่อการฝึก ไม่ใช่คำแนะนำทางกฎหมาย ตอบเป็น JSON {"text":"..."} ความยาวไม่เกิน 350 คำ';
  var law = (cs.sections || []).filter(function (s) { return s.law === 'K04' && s.no === '186' || s.law === 'K02' && s.no === '335'; }).map(function (s) { return 'มาตรา ' + s.no + ': ' + s.text.slice(0, 2500); }).join('\n');
  var user = 'คดี: ' + cs.caseNo + '\nคำพิพากษาจริงฉบับเต็ม (ปกปิดชื่อแล้ว):\n' + String(cs.fullText || '').slice(0, 9000) + '\n\nตัวบทที่เกี่ยวข้อง (ตัวบทปัจจุบัน):\n' + law + '\n\n' + kind + ':\n' + txt;
  var r = g37Ai_(sys, user); if (r._err) return g37AiFail_(r);
  return { text: String(r.text || '').slice(0, 6000) };
}
