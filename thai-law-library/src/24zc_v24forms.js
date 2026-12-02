<script>
/* ==========================================================================
   v24 — แบบพิมพ์ศาล และ แบบพิมพ์เอกสารราชการ (เมนูด้านซ้าย)
   - รายการจากแหล่งต้นฉบับจริง (db/forms/forms.json) · ค้นหา (มีปุ่ม ×) · การ์ดขยาย/ย่อ · ป๊อปอัปเปิดไฟล์
   - PDF: เปิดดูในเว็บไซต์ · กรอกข้อความลงบนแบบฟอร์มตามตำแหน่งจริงแล้วพิมพ์/บันทึกเป็น PDF (ไม่แก้ไขแบบฟอร์มต้นฉบับ)
   - Word (.docx): เปิดแก้ไข เพิ่ม/ลบข้อความ จัดรูปแบบ แล้วพิมพ์หรือบันทึก · Word (.doc รุ่นเก่า): เปิดด้วย Google Docs หรือดาวน์โหลด
   - ไม่มีไฟล์ประเภทใด แสดงสถานะตามจริง ไม่สร้างไฟล์ขึ้นแทนต้นฉบับ
   ========================================================================== */
var F24 = { data: null, p: null, open: {}, lib: {} };
function f24Load() {
  if (F24.p) return F24.p;
  F24.p = fetch(DB_RAW + 'forms/forms.json').then(function (r) { if (!r.ok) throw new Error('forms'); return r.json(); }).then(function (d) { F24.data = d; return d; }).catch(function (e) { F24.p = null; throw e; });
  return F24.p;
}
function f24Imp(iso) { var p = String(iso || '').split('-'); return p.length < 3 ? '' : 'นำเข้าฐานข้อมูลวันที่ ' + thd(String(+p[2])) + ' ' + TH_MONTHS[+p[1] - 1] + ' พ.ศ. ' + thd(String(+p[0] + 543)); }
function f24Script(srcs) {   // โหลดไลบรารีจาก CDN สำรองตามลำดับ (cdnjs → jsDelivr)
  srcs = [].concat(srcs); var key = srcs[0];
  if (F24.lib[key]) return F24.lib[key];
  var tryAt = function (i) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = srcs[i]; s.onload = function () { res(srcs[i]); }; s.onerror = function () { s.remove(); rej(new Error('lib')); }; document.head.appendChild(s); }).catch(function (e) { if (i + 1 < srcs.length) return tryAt(i + 1); throw e; }); };
  F24.lib[key] = tryAt(0).catch(function (e) { F24.lib[key] = null; throw e; });
  return F24.lib[key];
}
var F24_PDFJS = ['https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js'];
var F24_MAMMOTH = ['https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js', 'https://cdn.jsdelivr.net/npm/mammoth@1.6.0/mammoth.browser.min.js'];
function f24Has(x) { return { pdf: !!(x.pdf && (x.pdf.url || x.pdf.drive || x.pdf.coj)), word: !!(x.word && (x.word.url || x.word.drive || x.word.gdoc)) }; }

/* ---------- เมนูด้านซ้าย ---------- */
(function () {
  var baseMenu = openMainMenu;
  openMainMenu = function () {
    var r = baseMenu.apply(this, arguments);
    var list = document.querySelector('.drawer .menu-list');
    if (list && !list.querySelector('[data-v="courtforms"]')) {
      var item = function (v, icn, t, d) { return '<button class="menu-item" data-v="' + v + '"><span class="mi">' + ic(icn) + '</span><span class="grow"><span class="mt">' + t + '</span><br><span class="ms">' + d + '</span></span></button>'; };
      var html = item('courtforms', 'gavel', 'แบบพิมพ์ศาล', 'แบบพิมพ์ศาลยุติธรรม เปิด PDF/Word กรอกข้อความ และพิมพ์') + item('govforms', 'file', 'แบบพิมพ์เอกสารราชการ', 'แบบพิมพ์ของหน่วยงานราชการ แยกตามหน่วยงาน');
      var after = list.querySelector('[data-v="voice"]') || list.querySelector('[data-v="chat"]');
      if (after) after.insertAdjacentHTML('afterend', html); else list.insertAdjacentHTML('afterbegin', html);
    }
    return r;
  };
})();
I18N.th.courtforms = 'แบบพิมพ์ศาล'; I18N.th.govforms = 'แบบพิมพ์เอกสารราชการ';
VIEWS.courtforms = function (el) { f24View(el, 'court'); };
VIEWS.govforms = function (el) { f24View(el, 'gov'); };

