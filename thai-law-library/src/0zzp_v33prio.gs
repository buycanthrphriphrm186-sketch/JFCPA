/* ==========================================================================
   v33 — อัดเสียงล่วงหน้าแบบเร่งด่วน: ประมวลกฎหมายวิธีพิจารณาความแพ่ง (K03)
   และประมวลกฎหมายวิธีพิจารณาความอาญา (K04) ให้ครบทุกมาตราตามฐานข้อมูล
   - ลำดับ: ไทย K03 → ไทย K04 → อังกฤษ K03 → อังกฤษ K04 → ตรวจไฟล์ทุกมาตรา
   - ผู้ให้บริการหลักรายเดียว (โทนเสียงเดียว) · วันละไม่เกิน 700 มาตรา (ตั้งได้: V33_PRIO_DAILY)
   - ตรวจว่าไฟล์เสียงมีอยู่จริงและไม่ว่าง ถ้าขาดจะอัดซ้ำจนครบ
   - ครบแล้วแจ้งผู้ดูแลทางอีเมลและ LINE · ขัดข้องแจ้งทันที (ข้อความเดิมซ้ำได้ทุก 6 ชั่วโมง)
   - ใช้สถานะแยก (V33_PRIO) ไม่แก้สถานะงานอัดเสียงเดิม · งานตั้งชื่อมาตรายังทำงานตามปกติ
   - ระหว่างนี้งานอัดเสียงฉบับอื่นจะรอ แล้วทำต่อจากจุดเดิมเมื่อสองฉบับนี้ครบ
   ========================================================================== */
var V33P = { laws: ['K03', 'K04'], phases: [['K03', 'th'], ['K04', 'th'], ['K03', 'en'], ['K04', 'en']], minBytes: 1024, maxTry: 3 };

/* รายการมาตราให้ตรงกับที่หน้าเว็บแสดง (ฐานข้อมูล GitHub) ถ้ามีมากกว่าชีต Sections */
var V33_SECS = {};
function v33Secs_(law) {
  if (V33_SECS[law]) return V33_SECS[law];
  var a = []; try { a = sectionsOfLaw_(law) || []; } catch (e) {}
  var b = []; try { var r = explainLawRepo19_(law); b = (r && r.secs) || []; } catch (e) {}
  return (V33_SECS[law] = b.length > a.length ? b : a);
}
function v33Voice_(law, secId, lang, opt) {
  var secs = v33Secs_(law);
  return v32WithSecs_(law, secs === V33_SECS[law] && secs.length ? secs : null, function () { return v29Voice_(law, secId, lang, opt); });
}

