<script>
/* =========================================================================
 *  v27 — แบบพิมพ์ศาล (ลบแบบพิมพ์เอกสารราชการออกทั้งหมด)
 *  1) ช่องกรอกฝังตรงจุดไข่ปลา/เส้นประเท่านั้น · แตะพื้นที่ว่างของแบบพิมพ์ไม่สร้างช่องใหม่
 *  2) ขนาดตัวอักษร = ขนาดตัวอักษรของแบบพิมพ์ต้นฉบับตรงบรรทัดนั้น (อ่านจากไฟล์ PDF) ไม่ย่อ/ขยายเอง
 *  3) ข้อความยาวเกินจุดไข่ปลา → ต่อไปยังจุดไข่ปลาถัดไปอัตโนมัติ ถ้าหมด → เพิ่มหน้าแนบท้าย (มีจุดไข่ปลา) ให้เอง
 *     และมีปุ่ม “เพิ่มหน้า” สำหรับเขียนเนื้อหาเพิ่มเติม
 *  4) คมชัด: แสดงผลจากไฟล์ PDF จริงที่ความละเอียดสูงตามหน้าจอ · พิมพ์/บันทึกเป็นไฟล์ PDF จริง
 *     (หน้าแบบพิมพ์เดิมเป็นเวกเตอร์ของไฟล์ต้นฉบับ ข้อความที่กรอกฝังที่ 600 dpi) ไม่ใช่ภาพตัดแปะ
 *  5) เร็ว: เก็บไฟล์แบบพิมพ์ที่เคยเปิดไว้ในเครื่อง (เปิดครั้งต่อไปทันที) · โหลดไลบรารีล่วงหน้า · แสดงหน้าแรกทันทีที่พร้อม
 * ========================================================================= */