function f24View(el, kind) {   // v25: รูปแบบเดียวกับหน้าตัวบทกฎหมาย (ช่องค้นหา · แท็บเรียงลำดับ · สารบัญ · ป้ายการ์ด)
  var st = S.ui['f24' + kind] = S.ui['f24' + kind] || { q: '' };
  var title = kind === 'court' ? 'แบบพิมพ์ศาล' : 'แบบพิมพ์เอกสารราชการ';
  var tabs = kind === 'court' ? [['no', 'เลขแบบ'], ['name', 'ชื่อ ก-ฮ'], ['pdf', 'มีไฟล์ PDF']] : [['no', 'หน่วยงาน'], ['name', 'ชื่อ ก-ฮ'], ['pdf', 'มีไฟล์ PDF']];
  if (!st.sort) st.sort = 'no';
  el.innerHTML = '<div class="view-head f24-head"><div><h1>' + title + '</h1><p class="sub" id="f24Sub">กำลังโหลดรายการ…</p></div></div>' +
    '<section class="panel corner f25-panel"><div class="row wrapr" style="gap:8px"><div class="input f24-q" style="min-height:44px;flex:1 1 100%">' + ic('search') + '<input id="f24Q" placeholder="' + (kind === 'court' ? 'ค้นหาเลขแบบหรือชื่อแบบพิมพ์ เช่น แบบ 4 คำฟ้อง' : 'ค้นหาชื่อเอกสาร หน่วยงาน หรือประเภทแบบพิมพ์') + '" value="' + esc(st.q) + '"></div>' +
    '<div class="seg" id="f24Sort">' + tabs.map(function (t) { return '<button data-s="' + t[0] + '" class="' + (st.sort === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>' +
    '<details class="acc toc" style="flex:1 1 100%"><summary>' + ic('list') + ' สารบัญแบบพิมพ์ <span class="cnt" id="f24TocN"></span>' + ic('chevD', 'chev') + '</summary><div class="acc-b" id="f24Toc"></div></details></div></section>' +
    '<div id="f24List" class="f24-list" style="margin-top:14px"><div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังโหลดรายการแบบพิมพ์…</div></div></div>';
  var list = $('#f24List', el), sub = $('#f24Sub', el);
  var num = function (x) { var m = String(x.code || '').replace(/[๐-๙]/g, function (d) { return '๐๑๒๓๔๕๖๗๘๙'.indexOf(d); }).match(/\d+/); return m ? +m[0] : 1e9; };
  var grp = function (x) { return kind === 'court' ? (x.group || 'แบบพิมพ์ศาล') : ((x.level ? x.level + ' · ' : '') + (x.agency || 'หน่วยงานราชการ')); };
  var pill = function (x) { return x.code || x.type || 'แบบพิมพ์'; };
  var card = function (x) {
    var hs = f24Has(x);
    return '<div class="flip gcard f25c" data-f24o="' + esc(x.id) + '" id="f25-' + esc(x.id) + '" tabindex="0" role="button" aria-label="' + esc(pill(x) + ' ' + (x.title || '')) + ' กดเพื่อเปิดแบบพิมพ์"><div class="flip-in"><div class="face front">' +
      '<div class="top"><span class="law-s">' + esc(x.agency || '') + '<br><span class="hd">' + esc(kind === 'court' ? (x.group || '') : (x.type || x.level || '')) + '</span></span></div>' +
      '<div class="center"><span class="secno">' + esc(pill(x)) + '</span><div class="pname">' + esc(x.title || '') + '</div></div>' +
      '<div class="bar">' + (hs.pdf ? '<span class="tag">PDF</span>' : '') + (hs.word ? '<span class="tag">Word</span>' : '') + (!hs.pdf && !hs.word ? '<span class="tag">ดูที่แหล่งต้นฉบับ</span>' : '') + '<span class="open-hint">' + ic('maximize') + ' แตะเพื่อเปิด</span></div>' +
      '</div></div></div>';
  };
  var draw = function () {
    var d = F24.data, items = (d[kind] || []).slice(), q = norm(st.q || '');
    var hit = items.filter(function (x) { return !q || norm([x.code, x.title, x.agency, x.type, x.group, x.level].join(' ')).indexOf(q) > -1; });
    if (st.sort === 'pdf') hit = hit.filter(function (x) { return f24Has(x).pdf; });
    if (st.sort === 'name') hit.sort(function (a, b) { return String(a.title || '').localeCompare(String(b.title || ''), 'th'); });
    else if (kind === 'court') hit.sort(function (a, b) { return num(a) - num(b); });
    sub.textContent = fmtN(items.length) + ' รายการ · ' + f24Imp(d.imported) + (q || st.sort === 'pdf' ? ' · แสดง ' + fmtN(hit.length) + ' รายการ' : '');
    // สารบัญ: จัดกลุ่มเหมือนสารบัญมาตรา (พับเก็บได้)
    var groups = [], gi = {};
    (kind === 'court' ? items.slice().sort(function (a, b) { return num(a) - num(b); }) : items).forEach(function (x) { var g = grp(x); if (!(g in gi)) { gi[g] = groups.length; groups.push({ h: g, list: [] }); } groups[gi[g]].list.push(x); });
    $('#f24TocN', el).textContent = fmtN(items.length) + ' รายการ';
    $('#f24Toc', el).innerHTML = groups.map(function (g, i) {
      return '<details class="toc-g"' + (groups.length <= 3 || i === 0 ? ' open' : '') + '><summary><span class="grow">' + esc(g.h) + '</span><span class="cnt">' + fmtN(g.list.length) + ' รายการ</span>' + ic('chevD', 'chev') + '</summary><div class="toc-chips">' +
        g.list.map(function (x) { var t = x.title || ''; return '<button class="chip" data-f24j="' + esc(x.id) + '" title="' + esc(t) + '">' + esc(kind === 'court' ? pill(x) : t.slice(0, 28) + (t.length > 28 ? '…' : '')) + '</button>'; }).join('') + '</div></details>';
    }).join('');
    list.innerHTML = hit.length ? '<div class="cards anim-list">' + hit.map(card).join('') + '</div>' : '<div class="panel"><div class="empty"><div class="eic">' + ic('search') + '</div><h3>ไม่พบแบบพิมพ์ที่ตรงกับเงื่อนไข</h3><p>กดปุ่ม × เพื่อล้างคำค้น หรือเลือกแท็บอื่น</p></div></div>';
  };
  f24Load().then(draw).catch(function () { list.innerHTML = '<div class="panel flat"><p>ยังโหลดรายการแบบพิมพ์ไม่สำเร็จ</p><button class="btn" id="f24Retry">ลองอีกครั้ง</button></div>'; });
  var openId = function (id) { var x = ((F24.data || {})[kind] || []).filter(function (i) { return i.id === id; })[0]; if (x) f24Popup(x, kind); };
  el.onclick = function (e) {
    var t = e.target.closest('[data-f24o],[data-f24j],#f24Sort [data-s],#f24Retry'); if (!t) return;
    if (t.id === 'f24Retry') return refreshCurrent();
    if (t.hasAttribute('data-s')) { st.sort = t.getAttribute('data-s'); store.set('ui', S.ui); $$('#f24Sort button', el).forEach(function (b) { b.classList.toggle('on', b === t); }); if (F24.data) draw(); return; }
    if (t.hasAttribute('data-f24j')) {
      var id = t.getAttribute('data-f24j'), c = document.getElementById('f25-' + id);
      if (!c) { st.q = ''; st.sort = 'no'; var qi = $('#f24Q', el); if (qi) qi.value = ''; $$('#f24Sort button', el).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-s') === 'no'); }); store.set('ui', S.ui); draw(); c = document.getElementById('f25-' + id); }
      if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); c.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }], { duration: 600 }); }
      return;
    }
    openId(t.getAttribute('data-f24o'));
  };
  el.onkeydown = function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.f25c')) { e.preventDefault(); openId(e.target.getAttribute('data-f24o')); } };
  $('#f24Q', el).addEventListener('input', debounce(function () { st.q = this.value; store.set('ui', S.ui); if (F24.data) draw(); }, 140));
}

