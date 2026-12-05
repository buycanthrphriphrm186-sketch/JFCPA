/* =========================================================================
 *  v30 — เสียงอ่านกฎหมาย “อัดเทปเก็บไว้ถาวร” ผ่านผู้ให้บริการเสียงหลายราย (Audio Router)
 *  - เสียงภาษาไทย: Botnoi Voice (ตัวหลัก · ผู้พูดเดียวทั้งเว็บไซต์) → ElevenLabs → OpenAI → Gemini
 *  - เสียงภาษาอังกฤษ: ElevenLabs (ตัวหลัก) → OpenAI → Gemini (แปลตัวบทเป็นภาษาอังกฤษก่อน)
 *  - ไฟล์ MP3 ของแต่ละมาตราเก็บใน Google Drive ถาวร (ชื่อไฟล์ผูกกับภาษา + ข้อความ)
 *    สมาชิกทุกคนที่กดฟังมาตราเดียวกันได้ยินไฟล์เดียวกัน · ไม่สร้างใหม่ทุกครั้งที่กด
 *  - งานอัดล่วงหน้าเบื้องหลัง (v29Tick) อัดด้วยผู้ให้บริการหลักเท่านั้น เพื่อให้โทนเสียงเดียวกันทั้งระบบ
 *    เสียงที่ได้จากระบบสำรอง (ตอนผู้ให้บริการหลักใช้ไม่ได้) เก็บแยกไว้ และจะถูกอัดใหม่ด้วยผู้ให้บริการหลักภายหลัง
 *
 *  คีย์ทั้งหมดอยู่ใน Script Properties เท่านั้น (ห้ามใส่ในโค้ด/หน้าเว็บ):
 *    BOTNOI_API_KEY · ELEVENLABS_API_KEY · OPENAI_API_KEY · GEMINI_API_KEY
 *    (ไม่บังคับ) BOTNOI_SPEAKER (ค่าเริ่มต้น 27 = Alan V2 เสียงผู้ชาย) · ELEVEN_VOICE_MALE · V30_TH_CHAIN · V30_EN_CHAIN
 * ========================================================================= */
var V30 = {
  ver: 'v30a', botnoiSpeaker: '27', botnoiMax: 480, elevenModel: 'eleven_multilingual_v2', openaiModel: 'gpt-4o-mini-tts', openaiVoice: 'onyx',
  gapHead: 0.6, gapLine: 1.0, chainTh: ['botnoi', 'eleven', 'openai', 'gemini'], chainEn: ['eleven', 'openai', 'gemini'],
  /* คำที่ช่วยให้ Botnoi แบ่งคำและออกเสียง ร ล ชัด (เครื่องหมาย | ใช้เฉพาะ Botnoi) */
  breaks: ['ประมวลกฎหมาย', 'พิจารณา', 'หลักทรัพย์', 'ลักทรัพย์', 'กรรมสิทธิ์', 'ราชกิจจานุเบกษา', 'ลายลักษณ์อักษร', 'ราชอาณาจักร']
};
function v30Prop_(k) { return String(PropertiesService.getScriptProperties().getProperty(k) || '').trim(); }
function v30Key_(prov) {
  if (prov === 'botnoi') return v30Prop_('BOTNOI_API_KEY');
  if (prov === 'eleven') return v30Prop_('ELEVENLABS_API_KEY');
  if (prov === 'openai') return v30Prop_('OPENAI_API_KEY');
  if (prov === 'gemini') return v30Prop_('GEMINI_API_KEY') || v30Prop_('GEMINI_AUDIO_KEY');
  return '';
}
function v30Down_(prov, sec) { try { CacheService.getScriptCache().put('v30down_' + prov, '1', sec); } catch (e) {} }
function v30IsDown_(prov) { try { return !!CacheService.getScriptCache().get('v30down_' + prov); } catch (e) { return false; } }
function v30Chain_(lang) {
  var own = v30Prop_(lang === 'en' ? 'V30_EN_CHAIN' : 'V30_TH_CHAIN');
  var list = own ? own.split(/[,\s]+/) : (lang === 'en' ? V30.chainEn : V30.chainTh);
  return list.filter(function (p) { return !!v30Key_(p); });
}
/** ผู้ให้บริการหลักของภาษา (ตัวแรกที่มีคีย์) — ใช้เป็นมาตรฐานโทนเสียงเดียวของทั้งระบบ */
function v30Primary_(lang) { return v30Chain_(lang)[0] || ''; }