var F27 = { mem: {}, CACHE: 'tll-forms-v1', DPI: 600, PDFLIB: ['https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js', 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js'] };

/* ---------- ลบแบบพิมพ์เอกสารราชการ ---------- */
(function () {
  var baseMenu = openMainMenu;
  openMainMenu = function () { var r = baseMenu.apply(this, arguments); var g = document.querySelector('.drawer [data-v="govforms"]'); if (g) g.remove(); return r; };
  VIEWS.govforms = function (el) { S.ui.view = 'courtforms'; f24View(el, 'court'); };
  var baseLoad = f24Load;
  f24Load = function () { return baseLoad.apply(this, arguments).then(function (d) { if (d) d.gov = []; return d; }); };
})();
var F27_CSS = document.createElement('style');
F27_CSS.textContent = '@font-face{font-family:"TH Sarabun New";src:url("' + DB_RAW + 'fonts/THSarabunNew.woff") format("woff");font-weight:normal;font-display:swap}' +
  '.f24-pg canvas.f27cv{display:block;width:100%;height:auto;user-select:none;-webkit-user-select:none}' +
  '.f24-pg .f25f.f27x .tbt{white-space:nowrap;overflow:hidden}.f27add{position:relative}.f27hd{position:absolute;left:8%;top:3%;font-family:"TH Sarabun New",sans-serif;font-size:2.4cqw;color:#000}';
document.head.appendChild(F27_CSS);

/* ---------- เก็บไฟล์แบบพิมพ์ในเครื่อง ---------- */
function f27Key(req) { return 'https://forms.tll/' + encodeURIComponent(JSON.stringify(req)); }
function f27Get(req) {
  var k = f27Key(req);
  if (F27.mem[k]) return Promise.resolve(F27.mem[k]);
  var fromNet = function () {
    return api('formFile', req, { timeout: 120000 }).then(function (f) {
      if (f && !f.notFound && f.b64) {
        F27.mem[k] = f;
        try { if (window.caches) caches.open(F27.CACHE).then(function (c) { c.put(k, new Response(JSON.stringify(f), { headers: { 'Content-Type': 'application/json' } })); }).catch(function () {}); } catch (e) {}
      }
      return f;
    });
  };
  try {
    if (!window.caches) return fromNet();
    return caches.open(F27.CACHE).then(function (c) { return c.match(k); }).then(function (r) { return r ? r.json() : null; }).then(function (f) { if (f && f.b64) { F27.mem[k] = f; return f; } return fromNet(); }, fromNet);
  } catch (e) { return fromNet(); }
}
function f27Req(x, a) { return a === 'pdf' || a === 'fill' ? (x.pdf.coj ? { coj: x.pdf.coj } : x.pdf.drive ? { drive: x.pdf.drive } : { url: x.pdf.url }) : (x.word.drive ? { drive: x.word.drive } : x.word.gdoc ? { gdoc: x.word.gdoc } : { url: x.word.url }); }
/* เปิดหน้ารายการแบบพิมพ์ → โหลดไลบรารีไว้ก่อน */
(function () {
  var base = VIEWS.courtforms;
  VIEWS.courtforms = function (el) { var r = base.apply(this, arguments); setTimeout(function () { f24Script(F24_PDFJS).catch(function () {}); f24Script(F27.PDFLIB).catch(function () {}); }, 400); return r; };
})();
f24Popup = (function (base) {
  return function (x, kind) {
    base(x, kind);
    var w = document.querySelector('.f24-pop:last-of-type'); if (!w) return;
    /* ดึงไฟล์ PDF ไว้ทันทีที่เปิดป๊อปอัป (กดปุ่มแล้วเปิดได้เร็ว) */
    if (f24Has(x).pdf) f27Get(f27Req(x, 'pdf')).catch(function () {});
    w.addEventListener('click', function (e) {
      var b = e.target.closest('[data-f24a]'); if (!b) return;
      var a = b.getAttribute('data-f24a'); if (a !== 'pdf' && a !== 'fill' && a !== 'wedit' && a !== 'wdl') return;
      e.stopImmediatePropagation(); e.preventDefault();
      var stat = w.querySelector('.f24-st'); stat.innerHTML = '<span class="sp21 sm"></span> กำลังเปิดไฟล์…';
      f27Get(f27Req(x, a)).then(function (f) {
        if (f.notFound) { stat.textContent = f.msg; return; }
        stat.textContent = '';
        var bytes = Uint8Array.from(atob(f.b64), function (c) { return c.charCodeAt(0); });
        if (a === 'wdl') return f24Save(bytes, f.mime, f.name || (x.title + '.' + ((x.word && x.word.ext) === 'gdoc' ? 'docx' : (x.word && x.word.ext))));
        if (a === 'wedit') return f24WordEditor(x, bytes);
        f24PdfEditor(x, bytes, a === 'fill');
      }).catch(function (er) { stat.textContent = (er && er.msg) || 'ดึงไฟล์ไม่สำเร็จ กรุณาลองอีกครั้ง'; });
    }, true);
  };
})(f24Popup);

/* ---------- ช่องกรอก: ขนาดตัวอักษรตามต้นฉบับ · ข้อความเกิน → ต่อช่องถัดไป ---------- */
function f27Size(f, vp1) {
  if (f.fs) return f.fs;                                   // ขนาดตัวอักษรจริงของบรรทัดนั้นในไฟล์
  var hpt = f.h * vp1.height;
  return Math.max(10, Math.min(16, hpt * (f.src === 'field' ? 0.7 : 0.85)));
}
function f27FieldEl(f, vp1) {
  var size = f27Size(f, vp1);
  var el = h(f.ck ? '<div class="f25f ck" role="checkbox" aria-checked="false" tabindex="0" title="แตะเพื่อทำเครื่องหมาย ✓"></div>' :
    '<div class="f25f f27x' + (f.src === 'dots' || f.src === 'imgdots' || f.src === 'add' ? ' f26d' : '') + '"><div class="tbt" contenteditable="true" spellcheck="false" role="textbox" aria-label="ช่องกรอก"></div></div>');
  el.style.left = (f.x * 100).toFixed(3) + '%'; el.style.top = (f.y * 100).toFixed(3) + '%';
  el.style.width = (f.w * 100).toFixed(3) + '%'; el.style.height = (f.h * 100).toFixed(3) + '%';
  el.setAttribute('data-fs', size.toFixed(2));
  el.style.setProperty('--f25fs', (size / vp1.width * 100).toFixed(4));
  el.__f = f; el.__vp = { w: vp1.width, h: vp1.height };
  if (f.ck) {
    var tog = function () { var on = !el.classList.contains('on'); el.classList.toggle('on', on); el.textContent = on ? '✓' : ''; el.setAttribute('aria-checked', String(on)); };
    el.addEventListener('click', function (e) { e.stopPropagation(); tog(); });
    el.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tog(); } });
  } else {
    if (f.v) el.firstChild.textContent = f.v;
    el.addEventListener('click', function (e) { e.stopPropagation(); if (e.target === el) el.firstChild.focus(); });
  }
  return el;
}
/* แบ่งคำภาษาไทยเพื่อย้ายคำท้ายไปช่องถัดไป */
function f27Words(s) {
  try { if (window.Intl && Intl.Segmenter) return [].slice.call(new Intl.Segmenter('th', { granularity: 'word' }).segment(s)).map(function (x) { return x.segment; }); } catch (e) {}
  return s.split(/(\s+)/).filter(String);
}
function f27Caret(el, atEnd) { el.focus(); try { var r = document.createRange(); r.selectNodeContents(el); r.collapse(!atEnd ? true : false); var s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) {} }