/* ---------- ป๊อปอัปของแบบพิมพ์ ---------- */
function f24Popup(x, kind) {
  var hv = f24Has(x), ext = x.word && x.word.ext;
  var w = h(['<div class="f24-pop" role="dialog" aria-modal="true" aria-label="' + esc(x.title) + '"><div class="f24-pc">',
    '<button class="icon-btn f24-close" data-f24c aria-label="ปิด">' + ic('x') + '</button>',
    '<h2>' + esc((x.code ? x.code + ' ' : '') + (x.title || '')) + '</h2><p class="small muted">' + esc(x.agency || '') + (x.type ? ' · ' + esc(x.type) : '') + '</p>',
    '<div class="f24-btns">',
    hv.pdf ? '<button class="btn k" data-f24a="pdf">' + ic('file') + ' เปิดไฟล์ PDF</button><button class="btn" data-f24a="fill">' + ic('edit') + ' กรอกข้อความลงบน PDF แล้วพิมพ์</button>' : '<p class="small muted">ต้นฉบับไม่มีไฟล์ PDF</p>',
    hv.word ? (ext === 'docx' || ext === 'gdoc' ? '<button class="btn" data-f24a="wedit">' + ic('edit') + ' เปิดและแก้ไขไฟล์ Word แล้วพิมพ์</button>' : '') +
      (x.word.drive ? '<a class="btn" href="https://drive.google.com/file/d/' + esc(x.word.drive) + '/view" target="_blank" rel="noopener">' + ic('file') + ' เปิดไฟล์ Word (Google Docs)</a>' : '') +
      (x.word.gdoc ? '<a class="btn" href="https://docs.google.com/document/d/' + esc(x.word.gdoc) + '/edit" target="_blank" rel="noopener">' + ic('file') + ' เปิดใน Google Docs</a>' : '') +
      '<button class="btn" data-f24a="wdl">' + ic('download') + ' ดาวน์โหลดไฟล์ Word</button>' : '<p class="small muted">ต้นฉบับไม่มีไฟล์ Word</p>',
    '</div><p class="tiny muted">ที่มา: <a href="' + esc(x.src) + '" target="_blank" rel="noopener">' + esc(x.srcName || x.src) + '</a> · ไฟล์ตามต้นฉบับของหน่วยงาน</p><div class="f24-st small"></div></div></div>'].join(''));
  document.body.appendChild(w); document.documentElement.classList.add('pv22-on');
  var close = function () { w.remove(); document.documentElement.classList.remove('pv22-on'); };
  var stat = $('.f24-st', w);
  w.onclick = function (e) {
    if (e.target === w || e.target.closest('[data-f24c]')) return close();
    var b = e.target.closest('[data-f24a]'); if (!b) return;
    var a = b.getAttribute('data-f24a');
    stat.innerHTML = '<span class="sp21 sm"></span> กำลังดึงไฟล์จากต้นฉบับ…';
    var req = a === 'pdf' || a === 'fill' ? (x.pdf.coj ? { coj: x.pdf.coj } : x.pdf.drive ? { drive: x.pdf.drive } : { url: x.pdf.url }) : (x.word.drive ? { drive: x.word.drive } : x.word.gdoc ? { gdoc: x.word.gdoc } : { url: x.word.url });
    api('formFile', req, { timeout: 120000 }).then(function (f) {
      if (f.notFound) { stat.textContent = f.msg; return; }
      stat.textContent = '';
      var bytes = Uint8Array.from(atob(f.b64), function (c) { return c.charCodeAt(0); });
      if (a === 'wdl') return f24Save(bytes, f.mime, f.name || (x.title + '.' + (ext === 'gdoc' ? 'docx' : ext)));
      if (a === 'wedit') return f24WordEditor(x, bytes);
      f24PdfEditor(x, bytes, a === 'fill');
    }).catch(function (er) { stat.textContent = (er && er.msg) || 'ดึงไฟล์ไม่สำเร็จ กรุณาลองอีกครั้ง'; });
  };
}
function f24Save(bytes, mime, name) {
  var blob = new Blob([bytes], { type: mime || 'application/octet-stream' }), u = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
  toast('ดาวน์โหลดไฟล์แล้ว', name, 'ok');
}

