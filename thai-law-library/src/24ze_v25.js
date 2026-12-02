<script>
/* =========================================================================
 *  v25 (แสดงผลเป็นเวอร์ชัน 1.0.0)
 *  1) หน้าเว็บที่เปิดอยู่โหลดโค้ดใหม่เองเมื่อเซิร์ฟเวอร์มีเลข build ใหม่ (ไม่รบกวนขณะพิมพ์ ฟังเสียง หรือดูตัวอย่างก่อนพิมพ์)
 * ========================================================================= */
var V25 = { build: '__TLL_BUILD__', want: '', timer: 0 };
function v25Busy() {
  try {
    if (Date.now() - (TYPE23.lastKey || 0) < 20000 || TYPE23.composing) return true;
    var a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.value) return true;
    if (document.querySelector('.pv22, #layer .modal-wrap, .f24-ed, .v25pdf')) return true;
    if ([].some.call(document.querySelectorAll('audio,video'), function (x) { return !x.paused; })) return true;
    if (window.speechSynthesis && speechSynthesis.speaking) return true;
  } catch (e) {}
  return false;
}
function v25MaybeReload() {
  clearTimeout(V25.timer);
  if (!V25.want || V25.want === V25.build) return;
  if (v25Busy() || document.visibilityState !== 'visible') { V25.timer = setTimeout(v25MaybeReload, 5000); return; }
  var last = 0; try { last = Number(sessionStorage.getItem('tll.v25rl') || 0); } catch (e) {}
  if (Date.now() - last < 90000) { V25.timer = setTimeout(v25MaybeReload, 30000); return; }
  try { sessionStorage.setItem('tll.v25rl', String(Date.now())); } catch (e) {}
  try { if (typeof S !== 'undefined' && S.ui && typeof store !== 'undefined') store.set('ui', S.ui); } catch (e) {}
  if (PSESS && PSESS.inFrame) { try { window.top.postMessage({ tll: 'reload' }, PSESS.origin); } catch (e) {} setTimeout(function () { location.reload(); }, 1500); }
  else location.reload();
}
(function () {
  if (/^__TLL/.test(V25.build)) return;   // ไฟล์ที่ไม่ได้สร้างผ่านขั้นตอน build
  var base = applyModes;
  applyModes = function (m) {
    var r = base.apply(this, arguments);
    try { if (m && m.build && m.build !== V25.build && m.build > V25.build) { V25.want = m.build; v25MaybeReload(); } } catch (e) {}
    return r;
  };
})();

/* =========================================================================
 *  2) บทนิยาม: แต่ละคำนิยาม “…” หมายความว่า … ขึ้นบรรทัดใหม่ (ตามรูปแบบตัวบทของสำนักงานคณะกรรมการกฤษฎีกา)
 *     ใช้เมื่อมาตรานั้นมีคำนิยามตั้งแต่ 2 คำขึ้นไป · ข้อความตัวบทไม่เปลี่ยน · หน้าเว็บ (อยู่ในวรรคเดิม ไม่นับเป็นวรรคใหม่) และเอกสารพิมพ์ PDF
 * ========================================================================= */
var V25_DEF = /\s+(?=“[^”\n]{1,120}”\s*(?:ให้)?หมายความ)/g;
function v25DefCount(t) { var m = String(t || '').match(/“[^”\n]{1,120}”\s*(?:ให้)?หมายความ/g); return m ? m.length : 0; }
function v25DefSplit(line) {
  line = String(line || '');
  if (v25DefCount(line) < 2) return [line];
  return line.split(V25_DEF).map(function (x) { return x.trim(); }).filter(String);
}
(function () {
  if (typeof lawHtml === 'function') {
    var baseLaw = lawHtml;
    lawHtml = function (text, q, opt) {
      var out = baseLaw.apply(this, arguments);
      if (v25DefCount(text) < 2) return out;
      // แทรกการขึ้นบรรทัดก่อนคำนิยาม เฉพาะในส่วนข้อความ (ไม่แตะแท็ก HTML)
      return out.replace(/>([^<]+)</g, function (m, txt) { return v25DefCount(txt) ? '>' + txt.replace(V25_DEF, '<br class="v25d">') + '<' : m; });
    };
  }
  if (typeof docSecHtml === 'function') {
    var baseDoc = docSecHtml;
    docSecHtml = function (s) {
      if (s && v25DefCount(s.text) >= 2) { s = Object.assign({}, s, { text: String(s.text).split('\n').map(function (ln) { return v25DefSplit(ln).join('\n'); }).join('\n') }); }
      return baseDoc(s);
    };
  }
})();

/* =========================================================================
 *  3) iPad/iPhone: สร้างไฟล์ PDF จริงจากหน้าที่จัดแล้ว (จำนวนหน้าเท่ากับตัวอย่างก่อนพิมพ์)
 *     - Safari บน iOS ไม่ยอมให้เว็บไซต์ปิดบรรทัด URL/วันที่ที่ Safari พิมพ์เอง และใช้ขอบกระดาษของตัวเอง → เกิดหน้าว่างสลับกัน
 *     - ไฟล์ PDF ที่สร้างเองจึงไม่มี URL/วันที่ของเบราว์เซอร์ และไม่มีหน้าว่าง · กดแชร์ → พิมพ์ / บันทึกลงไฟล์ ได้ทันที
 * ========================================================================= */
