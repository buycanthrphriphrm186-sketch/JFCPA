<script>
/* =========================================================================
 *  v26 — กรอกแบบพิมพ์ตรงเส้นประ (……) ได้ทันที ไม่มีหน้าต่างเด้ง
 *  PDF: หาเส้นประจากข้อความในไฟล์ (ตัวจุด . … _ ตามตำแหน่งจริง) — ถ้าเป็นไฟล์สแกนไม่มีข้อความ หาเส้นประจากภาพ
 *       ช่องกรอกวางบนเส้นประพอดีความยาว พิมพ์แล้วตัวอักษรอยู่บนเส้นประ ย่อขนาดอัตโนมัติเมื่อยาวเกินช่อง
 *  Word (.docx / Google Docs): เส้นประในเอกสารเป็นช่องกรอกในบรรทัด บันทึกเป็นไฟล์ .docx เดิม
 *       (แก้เฉพาะข้อความตรงเส้นประ โครงสร้าง ตาราง ระยะ และรูปแบบของต้นฉบับคงเดิม)
 *  ตัวอักษร: TH Sarabun PSK (ถ้ามีในเครื่อง) → TH Sarabun New (ฝังในเว็บไซต์) · ไม่มีการเติมข้อมูลให้อัตโนมัติ
 * ========================================================================= */
var F26_FONT = '"TH SarabunPSK","TH Sarabun PSK","TH Sarabun New",sans-serif';
var F26_JSZIP = ['https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'];
var F26_DOTS = /[.…·_]{4,}|(?:…\s*){2,}/g;
(function () {
  var st = document.createElement('style');
  st.textContent = '.f24-pg .f25f.f26d{background:rgba(29,95,209,.06);outline:1px dashed rgba(29,95,209,.55);align-items:flex-end;font-family:' + F26_FONT + ';overflow:hidden}' +
    '.f24-pg .f25f.f26d .tbt{white-space:nowrap;line-height:1;padding:0 1px}.f24-pg .f25f.f26d:focus-within{background:rgba(255,246,196,.6)}' +
    '.f24-pg .tb,.f24-pg .f25f,.f24-doc{font-family:' + F26_FONT + ' !important}' +
    '.f26w{display:inline-block;min-width:2em;border-bottom:1.5px dotted #000;background:rgba(29,95,209,.07);outline:none;padding:0 2px;line-height:1.15;vertical-align:baseline;white-space:pre-wrap}.f26w:empty::before{content:attr(data-ph);color:transparent}.f26w:focus{background:rgba(255,246,196,.8)}';
  document.head.appendChild(st);
})();

