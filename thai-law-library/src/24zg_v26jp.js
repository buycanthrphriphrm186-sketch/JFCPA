<script>
/* ==========================================================================
   v26 — คำพิพากษาศาลฎีกาญี่ปุ่น: ต้นฉบับภาษาญี่ปุ่น (最高裁判所) เป็นค่าเริ่มต้น
   - รายการล่าสุดของศาล + โหลดรายการเก่ากว่า · ค้นหาจากเลขคดี/ชื่อคดี/ประเด็น (ภาษาญี่ปุ่น)
   - อ่านข้อความต้นฉบับภาษาญี่ปุ่นจากไฟล์คำพิพากษาฉบับเต็มของศาล (ไม่แก้ไขข้อความ)
   - ปุ่ม “แปลเป็นภาษาไทย” แปลเมื่อผู้ใช้กดเท่านั้น และแสดงคำแปลแยกจากต้นฉบับ
   - ยังเลือกดู “ฉบับแปลภาษาอังกฤษของศาล” (ระบบเดิม) ได้
   ========================================================================== */
var JP26C = { items: [], next: null, loading: false, cache: {}, tr: {}, text: {} };
function jp26Date(x) { if (!x || !x.date) return x && x.dateJa || '–'; var p = x.date.split('-'); return (+p[2]) + ' ' + TH_MONTHS[+p[1] - 1] + ' พ.ศ. ' + (+p[0] + 543) + (x.dateJa ? ' (' + x.dateJa + ')' : ''); }
function jp26Src(st) {
  var b = function (k, t) { return '<button data-jp26s="' + k + '" class="' + (st.src === k ? 'on' : '') + '">' + t + '</button>'; };
  return '<div class="seg jp26-src" role="tablist" aria-label="ฉบับที่แสดง">' + b('ja', '原文 ต้นฉบับภาษาญี่ปุ่น') + b('en', 'ฉบับแปลภาษาอังกฤษของศาล') + '</div>';
}
(function () {
  var baseView = jpView, baseReader = jpReader;
  jpView = function (el) {
    var st = S.ui.jp = S.ui.jp || { page: 0, open: null };
    st.src = st.src || 'ja';
    if (st.src === 'en') {
      baseView(el);
      var h = el.querySelector('.view-head'); if (h) h.insertAdjacentHTML('afterend', jp26Src(st));
      jp26SrcBind(el, st);
      return;
    }
    if (st.open26) return jp26Reader(el, st);
    jp26List(el, st);
  };
  jpReader = function (el, st) { return baseReader(el, st); };
})();
function jp26SrcBind(el, st) {
  el.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-jp26s]'); if (!b) return;
    e.stopPropagation(); st.src = b.getAttribute('data-jp26s'); st.open = null; st.open26 = null; store.set('ui', S.ui); refreshCurrent(); window.scrollTo({ top: 0, behavior: 'instant' });
  }, true);
}
function jp26Row(x) {
  return '<button class="law-item fr-item jp26-item" data-jp26="' + x.id + '"><span class="li-ic">' + ic('gavel') + '</span><span class="grow">' +
    '<span class="li-t" lang="ja">' + esc(x.caseName || x.caseNo) + '</span><br>' +
    '<span class="li-s" lang="ja">' + esc(x.caseNo + ' · ' + (x.court || '最高裁判所') + (x.kind ? ' · ' + x.kind : '') + (x.result ? ' · ' + x.result : '')) + '</span><br>' +
    '<span class="li-s">' + esc(jp26Date(x)) + '</span>' +
    (x.issues ? '<span class="li-s jp26-iss" lang="ja">' + esc(x.issues.split('\n')[0].slice(0, 140)) + '</span>' : '') +
    '</span>' + ic('chevR') + '</button>';
}
function jp26List(el, st) {
  el.innerHTML = '<div class="view-head"><div><h1>คำพิพากษาศาลฎีกาประเทศญี่ปุ่น</h1><p class="sub" lang="ja">最高裁判所 判例 · ข้อความต้นฉบับภาษาญี่ปุ่นจากเว็บไซต์ศาล (courts.go.jp)</p></div></div>' +
    frSwitch('jp') + jp26Src(st) +
    '<div class="panel corner jp26-q"><div class="input"><input id="jp26Q" type="search" placeholder="ค้นหา เลขคดี ชื่อคดี หรือคำภาษาญี่ปุ่น เช่น 詐欺 / 令和8(し)797" value="' + esc(st.q26 || '') + '" autocomplete="off"></div>' +
    '<p class="tiny muted" id="jp26Info"></p></div>' +
    '<div id="jp26List" class="col"></div><div class="row jp26-more" id="jp26More"></div>';
  jp26SrcBind(el, st);
  var list = $('#jp26List', el), more = $('#jp26More', el), info = $('#jp26Info', el), q = $('#jp26Q', el);
  var norm = function (s) { return String(s || '').normalize('NFKC').toLowerCase().replace(/\s+/g, ''); };
  var draw = function () {
    var k = norm(q.value), rows = JP26C.items.filter(function (x) { return !k || norm([x.caseNo, x.caseName, x.court, x.kind, x.result, x.issues, x.dateJa, jp26Date(x)].join(' ')).indexOf(k) > -1; });
    list.innerHTML = rows.length ? rows.map(jp26Row).join('') : (JP26C.loading ? '' : '<div class="panel flat"><p class="small muted">' + (k ? 'ไม่พบคำพิพากษาที่ตรงกับคำค้นในรายการที่โหลดแล้ว · กด “โหลดคำพิพากษาเก่ากว่า” เพื่อค้นหาเพิ่ม' : 'ยังไม่มีรายการ') + '</p></div>');
    info.textContent = 'แสดง ' + rows.length.toLocaleString('th-TH') + ' จาก ' + JP26C.items.length.toLocaleString('th-TH') + ' คำพิพากษาที่โหลดแล้ว · เรียงจากล่าสุด · ข้อความต้นฉบับตามเว็บไซต์ศาลญี่ปุ่น';
    more.innerHTML = JP26C.loading ? '<div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังโหลดรายการคำพิพากษาจากเว็บไซต์ศาล…</div></div>' :
      (JP26C.err ? '<p class="small">' + esc(JP26C.err) + '</p><button class="btn" id="jp26Retry">ลองอีกครั้ง</button>' : (JP26C.next !== 0 ? '<button class="btn" id="jp26Next">' + ic('chevD') + ' โหลดคำพิพากษาเก่ากว่า</button>' : ''));
  };
  var load = function () {
    if (JP26C.loading) return; JP26C.loading = true; JP26C.err = ''; draw();
    api('jp26List', JP26C.next ? { before: JP26C.next } : {}, { timeout: 180000 }).then(function (r) {
      var seen = {}; JP26C.items.forEach(function (x) { seen[x.id] = 1; });
      (r.items || []).forEach(function (x) { if (!seen[x.id]) JP26C.items.push(x); });
      JP26C.items.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)) || b.id - a.id; });
      JP26C.next = r.next || 0;
    }).catch(function (e) { JP26C.err = (e && e.msg) || 'โหลดรายการไม่สำเร็จ'; })
      .then(function () { JP26C.loading = false; if (list.isConnected) draw(); });
  };
  q.addEventListener('input', debounce(function () { st.q26 = q.value; store.set('ui', S.ui); draw(); }, 200));
  el.onclick = function (e) {
    var t = e.target.closest('[data-jp26],#jp26Next,#jp26Retry'); if (!t) return;
    if (t.hasAttribute('data-jp26')) { st.open26 = +t.getAttribute('data-jp26'); store.set('ui', S.ui); refreshCurrent(); window.scrollTo({ top: 0, behavior: 'instant' }); return; }
    load();
  };
  draw();
  if (JP26C.next === null) load();
}
/* ข้อความจากไฟล์ PDF ของศาล: เรียงบรรทัดตามตำแหน่งจริงบนหน้า แล้วรวมเป็นย่อหน้า (ย่อหน้าใหม่ขึ้นต้นด้วยช่องว่างเต็มตัว หัวข้อ หรือเลขข้อ) */
function jp26PdfText(b64) {
  return f24Script(F24_PDFJS).then(function (src) {
    var lib = window.pdfjsLib || window['pdfjs-dist/build/pdf'];
    try { lib.GlobalWorkerOptions.workerSrc = src.replace('pdf.min.js', 'pdf.worker.min.js'); } catch (e) {}
    var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return lib.getDocument({ data: u, cMapUrl: src.replace(/(build\/)?pdf\.min\.js$/, '') + 'cmaps/', cMapPacked: true }).promise.then(function (doc) {
      var pages = []; for (var p = 1; p <= doc.numPages; p++) pages.push(p);
      return Promise.all(pages.map(function (n) { return doc.getPage(n).then(function (pg) { return pg.getTextContent(); }); }));
    });
  }).then(function (contents) {
    var lines = [];
    contents.forEach(function (tc) {
      var rows = [];
      tc.items.forEach(function (it) {
        if (!it.str) return;
        var y = Math.round(it.transform[5]), x = it.transform[4], r = rows.filter(function (q) { return Math.abs(q.y - y) <= 2; })[0];
        if (!r) { r = { y: y, parts: [] }; rows.push(r); }
        r.parts.push({ x: x, s: it.str });
      });
      rows.sort(function (a, b) { return b.y - a.y; });
      rows.forEach(function (r) { r.parts.sort(function (a, b) { return a.x - b.x; }); r.s = r.parts.map(function (q) { return q.s; }).join('').replace(/\s+$/, ''); r.x0 = r.parts[0].x; });
      rows = rows.filter(function (r) { return r.s.trim() && !/^\s*[-－−]\s*[0-9０-９]+\s*[-－−]\s*$/.test(r.s); });   // ตัดเลขหน้า “- 1 -”
      var left = rows.reduce(function (m, r) { return Math.min(m, r.x0); }, Infinity);
      rows.forEach(function (r) { lines.push({ s: r.s, ind: r.x0 - left > 4 && r.x0 - left < 30 }); });
    });
    var paras = [];
    lines.forEach(function (o) {
      var ln = o.s, prev = paras[paras.length - 1];
      var head = !paras.length || o.ind || /^[\s　]/.test(ln) || String(prev).replace(/\s/g, '').length <= 6 || /^(主\s*文|理\s*由|第[0-9０-９一二三四五六七八九十]+|[0-9０-９]+[\s　．.]|[（(][0-9０-９一二三四五六七八九十ア-ン]+[）)]|[ア-ン][\s　]|裁判長裁判官|裁判官)/.test(ln) || (paras.length <= 3 && /^(令和|平成|昭和)[0-9０-９元]+年/.test(ln)) || /[。」]$/.test(prev);
      if (head) paras.push(ln.trim()); else paras[paras.length - 1] = prev + ln.trim();
    });
    return paras.join('\n');
  });
}
function jp26Reader(el, st) {
  var id = st.open26;
  el.innerHTML = '<div class="view-head"><div><button class="btn sm ghost" id="jp26Back">' + ic('arrowL') + ' ย้อนกลับ</button><h1>คำพิพากษาศาลฎีกาประเทศญี่ปุ่น</h1></div></div>' +
    '<article class="panel fr23-doc jp26-doc" id="jp26Doc"><div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังโหลดคำพิพากษาต้นฉบับจากเว็บไซต์ศาล…</div></div></article>';
  $('#jp26Back', el).onclick = function () { st.open26 = null; store.set('ui', S.ui); refreshCurrent(); };
  var box = $('#jp26Doc', el);
  (JP26C.cache[id] ? Promise.resolve(JP26C.cache[id]) : api('jp26Get', { id: id }, { timeout: 120000 }).then(function (r) { JP26C.cache[id] = r; return r; })).then(function (r) {
    var kv = function (k, v) { return v ? '<tr><th>' + k + '</th><td lang="ja">' + esc(v) + '</td></tr>' : ''; };
    var blk = function (h, t) { return t ? '<h3>' + h + '</h3><div class="fr-text jp26-orig" lang="ja">' + jpParas(t).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + '</div>' : ''; };
    box.innerHTML = '<div class="ex19-h"><span class="st-badge">' + ic('gavel') + ' ' + esc(r.court || '最高裁判所') + '</span><h2 lang="ja">' + esc(r.caseName || r.caseNo) + '</h2></div>' +
      '<table class="kv fr23-kv">' + kv('เลขคดี (事件番号)', r.caseNo) + kv('ชื่อคดี (事件名)', r.caseName) + kv('วันที่มีคำพิพากษา (裁判年月日)', jp26Date(r)) + kv('องค์คณะ (法廷名)', r.court) +
      kv('ประเภท (裁判種別)', r.kind) + kv('ผล (結果)', r.result) + kv('รายงาน (判例集等巻・号・頁)', r.reporter) + kv('ศาลชั้นก่อน (原審裁判所名)', r.prior) + kv('เลขคดีศาลชั้นก่อน (原審事件番号)', r.priorNo) + kv('วันที่ศาลชั้นก่อน (原審裁判年月日)', r.priorDate) + '</table>' +
      '<section class="jp26-sec"><div class="jp26-lbl">' + ic('book') + ' ต้นฉบับภาษาญี่ปุ่น (原文)</div>' +
      blk('ประเด็นที่วินิจฉัย (判示事項)', r.issues) + blk('สาระสำคัญของคำพิพากษา (裁判要旨)', r.gist) + blk('บทบัญญัติที่อ้างอิง (参照法条)', r.refs) +
      '<h3>คำพิพากษาฉบับเต็ม (全文)</h3><div id="jp26Full" class="fr-text jp26-orig" lang="ja"><div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังอ่านข้อความจากไฟล์คำพิพากษาฉบับเต็มของศาล…</div></div></div></section>' +
      '<section class="jp26-sec jp26-tr"><div class="jp26-lbl">' + ic('globe') + ' คำแปลภาษาไทย</div><div id="jp26Tr"><button class="btn k" id="jp26TrBtn">' + ic('globe') + ' แปลเป็นภาษาไทย</button>' +
      '<p class="tiny muted">ระบบจะแปลเมื่อกดปุ่มเท่านั้น · คำแปลจัดทำโดยระบบแปลภาษาอัตโนมัติ ใช้ประกอบการศึกษา ไม่ใช่คำแปลทางการ · ต้นฉบับภาษาญี่ปุ่นด้านบนคือข้อความที่ถูกต้องตามศาล</p></div></section>' +
      '<p class="tiny muted">ที่มา: <a href="' + esc(r.source) + '" target="_blank" rel="noopener">' + esc(r.source) + '</a> · ไฟล์ฉบับเต็ม: <a href="' + esc(r.pdf) + '" target="_blank" rel="noopener">PDF ของศาล</a></p>';
    var full = $('#jp26Full', box);
    var got = JP26C.text[id] ? Promise.resolve(JP26C.text[id]) : (r.pdfB64 ? jp26PdfText(r.pdfB64).then(function (t) { JP26C.text[id] = t; return t; }) : Promise.reject(new Error(r.pdfErr || 'nopdf')));
    got.then(function (t) {
      full.innerHTML = t ? jpParas(t).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') : '<p class="small muted">ไฟล์ของศาลไม่มีข้อความที่อ่านได้ · เปิดไฟล์ต้นฉบับจากลิงก์ด้านล่าง</p>';
    }).catch(function (e) { full.innerHTML = '<p class="small muted">' + esc((r.pdfErr) || 'ยังอ่านไฟล์ฉบับเต็มไม่ได้ในขณะนี้') + ' · <a href="' + esc(r.pdf) + '" target="_blank" rel="noopener">เปิดไฟล์ต้นฉบับของศาล</a></p>'; });
    var trBox = $('#jp26Tr', box);
    var showTr = function (o) {
      trBox.innerHTML = '<div class="fr-text jp26-th" lang="th">' + jpParas(o.th).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + '</div>' +
        '<p class="tiny muted">แปลจากต้นฉบับภาษาญี่ปุ่นด้วย ' + (o.engine === 'gemini' ? 'Gemini API' : 'Google Translate') + ' · คำแปลอัตโนมัติ ไม่ใช่คำแปลทางการ</p>';
    };
    if (JP26C.tr[id]) showTr(JP26C.tr[id]);
    box.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('#jp26TrBtn')) return;
      var parts = [r.caseName && '事件名：' + r.caseName, r.issues && '【判示事項】\n' + r.issues, r.gist && '【裁判要旨】\n' + r.gist];
      trBox.innerHTML = '<div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังแปลเป็นภาษาไทย…</div></div>';
      got.catch(function () { return ''; }).then(function (t) {
        var all = parts.concat(t ? ['【全文】\n' + t] : []).filter(Boolean).join('\n\n'), segs = [], cur = '';
        all.split('\n').forEach(function (ln) { if ((cur + '\n' + ln).length > 12000 && cur) { segs.push(cur); cur = ln; } else cur = cur ? cur + '\n' + ln : ln; });
        if (cur) segs.push(cur);
        var out = [], eng = '';
        return segs.reduce(function (acc, s, i) { return acc.then(function () { trBox.querySelector('.grow') && (trBox.querySelector('.grow').textContent = 'กำลังแปลเป็นภาษาไทย… (' + (i + 1) + '/' + segs.length + ')'); return api('jp26Tr', { text: s }, { timeout: 240000, noRetry: true }).then(function (o) { out.push(o.th); eng = o.engine; }); }); }, Promise.resolve())
          .then(function () { JP26C.tr[id] = { th: out.join('\n'), engine: eng }; showTr(JP26C.tr[id]); });
      }).catch(function (e2) { trBox.innerHTML = '<p class="small">' + esc((e2 && e2.msg) || 'แปลไม่สำเร็จ') + '</p><button class="btn k" id="jp26TrBtn">' + ic('globe') + ' ลองแปลอีกครั้ง</button>'; });
    });
  }).catch(function (e) { box.innerHTML = '<p>' + esc((e && e.msg) || 'โหลดคำพิพากษาไม่สำเร็จ') + '</p><button class="btn" id="jp26Re">ลองอีกครั้ง</button>'; var b = $('#jp26Re', box); if (b) b.onclick = function () { refreshCurrent(); }; });
}
/* คำแปลไทยของคำพิพากษาญี่ปุ่นเป็นเนื้อหา ไม่ใช่ข้อความหน้าเว็บ: ไม่ให้แปลซ้ำ */
if (typeof UI13_SKIP === 'string') UI13_SKIP += ',.jp26-th,.jp26-orig';
</script>