var V25_H2C = ['https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js'];
var V25_JSPDF = ['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'];
function v25ScriptIn(win, srcs, test) {
  if (test(win)) return Promise.resolve();
  var d = win.document, i = 0;
  return new Promise(function (res, rej) {
    var next = function () {
      if (i >= srcs.length) return rej(new Error('lib'));
      var s = d.createElement('script'); s.src = srcs[i++];
      s.onload = function () { test(win) ? res() : next(); }; s.onerror = function () { s.remove(); next(); };
      (d.head || d.documentElement).appendChild(s);
    };
    next();
  });
}
var V25PDF = { busy: false, url: '', file: null };
function v25PdfName() {
  var t = ''; try { t = (PV22.el.querySelector('iframe').contentDocument.title || '').trim(); } catch (e) {}
  return (t || 'เอกสารคลังกฎหมาย').replace(/[\\\/:*?"<>|]+/g, ' ').slice(0, 90) + '.pdf';
}
function v25PdfBuild() {
  if (V25PDF.busy || !PV22.el) return;
  var fr = PV22.el.querySelector('iframe'), w = fr && fr.contentWindow, d = w && w.document;
  if (!d) return;
  var st = PV22.el.querySelector('.pv22-st'), btn = PV22.el.querySelector('[data-pv22p]');
  var say = function (t) { if (st) st.innerHTML = '<span class="sp21 sm"></span> ' + esc(t); };
  V25PDF.busy = true; btn.disabled = true; say('กำลังสร้างไฟล์ PDF…');
  Promise.all([v25ScriptIn(w, V25_H2C, function (x) { return typeof x.html2canvas === 'function'; }), v25ScriptIn(window, V25_JSPDF, function (x) { return !!(x.jspdf && x.jspdf.jsPDF); })]).then(function () {
    var pages = [].slice.call(d.querySelectorAll('.pv-page'));
    if (!pages.length) throw new Error('ไม่มีหน้าเอกสาร');
    var root = d.documentElement, z0 = root.style.getPropertyValue('--z');
    root.style.setProperty('--z', '1'); d.body.classList.add('v25cap');
    var pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true }), i = 0;
    var one = function () {
      if (i >= pages.length) return Promise.resolve();
      var pg = pages[i];
      say('กำลังสร้างไฟล์ PDF หน้า ' + (i + 1) + '/' + pages.length);
      var r = pg.getBoundingClientRect();
      return w.html2canvas(pg, { scale: 1.8, backgroundColor: '#ffffff', useCORS: true, logging: false, width: r.width, height: r.height, windowWidth: d.documentElement.scrollWidth, scrollX: 0, scrollY: -w.scrollY }).then(function (cv) {
        var hmm = Math.min(297, 210 * cv.height / cv.width);
        if (i) pdf.addPage('a4', 'portrait');
        pdf.addImage(cv.toDataURL('image/jpeg', 0.86), 'JPEG', 0, 0, 210, hmm, undefined, 'FAST');
        cv.width = cv.height = 0; i++;
        return new Promise(function (res) { setTimeout(res, 0); }).then(one);
      });
    };
    return one().then(function () {
      root.style.setProperty('--z', z0 || '1'); d.body.classList.remove('v25cap');
      var blob = pdf.output('blob'), name = v25PdfName();
      if (V25PDF.url) { try { URL.revokeObjectURL(V25PDF.url); } catch (e) {} }
      V25PDF.url = URL.createObjectURL(blob);
      try { V25PDF.file = new File([blob], name, { type: 'application/pdf' }); } catch (e) { V25PDF.file = null; }
      if (st) st.innerHTML = ic('check') + ' ไฟล์ PDF พร้อมแล้ว ' + pages.length + ' หน้า';
      btn.disabled = false; btn.setAttribute('data-v25ready', '1');
      btn.innerHTML = ic('download') + ' เปิดไฟล์ PDF เพื่อพิมพ์ / บันทึก';
    }, function (e) { root.style.setProperty('--z', z0 || '1'); d.body.classList.remove('v25cap'); throw e; });
  }).catch(function (e) {
    if (st) st.textContent = 'สร้างไฟล์ PDF ไม่สำเร็จ (' + (e && e.message || 'ไม่ทราบสาเหตุ') + ') กรุณากดอีกครั้ง';
    btn.disabled = false;
  }).then(function () { V25PDF.busy = false; });
}
function v25PdfOpen() {
  var f = V25PDF.file;
  if (f && navigator.canShare && navigator.canShare({ files: [f] })) {
    navigator.share({ files: [f], title: f.name }).catch(function (e) { if (!e || e.name !== 'AbortError') window.open(V25PDF.url, '_blank'); });
    return;
  }
  var a = document.createElement('a'); a.href = V25PDF.url; a.target = '_blank'; a.rel = 'noopener'; a.download = (f && f.name) || 'document.pdf';
  document.body.appendChild(a); a.click(); a.remove();
}
(function () {
  var basePrint = pv22Print;
  pv22Print = function () {
    if (!pv22IsIOS()) return basePrint.apply(this, arguments);
    var btn = PV22.el && PV22.el.querySelector('[data-pv22p]');
    if (btn && btn.getAttribute('data-v25ready')) return v25PdfOpen();
    v25PdfBuild();
  };
  var baseClose = pv22Close;
  pv22Close = function () { V25PDF.file = null; if (V25PDF.url) { try { URL.revokeObjectURL(V25PDF.url); } catch (e) {} V25PDF.url = ''; } return baseClose.apply(this, arguments); };
})();
</script>