function v33PrioState_(v) {
  var P = PropertiesService.getScriptProperties();
  if (v === undefined) return json_(P.getProperty('V33_PRIO'), {}) || {};
  P.setProperty('V33_PRIO', JSON.stringify(v)); return v;
}
function v33Today_() { return Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd'); }
function v33LawName_(id) { var L = v29Law_(id); return (L && L.title) || id; }

/** แจ้งผู้ดูแล (อีเมล + LINE ผู้ดูแล) ไม่เปิดเผยคีย์ */
function v33Notify_(title, lines) {
  try { notifyAdmin_('อัปเดตระบบเสียง: ' + title, lines); } catch (e) { try { logError_('v33.mail', e, ''); } catch (x) {} }
  try {
    var to = lineTargets_();
    if (to.length && lineToken_()) {
      var text = ('คลังกฎหมาย · ' + title + '\n' + lines.map(function (l) { return '• ' + l; }).join('\n')).slice(0, 4900);
      to.forEach(function (id) { lineCall_('message/push', { to: id, messages: [{ type: 'text', text: text }] }, Utilities.getUuid()); });
    }
  } catch (e) { try { logError_('v33.line', e, ''); } catch (x) {} }
}
/** แจ้งข้อขัดข้องทันที (ข้อความเดียวกันไม่ซ้ำภายใน 6 ชั่วโมง) */
function v33Fail_(st, msg) {
  st.err = String(msg || '').slice(0, 200); st.errAt = new Date().toISOString();
  var key = st.err.replace(/\d+/g, '#');
  if (st.lastErrKey === key && Date.now() - (st.lastErrMs || 0) < 6 * 3600000) return;
  st.lastErrKey = key; st.lastErrMs = Date.now();
  var ph = V33P.phases[st.ph] || [];
  v33Notify_('อัดเสียงล่วงหน้าขัดข้อง', ['ฉบับ: ' + (ph[0] ? v33LawName_(ph[0]) : '-') + ' · ภาษา: ' + (ph[1] === 'en' ? 'อังกฤษ' : 'ไทย'),
    'ตำแหน่ง: มาตราลำดับที่ ' + ((st.si || 0) + 1), 'สาเหตุ: ' + st.err, 'ระบบจะลองใหม่อัตโนมัติทุก 10 นาที']);
}
/** มีไฟล์เสียงของมาตรานี้ (ผู้ให้บริการหลัก) และไม่ว่างหรือไม่ */
function v33HasAudio_(lawId, secId, lang) {
  var r = v33Voice_(lawId, secId, lang, { onlyCached: true, primaryOnly: true });
  if (!r || !r.file) return false;
  try { return r.file.getSize() >= V33P.minBytes; } catch (e) { return false; }
}

/** ทำงานหนึ่งรอบ (เรียกจาก v29VoiceWork_ ทุก 10 นาที) — คืน true เมื่อครบและตรวจแล้ว */
function v33PrioWork_(until) {
  var st = v33PrioState_();
  if (st.done) return true;
  var P = PropertiesService.getScriptProperties(), cap = Number(P.getProperty('V33_PRIO_DAILY') || 700), day = v33Today_();
  if (st.day !== day) { st.day = day; st.today = 0; }
  st.ph = st.ph || 0; st.si = st.si || 0; st.tries = st.tries || {}; st.started = st.started || new Date().toISOString();
  try {
    /* 1) อัดเสียงตามลำดับ */
    while (st.ph < V33P.phases.length && Date.now() < until - 15000) {
      if (st.today >= cap) { st.note = 'ครบโควตาวันนี้ ' + cap + ' มาตรา จะทำต่อพรุ่งนี้'; break; }
      var law = V33P.phases[st.ph][0], lang = V33P.phases[st.ph][1], prov = v30Primary_(lang);
      if (!prov) { v33Fail_(st, 'ยังไม่ได้ตั้งค่าคีย์ระบบเสียง' + (lang === 'en' ? 'ภาษาอังกฤษ' : 'ภาษาไทย')); break; }
      if (v30IsDown_(prov)) { v33Fail_(st, prov + ' ไม่พร้อมชั่วคราว (โควตา/เครดิต)'); break; }
      var secs = v33Secs_(law);
      if (!secs.length) { v33Fail_(st, 'ไม่พบมาตราของ ' + v33LawName_(law) + ' ในฐานข้อมูล'); break; }
      if (st.si >= secs.length) { st.ph++; st.si = 0; continue; }
      var s = secs[st.si], r = v33Voice_(law, s.id, lang, { budgetMs: Math.max(5000, until - Date.now() - 5000), primaryOnly: true });
      /* ไม่ข้ามมาตรา: นับเป็น "อัดสำเร็จ" ก็ต่อเมื่อมีไฟล์ใน Drive จริงเท่านั้น */
      if (r.err || !r.file) {
        var k = law + '|' + lang + '|' + s.id; st.tries[k] = (st.tries[k] || 0) + 1;
        v33Fail_(st, (r.code || 'SAVE_FAIL') + ' มาตรา ' + s.no + ' (ครั้งที่ ' + st.tries[k] + '): ' + (r.err || 'บันทึกไฟล์ลง Drive ไม่สำเร็จ') + ' · รายละเอียดผู้ให้บริการดูได้ที่ชีต ErrorLog (tts30.' + prov + ')'); break;
      }
      if (!r.cached) { st.today++; st.made = (st.made || 0) + 1; }
      st.si++; st.err = '';
    }
    /* 2) ตรวจไฟล์ทุกมาตรา (ทั้งสองภาษา) · ขาดหรือว่าง → อัดใหม่ */
    if (st.ph >= V33P.phases.length) {
      st.vf = st.vf || { ph: 0, si: 0, miss: [] };
      while (st.vf.ph < V33P.phases.length && Date.now() < until - 10000) {
        var vl = V33P.phases[st.vf.ph][0], vg = V33P.phases[st.vf.ph][1], vs = v33Secs_(vl);
        if (st.vf.si >= vs.length) { st.vf.ph++; st.vf.si = 0; continue; }
        var sec = vs[st.vf.si];
        if (!v33HasAudio_(vl, sec.id, vg)) {
          if (st.today >= cap) { st.note = 'ครบโควตาวันนี้ ' + cap + ' มาตรา จะตรวจ/อัดต่อพรุ่งนี้'; break; }
          var rr = v33Voice_(vl, sec.id, vg, { budgetMs: Math.max(5000, until - Date.now() - 5000), primaryOnly: true });
          if (rr.err || !v33HasAudio_(vl, sec.id, vg)) { v33Fail_(st, 'ตรวจไฟล์: ' + v33LawName_(vl) + ' มาตรา ' + sec.no + ' (' + vg + ') ' + (rr.err || 'ไฟล์ว่าง')); break; }
          st.today++; st.made = (st.made || 0) + 1; st.fixed = (st.fixed || 0) + 1;
        }
        st.vf.si++;
      }
      if (st.vf.ph >= V33P.phases.length) {
        var lines = V33P.laws.map(function (id) { var n = v33Secs_(id).length; return v33LawName_(id) + ': ภาษาไทย ' + n + '/' + n + ' · ภาษาอังกฤษ ' + n + '/' + n + ' มาตรา (100%)'; });
        lines.push('ตรวจแล้วทุกไฟล์มีเสียงจริงและไม่ว่าง (อัดเพิ่มในขั้นตรวจ ' + (st.fixed || 0) + ' ไฟล์)');
        lines.push('งานอัดเสียงฉบับอื่นจะทำต่อจากจุดเดิมโดยอัตโนมัติ');
        st.done = true; st.doneAt = new Date().toISOString(); st.err = ''; st.note = '';
        v33Notify_('อัดเสียงครบแล้ว: ป.วิ.พ. และ ป.วิ.อ.', lines);
      }
    }
  } catch (e) { v33Fail_(st, 'ข้อผิดพลาดระบบ: ' + (e && e.message || e)); }
  st.at = new Date().toISOString();
  v33PrioState_(st);
  return !!st.done;
}

/* เสียบเข้างานอัดเสียงเดิม: งานตั้งชื่อมาตรายังทำก่อนตามปกติ · ส่วนอัดเสียงทำสองฉบับนี้ก่อน */
v29VoiceWork_ = (function (base) {
  return function (st, until) {
    var done = false;
    try { done = v33PrioWork_(until); } catch (e) { try { logError_('v33.prio', e, ''); } catch (x) {} done = true; }
    return done ? base.apply(this, arguments) : st;
  };
})(v29VoiceWork_);
/* ไม่มีคีย์ตั้งชื่อมาตรา (v29Tick คืน 'no key') ก็ยังอัดเสียงสองฉบับนี้ได้ */
v29Tick = (function (base) {
  return function () {
    var r = base.apply(this, arguments);
    if (r === 'no key') {
      var lock = LockService.getScriptLock(); if (!lock.tryLock(500)) return r;
      try { v33PrioWork_(Date.now() + 280000); } finally { lock.releaseLock(); }
    }
    return r;
  };
})(v29Tick);

/** สถานะสำหรับผู้ดูแล: ?api=voice33 (ไม่เปิดเผยคีย์) */
function apiVoice33_() {
  var st = v33PrioState_(), rows = V33P.phases.map(function (p, i) {
    var n = v33Secs_(p[0]).length, d = st.done || i < (st.ph || 0) ? n : i === (st.ph || 0) ? Math.min(n, st.si || 0) : 0;
    return { law: p[0], title: v33LawName_(p[0]), lang: p[1], total: n, recorded: d, pct: n ? Math.round(d / n * 1000) / 10 : 0 };
  });
  return { done: !!st.done, doneAt: st.doneAt || '', verifying: (st.ph || 0) >= V33P.phases.length && !st.done, today: st.today || 0, dailyCap: Number(PropertiesService.getScriptProperties().getProperty('V33_PRIO_DAILY') || 700),
    made: st.made || 0, fixed: st.fixed || 0, err: st.err || '', note: st.note || '', started: st.started || '', at: st.at || '', rows: rows };
}
ROUTES.voice33 = { fn: apiVoice33_, admin: true, limit: 60 };

/* หลักฐานความคืบหน้าแบบสาธารณะ (ตัวเลขเท่านั้น ไม่มีคีย์/ข้อมูลส่วนตัว): ?api=voice33 */
apiHttp_ = (function (base) {
  return function (p) {
    if (String(p.api || '') !== 'voice33') return base(p);
    var o = apiVoice33_(), down = {};
    ['botnoi', 'eleven', 'openai', 'gemini'].forEach(function (k) { down[k] = v30IsDown_(k); });
    try { v29EnsureTrigger_(); } catch (e) {}
    try { o.triggers = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }); } catch (e) { o.triggers = 'อ่านไม่ได้: ' + String(e && e.message || e).slice(0, 120); }
    var v29 = v29State_(); o.lastTick = v29.at || ''; o.lastTickFatal = v29.fatal || '';
    o.ok = true; o.primary = { th: v30Primary_('th'), en: v30Primary_('en') }; o.providerPaused = down;
    o.summary = o.rows.map(function (r) { return r.title + ' (' + (r.lang === 'en' ? 'อังกฤษ' : 'ไทย') + '): อัดสำเร็จจริง ' + r.recorded + ' / ' + r.total + ' มาตรา (เหลือ ' + (r.total - r.recorded) + ')'; });
    return jsonOut_(o);
  };
})(apiHttp_);