/* ---------- MP3: แยกเฟรม คำนวณความยาว ต่อไฟล์ และสร้างช่วงเงียบ ---------- */
var V30_BR1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], V30_BR2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
var V30_SR = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
function v30U8_(bytes) { var o = new Array(bytes.length); for (var i = 0; i < bytes.length; i++) o[i] = bytes[i] & 255; return o; }
function v30S8_(u) { var o = new Array(u.length); for (var i = 0; i < u.length; i++) o[i] = u[i] > 127 ? u[i] - 256 : u[i]; return o; }
function v30Hdr_(b, i) {
  if (b[i] !== 255 || (b[i + 1] & 0xE0) !== 0xE0) return null;
  var ver = (b[i + 1] >> 3) & 3, layer = (b[i + 1] >> 1) & 3, bri = b[i + 2] >> 4, sri = (b[i + 2] >> 2) & 3, pad = (b[i + 2] >> 1) & 1;
  if (ver === 1 || layer !== 1 || bri === 0 || bri === 15 || sri === 3) return null;
  var sr = V30_SR[ver][sri], br = (ver === 3 ? V30_BR1 : V30_BR2)[bri] * 1000, spf = ver === 3 ? 1152 : 576;
  var len = Math.floor((ver === 3 ? 144 : 72) * br / sr) + pad;
  return { len: len, sr: sr, spf: spf };
}
/** เฟรมเสียงของไฟล์ MP3 (ตัด ID3 และเฟรมข้อมูล Xing/Info ออก) */
function v30Mp3_(bytes) {
  var b = v30U8_(bytes), i = 0, frames = [], sr = 0, spf = 0, first = true;
  if (b[0] === 73 && b[1] === 68 && b[2] === 51) i = 10 + ((b[6] & 127) << 21 | (b[7] & 127) << 14 | (b[8] & 127) << 7 | (b[9] & 127)) + (b[5] & 16 ? 10 : 0);
  while (i + 4 <= b.length) {
    var h = v30Hdr_(b, i);
    if (!h || i + h.len > b.length + 1) { i++; continue; }
    var nx = i + h.len;
    if (nx + 1 < b.length && !v30Hdr_(b, nx) && b.length - nx > 4) { i++; continue; } // ไม่ใช่เฟรมจริง
    if (first) {
      first = false;
      var tag = String.fromCharCode.apply(null, b.slice(i + 4, Math.min(i + h.len, i + 60)));
      if (/Xing|Info|VBRI/.test(tag)) { i = nx; continue; }
    }
    frames.push(b.slice(i, Math.min(nx, b.length))); sr = h.sr; spf = h.spf; i = nx;
  }
  return { frames: frames, sr: sr, spf: spf, sec: sr ? frames.length * spf / sr : 0 };
}
/** เฟรมเงียบที่มีรูปแบบเดียวกับไฟล์ (ข้อมูลศูนย์ทั้งหมด = เสียงเงียบ) */
function v30Silence_(ref, sec) {
  if (!ref || !ref.frames.length) return [];
  var f = ref.frames[0], hd = [f[0], f[1], f[2] & 0xFD, f[3]], h = v30Hdr_(hd.concat([0, 0]), 0), n = Math.max(1, Math.round(sec * ref.sr / ref.spf)), out = [];
  var fr = hd.concat(new Array(Math.max(0, h.len - 4)).fill(0));
  for (var k = 0; k < n; k++) out.push(fr);
  return out;
}

