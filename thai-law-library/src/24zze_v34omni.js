<script>
/* v34 · เสียงอัดล่วงหน้า (OmniVoice · เสียงเดียว ไม่โคลนเสียง) จาก CDN
   - โหลดรายการไฟล์เสียง (manifest) ครั้งเดียว → มาตราที่มีไฟล์ เล่นจาก CDN ได้ทันที
   - มาตราที่ยังไม่มีไฟล์ ใช้ระบบเดิม (tts29) ตามปกติ ไม่กระทบส่วนอื่น */
var V34 = {
  man: 'https://raw.githubusercontent.com/buycanthrphriphrm186-sketch/JFCPA/claude/legal-ai-website-system-4h1org/thai-law-library/audio/manifest.json',
  cdn: ['https://cdn.jsdelivr.net/gh/buycanthrphriphrm186-sketch/JFCPA@', '/thai-law-library/audio/'],
  raw: ['https://raw.githubusercontent.com/buycanthrphriphrm186-sketch/JFCPA/', '/thai-law-library/audio/'],
  m: null, p: null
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
v29Get = (function (base) {
  return function (id, lang) {
    lang = lang || V29C.lang;
    var k = v29Key(id, lang), s = SECS[id];
    if (V29C.cache[k] || V29C.loading[k] || !s) return base.apply(this, arguments);
    var args = arguments, self = this;
    var p = v34Manifest().then(function () {
      var f = v34Entry(s, lang); if (!f) return null;
      var path = s.law + '/' + lang + '/' + f, sha = V34.m.sha;
      var meta = function (pre) { return fetch(pre[0] + sha + pre[1] + path + '.mp3.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }); };
      return meta(V34.cdn).catch(function () { return meta(V34.raw); }).then(function (j) {
        var o = { url: V34.cdn[0] + sha + V34.cdn[1] + path + '.mp3', alt: V34.raw[0] + sha + V34.raw[1] + path + '.mp3', lines: j.lines || [], marks: j.marks || [], dur: j.dur || 0, cached: true, lang: lang, id: id, omni: true };
        V29C.cache[k] = o; V29C.order.push(k);
        return o;
      }, function () { return null; });
    }).then(function (o) { delete V29C.loading[k]; return o || base.apply(self, args); },
      function () { delete V29C.loading[k]; return base.apply(self, args); });
    V29C.loading[k] = p;
    return p;
  };
})(v29Get);
/* ถ้า CDN หลักเล่นไม่ได้ สลับไป GitHub raw อัตโนมัติ 1 ครั้ง */
v18Audio = (function (base) {
  return function () {
    var fresh = !V18.audio, a = base.apply(this, arguments);
    if (fresh) a.addEventListener('error', function (ev) {
      var o = V29C.meta;
      if (o && o.omni && o.alt && a.getAttribute('src') === o.url) { try { ev.stopImmediatePropagation(); } catch (e) {} o.url = o.alt; a.src = o.alt; try { v25ApplyRate(); a.play(); } catch (e) {} V18.playing = true; }
    }, true);
    return a;
  };
})(v18Audio);
try { setTimeout(v34Manifest, 1500); } catch (e) {}
</script>