/* สั่งเริ่มรอบอัดเสียงทันที (ไม่ต้องรอตัวตั้งเวลา) — ต้องมีรหัสลับที่ผู้ดูแลตั้งเองใน Script Properties: V33_RUN_KEY (อย่างน้อย 16 ตัวอักษร)
   ใช้: <URL เว็บแอป>?api=voice33run&key=<รหัสลับ> · ทำงานครั้งละไม่เกิน ~4.5 นาที ไม่เกินโควตา 700 มาตรา/วัน */
apiHttp_ = (function (base) {
  return function (p) {
    if (String(p.api || '') !== 'voice33run') return base(p);
    var want = PropertiesService.getScriptProperties().getProperty('V33_RUN_KEY') || '';
    if (want.length < 16) return jsonOut_({ ok: false, msg: 'ยังไม่ได้ตั้ง V33_RUN_KEY (อย่างน้อย 16 ตัวอักษร) ใน Script Properties' });
    if (String(p.key || '') !== want) return jsonOut_({ ok: false, msg: 'รหัสไม่ถูกต้อง' });
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(1000)) return jsonOut_({ ok: false, msg: 'มีรอบอัดเสียงกำลังทำงานอยู่ กรุณารอสักครู่แล้วลองใหม่' });
    var t0 = Date.now();
    try { v33PrioWork_(t0 + 270000); } catch (e) { try { logError_('v33.run', e, ''); } catch (x) {} }
    finally { lock.releaseLock(); }
    var o = apiVoice33_(); o.ok = true; o.ranMs = Date.now() - t0;
    return jsonOut_(o);
  };
})(apiHttp_);
