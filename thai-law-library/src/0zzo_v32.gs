/* =========================================================================
 *  v32 — แก้ไขตามภาพหน้าจอ (รูปภาพ_4.pdf)
 *  1) ความเร็วเสียง “พอประมาณ” 0.94 (Botnoi speed / ElevenLabs speed) · บันทึกค่า pace ในไฟล์เสียง
 *     ไฟล์เดิม (speed 1) ฝั่งหน้าเว็บชดเชยด้วย playbackRate 0.94 ไฟล์ใหม่เล่นที่ 1.0 (ไม่ช้าซ้อน)
 *  2) หามาตราให้พบเสมอ: ล้างแคชรายการมาตรา · เทียบเลขมาตราแบบปรับรูป (เลขไทย/ช่องว่าง/#n) · ใช้ข้อมูลคลังสำรอง
 *  3) อัดเสียงล่วงหน้าภาษาอังกฤษต่อจากภาษาไทย + รายงานความครอบคลุมรายฉบับ (ผู้ดูแลเท่านั้น)
 *  4) ตรวจระบบเสียง/LINE (ไม่เปิดเผยคีย์): diagnose32() ในตัวแก้ไขสคริปต์ หรือ route voice32 (ผู้ดูแล)
 *  5) LINE: รองรับ LINE_CHANNEL_ACCESS_TOKEN · เติม '=' ท้ายโทเค็นที่ขาด · แจ้งเตือนแนบภาพทุกครั้ง
 *  6) ภาพประกอบคำอธิบาย: สร้างล่วงหน้าในงานเบื้องหลัง
 * ========================================================================= */
var V32 = { pace: 0.94, imgPerTick: 3 };

function v32Pace_() {
  var v = Number(PropertiesService.getScriptProperties().getProperty('BOTNOI_SPEED'));
  return v >= 0.7 && v <= 1.2 ? v : V32.pace;
}
/** ผู้ให้บริการที่ปรับความเร็วที่ต้นทางได้ → ไฟล์มี pace 0.94 · รายอื่นเป็น 1 (หน้าเว็บชดเชยเอง) */
function v32ProvPace_(prov) { return prov === 'botnoi' || prov === 'eleven' ? v32Pace_() : 1; }

/* ผู้ให้บริการล้มเหลวชั่วคราว: พักสั้นลง (เดิม 6 ชั่วโมง) เพื่อให้ระบบกลับมาอัดเสียงได้เร็ว */
v30Err_ = function (code) { return code === 401 || code === 402 || code === 403 ? 1800 : code === 404 ? 300 : code === 429 || code === 503 ? 60 : 60; };