/* ---------- PDF: เปิดดู / กรอกข้อความตามตำแหน่งบนแบบฟอร์ม แล้วพิมพ์ ---------- */
function f24PdfEditor(x, bytes, fill) {
  var w = h('<div class="f24-ed"><div class="pv22-bar"><div class="pv22-t"><b>' + esc((x.code ? x.code + ' ' : '') + x.title) + '</b><span class="pv22-st small" id="f24EdSt"><span class="sp21 sm"></span> กำลังเปิดไฟล์ PDF…</span></div>' +
    (fill ? '<label class="small">ขนาดตัวอักษร <select id="f24Fs"><option>12</option><option>14</option><option selected>16</option><option>18</option><option>20</option></select> pt</label>' : '<button class="btn" id="f24Fill">' + ic('edit') + ' กรอกข้อความ</button>') +
    '<button class="btn k" id="f24Print" disabled>' + ic('download') + ' พิมพ์ / บันทึกเป็น PDF</button><button class="btn" id="f24EdX">' + ic('x') + ' ปิด</button></div><div class="f24-pages" id="f24Pages"></div></div>');
  document.body.appendChild(w);
  var pagesEl = $('#f24Pages', w), st = $('#f24EdSt', w), pages = [], nFields = 0;
  $('#f24EdX', w).onclick = function () { w.remove(); };
  if (!fill) $('#f24Fill', w).onclick = function () { w.remove(); f24PdfEditor(x, bytes, true); };
  f24Script(F24_PDFJS).then(function (src) {
    var lib = window.pdfjsLib || window['pdfjs-dist/build/pdf']; if (!lib) throw new Error('pdfjs');
    lib.GlobalWorkerOptions.workerSrc = String(src).replace(/pdf\.min\.js$/, 'pdf.worker.min.js');
    return lib.getDocument({ data: bytes.slice(0) }).promise;
  }).then(function (pdf) {
    var seq = Promise.resolve();
    for (var i = 1; i <= pdf.numPages; i++) (function (n) {
      seq = seq.then(function () { return pdf.getPage(n); }).then(function (pg) {
        var vp1 = pg.getViewport({ scale: 1 }), scale = 2.2, vp = pg.getViewport({ scale: scale });
        var cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
        return pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise.then(function () {
          var box = h('<div class="f24-pg" data-n="' + n + '"><img alt="หน้า ' + n + '"></div>'); box.firstChild.src = cv.toDataURL('image/jpeg', 0.92);
          box.style.aspectRatio = vp1.width + ' / ' + vp1.height; pagesEl.appendChild(box);
          pages.push({ box: box, img: box.firstChild.src, w: vp1.width, h: vp1.height });
          if (!fill) return;
          return f25Fields(pg, vp1, cv).then(function (fs) { nFields += fs.length; fs.forEach(function (f) { box.appendChild(f25FieldEl(f, vp1, +$('#f24Fs', w).value)); }); });
        });
      });
    })(i);
    return seq.then(function () { st.innerHTML = ic('check') + ' ' + pdf.numPages + ' หน้า' + (fill ? (nFields ? ' · ช่องกรอก ' + nFields + ' ช่อง พิมพ์ตรงเส้นประหรือในช่องได้ทันที (แตะตำแหน่งอื่นเพื่อเพิ่มข้อความ)' : ' · แตะตำแหน่งบนแบบฟอร์มเพื่อเพิ่มข้อความ') : ''); $('#f24Print', w).disabled = false; });
  }).catch(function () { st.textContent = 'เปิดไฟล์ PDF ไม่สำเร็จ (ไฟล์ต้นฉบับอาจเสียหาย) กรุณาดาวน์โหลดจากต้นฉบับ'; });
  if (fill) pagesEl.addEventListener('click', function (e) {
    var pg = e.target.closest('.f24-pg'); if (!pg || e.target.closest('.tb,.f25f')) return;
    var r = pg.getBoundingClientRect(), fs = +$('#f24Fs', w).value;
    var tb = h('<div class="tb" data-fs="' + fs + '"><span class="tbx" title="ลบข้อความนี้">×</span><div class="tbt" contenteditable="true" spellcheck="false"></div></div>');
    tb.style.left = ((e.clientX - r.left) / r.width * 100).toFixed(3) + '%'; tb.style.top = ((e.clientY - r.top) / r.height * 100).toFixed(3) + '%';
    tb.style.fontSize = (fs * 1.3333 * r.width / 793.7).toFixed(2) + 'px';
    pg.appendChild(tb); tb.querySelector('.tbt').focus();
  });
  pagesEl.addEventListener('click', function (e) { var bx = e.target.closest('.tbx'); if (bx) { e.stopPropagation(); bx.parentNode.remove(); } });
  $('#f24Print', w).onclick = function () {
    var html = '<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="pv22mode" content="raw"><title>' + esc(x.title) + '</title></head><body>' + pages.map(function (p) {
      var hmm = Math.min(296, 210 * p.h / p.w).toFixed(2);
      var tbs = [].slice.call(p.box.querySelectorAll('.tb')).map(function (t) {
        var txt = (t.querySelector('.tbt') || t).innerText.replace(/\u00a0/g, ' ').replace(/\n$/, '');
        return txt.trim() ? '<div class="tb" style="left:' + t.style.left + ';top:' + t.style.top + ';font-size:' + Number(t.getAttribute('data-fs')).toFixed(2) + 'pt">' + esc(txt) + '</div>' : '';
      }).join('') + [].slice.call(p.box.querySelectorAll('.f25f')).map(function (t) {
        var ck = t.classList.contains('ck'), txt = ck ? (t.classList.contains('on') ? '✓' : '') : (t.querySelector('.tbt') || t).innerText.replace(/\u00a0/g, ' ').replace(/\n+$/, '');
        if (!txt.trim()) return '';
        return '<div class="tb f25p' + (ck ? ' ck' : '') + (t.classList.contains('f26d') ? ' f26d' : '') + '" style="left:' + t.style.left + ';top:' + t.style.top + ';width:' + t.style.width + ';height:' + t.style.height + ';font-size:' + Number(t.getAttribute('data-fs')).toFixed(2) + 'pt">' + esc(txt) + '</div>';
      }).join('');
      return '<div class="pv-page raw" style="height:' + hmm + 'mm"><div class="fz"><img src="' + p.img + '" alt="">' + tbs + '</div></div>';
    }).join('') + '</body></html>';
    pv22Open(); printHtml(html);
  };
}