/* ---------- PDF: เส้นประจากชั้นข้อความ ---------- */
function f26TextDots(pg, vp1) {
  return pg.getTextContent().then(function (tc) {
    var out = [];
    (tc.items || []).forEach(function (it) {
      var s = String(it.str || ''); if (!s || !it.transform) return;
      var m, re = new RegExp(F26_DOTS.source, 'g'); if (!re.test(s)) return; re.lastIndex = 0;
      var t = it.transform, fs = Math.hypot(t[2], t[3]) || it.height || 12, W = it.width || 0;
      var wt = function (ch) { return /[.·_ …]/.test(ch) ? 0.28 : (/[ัิ-ฺ็-๎]/.test(ch) ? 0 : 0.55); };
      var tot = 0, cum = [0]; for (var i = 0; i < s.length; i++) { tot += wt(s[i]); cum.push(tot); }
      if (!tot || !W) return;
      while ((m = re.exec(s))) {
        var a = m.index, b = m.index + m[0].replace(/\s+$/, '').length;
        var x0 = t[4] + W * cum[a] / tot, x1 = t[4] + W * cum[b] / tot;
        var p0 = vp1.convertToViewportPoint(x0, t[5] - fs * 0.12), p1 = vp1.convertToViewportPoint(x1, t[5] + fs * 0.95);
        var L = Math.min(p0[0], p1[0]), R = Math.max(p0[0], p1[0]), T = Math.min(p0[1], p1[1]), B = Math.max(p0[1], p1[1]);
        if (R - L < fs * 0.8) continue;
        out.push({ x: L / vp1.width, y: T / vp1.height, w: (R - L) / vp1.width, h: (B - T) / vp1.height, fs: fs, ck: false, multi: false, v: '', src: 'dots' });
      }
    });
    out.sort(function (p, q) { return Math.abs(p.y - q.y) < 0.004 ? p.x - q.x : p.y - q.y; });
    var merged = [];
    out.forEach(function (f) {   // เส้นประที่ต่อกันในบรรทัดเดียวกัน (ไฟล์แยกเป็นหลายชิ้น) รวมเป็นช่องเดียว
      var l = merged[merged.length - 1];
      if (l && Math.abs(l.y - f.y) < 0.004 && f.x - (l.x + l.w) < 0.012) { l.w = f.x + f.w - l.x; l.h = Math.max(l.h, f.h); } else merged.push(f);
    });
    merged.hasText = (tc.items || []).some(function (it) { return /\S/.test(it.str || ''); });
    return merged;
  }).catch(function () { return []; });
}
/* ---------- PDF สแกน (ไม่มีชั้นข้อความ): หาแถวจุดเรียงสม่ำเสมอจากภาพ ---------- */
function f26ImgDots(cv) {
  try {
    var W = cv.width, H = cv.height, d = cv.getContext('2d').getImageData(0, 0, W, H).data, rows = [];
    var dark = function (i) { return d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 < 150; };
    var maxSeg = Math.max(3, Math.round(W * 0.004)), maxGap = Math.round(W * 0.014), minDots = 8, vh = Math.max(4, Math.round(H * 0.0045));
    /* จุดของเส้นประ: ก้อนเล็ก ด้านบน-ล่างเป็นพื้นขาว เว้นระยะเท่า ๆ กัน (เส้นของตัวอักษรไทยสูงกว่าและระยะไม่สม่ำเสมอ) */
    var ok = function (r) { if (!r || r.n < minDots) return false; var g = r.gaps, m = g.reduce(function (a, b) { return a + b; }, 0) / g.length, v = g.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / g.length; return Math.sqrt(v) <= Math.max(1.5, m * 0.35); };
    for (var y = 0; y < H; y++) {
      var row = y * W * 4, segs = [], x = 0;
      while (x < W) { if (dark(row + x * 4)) { var s0 = x; while (x < W && dark(row + x * 4)) x++; segs.push([s0, x - 1]); } else x++; }
      var run = null;
      for (var k = 0; k < segs.length; k++) {
        var sg = segs[k], len = sg[1] - sg[0] + 1;
        var mid = (sg[0] + sg[1]) >> 1, iso = len <= maxSeg && y >= vh && y < H - vh && !dark(((y - vh) * W + mid) * 4) && !dark(((y + vh) * W + mid) * 4);
        if (iso && (!run || sg[0] - run.last <= maxGap)) { if (!run) run = { x0: sg[0], n: 0, gaps: [] }; else run.gaps.push(sg[0] - run.last); run.n++; run.last = sg[1]; run.x1 = sg[1]; }
        else { if (ok(run)) rows.push({ y: y, x0: run.x0, x1: run.x1 }); run = iso ? { x0: sg[0], n: 1, last: sg[1], x1: sg[1], gaps: [] } : null; }
      }
      if (ok(run)) rows.push({ y: y, x0: run.x0, x1: run.x1 });
    }
    var groups = [];
    rows.forEach(function (r) {
      var g = null; for (var i = groups.length - 1; i >= 0 && r.y - groups[i].y1 <= 2; i--) if (r.x0 < groups[i].x1 && r.x1 > groups[i].x0) { g = groups[i]; break; }
      if (g) { g.y1 = r.y; g.x0 = Math.min(g.x0, r.x0); g.x1 = Math.max(g.x1, r.x1); } else groups.push({ y0: r.y, y1: r.y, x0: r.x0, x1: r.x1 });
    });
    var lh = H * 0.021;
    return groups.filter(function (g) { return g.y1 - g.y0 <= Math.max(6, H * 0.004) && g.x1 - g.x0 > W * 0.03; }).map(function (g) {
      return { x: g.x0 / W, y: Math.max(0, g.y1 + 1 - lh) / H, w: (g.x1 - g.x0 + 1) / W, h: lh / H, fs: 0, ck: false, multi: false, v: '', src: 'imgdots' };
    });
  } catch (e) { return []; }
}
/* ลำดับ: ฟิลด์ฟอร์มจริงในไฟล์ → เส้นประ (ข้อความ / ภาพ) + กล่องสีเทา */
f25Fields = (function (base) {
  return function (pg, vp1, cv) {
    return pg.getAnnotations().then(function (an) {
      var real = (an || []).some(function (a) { return a.subtype === 'Widget' && (a.fieldType === 'Tx' || a.fieldType === 'Btn') && !a.hidden; });
      if (real) return base(pg, vp1, cv);
      return f26TextDots(pg, vp1).then(function (dots) {
        var scan = !dots.hasText;
        if (!dots.length) dots = f26ImgDots(cv);
        var grey = (scan ? [] : f25Grey(cv)).filter(function (g) { return !dots.some(function (f) { return g.x < f.x + f.w && g.x + g.w > f.x && g.y < f.y + f.h && g.y + g.h > f.y; }); });
        return dots.concat(grey).sort(function (p, q) { return Math.abs(p.y - q.y) < 0.004 ? p.x - q.x : p.y - q.y; });
      });
    }).catch(function () { return base(pg, vp1, cv); });
  };
})(f25Fields);
f25FieldEl = (function (base) {
  return function (f, vp1, fs) {
    if (f.src !== 'dots' && f.src !== 'imgdots') return base(f, vp1, fs);
    var hpt = f.h * vp1.height, size = Math.max(9, Math.min(fs, (f.fs || hpt / 1.1) * 1.05));
    var el = base({ x: f.x, y: f.y, w: f.w, h: f.h, ck: false, multi: false, v: '' }, vp1, size);
    el.classList.add('f26d'); el.setAttribute('data-fs0', el.getAttribute('data-fs'));
    var t = el.firstChild;
    t.addEventListener('input', function () {   // ข้อความยาวเกินเส้นประ → ย่อขนาดลง (ไม่ต่ำกว่า 60%) ให้อยู่ในช่องพอดี
      var s0 = +el.getAttribute('data-fs0'), s = s0; el.setAttribute('data-fs', s.toFixed(2)); el.style.setProperty('--f25fs', (s / vp1.width * 100).toFixed(4));
      for (var i = 0; i < 8 && t.scrollWidth > el.clientWidth + 1 && s > s0 * 0.6; i++) { s = Math.max(s0 * 0.6, s * 0.92); el.setAttribute('data-fs', s.toFixed(2)); el.style.setProperty('--f25fs', (s / vp1.width * 100).toFixed(4)); }
    });
    return el;
  };
})(f25FieldEl);

