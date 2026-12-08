<script>
/* v34 · เสียงอัดล่วงหน้า (ไฟล์กลางหนึ่งไฟล์ต่อมาตรา บน CDN) — ระบบเสียงเดิม ไม่สร้างระบบใหม่
   - โหลดรายการไฟล์เสียง (manifest) ครั้งเดียว → มาตราที่มีไฟล์ เล่นจาก CDN ทันที (preload + range request ของเบราว์เซอร์)
   - กฎหมายที่ฝังเสียงครบแล้ว (manifest.full) ไม่เรียกบริการสร้างเสียง (tts29) เลย
     ถ้าไม่พบไฟล์ของมาตราใด → บันทึกเป็นรายการ "ไฟล์หาย" (ไม่แจ้งซ้ำ) แทนการสั่งสร้างเสียงใหม่
   - สถานะเสียง: AUDIO_LOADING → AUDIO_READY (ตรวจว่าเปิดได้และความยาวตรงกับข้อมูลไฟล์แล้วเท่านั้น) → AUDIO_PLAYING → AUDIO_COMPLETED
                 AUDIO_MISSING (ไม่มีไฟล์) · AUDIO_ERROR (เปิด/เล่นไม่ได้)
   - เก็บไฟล์เสียงในเครื่อง (Cache Storage) ให้เปิดซ้ำได้ทันทีโดยไม่โหลดใหม่
   - มาตราที่ยังไม่มีไฟล์ของกฎหมายฉบับอื่น ใช้ระบบเดิม (tts29) ตามปกติ */