/* ---------- v25: ช่องกรอกของแบบฟอร์ม ----------
 * 1) ไฟล์ PDF ที่มีฟิลด์ฟอร์มจริง (AcroForm) → ใช้ตำแหน่งฟิลด์ตามไฟล์ (ช่องข้อความ / ช่องทำเครื่องหมาย)
 * 2) ไฟล์ที่ไม่มีฟิลด์ → หากล่องสีเทาที่พิมพ์ไว้บนแบบฟอร์ม (สีเทาเรียบ ไม่มีตัวอักษร) แล้ววางช่องกรอกตรงตำแหน่งนั้น */
function f25Fields(pg, vp1, cv) {
  return pg.getAnnotations().then(function (an) {
    var out = (an || []).filter(function (a) { return a.subtype === 'Widget' && (a.fieldType === 'Tx' || (a.fieldType === 'Btn' && (a.checkBox || a.radioButton))) && !a.hidden && a.rect; }).map(function (a) {
      var r = vp1.convertToViewportRectangle(a.rect), x = Math.min(r[0], r[2]), y = Math.min(r[1], r[3]);
      return { x: x / vp1.width, y: y / vp1.height, w: Math.abs(r[2] - r[0]) / vp1.width, h: Math.abs(r[3] - r[1]) / vp1.height, ck: a.fieldType === 'Btn', multi: !!a.multiLine, v: a.fieldType === 'Tx' ? String(a.fieldValue || '') : '', src: 'field' };
    }).filter(function (f) { return f.w > 0.004 && f.h > 0.004; });
    return out.length ? out : f25Grey(cv);
  }).catch(function () { return f25Grey(cv); });
}
function f25Grey(cv) {
  try {
    var W = cv.width, H = cv.height, d = cv.getContext('2d').getImageData(0, 0, W, H).data;
    var minRun = Math.round(W * 0.012), act = [], done = [];
    var isG = function (i) { var r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx - mn <= 12 && mn >= 170 && mx <= 240; };
    for (var y = 0; y < H; y++) {
      var runs = [], x = 0, row = y * W * 4;
      while (x < W) { if (isG(row + x * 4)) { var x0 = x; while (x < W && isG(row + x * 4)) x++; if (x - x0 >= minRun) runs.push([x0, x - 1]); } else x++; }
      var next = [];
      runs.forEach(function (r) {
        var m = null; for (var i = 0; i < act.length; i++) { var a = act[i]; if (!a.used && Math.abs(a.x0 - r[0]) <= 3 && Math.abs(a.x1 - r[1]) <= 3) { m = a; break; } }
        if (m) { m.used = true; m.y1 = y; m.x0 = Math.min(m.x0, r[0]); m.x1 = Math.max(m.x1, r[1]); next.push(m); } else next.push({ x0: r[0], x1: r[1], y0: y, y1: y, used: true });
      });
      act.forEach(function (a) { if (!a.used) { if (y - a.y1 <= 2) next.push(a); else done.push(a); } });
      next.forEach(function (a) { a.used = false; }); act = next;
    }
    done = done.concat(act);
    var minH = Math.round(H * 0.006), maxH = Math.round(H * 0.06);
    return done.filter(function (a) { var h = a.y1 - a.y0 + 1; return h >= minH && h <= maxH && (a.x1 - a.x0) < W * 0.95; }).map(function (a) {
      var w = a.x1 - a.x0 + 1, h = a.y1 - a.y0 + 1;
      return { x: a.x0 / W, y: a.y0 / H, w: w / W, h: h / H, ck: Math.abs(w - h) <= Math.max(4, h * 0.2) && w < W * 0.04, multi: false, v: '', src: 'grey' };
    }).sort(function (a, b) { return a.y - b.y || a.x - b.x; });
  } catch (e) { return []; }
}
function f25FieldEl(f, vp1, fs) {
  var hpt = f.h * vp1.height, size = Math.max(8, Math.min(fs, f.multi ? fs : hpt * 0.82));
  var el = h(f.ck ? '<div class="f25f ck" role="checkbox" aria-checked="false" tabindex="0" title="แตะเพื่อทำเครื่องหมาย ✓"></div>' : '<div class="f25f"><div class="tbt" contenteditable="true" spellcheck="false" role="textbox" aria-label="ช่องกรอกข้อความ"></div></div>');
  el.style.left = (f.x * 100).toFixed(3) + '%'; el.style.top = (f.y * 100).toFixed(3) + '%';
  el.style.width = (f.w * 100).toFixed(3) + '%'; el.style.height = (f.h * 100).toFixed(3) + '%';
  el.setAttribute('data-fs', size.toFixed(2));
  el.style.setProperty('--f25fs', (size / vp1.width * 100).toFixed(4));
  if (!f.ck && f.v) el.firstChild.textContent = f.v;
  if (f.ck) {
    var tog = function () { var on = !el.classList.contains('on'); el.classList.toggle('on', on); el.textContent = on ? '✓' : ''; el.setAttribute('aria-checked', String(on)); };
    el.addEventListener('click', function (e) { e.stopPropagation(); tog(); });
    el.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tog(); } });
  } else {
    el.addEventListener('click', function (e) { e.stopPropagation(); el.firstChild.focus(); });
    el.firstChild.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !f.multi) { e.preventDefault(); var all = [].slice.call(document.querySelectorAll('.f24-ed .f25f:not(.ck) .tbt')), i = all.indexOf(e.target); if (all[i + 1]) all[i + 1].focus(); } });
  }
  return el;
}