/* ---------- ตัวแก้ไขแบบพิมพ์ PDF ---------- */
f24PdfEditor = function (x, bytes, fill) {
  var w = h('<div class="f24-ed"><div class="pv22-bar"><div class="pv22-t"><b>' + esc((x.code ? x.code + ' ' : '') + x.title) + '</b><span class="pv22-st small" id="f24EdSt"><span class="sp21 sm"></span> กำลังเปิดไฟล์ PDF…</span></div>' +
    (fill ? '<button class="btn" id="f27Add">' + ic('plus') + ' เพิ่มหน้า</button>' : '<button class="btn" id="f24Fill">' + ic('edit') + ' กรอกข้อความ</button>') +
    '<button class="btn" id="f27Save" disabled>' + ic('download') + ' บันทึกเป็น PDF</button><button class="btn k" id="f24Print" disabled>' + ic('download') + ' พิมพ์</button><button class="btn" id="f24EdX">' + ic('x') + ' ปิด</button></div><div class="f24-pages" id="f24Pages"></div></div>');
  document.body.appendChild(w);
  var pagesEl = $('#f24Pages', w), st = $('#f24EdSt', w), pages = [], nFields = 0, pdfRef = null, A4 = { w: 595.28, h: 841.89 };
  $('#f24EdX', w).onclick = function () { w.remove(); };
  if (!fill) $('#f24Fill', w).onclick = function () { w.remove(); f24PdfEditor(x, bytes, true); };
  var dpr = Math.max(1, window.devicePixelRatio || 1);

  /* ช่องกรอกทั้งหมดตามลำดับการอ่าน */
  var allFields = function () { return [].slice.call(pagesEl.querySelectorAll('.f25f.f27x')); };
  var addPage = function (focus) {
    var n = pages.length + 1, vp1 = { width: A4.w, height: A4.h };
    var box = h('<div class="f24-pg f27add" data-n="' + n + '" data-add="1"></div>'); box.style.aspectRatio = A4.w + ' / ' + A4.h;
    var cv = document.createElement('canvas'), sc = Math.min(4, 2 * dpr); cv.className = 'f27cv'; cv.width = Math.round(A4.w * sc); cv.height = Math.round(A4.h * sc);
    var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#000';
    var rows = [], top = 0.09, lh = 0.0335, x0 = 0.1, x1 = 0.9;
    for (var y = top; y < 0.93; y += lh) rows.push(y);
    rows.forEach(function (y) { for (var xx = x0 * cv.width; xx < x1 * cv.width; xx += 4.2 * sc) g.fillRect(xx, (y + lh * 0.92) * cv.height, 1.1 * sc, 1.1 * sc); });
    box.appendChild(cv);
    box.insertAdjacentHTML('beforeend', '<div class="f27hd">(ต่อ) หน้าแนบท้าย ' + (pages.filter(function (p) { return p.add; }).length + 1) + '</div>');
    rows.forEach(function (y) { box.appendChild(f27FieldEl({ x: x0, y: y, w: x1 - x0, h: lh * 0.95, fs: 16, src: 'add' }, vp1)); });
    pagesEl.appendChild(box);
    pages.push({ box: box, w: A4.w, h: A4.h, add: true, rows: rows, x0: x0, x1: x1, lh: lh });
    if (focus) { var first = box.querySelector('.tbt'); if (first) { first.scrollIntoView({ block: 'center', behavior: 'smooth' }); f27Caret(first, true); } }
    return box;
  };
  /* ข้อความเกินความยาวจุดไข่ปลา → ย้ายคำท้ายไปช่องถัดไป (เพิ่มหน้าแนบท้ายเมื่อไม่มีช่องเหลือ) */
  var flow = function (el) {
    var t = el.firstChild, guard = 0;
    while (t.scrollWidth > el.clientWidth + 1 && guard++ < 400) {
      var list = allFields(), i = list.indexOf(el), nx = list[i + 1];
      if (!nx) { addPage(false); list = allFields(); nx = list[i + 1]; if (!nx) return; }
      var words = f27Words(t.textContent), moved = [];
      while (words.length > 1 && (t.scrollWidth > el.clientWidth + 1)) { moved.unshift(words.pop()); t.textContent = words.join(''); }
      if (words.length <= 1 && t.scrollWidth > el.clientWidth + 1) { var s = t.textContent; moved.unshift(s.slice(-1)); t.textContent = s.slice(0, -1); }
      var nt = nx.firstChild, carry = moved.join('').replace(/^\s+/, '');
      nt.textContent = carry + (nt.textContent ? (/\s$/.test(carry) ? '' : ' ') + nt.textContent : '');
      if (document.activeElement === t) f27Caret(nt, true);
      flow(nx);
    }
  };
  pagesEl.addEventListener('input', function (e) { var el = e.target.closest && e.target.closest('.f25f.f27x'); if (el) flow(el); });
  pagesEl.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || !e.target.closest || !e.target.closest('.f25f.f27x')) return;
    e.preventDefault(); var list = allFields(), i = list.indexOf(e.target.closest('.f25f.f27x'));
    if (!list[i + 1]) { addPage(false); list = allFields(); }
    if (list[i + 1]) f27Caret(list[i + 1].firstChild, true);
  });
  pagesEl.addEventListener('paste', function (e) {
    if (!e.target.closest || !e.target.closest('.f25f.f27x')) return;
    e.preventDefault(); var t = (e.clipboardData || window.clipboardData).getData('text').replace(/\s+/g, ' ');
    document.execCommand('insertText', false, t);
  });
  if (fill) $('#f27Add', w).onclick = function () { addPage(true); st.innerHTML = ic('check') + ' เพิ่มหน้าแนบท้ายแล้ว · พิมพ์ต่อบนจุดไข่ปลาได้ทันที'; };

  f24Script(F24_PDFJS).then(function (src) {
    var lib = window.pdfjsLib || window['pdfjs-dist/build/pdf']; if (!lib) throw new Error('pdfjs');
    lib.GlobalWorkerOptions.workerSrc = String(src).replace(/pdf\.min\.js$/, 'pdf.worker.min.js');
    return lib.getDocument({ data: bytes.slice(0) }).promise;
  }).then(function (pdf) {
    pdfRef = pdf;
    var seq = Promise.resolve();
    for (var i = 1; i <= pdf.numPages; i++) (function (n) {
      seq = seq.then(function () { return pdf.getPage(n); }).then(function (pg) {
        var vp1 = pg.getViewport({ scale: 1 });
        var box = h('<div class="f24-pg" data-n="' + n + '"></div>'); box.style.aspectRatio = vp1.width + ' / ' + vp1.height; pagesEl.appendChild(box);
        var cssW = Math.min(820, pagesEl.clientWidth || 820), scale = Math.min(5, Math.max(2.5, cssW * dpr * 1.5 / vp1.width)), vp = pg.getViewport({ scale: scale });
        var cv = document.createElement('canvas'); cv.className = 'f27cv'; cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
        box.appendChild(cv);
        var page = { box: box, w: vp1.width, h: vp1.height, n: n };
        pages.push(page);
        return pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise.then(function () {
          if (n === 1) st.innerHTML = '<span class="sp21 sm"></span> แสดงหน้าแรกแล้ว กำลังเตรียมหน้าอื่น…';
          if (!fill) return;
          return f25Fields(pg, vp1, cv).then(function (fs) {
            nFields += fs.length;
            fs.forEach(function (f) { box.appendChild(f27FieldEl(f, vp1)); });
          });
        });
      });
    })(i);
    return seq.then(function () {
      st.innerHTML = ic('check') + ' ' + pdf.numPages + ' หน้า' + (fill ? (nFields ? ' · ช่องกรอกตรงจุดไข่ปลา ' + nFields + ' ช่อง (ขนาดตัวอักษรตามต้นฉบับ · ข้อความยาวจะต่อบรรทัดถัดไปเอง · Enter ไปช่องถัดไป)' : ' · ไฟล์นี้ไม่มีจุดไข่ปลาให้กรอก ใช้ปุ่ม “เพิ่มหน้า” เพื่อเขียนเพิ่มเติม') : '');
      $('#f24Print', w).disabled = false; $('#f27Save', w).disabled = false;
    });
  }).catch(function () { st.textContent = 'เปิดไฟล์ PDF ไม่สำเร็จ (ไฟล์ต้นฉบับอาจเสียหาย) กรุณาดาวน์โหลดจากต้นฉบับ'; });

  /* ---------- สร้างไฟล์ PDF จริง: หน้าเดิมเป็นเวกเตอร์ + ข้อความที่กรอก 600 dpi ---------- */
  var textPng = function (txt, wPt, hPt, fsPt, center) {
    var k = F27.DPI / 72, c = document.createElement('canvas');
    c.width = Math.max(4, Math.ceil(wPt * k)); c.height = Math.max(4, Math.ceil(hPt * k * 1.35));
    var g = c.getContext('2d'); g.fillStyle = '#000'; g.textBaseline = 'alphabetic';
    g.font = (fsPt * k).toFixed(1) + 'px "TH Sarabun New","TH SarabunPSK",sans-serif';
    var y = hPt * k * 1.065;   // เส้นฐานของตัวอักษรอยู่บนจุดไข่ปลา (ตำแหน่งเดียวกับบนหน้าจอ)
    g.fillText(txt, center ? Math.max(0, (c.width - g.measureText(txt).width) / 2) : 1.5 * k, y);
    return c.toDataURL('image/png');
  };
  var build = function () {
    st.innerHTML = '<span class="sp21 sm"></span> กำลังสร้างไฟล์ PDF ความละเอียดสูง…';
    var fontsReady = (document.fonts && document.fonts.load) ? Promise.all([document.fonts.load('32px "TH Sarabun New"'), document.fonts.load('32px "TH Sarabun New"', 'ก')]).catch(function () {}) : Promise.resolve();
    return Promise.all([f24Script(F27.PDFLIB), fontsReady]).then(function () {
      var PL = window.PDFLib; if (!PL) throw new Error('pdf-lib');
      return PL.PDFDocument.load(bytes.slice(0), { ignoreEncryption: true }).then(function (doc) {
        var jobs = [];
        pages.forEach(function (p, idx) {
          var page, cb;
          if (p.add) {
            page = doc.addPage([A4.w, A4.h]); cb = { x: 0, y: 0, width: A4.w, height: A4.h };
            p.rows.forEach(function (y) { for (var xx = p.x0 * A4.w; xx < p.x1 * A4.w; xx += 4.2) page.drawCircle({ x: xx, y: A4.h - (y + p.lh * 0.92) * A4.h, size: 0.38, color: PL.rgb(0, 0, 0) }); });
            jobs.push(Promise.resolve().then(function () { var hd = p.box.querySelector('.f27hd'); return doc.embedPng(textPng(hd.textContent, 200, 18, 16)).then(function (im) { page.drawImage(im, { x: 0.08 * A4.w, y: A4.h - 0.03 * A4.h - 24, width: 200, height: 18 * 1.35 }); }); }));
          } else {
            page = doc.getPage(p.n - 1);
            try { cb = page.getCropBox(); } catch (e) { var sz = page.getSize(); cb = { x: 0, y: 0, width: sz.width, height: sz.height }; }
          }
          [].slice.call(p.box.querySelectorAll('.f25f')).forEach(function (el) {
            var f = el.__f; if (!f) return;
            var ck = el.classList.contains('ck'), txt = ck ? (el.classList.contains('on') ? '✓' : '') : (el.firstChild.innerText || '').replace(/ /g, ' ').replace(/\n+/g, ' ');
            if (!txt.trim()) return;
            var wPt = f.w * cb.width, hPt = f.h * cb.height, fs = +el.getAttribute('data-fs') || 16;
            var png = textPng(txt, wPt, hPt, ck ? Math.min(fs, hPt) : fs, ck);
            jobs.push(doc.embedPng(png).then(function (im) {
              page.drawImage(im, { x: cb.x + f.x * cb.width, y: cb.y + cb.height - (f.y + f.h) * cb.height - hPt * 0.35 * 0.5 + 0, width: wPt, height: hPt * 1.35 });
            }));
          });
        });
        return Promise.all(jobs).then(function () { return doc.save(); });
      });
    });
  };
  var done = function (u8, print) {
    st.innerHTML = ic('check') + ' สร้างไฟล์ PDF แล้ว';
    var name = ((x.code ? x.code + ' ' : '') + (x.title || 'แบบพิมพ์')).replace(/[\\/:*?"<>|]/g, ' ') + '.pdf';
    if (!print) return f24Save(u8, 'application/pdf', name);
    var u = URL.createObjectURL(new Blob([u8], { type: 'application/pdf' }));
    var ios = /iP(ad|hone|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios) { var win = window.open(u, '_blank'); if (!win) f24Save(u8, 'application/pdf', name); return; }
    var fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0'; fr.src = u;
    fr.onload = function () { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { var win2 = window.open(u, '_blank'); if (!win2) f24Save(u8, 'application/pdf', name); } };
    document.body.appendChild(fr); setTimeout(function () { fr.remove(); URL.revokeObjectURL(u); }, 120000);
  };
  var fail = function () { st.textContent = 'สร้างไฟล์ PDF ไม่สำเร็จ กรุณาลองอีกครั้ง'; };
  $('#f27Save', w).onclick = function () { build().then(function (u8) { done(u8, false); }, fail); };
  $('#f24Print', w).onclick = function () { build().then(function (u8) { done(u8, true); }, fail); };
  w.__f27 = { pages: pages, build: build, addPage: addPage, flow: flow };
};
</script>