var V34 = {
  man: 'https://raw.githubusercontent.com/buycanthrphriphrm186-sketch/JFCPA/claude/legal-ai-website-system-4h1org/thai-law-library/audio/manifest.json',
  cdn: ['https://cdn.jsdelivr.net/gh/buycanthrphriphrm186-sketch/JFCPA@', '/thai-law-library/audio/'],
  raw: ['https://raw.githubusercontent.com/buycanthrphriphrm186-sketch/JFCPA/', '/thai-law-library/audio/'],
  m: null, p: null, state: '', missing: {}, cacheName: 'tll-audio-v1'
};
function v34Manifest() {
  if (V34.m) return Promise.resolve(V34.m);
  if (V34.p) return V34.p;
  V34.p = new Promise(function (res) {
    var done = false, t = setTimeout(function () { if (!done) { done = true; res(null); } }, 4000);
    try {
      fetch(V34.man, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (done) return; done = true; clearTimeout(t);
        if (j && j.sha && j.laws) { V34.m = j; res(j); } else res(null);
      }, function () { if (!done) { done = true; clearTimeout(t); res(null); } });
    } catch (e) { done = true; clearTimeout(t); res(null); }
  });
  V34.p.then(function (j) { if (!j) V34.p = null; });
  return V34.p;
}
function v34File(no) { return String(no).replace(/[^0-9A-Za-z๐-๙ก-ฮ]+/g, '-').replace(/^-+|-+$/g, ''); }
function v34Entry(s, lang) {
  var m = V34.m, L = m && m.laws && m.laws[s.law], set = L && L[lang];
  if (!set) return null;
  var f = v34File(s.no);
  return set.indexOf(f) >= 0 ? f : null;
}
/* กฎหมายที่ฝังเสียงครบทุกมาตรา (ไม่ใช้บริการสร้างเสียง) */
function v34Full(law) { var m = V34.m; return !!(m && m.full && m.full.indexOf(law) >= 0); }
function v34Set(st, txt) {
  V34.state = st;
  var b = V18.bar; if (b) { b.setAttribute('data-audio', st); }
  if (txt != null && b) { var el = b.querySelector('#v18S'); if (el) el.textContent = txt; }
}
/* บันทึกไฟล์หาย: เก็บในเครื่อง + console (แสดงให้สมาชิกเห็นครั้งเดียวต่อมาตรา) */
function v34LogMissing(s, why) {
  var k = s.law + ':' + s.no; if (V34.missing[k]) return false;
  V34.missing[k] = { at: Date.now(), why: why };
  try { console.warn('[audio] missing', k, why); var all = JSON.parse(localStorage.getItem('tll.audio.missing') || '{}'); all[k] = V34.missing[k]; localStorage.setItem('tll.audio.missing', JSON.stringify(all)); } catch (e) {}
  return true;
}
/* Cache Storage: ไฟล์เสียงที่เคยเล่นแล้ว เปิดซ้ำจากเครื่องทันที */
function v34Cached(url) {
  if (!window.caches) return Promise.resolve(null);
  return caches.open(V34.cacheName).then(function (c) { return c.match(url); }).then(function (r) { return r ? r.blob() : null; }).then(function (b) { return b && b.size > 1000 ? URL.createObjectURL(b) : null; }, function () { return null; });
}
function v34Store(url) {
  if (!window.caches) return;
  try { caches.open(V34.cacheName).then(function (c) { return c.match(url).then(function (hit) { if (!hit) return fetch(url, { mode: 'cors' }).then(function (r) { if (r.ok && r.status === 200) return c.put(url, r); }); }); }).catch(function () {}); } catch (e) {}
}
v29Get = (function (base) {
  return function (id, lang) {
    lang = lang || V29C.lang;
    var k = v29Key(id, lang), s = SECS[id];
    if (V29C.cache[k] || V29C.loading[k] || !s) return base.apply(this, arguments);
    var args = arguments, self = this;
    var p = v34Manifest().then(function (man) {
      if (!man) return v34Manifest();   /* ลองโหลดรายการไฟล์อีกครั้ง 1 ครั้ง */
      return man;
    }).then(function () {
      var f = v34Entry(s, lang);
      if (!f) { if (v34Full(s.law)) { var e = { code: 'AUDIO_MISSING', msg: 'ไม่พบไฟล์เสียงของมาตรานี้ · ระบบบันทึกไว้ให้ผู้ดูแลแล้ว' }; e.first = v34LogMissing(s, 'not in manifest'); throw e; } return null; }
      var path = s.law + '/' + lang + '/' + f, sha = V34.m.sha;
      var meta = function (pre) { return fetch(pre[0] + sha + pre[1] + path + '.mp3.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }); };
      /* แหล่งหลัก = GitHub raw (ตรึงตามรหัส commit · audio/mpeg · รองรับ range) · jsDelivr เป็นแหล่งสำรอง
         (jsDelivr ปฏิเสธไฟล์บางส่วนเมื่อชุดไฟล์เกิน 50 MB → อุปกรณ์หนึ่งเล่นได้ อีกเครื่องเล่นไม่ได้) */
      return meta(V34.raw).catch(function () { return meta(V34.cdn); }).then(function (j) {
        var url = V34.raw[0] + sha + V34.raw[1] + path + '.mp3';
        var o = { url: url, net: url, alt: V34.cdn[0] + sha + V34.cdn[1] + path + '.mp3', lines: j.lines || [], marks: j.marks || [], dur: j.dur || 0, cached: true, lang: lang, id: id, omni: true };
        try { if (window.V32 && V32.p) V32.p[id + '|' + lang] = V32.pace; } catch (e) {}   /* ไฟล์ตั้งความเร็วไว้แล้ว ไม่ชะลอซ้ำ */
        return v34Cached(url).then(function (blob) { if (blob) o.url = blob; V29C.cache[k] = o; V29C.order.push(k); return o; });
      }, function () {
        if (v34Full(s.law)) { var e = { code: 'AUDIO_MISSING', msg: 'เปิดไฟล์เสียงของมาตรานี้ไม่ได้ · ระบบบันทึกไว้ให้ผู้ดูแลแล้ว' }; e.first = v34LogMissing(s, 'meta not reachable'); throw e; }
        return null;
      });
    }).then(function (o) { delete V29C.loading[k]; return o || base.apply(self, args); },
      function (e) { delete V29C.loading[k]; if (e && e.code === 'AUDIO_MISSING') throw e; return base.apply(self, args); });
    V29C.loading[k] = p;
    return p;
  };
})(v29Get);
/* เครื่องเล่น: ตัวเดียวทั้งระบบ (ของเดิม) + สถานะ + ตรวจความยาวไฟล์ก่อนแจ้งว่าพร้อม + สลับไป GitHub raw อัตโนมัติ 1 ครั้ง */
v18Audio = (function (base) {
  return function () {
    var a = base.apply(this, arguments);
    if (a && !a.__v34) {
      a.__v34 = 1;
      a.addEventListener('error', function (ev) {
        var o = V29C.meta; if (!o || !o.omni) return;
        var src = a.getAttribute('src');
        if (src && src === o.url && o.url !== o.net && o.url.indexOf('blob:') === 0) { try { ev.stopImmediatePropagation(); } catch (e) {} o.url = o.net; a.src = o.net; try { v25ApplyRate(); a.play(); } catch (e) {} V18.playing = true; return; }
        if (o.alt && src === o.net) { try { ev.stopImmediatePropagation(); } catch (e) {} o.url = o.alt; a.src = o.alt; try { v25ApplyRate(); a.play(); } catch (e) {} V18.playing = true; return; }
        v34Set('AUDIO_ERROR');
      }, true);
      a.addEventListener('loadstart', function () { var o = V29C.meta; if (o && o.omni && a.getAttribute('src')) v34Set('AUDIO_LOADING'); });
      a.addEventListener('loadedmetadata', function () {
        var o = V29C.meta; if (!o || !o.omni) return;
        if (o.dur && isFinite(a.duration) && Math.abs(a.duration - o.dur) > 1.5) { v34Set('AUDIO_ERROR'); try { console.warn('[audio] duration mismatch', o.id, a.duration, o.dur); } catch (e) {} return; }
        v34Set('AUDIO_READY');
      });
      a.addEventListener('playing', function () { var o = V29C.meta; if (o && o.omni) { v34Set('AUDIO_PLAYING'); if (o.url === o.net) v34Store(o.net); } });
      a.addEventListener('ended', function () { var o = V29C.meta; if (o && o.omni) v34Set('AUDIO_COMPLETED'); }, true);
    }
    return a;
  };
})(v18Audio);
/* ข้อความสถานะ: ไฟล์อัดล่วงหน้าไม่แสดงข้อความของบริการสร้างเสียง */
v18Paint = (function (base) {
  return function (status) {
    var r = base.apply(this, arguments), o = V29C.meta;
    if (!status && o && o.omni && V18.bar) { var el = V18.bar.querySelector('#v18S'); if (el) el.textContent = 'เสียงภาษาไทย · ไฟล์เสียงที่บันทึกไว้'; }
    return r;
  };
})(v18Paint);
/* มาตราที่ไม่มีไฟล์ (กฎหมายที่ฝังเสียงครบ) → แจ้งครั้งเดียว แล้วข้ามไปมาตราถัดไปเมื่อเล่นต่อเนื่อง */
v18PlayAt = (function (base) {
  return function (i) {
    var id = V18.queue[i], s = SECS[id];
    if (s && V34.m && v34Full(s.law) && !v34Entry(s, V29C.lang || 'th')) {
      clearTimeout(V18.gapT);
      var a = v18Audio(); try { HTMLMediaElement.prototype.pause.call(a); a.removeAttribute('src'); a.load(); } catch (e) {}
      V18.idx = i; V29C.meta = null; V18.on = {}; v29Lines(null);
      var first = v34LogMissing(s, 'not in manifest'), cont = V18.playing && i < V18.queue.length - 1;
      v18Paint(first ? 'ไม่พบไฟล์เสียงของมาตรานี้ · ระบบบันทึกไว้ให้ผู้ดูแลแล้ว' : 'ข้ามมาตราที่ไม่มีไฟล์เสียง');
      v34Set('AUDIO_MISSING');
      if (cont) { var tok = V18.on; V18.gapT = setTimeout(function () { if (V18.on === tok) v18PlayAt(i + 1); }, 1200); } else V18.playing = false;
      return;
    }
    return base.apply(this, arguments);
  };
})(v18PlayAt);
try { setTimeout(v34Manifest, 1500); } catch (e) {}
</script>
