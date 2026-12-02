<script>
/* =========================================================================
 *  v25 — เสียงอ่านกฎหมาย: เสียงผู้ชายวัยหนุ่มเท่านั้น (Gemini) · ลำดับการอ่าน ชื่อกฎหมาย › ชื่อมาตรา › มาตรา › เนื้อหา
 *  - เว้นช่วงระหว่างวรรค (เซิร์ฟเวอร์ต่อเสียงทีละวรรคพร้อมช่วงเงียบ) · เว้น 2 วินาทีระหว่างมาตรา (ตามเดิม)
 *  - ปรับความเร็วได้จริง 0.5×–2× (เสียงไม่เพี้ยน) · ปุ่มมาตราก่อนหน้า / ถัดไป ตามเดิม
 *  - ใช้เสียงจาก Gemini API เท่านั้น: ไม่มีเสียงสำรองของอุปกรณ์ (iPhone/iPad/Android/คอมพิวเตอร์) และไม่มีตัวเลือกเสียงอื่น
 *    ถ้าสร้างเสียงไม่สำเร็จ แสดงสาเหตุและให้กดลองใหม่ (ไม่เปลี่ยนไปใช้เสียงอื่นเอง)
 * ========================================================================= */
var V25V = { rate: 1, RATES: [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] };
try { var r25 = Number(localStorage.getItem('tll.v25.rate')); if (V25V.RATES.indexOf(r25) > -1) V25V.rate = r25; } catch (e) {}
V18.voice = 'm';
try { localStorage.setItem('tll.v18.voice', 'm'); } catch (e) {}
v18Pick = function () { V18.voice = 'm'; return Promise.resolve('m'); };

/* ชื่อมาตราที่ตั้งไว้ (อ่านเมื่อเป็นชื่อจริง ไม่ใช่ข้อความต้นมาตราที่ตัดมาแสดงบนป้าย ซึ่งจะถูกอ่านซ้ำในเนื้อหาอยู่แล้ว) */
function v25SecTitle(s) {
  var n = String(s && s.name || '').trim(), t = String(s && s.text || '').replace(/\s+/g, ' ').trim();
  if (!n || /…$/.test(n) || t.indexOf(n.replace(/\s+/g, ' ')) === 0) return '';
  return n;
}
(function () {
  var baseText = v18Text;
  v18Text = function (s, withLaw) {
    var out = baseText(s, false).split('\n');   // บรรทัดแรก = “มาตรา …”
    var l = LAWS[s.law] || {}, title = v25SecTitle(s);
    out[0] = [(l.title || '').trim(), title, out[0].replace(/\.$/, '')].filter(String).map(function (x) { return x.replace(/[.\s]+$/, ''); }).join('. ') + '.';
    return out.join('\n');
  };
})();

/* ความเร็ว: ใช้กับไฟล์เสียง (คงระดับเสียงเดิม) และเสียงของอุปกรณ์ */
function v25ApplyRate() {
  var a = V18.audio;
  if (a) { try { a.preservesPitch = true; a.webkitPreservesPitch = true; a.mozPreservesPitch = true; } catch (e) {} a.defaultPlaybackRate = V25V.rate; a.playbackRate = V25V.rate; }
  var b = V18.bar; if (b) { var l = b.querySelector('.v25-rate b'); if (l) l.textContent = V25V.rate.toFixed(2).replace(/0$/, '') + '×'; }
}
function v25SetRate(r) {
  V25V.rate = r; try { localStorage.setItem('tll.v25.rate', String(r)); } catch (e) {}
  v25ApplyRate();
  // เสียงของอุปกรณ์เปลี่ยนความเร็วกลางประโยคไม่ได้ → อ่านช่วงเดิมต่อด้วยความเร็วใหม่
  if (typeof V20 !== 'undefined' && V20.mode === 'web' && V18.playing && window.speechSynthesis && speechSynthesis.speaking) v20WebAt(V18.idx);
}
(function () {
  var baseAudio = v18Audio;
  v18Audio = function () {
    var fresh = !V18.audio, a = baseAudio.apply(this, arguments);
    if (fresh && a) { ['play', 'loadedmetadata', 'playing'].forEach(function (ev) { a.addEventListener(ev, v25ApplyRate); }); v25ApplyRate(); }
    return a;
  };
  var baseBar = v18Bar;
  v18Bar = function () {
    var b = baseBar.apply(this, arguments);
    if (b && !b.querySelector('.v25-rate')) {
      var g = b.querySelector('.v18-g'); if (g) g.remove();   // เสียงเดียว ไม่มีตัวเลือกอื่น
      var c = b.querySelector('.v18-c') || b;
      var st = c.querySelector('[data-v18c="stop"]');
      var sp = h('<div class="v25-rate" role="group" aria-label="ความเร็วเสียงอ่าน"><button class="icon-btn" data-v25r="-1" aria-label="อ่านช้าลง">−</button><b aria-live="polite"></b><button class="icon-btn" data-v25r="1" aria-label="อ่านเร็วขึ้น">+</button></div>');
      if (st) c.insertBefore(sp, st); else c.appendChild(sp);
      sp.addEventListener('click', function (e) {
        var x = e.target.closest('[data-v25r]'); if (!x) return; e.stopPropagation();
        var i = V25V.RATES.indexOf(V25V.rate) + Number(x.getAttribute('data-v25r'));
        v25SetRate(V25V.RATES[Math.max(0, Math.min(V25V.RATES.length - 1, i))]);
      });
      v25ApplyRate();
    }
    return b;
  };
  var basePaint = v18Paint;
  v18Paint = function (status) { V18.voice = 'm'; var r = basePaint.apply(this, arguments); var s = V18.bar && V18.bar.querySelector('#v18S'); if (s && !status) s.textContent = s.textContent.replace(/เสียงผู้ชาย$/, 'เสียงผู้ชาย · ความเร็ว ' + V25V.rate + '×'); return r; };
  /* ปิดเสียงของอุปกรณ์ทั้งหมด: โหมดเสียงคงเป็น API เสมอ */
  if (typeof V20 !== 'undefined') { try { Object.defineProperty(V20, 'mode', { get: function () { return 'api'; }, set: function () {}, configurable: true }); } catch (e) {} }
  if (typeof v20Unlock === 'function') v20Unlock = function () {};   // ไม่เรียกระบบเสียงของอุปกรณ์เลย
  V25V.err = '';
  v20WebAt = function (i) {
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    clearTimeout(V18.gapT); V18.on = null; V18.playing = false;
    if (typeof i === 'number' && i > -1) V18.idx = i;
    try { var a = V18.audio; if (a) { HTMLMediaElement.prototype.pause.call(a); a.removeAttribute('src'); } } catch (e) {}
    v18Paint(V25V.err || 'เล่นเสียงไม่สำเร็จ · กดปุ่มเล่นเพื่อลองใหม่');
    V25V.err = '';
  };
  var baseFetch = v18Fetch;
  v18Fetch = function () {
    return baseFetch.apply(this, arguments).catch(function (e) {
      V25V.err = ((e && e.msg) || 'สร้างเสียงไม่สำเร็จ') + ' · กดปุ่มเล่นเพื่อลองใหม่';
      throw e;
    });
  };
})();
</script>