/* ---------- 2) หามาตราให้พบเสมอ ---------- */
function v32Norm_(x) {
  var s = String(x == null ? '' : x).replace(/[๐-๙]/g, function (d) { return String(d.charCodeAt(0) - 0x0E50); });
  return s.replace(/^\s*มาตรา\s*/, '').replace(/#\d+\s*$/, '').replace(/\s+/g, '').replace(/[()（）]/g, '').toLowerCase();
}
function v32NoOf_(lawId, secId) { var s = String(secId || ''); return s.indexOf(lawId + '-') === 0 ? s.slice(lawId.length + 1) : s; }
function v32Pick_(secs, lawId, secId) {
  var want = v32Norm_(v32NoOf_(lawId, secId)), i;
  for (i = 0; i < secs.length; i++) if (secs[i].id === secId) return secs[i];
  if (!want) return null;
  for (i = 0; i < secs.length; i++) if (v32Norm_(secs[i].no) === want || v32Norm_(v32NoOf_(lawId, secs[i].id)) === want) return secs[i];
  return null;
}
/** คืน { id, secs } ของมาตราที่ตรงกัน (ล้างแคช → ชีต Sections → คลังข้อมูลสำรอง) */
function v32Resolve_(lawId, secId) {
  try {
    var C = CacheService.getScriptCache(), n = Number(C.get('secs_' + lawId + '_n') || 0), ks = ['secs_' + lawId + '_n'];
    for (var i = 0; i < n; i++) ks.push('secs_' + lawId + '_' + i);
    C.removeAll(ks);
  } catch (e) {}
  var secs = []; try { secs = sectionsOfLaw_(lawId) || []; } catch (e) {}
  var hit = v32Pick_(secs, lawId, secId);
  if (hit) return { id: hit.id, secs: null };
  var repo = null; try { repo = explainLawRepo19_(lawId); } catch (e) {}
  if (repo && repo.secs && repo.secs.length) { hit = v32Pick_(repo.secs, lawId, secId); if (hit) return { id: hit.id, secs: repo.secs }; }
  return null;
}
function v32WithSecs_(lawId, secs, fn) {
  if (!secs) return fn();
  var orig = sectionsOfLaw_;
  try { sectionsOfLaw_ = function (l) { return String(l) === String(lawId) ? secs : orig.apply(this, arguments); }; return fn(); }
  finally { sectionsOfLaw_ = orig; }
}
v29Voice_ = (function (base) {
  return function (lawId, secId, lang, opt) {
    var r = base.apply(this, arguments);
    if (r && r.code === 'NOT_FOUND' && /มาตรา/.test(r.err || '')) {
      var R = v32Resolve_(lawId, secId);
      if (R) r = v32WithSecs_(lawId, R.secs, function () { return base(lawId, R.id, lang, opt); });
    }
    return r;
  };
})(v29Voice_);
ex30Src_ = (function (base) {
  return function (secId) {
    var r = base.apply(this, arguments); if (r) return r;
    var law = String(secId).split('-')[0], R = v32Resolve_(law, secId);
    if (!R) return null;
    return v32WithSecs_(law, R.secs, function () { return base(R.id); });
  };
})(ex30Src_);

/* ---------- 3) อัดเสียงภาษาอังกฤษต่อจากภาษาไทย (ผู้ให้บริการหลักภาษาอังกฤษรายเดียว) ---------- */
v29VoiceWork_ = (function (base) {
  return function (st, until) {
    st = base.apply(this, arguments) || st;
    var v = st.v || {}; if (!v.all) return st;
    var q = v29Queue_(), P = PropertiesService.getScriptProperties(), prov = v30Primary_('en');
    var e = st.ve = st.ve || { li: 0, si: 0 }, day = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd');
    if (e.day !== day) { e.day = day; e.today = 0; }
    var cap = Number(P.getProperty('V32_PRERECORD_EN_DAILY') || 1500);
    e.prov = prov; if (!prov) { e.err = 'ยังไม่ได้ตั้งค่าคีย์เสียงภาษาอังกฤษ'; return st; }
    if (v30IsDown_(prov)) { e.err = prov + ' ไม่พร้อมชั่วคราว'; return st; }
    while (Date.now() < until - 20000 && e.today < cap) {
      var lawId = q[e.li]; if (!lawId) { e.all = true; break; }
      var secs = sectionsOfLaw_(lawId);
      if (e.si >= secs.length) { e.li++; e.si = 0; continue; }
      var r = v29Voice_(lawId, secs[e.si].id, 'en', { budgetMs: Math.max(5000, until - Date.now() - 5000), primaryOnly: true });
      if (r.err) { e.err = String(r.err).slice(0, 160); break; }
      if (!r.cached) { e.today++; e.made = (e.made || 0) + 1; }
      e.si++; e.err = '';
    }
    return st;
  };
})(v29VoiceWork_);

/** จำนวนมาตรารายฉบับจากชีต Sections (อ่านครั้งเดียว แคช 6 ชั่วโมง) */
function v32Counts_() {
  var C = CacheService.getScriptCache(), hit = C.get('v32cnt'); if (hit) return JSON.parse(hit);
  var sh = sheet_('Sections'), last = sh.getLastRow(), vals = last > 1 ? sh.getRange(2, 2, last - 1, 1).getValues() : [], m = {};
  for (var i = 0; i < vals.length; i++) { var k = String(vals[i][0] || ''); if (k) m[k] = (m[k] || 0) + 1; }
  try { C.put('v32cnt', JSON.stringify(m), 21600); } catch (e) {}
  return m;
}
/** ตารางความครอบคลุมเสียงรายฉบับ (ตามความคืบหน้างานอัดล่วงหน้า: ฉบับก่อนตำแหน่งปัจจุบัน = ครบ) */
function voiceCoverage32_() {
  var st = v29State_(), v = st.v || {}, e = st.ve || {}, q = v29Queue_(), cnt = v32Counts_(), rows = [], tot = { n: 0, th: 0, en: 0 };
  var done = function (p, li) { return p.all ? 'all' : li < (p.li || 0) ? 'all' : li === (p.li || 0) ? (p.si || 0) : 0; };
  for (var i = 0; i < q.length; i++) {
    var n = cnt[q[i]] || 0, a = done(v, i), b = done(e, i), th = a === 'all' ? n : Math.min(n, a), en = b === 'all' ? n : Math.min(n, b);
    tot.n += n; tot.th += th; tot.en += en;
    rows.push({ law: q[i], n: n, th: th, en: en });
  }
  var pct = function (x) { return tot.n ? Math.round(x / tot.n * 10000) / 100 : 0; };
  return { total: tot.n, th: tot.th, en: tot.en, thPct: pct(tot.th), enPct: pct(tot.en), laws: rows.length,
    lawsThDone: rows.filter(function (r) { return r.n && r.th >= r.n; }).length, lawsEnDone: rows.filter(function (r) { return r.n && r.en >= r.n; }).length,
    state: { th: { li: v.li || 0, si: v.si || 0, today: v.today || 0, made: v.made || 0, err: v.err || '', prov: v.prov || '' }, en: { li: e.li || 0, si: e.si || 0, today: e.today || 0, made: e.made || 0, err: e.err || '', prov: e.prov || '' } },
    rows: rows };
}

/* ---------- 4) ตรวจระบบเสียง + LINE (ไม่เปิดเผยคีย์/โทเค็น) ---------- */
function v32LineGet_(path) {
  var tok = lineToken_(); if (!tok) return { code: 0, msg: 'NO_TOKEN' };
  try {
    var r = UrlFetchApp.fetch(LINE_API + path, { method: 'get', headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true });
    var c = r.getResponseCode(), j = json_(r.getContentText(), {}) || {};
    return c === 200 ? { code: 200, data: j } : { code: c, msg: String(j.message || r.getContentText()).slice(0, 160) };
  } catch (e) { return { code: 0, msg: String(e && e.message || e).slice(0, 160) }; }
}
function diagnose32(opt) {
  opt = opt || {};
  var out = { at: new Date().toISOString(), tts: {}, line: {}, img: null };
  ['botnoi', 'eleven', 'openai', 'gemini'].forEach(function (p) {
    var has = !!v30Key_(p), wasDown = v30IsDown_(p);
    try { CacheService.getScriptCache().remove('v30down_' + p); } catch (e) {}
    var row = { key: has, wasDown: wasDown };
    if (has && opt.tts !== false) {
      var t0 = Date.now(), g = v30SynthWith_(p, [p === 'eleven' ? 'Section one. Test.' : 'มาตรา หนึ่ง ทดสอบเสียง'], p === 'eleven' ? 'en' : 'th', Date.now() + 45000);
      row.ok = !!g.bytes; row.code = g.bytes ? 200 : g.code; row.msg = g.bytes ? '' : String(g.msg || '').slice(0, 160); row.ms = Date.now() - t0; row.bytes = g.bytes ? g.bytes.length : 0;
    }
    out.tts[p] = row;
  });
  out.chainTh = v30Chain_('th'); out.chainEn = v30Chain_('en'); out.pace = v32Pace_();
  var P = PropertiesService.getScriptProperties();
  out.line.tokenSet = !!lineToken_();
  out.line.tokenSource = P.getProperty('LINE_CHANNEL_ACCESS_TOKEN') ? 'LINE_CHANNEL_ACCESS_TOKEN' : P.getProperty('LINE_CHANNEL_TOKEN') ? 'LINE_CHANNEL_TOKEN' : P.getProperty('NOTIFY_TOKEN') ? 'NOTIFY_TOKEN' : '';
  out.line.secretSet = !!(P.getProperty('LINE_CHANNEL_SECRET') || P.getProperty('LINE_MSG_SECRET'));
  var bi = v32LineGet_('info'); out.line.botInfo = bi.code === 200 ? { code: 200, basicId: bi.data.basicId || '', displayName: bi.data.displayName || '', chatMode: bi.data.chatMode || '', markAsReadMode: bi.data.markAsReadMode || '' } : bi;
  var wh = v32LineGet_('channel/webhook/endpoint'); out.line.webhook = wh.code === 200 ? { code: 200, endpoint: wh.data.endpoint || '', active: !!wh.data.active, matchesSite: String(wh.data.endpoint || '').indexOf(ScriptApp.getService().getUrl() || '~') === 0 } : wh;
  var qt = v32LineGet_('message/quota/consumption'); out.line.quotaUsed = qt.code === 200 ? qt.data.totalUsage : qt;
  if (opt.img) { var t1 = Date.now(), g2 = ex30GenImg_('A Thai police officer in a brown uniform talking with a citizen at a police station counter.'); out.img = g2.err ? { ok: false, err: String(g2.err).slice(0, 300) } : { ok: true, model: g2.model, bytes: g2.bytes.length, ms: Date.now() - t1 }; }
  try { P.setProperty('V32_DIAG', JSON.stringify(out)); } catch (e) {}
  Logger.log(JSON.stringify(out, null, 2));
  return out;
}
function apiVoice32_(p) {
  var a = String(p.a || 'cov');
  if (a === 'diag') return diagnose32({ tts: p.tts !== false && p.tts !== 0, img: !!p.img });
  if (a === 'last') return json_(PropertiesService.getScriptProperties().getProperty('V32_DIAG'), {}) || {};
  var c = voiceCoverage32_(); if (!p.full) c.rows = c.rows.filter(function (r) { return r.n && (r.th < r.n || r.en < r.n); }).slice(0, 300);
  return c;
}
ROUTES.voice32 = { fn: apiVoice32_, auth: true, admin: true, limit: 30 };

/* ---------- 5) LINE ---------- */
lineToken_ = function () {
  var P = PropertiesService.getScriptProperties();
  var t = (P.getProperty('LINE_CHANNEL_ACCESS_TOKEN') || P.getProperty('LINE_CHANNEL_TOKEN') || '').replace(/\s+/g, '');
  if (!t) { var n = (P.getProperty('NOTIFY_TOKEN') || '').replace(/\s+/g, ''); if (/^[A-Za-z0-9+\/]{100,}={0,2}$/.test(n)) t = n; }
  if (t && /^[A-Za-z0-9+\/]+$/.test(t) && t.length % 4) t += '===='.slice(t.length % 4);   // โทเค็นที่คัดลอกมาไม่ครบ '=' ท้ายข้อความ
  return t;
};
/** แจ้งเตือนแบบ push/multicast/broadcast: แนบภาพประกอบทุกครั้ง (ข้อความ + ภาพ) */
lineCall_ = (function (base) {
  return function (path, body, retryKey) {
    try {
      if (/^message\/(push|multicast|broadcast)$/.test(path) && body && Array.isArray(body.messages) && body.messages.length < 5 && !body.messages.some(function (m) { return m.type === 'image'; })) {
        var img = (typeof V30S !== 'undefined' && V30S.img) || 'https://thailawlibrary.vercel.app/logo.png';
        body.messages.forEach(function (m) { if (m.type === 'flex' && m.contents && m.contents.type === 'bubble' && !m.contents.hero) m.contents.hero = { type: 'image', url: img, size: 'full', aspectRatio: '20:13', aspectMode: 'fit', backgroundColor: '#FFFFFF' }; });
        if (!body.messages.some(function (m) { return m.type === 'flex'; })) body.messages.push({ type: 'image', originalContentUrl: img, previewImageUrl: img });
      }
    } catch (e) {}
    return base.call(this, path, body, retryKey);
  };
})(lineCall_);

/* ---------- 6) ภาพประกอบคำอธิบาย: สร้างล่วงหน้าต่อจากงานคำอธิบาย ---------- */
ex30Tick = (function (base) {
  return function () {
    var r = base.apply(this, arguments);
    if (r === 'busy') return r;
    var lock = LockService.getScriptLock(); if (!lock.tryLock(500)) return r;
    var P = PropertiesService.getScriptProperties(), st = json_(P.getProperty('EX32_IMG'), {}) || {}, until = Date.now() + 90000, made = 0;
    try {
      if (st.pause && Date.now() < st.pause) return r;
      var q = v29Queue_(); st.li = st.li || 0; st.si = st.si || 0; st.i = st.i || 0;
      while (Date.now() < until && made < V32.imgPerTick) {
        var law = q[st.li]; if (!law) { st.all = true; break; }
        var secs = explainSecs19_(law).secs;
        if (st.si >= secs.length) { st.li++; st.si = 0; st.i = 0; continue; }
        var id = secs[st.si].id, c = ex30Get_(id, 'C');
        if (!c) break;                                       // รอให้คำอธิบายส่วน C สร้างเสร็จก่อน
        if (!c.illus || st.i >= c.illus.length) { st.si++; st.i = 0; continue; }
        var x = apiEx30Img_({ secId: id, i: st.i });
        if (x && x.ok === false) { st.err = String(x.msg || x.code || '').slice(0, 160); st.pause = Date.now() + 1800000; break; }
        if (!x.cached) made++;
        st.i++; st.err = '';
      }
      st.made = (st.made || 0) + made; st.at = new Date().toISOString();
    } catch (e) { st.fatal = String(e && e.message || e).slice(0, 160); }
    finally { P.setProperty('EX32_IMG', JSON.stringify(st)); lock.releaseLock(); }
    return r;
  };
})(ex30Tick);