/* ---------- เตรียมข้อความให้อ่านถูกหลักภาษาไทย ---------- */
function v30Split_(t, max) {
  t = String(t || '').trim(); var out = [];
  while (t.length > max) {
    var cut = -1, win = t.slice(0, max);
    [/\s(?=\()/g, /[;:]\s/g, /\s/g].some(function (re) { var m, last = -1; re.lastIndex = 0; while ((m = re.exec(win))) if (m.index > max * 0.4) last = m.index; if (last > -1) { cut = last; return true; } return false; });
    if (cut < 1) cut = max;
    out.push(t.slice(0, cut).trim()); t = t.slice(cut).trim();
  }
  if (t) out.push(t);
  return out;
}
function v30ForBotnoi_(t) {
  var s = String(t || '');
  V30.breaks.forEach(function (w) { s = s.split(w).join('|' + w.replace(/^ประมวลกฎหมาย$/, 'ประมวล|กฎหมาย') + '|'); });
  return s.replace(/\|{2,}/g, '|');
}

/* ---------- ผู้ให้บริการเสียงแต่ละราย (คืน bytes MP3 ของข้อความหนึ่งช่วง) ---------- */
function v30Http_(req) {
  var r = UrlFetchApp.fetch(req.url, { method: req.method || 'post', contentType: 'application/json', headers: req.headers, payload: req.body ? JSON.stringify(req.body) : undefined, muteHttpExceptions: true });
  return r;
}
function v30Botnoi_(text, lang) {
  var key = v30Key_('botnoi'), spk = v30Prop_('BOTNOI_SPEAKER') || V30.botnoiSpeaker;
  for (var t = 0; t < 3; t++) {
    var r = v30Http_({ url: 'https://api-voice.botnoi.ai/openapi/v1/generate_audio_v2', headers: { 'Botnoi-Token': key },
      body: { text: lang === 'th' ? v30ForBotnoi_(text) : text, speaker: spk, volume: 1, speed: v32Pace_(), type_media: 'mp3', save_file: 'True', language: lang } });
    var code = r.getResponseCode();
    if (code === 429 || code === 503) { var ra = Number((r.getHeaders() || {})['Retry-After'] || 3); Utilities.sleep(Math.min(10000, Math.max(1500, ra * 1000))); continue; }
    if (code !== 200) return { code: code, msg: String(r.getContentText()).slice(0, 200) };
    var url = (json_(r.getContentText(), {}) || {}).audio_url;
    if (!url) return { code: 502, msg: 'no audio_url' };
    var a = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (a.getResponseCode() !== 200) return { code: 502, msg: 'download ' + a.getResponseCode() };
    return { bytes: a.getBlob().getBytes() };
  }
  return { code: 429, msg: 'busy' };
}
function v30Eleven_(text, lang) {
  var voice = v30Prop_('ELEVEN_VOICE_MALE') || TTS18.male;
  var r = v30Http_({ url: 'https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(voice) + '?output_format=mp3_44100_128', headers: { 'xi-api-key': v30Key_('eleven'), Accept: 'audio/mpeg' },
    body: { text: text, model_id: v30Prop_('ELEVEN_MODEL_V30') || V30.elevenModel, seed: 20251125, voice_settings: { stability: 0.75, similarity_boost: 0.85, style: 0, use_speaker_boost: true, speed: v32Pace_() } } });
  var code = r.getResponseCode();
  return code === 200 ? { bytes: r.getBlob().getBytes() } : { code: code, msg: String(r.getContentText()).slice(0, 200) };
}
function v30OpenAI_(text, lang) {
  var r = v30Http_({ url: 'https://api.openai.com/v1/audio/speech', headers: { Authorization: 'Bearer ' + v30Key_('openai') },
    body: { model: V30.openaiModel, voice: V30.openaiVoice, input: text, response_format: 'mp3',
      instructions: lang === 'th' ? 'อ่านเป็นภาษาไทยเท่านั้น สำเนียงไทยกลาง ออกเสียง ร ล ชัดเจน น้ำเสียงผู้ชาย หนักแน่น นุ่มนวล ชัดเจน ความเร็วปกติ เว้นวรรคตามความหมาย' : 'Read in clear, formal English with a calm, firm male voice at a steady pace.' } });
  var code = r.getResponseCode();
  return code === 200 ? { bytes: r.getBlob().getBytes() } : { code: code, msg: String(r.getContentText()).slice(0, 200) };
}
var V30_PROV = { botnoi: { fn: v30Botnoi_, max: 480 }, eleven: { fn: v30Eleven_, max: 2400 }, openai: { fn: v30OpenAI_, max: 3800 } };

/** อัดเสียงทุกบรรทัดด้วยผู้ให้บริการรายเดียว แล้วต่อเป็นไฟล์เดียว · คืน { bytes, mime, marks, dur } หรือ { code, msg } */
function v30SynthWith_(prov, lines, lang, until) {
  if (prov === 'gemini') { var g = v29Synth_(lines, lang, until ? Math.max(5000, until - Date.now()) : 80000); return g.err ? { code: 429, msg: g.err } : { bytes: g.bytes, mime: 'audio/wav', marks: g.marks, dur: g.dur }; }
  var P = V30_PROV[prov]; if (!P) return { code: 400, msg: 'unknown provider' };
  var parts = [], ref = null;
  for (var i = 0; i < lines.length; i++) {
    var chunks = v30Split_(lines[i], P.max), fr = [];
    for (var k = 0; k < chunks.length; k++) {
      if (until && Date.now() > until) return { code: 408, msg: 'time budget' };
      var r = P.fn(chunks[k], lang);
      if (!r.bytes) return r;
      var m = v30Mp3_(r.bytes);
      if (!m.frames.length) return { code: 502, msg: 'empty mp3' };
      if (ref && m.sr !== ref.sr) return { code: 502, msg: 'mixed sample rate' };
      ref = ref || m; fr = fr.concat(m.frames);
    }
    parts.push(fr);
  }
  var out = [], marks = [], pos = 0, sec = function (n) { return n * ref.spf / ref.sr; };
  parts.forEach(function (fr, i) {
    if (i) { var gap = v30Silence_(ref, i === 1 ? V30.gapHead : V30.gapLine); out = out.concat(gap); pos += gap.length; }
    marks.push(Math.round(sec(pos) * 100) / 100); out = out.concat(fr); pos += fr.length;
  });
  out = out.concat(v30Silence_(ref, 0.3)); pos += Math.round(0.3 * ref.sr / ref.spf);
  var flat = [].concat.apply([], out);
  return { bytes: v30S8_(flat), mime: 'audio/mpeg', marks: marks, dur: Math.round(sec(pos) * 100) / 100 };
}
function v30Err_(code) { return code === 401 || code === 402 || code === 403 || code === 404 ? 21600 : code === 429 || code === 503 ? 120 : 60; }

/* ---------- แปลเป็นภาษาอังกฤษ (Gemini → OpenAI) ---------- */
var V30_TR = 'Translate the following Thai statutory provision into formal English legal language as used in official English translations of Thai law. ' +
  'Line 1: the English name of the law followed by "Section <number>" and the section heading in brackets if given. Then one line per paragraph and per numbered sub-section, keeping the numbering like (1), (2). Output only the translation, no notes.\n\n';
function v30English_(L, s, title) {
  var lines = null;
  try { lines = v29English_(L, s, title); } catch (e) {}
  if (lines && lines.length) return lines;
  var key = v30Key_('openai'); if (!key) return null;
  var src = (L.title || '') + '\nSection ' + v29Dig_(s.no) + (title ? ' (' + title + ')' : '') + '\n' + String(s.text || '');
  var name = 't30tr_' + sha256Hex_(V30.ver + src).slice(0, 32) + '.txt', folder = v29AudioFolder_(), f = v29Find_(folder, name);
  if (f) return f.getBlob().getDataAsString('UTF-8').split('\n').filter(String);
  var r = v30Http_({ url: 'https://api.openai.com/v1/chat/completions', headers: { Authorization: 'Bearer ' + key }, body: { model: 'gpt-4o-mini', temperature: 0.2, messages: [{ role: 'user', content: V30_TR + src }] } });
  if (r.getResponseCode() !== 200) return null;
  var txt = ((((json_(r.getContentText(), {}) || {}).choices || [])[0] || {}).message || {}).content || '';
  lines = String(txt).replace(/[*#`]/g, '').split(/\n+/).map(function (x) { return x.trim(); }).filter(String).slice(0, 40);
  if (!lines.length) return null;
  try { folder.createFile(name, lines.join('\n'), 'text/plain'); } catch (e) {}
  return lines;
}

/* ---------- หาเสียงที่อัดไว้ / อัดใหม่ (แทน v29Voice_) ---------- */
function v30Name_(lang, lines, fb) { return 't30_' + lang + '_' + sha256Hex_(V30.ver + '|' + lines.join('\n')).slice(0, 40) + (fb ? '_fb' : ''); }
v29Voice_ = function (lawId, secId, lang, opt) {
  opt = opt || {};
  lang = lang === 'en' ? 'en' : 'th';
  var L = v29Law_(lawId); if (!L) return { code: 'NOT_FOUND', err: 'ไม่พบกฎหมายฉบับนี้' };
  var secs = sectionsOfLaw_(lawId), s = null;
  for (var i = 0; i < secs.length; i++) if (secs[i].id === secId) { s = secs[i]; break; }
  if (!s) return { code: 'NOT_FOUND', err: 'ไม่พบมาตรานี้ในฐานข้อมูล' };
  var title = v29Titles_(lawId)[s.no] || '', lines, show;
  if (lang === 'th') { var lx = v29Lines_(L.title, s, title); lines = lx.read; show = lx.show; }
  else { lines = v30English_(L, s, title); if (!lines) return { code: 'TTS_FAIL', err: 'แปลมาตรานี้เป็นภาษาอังกฤษไม่สำเร็จ ระบบจะลองใหม่ให้อัตโนมัติ' }; lines = v29MergeLines_(lines); show = lines; }
  var folder = v29AudioFolder_(), main = v30Name_(lang, lines, false), fbName = v30Name_(lang, lines, true);
  var f = v29Find_(folder, main) || (opt.primaryOnly ? null : v29Find_(folder, fbName));
  if (f) { var meta = json_(f.getDescription(), {}) || {}; return { file: f, mime: meta.mime || f.getMimeType(), lines: lines, show: show, marks: meta.marks || [], dur: meta.dur || 0, cached: true, prov: meta.prov || '', pace: Number(meta.pace) || 1, law: L, sec: s }; }
  if (opt.onlyCached) return { code: 'NOT_CACHED', lines: lines, show: show };
  var chain = v30Chain_(lang), primary = chain[0], until = Date.now() + (opt.budgetMs || 80000), last = null;
  if (!chain.length) return { code: 'TTS_OFF', err: 'ระบบเสียงอ่านยังไม่พร้อม (ผู้ดูแลระบบยังไม่ได้ตั้งค่าคีย์ระบบเสียง)' };
  if (opt.primaryOnly) chain = [primary];
  for (var c = 0; c < chain.length; c++) {
    var prov = chain[c];
    if (v30IsDown_(prov)) { last = { code: 503, msg: prov + ' down' }; continue; }
    var g = v30SynthWith_(prov, lang === 'th' ? lines.map(function (x) { return x; }) : lines, lang, until);
    if (!g.bytes) { last = g; if (g.code !== 408) v30Down_(prov, v30Err_(g.code)); try { logError_('tts30.' + prov, new Error(g.code + ' ' + g.msg), lawId + '/' + secId); } catch (e) {} if (g.code === 408) break; continue; }
    var name = prov === primary ? main : fbName, blob = Utilities.newBlob(g.bytes, g.mime, name), nf = null;
    try { nf = folder.createFile(blob); nf.setDescription(JSON.stringify({ marks: g.marks, dur: g.dur, law: lawId, sec: secId, lang: lang, prov: prov, mime: g.mime, pace: v32ProvPace_(prov) })); } catch (e) {}
    return { blob: blob, file: nf, mime: g.mime, lines: lines, show: show, marks: g.marks, dur: g.dur, cached: false, prov: prov, pace: v32ProvPace_(prov), law: L, sec: s };
  }
  var quota = last && (last.code === 429 || last.code === 503 || last.code === 408);
  return { code: quota ? 'TTS_QUOTA' : 'TTS_FAIL', err: quota ? 'มาตรานี้ยังไม่ได้อัดเสียงไว้ และบริการเสียงไม่ว่างในขณะนี้ ระบบจะลองใหม่ให้อัตโนมัติ' : 'สร้างเสียงมาตรานี้ไม่สำเร็จ ระบบจะลองใหม่ให้อัตโนมัติ' };
};
apiTts29_ = function (p) {
  var law = String(p.law || ''), id = String(p.id || ''), lang = p.lang === 'en' ? 'en' : 'th';
  if (!law || !id) return fail_('INVALID', 'ไม่ได้ระบุมาตรา');
  var r = v29Voice_(law, id, lang, { budgetMs: 80000, primaryOnly: true });
  if (r.err) return fail_(r.code || 'TTS_FAIL', r.err);
  var bytes = r.blob ? r.blob.getBytes() : r.file.getBlob().getBytes();
  return { b64: Utilities.base64Encode(bytes), mime: r.mime || 'audio/mpeg', lines: r.show || r.lines, marks: r.marks, dur: r.dur, cached: r.cached, lang: lang, engine: r.prov || '', pace: r.pace || 1 };
};
ROUTES.tts29 = { fn: apiTts29_, auth: true, limit: 600 };

/* ---------- งานอัดล่วงหน้า: ใช้ผู้ให้บริการหลักเท่านั้น (โทนเสียงเดียวทั้งระบบ) ---------- */
v29VoiceWork_ = function (st, until) {
  var q = v29Queue_(); st.v = st.v || { li: 0, si: 0 };
  var P = PropertiesService.getScriptProperties(), day = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd');
  if (st.v.day !== day) { st.v.day = day; st.v.today = 0; }
  if (st.v.ver !== V30.ver) { st.v.ver = V30.ver; st.v.li = 0; st.v.si = 0; } // เริ่มอัดใหม่ด้วยระบบเสียง v30
  var cap = Number(P.getProperty('V29_PRERECORD_DAILY') || 2500), prov = v30Primary_('th');
  st.v.prov = prov;
  if (!prov) { st.v.err = 'ยังไม่ได้ตั้งค่าคีย์ระบบเสียง'; return st; }
  if (v30IsDown_(prov)) { st.v.err = prov + ' ไม่พร้อมชั่วคราว (โควตา/เครดิต)'; return st; }
  while (Date.now() < until - 15000 && st.v.today < cap) {
    var lawId = q[st.v.li]; if (!lawId) { st.v.all = true; break; }
    var secs = sectionsOfLaw_(lawId);
    if (st.v.si >= secs.length) { st.v.li++; st.v.si = 0; continue; }
    var r = v29Voice_(lawId, secs[st.v.si].id, 'th', { budgetMs: Math.max(5000, until - Date.now() - 5000), primaryOnly: true });
    if (r.err) { st.v.err = String(r.err).slice(0, 160); break; }
    if (!r.cached) { st.v.today++; st.v.made = (st.v.made || 0) + 1; }
    st.v.si++; st.v.err = '';
  }
  return st;
};

/** สถานะระบบเสียง (ไม่เปิดเผยคีย์) — ใช้ตรวจสอบหลังตั้งค่า */
function apiVoice30_() {
  var st = v29State_(), v = st.v || {};
  return { primaryTh: v30Primary_('th'), primaryEn: v30Primary_('en'), chainTh: v30Chain_('th'), chainEn: v30Chain_('en'),
    down: ['botnoi', 'eleven', 'openai', 'gemini'].filter(v30IsDown_), prerecord: { made: v.made || 0, today: v.today || 0, law: v.li || 0, section: v.si || 0, err: v.err || '', all: !!v.all }, ver: V30.ver };
}
ROUTES.voice30 = { fn: apiVoice30_, limit: 60 };

/* ---------- v30: ชื่อกฎหมายตามชื่อทางการ (ตัดคำต่อท้ายของชุดข้อมูล) และเลขมาตราไม่อ่าน "#n" ---------- */
function v30Title_(t) {
  return String(t || '').replace(/\s*\(\s*(?:ฉบับ\s*)?Update[^)\]]*[)\]]/gi, '').replace(/\s*\(ยกเลิก\)\s*$/, '').replace(/\s{2,}/g, ' ').trim();
}
v29Law_ = (function (base) {
  return function (lawId) {
    var L = base.apply(this, arguments);
    if (L && /Update|\(ยกเลิก\)/i.test(L.title || '')) { var c = {}; for (var k in L) c[k] = L[k]; c.title = v30Title_(L.title); if (c.short) c.short = v30Title_(c.short); return c; }
    return L;
  };
})(v29Law_);
v29Dig_ = (function (base) { return function (s) { return base.call(this, String(s == null ? '' : s).replace(/#\d+/g, '').replace(/\s{2,}/g, ' ').trim()); }; })(v29Dig_);