/* ---------- Word (.docx / Google Docs): แก้ไข เพิ่ม ลบ จัดรูปแบบ แล้วพิมพ์หรือบันทึก ---------- */
function f24WordEditor(x, bytes) {
  var w = h('<div class="f24-ed"><div class="pv22-bar"><div class="pv22-t"><b>' + esc(x.title) + '</b><span class="pv22-st small" id="f24WSt"><span class="sp21 sm"></span> กำลังเปิดไฟล์ Word…</span></div>' +
    '<div class="f24-tools"><button class="btn sm" data-cmd="bold"><b>B</b></button><button class="btn sm" data-cmd="italic"><i>I</i></button><button class="btn sm" data-cmd="underline"><u>U</u></button>' +
    '<button class="btn sm" data-cmd="justifyLeft">ชิดซ้าย</button><button class="btn sm" data-cmd="justifyCenter">กึ่งกลาง</button><button class="btn sm" data-cmd="justifyFull">เต็มบรรทัด</button></div>' +
    '<button class="btn" id="f24WSave">' + ic('download') + ' บันทึกเป็น Word</button><button class="btn k" id="f24WPrint" disabled>' + ic('download') + ' พิมพ์ / บันทึกเป็น PDF</button><button class="btn" id="f24WX">' + ic('x') + ' ปิด</button></div>' +
    '<div class="f24-word"><article class="f24-doc" contenteditable="true" spellcheck="false"></article></div></div>');
  document.body.appendChild(w);
  var doc = $('.f24-doc', w), st = $('#f24WSt', w);
  $('#f24WX', w).onclick = function () { w.remove(); };
  w.querySelector('.f24-tools').onclick = function (e) { var b = e.target.closest('[data-cmd]'); if (b) { e.preventDefault(); document.execCommand(b.getAttribute('data-cmd'), false, null); doc.focus(); } };
  f24Script(F24_MAMMOTH).then(function () { return window.mammoth.convertToHtml({ arrayBuffer: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) }); }).then(function (r) {
    doc.innerHTML = r.value || '<p></p>'; st.innerHTML = ic('check') + ' แก้ไขข้อความได้โดยตรง แล้วกดพิมพ์หรือบันทึก'; $('#f24WPrint', w).disabled = false;
  }).catch(function () { st.textContent = 'เปิดไฟล์ Word นี้ในเว็บไซต์ไม่ได้ กรุณาดาวน์โหลดหรือเปิดด้วย Google Docs'; });
  $('#f24WPrint', w).onclick = function () {
    var html = '<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="pv22mode" content="plain"><title>' + esc(x.title) + '</title><style>p{text-indent:0;text-align:left}table{border-collapse:collapse;width:100%}td,th{border:.75pt solid #000;padding:2pt 4pt}</style></head><body>' + doc.innerHTML + '</body></html>';
    pv22Open(); printHtml(html);
  };
  $('#f24WSave', w).onclick = function () {
    var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><style>body{font-family:"TH Sarabun New";font-size:16pt}</style></head><body>' + doc.innerHTML + '</body></html>';
    f24Save(new TextEncoder().encode('\ufeff' + html), 'application/msword', (x.title || 'เอกสาร') + '.doc');
  };
}
</script>