/* ---------- Word (.docx): เส้นประเป็นช่องกรอก บันทึกกลับเป็น .docx ตามต้นฉบับ ---------- */
function f26Esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function f26Unesc(s) { return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&'); }
/** แทนเส้นประใน <w:t> ด้วยรหัสอ้างอิง ⟦n⟧ (เก็บความยาวจุดเดิมไว้) */
function f26Tokenize(xml) {
  var fields = [];
  var out = xml.replace(/(<w:t(?:\s[^>]*)?>)([^<]*)(<\/w:t>)/g, function (all, a, txt, c) {
    var raw = f26Unesc(txt); if (!new RegExp(F26_DOTS.source).test(raw)) return all;
    var re = new RegExp(F26_DOTS.source, 'g');
    raw = raw.replace(re, function (dots) { fields.push(dots); return '⟦' + (fields.length - 1) + '⟧'; });
    return a.replace(/^<w:t(?![^>]*xml:space)/, '<w:t xml:space="preserve"') + f26Esc(raw) + c;
  });
  /* กล่องข้อความใน .docx เก็บสองชุด (mc:Choice / mc:Fallback) — เชื่อมช่องคู่กันให้ค่าที่กรอกไปทั้งสองชุด */
  var alias = {}, ids = function (x) { return (x.match(/⟦\d+⟧/g) || []).map(function (t) { return +t.slice(1, -1); }); };
  out.replace(/<mc:AlternateContent[\s\S]*?<\/mc:AlternateContent>/g, function (blk) {
    var ch = /<mc:Choice[\s\S]*?<\/mc:Choice>/.exec(blk), fb = /<mc:Fallback[\s\S]*?<\/mc:Fallback>/.exec(blk);
    var a1 = ids(ch ? ch[0] : ''), b1 = ids(fb ? fb[0] : '');
    if (a1.length && a1.length === b1.length) a1.forEach(function (i, k) { alias[i] = b1[k]; alias[b1[k]] = i; });
    return blk;
  });
  return { xml: out, fields: fields, alias: alias };
}
/** ใส่ข้อความที่กรอกลงตำแหน่งเส้นประ (เว้นจุดหน้า-หลังให้ความยาวบรรทัดใกล้เคียงเดิม) ช่องที่ไม่กรอกคงจุดเดิม */
function f26Fill(xml, fields, vals, alias) {
  alias = alias || {};
  return xml.replace(/⟦(\d+)⟧/g, function (all, i) {
    var dots = fields[+i] || '', v = String(vals[+i] || (alias[+i] !== undefined ? vals[alias[+i]] : '') || '').replace(/\s+/g, ' ').trim();
    if (!v) return f26Esc(dots);
    var ch = dots.charAt(0) === '…' ? '…' : dots.charAt(0), n = dots.replace(/\s/g, '').length;
    var left = Math.max(n - Math.ceil(v.length * (ch === '…' ? 1.4 : 3.6)) - 2, 2), pre = Math.min(3, Math.max(1, Math.floor(left / 2)));
    return f26Esc(new Array(pre + 1).join(ch) + ' ' + v + ' ' + new Array(Math.max(1, left - pre) + 1).join(ch));
  });
}
f24WordEditor = function (x, bytes) {
  var w = h('<div class="f24-ed"><div class="pv22-bar"><div class="pv22-t"><b>' + esc(x.title) + '</b><span class="pv22-st small" id="f24WSt"><span class="sp21 sm"></span> กำลังเปิดไฟล์ Word…</span></div>' +
    '<button class="btn" id="f24WSave" disabled>' + ic('download') + ' บันทึกเป็น Word (.docx)</button><button class="btn k" id="f24WPrint" disabled>' + ic('download') + ' พิมพ์ / บันทึกเป็น PDF</button><button class="btn" id="f24WX">' + ic('x') + ' ปิด</button></div>' +
    '<div class="f24-word"><article class="f24-doc"></article></div></div>');
  document.body.appendChild(w);
  var doc = $('.f24-doc', w), st = $('#f24WSt', w), zip = null, tok = null;
  $('#f24WX', w).onclick = function () { w.remove(); };
  Promise.all([f24Script(F24_MAMMOTH), f24Script(F26_JSZIP)]).then(function () {
    return window.JSZip.loadAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  }).then(function (z) {
    zip = z; return z.file('word/document.xml').async('string');
  }).then(function (xml) {
    tok = f26Tokenize(xml); zip.file('word/document.xml', tok.xml);
    return zip.generateAsync({ type: 'arraybuffer' });
  }).then(function (ab) { return window.mammoth.convertToHtml({ arrayBuffer: ab }); }).then(function (r) {
    var html = String(r.value || '<p></p>').replace(/⟦(\d+)⟧/g, function (a, i) {
      var n = (tok.fields[+i] || '').length;
      return '<span class="f26w" contenteditable="true" spellcheck="false" role="textbox" aria-label="ช่องกรอก" data-i="' + i + '" style="min-width:' + Math.max(2, Math.min(30, n * 0.32)).toFixed(1) + 'em"></span>';
    });
    doc.innerHTML = html;
    var n = $$('.f26w', doc).length;
    st.innerHTML = ic('check') + (n ? ' ช่องกรอก ' + n + ' ช่อง · พิมพ์ตรงเส้นประได้ทันที (Enter ไปช่องถัดไป)' : ' ไฟล์นี้ไม่มีเส้นประสำหรับกรอก');
    $('#f24WPrint', w).disabled = false; $('#f24WSave', w).disabled = false;
    doc.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || !e.target.classList.contains('f26w')) return;
      e.preventDefault(); var all = $$('.f26w', doc), i = all.indexOf(e.target); if (all[i + 1]) all[i + 1].focus();
    });
    doc.addEventListener('paste', function (e) { if (!e.target.classList || !e.target.classList.contains('f26w')) return; e.preventDefault(); var t = (e.clipboardData || window.clipboardData).getData('text').replace(/\s+/g, ' '); document.execCommand('insertText', false, t); });
  }).catch(function () { st.textContent = 'เปิดไฟล์ Word นี้ในเว็บไซต์ไม่ได้ กรุณาดาวน์โหลดหรือเปิดด้วย Google Docs'; });
  var vals = function () { var o = {}; $$('.f26w', doc).forEach(function (s) { o[s.getAttribute('data-i')] = s.innerText; }); return o; };
  $('#f24WPrint', w).onclick = function () {
    var c = doc.cloneNode(true);
    $$('.f26w', c).forEach(function (s) { var v = s.innerText.trim(), dots = tok.fields[+s.getAttribute('data-i')] || ''; var sp = document.createElement('span'); sp.className = v ? 'f26pv' : ''; sp.textContent = v || dots; s.replaceWith(sp); });
    var html = '<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="pv22mode" content="plain"><title>' + esc(x.title) + '</title><style>body,p,td,th{font-family:' + F26_FONT + '}p{text-indent:0;text-align:left}table{border-collapse:collapse;width:100%}td,th{border:.75pt solid #000;padding:2pt 4pt}.f26pv{border-bottom:1pt dotted #000;padding:0 3pt}</style></head><body>' + c.innerHTML + '</body></html>';
    pv22Open(); printHtml(html);
  };
  $('#f24WSave', w).onclick = function () {
    zip.file('word/document.xml', f26Fill(tok.xml, tok.fields, vals(), tok.alias));
    zip.generateAsync({ type: 'uint8array', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }).then(function (u8) {
      zip.file('word/document.xml', tok.xml);
      f24Save(u8, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', (x.title || 'เอกสาร') + '.docx');
    });
  };
};
/* ไม่ให้ระบบแปลหน้าเว็บอัตโนมัติไปแปลข้อความในแบบพิมพ์และข้อความที่ผู้ใช้กรอก */
if (typeof UI13_SKIP === 'string') UI13_SKIP += ',.f24-doc,.f24-pages,.f25f,.f26w,.f26pv';
</script>
