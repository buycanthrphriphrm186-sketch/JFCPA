<script>
/* ==========================================================================
   v39 — พิมพ์ Mind Map เป็นแผนผังจริง (SVG เวกเตอร์ คมชัดทุกขนาด)
   โครงสร้างตามหลัก Mind Mapping:
     หัวข้อหลัก (Central Topic) = มาตรา + ชื่อมาตรา + ชื่อกฎหมาย
     กิ่งหลัก (Main Branches)  = วรรค / บทนิยาม ตามลำดับในตัวบท
     กิ่งรอง (Sub-Branches)    = อนุมาตรา (๑) (๒) … ที่สังกัดวรรค/บทนิยามนั้น
     รายละเอียดประกอบ          = อนุมาตราย่อย (ก) (ข) … ที่สังกัดอนุมาตรานั้น
     เส้นเชื่อมโยง + หัวลูกศร  = ความสัมพันธ์ระหว่างบทบัญญัติกับกิ่ง
   ข้อความทุกกล่องมาจากตัวบทในฐานข้อมูลครบทุกตัวอักษร (ไม่สรุป ไม่สร้างอนุมาตราเอง)
   กระดาษ A4 แนวนอน · ถ้าเกินหนึ่งหน้า แบ่งกิ่งไปหน้าถัดไปพร้อมกล่องหัวข้อหลัก/กิ่งแม่ “(ต่อ)” ความสัมพันธ์จึงไม่ขาด
   ========================================================================== */
var MM39 = { PT: 0.3528, W: 267, H: 168, G: 9, VG: 3.2, PAD: 2.2, font: false, ctx: null };

function mm39Fonts() {
  if (MM39.font) return Promise.resolve();
  return pdfFonts14().then(function (F) {
    if (!F.n || !window.FontFace) return;
    var a = new FontFace('MM39 Sarabun', 'url(' + F.n + ')'), b = new FontFace('MM39 Sarabun', 'url(' + F.b + ')', { weight: 'bold' });
    return Promise.all([a.load(), b.load()]).then(function (x) { document.fonts.add(x[0]); document.fonts.add(x[1]); });
  }).then(function () { MM39.font = true; }, function () { MM39.font = true; });
}
function mm39Measure(t, pt, bold) {
  if (!MM39.ctx) MM39.ctx = document.createElement('canvas').getContext('2d');
  var px = pt * 96 / 72;
  MM39.ctx.font = (bold ? 'bold ' : '') + px + 'px "MM39 Sarabun","TH Sarabun New",sans-serif';
  return MM39.ctx.measureText(t).width * 25.4 / 96;   // → mm
}
/* ตัดบรรทัดภาษาไทยตามขอบเขตคำ (Intl.Segmenter) ให้พอดีความกว้างกล่อง · คำยาวเกินกล่องตัดตามตัวอักษร */
function mm39Wrap(text, wmm, pt, bold) {
  var seg = null; try { seg = new Intl.Segmenter('th', { granularity: 'word' }); } catch (e) {}
  var words = seg ? Array.from(seg.segment(String(text))).map(function (x) { return x.segment; }) : String(text).split(/(\s+)/);
  var lines = [], cur = '';
  words.forEach(function (w) {
    var tryS = cur + w;
    if (mm39Measure(tryS, pt, bold) <= wmm || !cur.trim()) {
      if (mm39Measure(tryS, pt, bold) > wmm && !cur.trim()) {   // คำเดียวยาวเกินกล่อง
        var buf = '';
        Array.from(w).forEach(function (ch) { if (mm39Measure(buf + ch, pt, bold) > wmm && buf) { lines.push(buf); buf = ch; } else buf += ch; });
        cur = buf; return;
      }
      cur = tryS; return;
    }
    lines.push(cur.replace(/\s+$/, '')); cur = w.replace(/^\s+/, '');
  });
  if (cur.trim()) lines.push(cur.replace(/\s+$/, ''));
  return lines.length ? lines : [''];
}
/* ---------- โครงสร้างต้นไม้จากตัวบท (ใช้ตัวแยกเดียวกับ Mind Map บนหน้าเว็บ) ---------- */
function mm39Tree(l, s) {
  var parts = typeof mm36Parse === 'function' ? mm36Parse(s.text) : [], n = 0;
  var root = { lv: 0, title: 'มาตรา ' + thd(s.no), sub: s.name && !/^มาตรา/.test(s.name) ? s.name : '', law: l.short || l.title, kids: [] };
  parts.forEach(function (x) {
    var node;
    if (x.k === 'def') node = { lv: 1, label: 'บทนิยาม' + (x.no ? ' ' + x.no : ''), text: '“' + x.term + '” ' + x.verb + (x.mean ? ' ' + x.mean : ''), kids: [] };
    else { n++; node = { lv: 1, label: 'วรรค' + (typeof V29_ORD !== 'undefined' && V29_ORD[n] ? V29_ORD[n] : ' ' + n), text: x.text, kids: [] }; }
    var lastNum = null;
    (x.items || []).forEach(function (t) {
      var sub = /^\(\s*[ก-ฮ]\s*\)/.test(t);
      if (sub && lastNum) lastNum.kids.push({ lv: 3, text: t, kids: [] });
      else { lastNum = { lv: 2, text: t, kids: [] }; node.kids.push(lastNum); }
    });
    root.kids.push(node);
  });
  if (!parts.length) root.kids.push({ lv: 1, label: 'ตัวบท', text: String(s.text || ''), kids: [] });
  return root;
}
function mm39Cols(depth) {
  var W = MM39.W, G = MM39.G;
  if (depth <= 1) return [62, W - 62 - G];
  if (depth === 2) return [50, 98, W - 50 - 98 - 2 * G];
  return [42, 74, 72, W - 42 - 74 - 72 - 3 * G];
}
function mm39Depth(n) { return n.kids.length ? 1 + Math.max.apply(null, n.kids.map(mm39Depth)) : 0; }
var MM39_FS = { 0: 16, 1: 13, 2: 12.5, 3: 12 };
/* วัดขนาดกล่อง · กล่องที่สูงเกินหน้ากระดาษถูกแบ่งเป็นกล่อง “(ต่อ)” ตามลำดับ (ไม่ตัดข้อความทิ้ง) */
function mm39Size(n, cols) {
  var w = cols[n.lv], pad = MM39.PAD, fs = MM39_FS[n.lv], lh = fs * MM39.PT * 1.32;
  n.w = w;
  if (n.cont) {   // กล่อง “(ต่อ)” ของกิ่งแม่: คงข้อความหัวข้อเดิม ไม่ใส่ตัวบทซ้ำ
    n.h = 2 * pad + n.lines.reduce(function (a, x) { return a + x.fs * MM39.PT * 1.32; }, 0);
    n.kids.forEach(function (k) { mm39Size(k, cols); });
    return;
  }
  if (n.lv === 0) {
    n.lines = [{ t: n.title, fs: 16, b: true }].concat(mm39Wrap(n.sub || '', w - 2 * pad, 14, true).filter(String).map(function (t) { return { t: t, fs: 14, b: true }; }))
      .concat(mm39Wrap(n.law || '', w - 2 * pad, 12, false).map(function (t) { return { t: t, fs: 12, b: false }; }));
  } else {
    n.lines = (n.label ? [{ t: n.label, fs: 13.5, b: true }] : []).concat(mm39Wrap(n.text, w - 2 * pad, fs, false).map(function (t) { return { t: t, fs: fs, b: false }; }));
  }
  n.h = 2 * pad + n.lines.reduce(function (a, x) { return a + x.fs * MM39.PT * 1.32; }, 0);
  var maxH = MM39.H - 6;
  if (n.h > maxH && n.lv > 0) {   // แบ่งกล่องยาวเป็นหลายกล่องต่อเนื่อง
    var chunks = [], cur = [], hh = 2 * pad, body = n.lines.slice(n.label ? 1 : 0);
    body.forEach(function (x) { var d = x.fs * MM39.PT * 1.32; if (hh + d > maxH - 6 && cur.length) { chunks.push(cur); cur = []; hh = 2 * pad; } cur.push(x); hh += d; });
    if (cur.length) chunks.push(cur);
    n.parts = chunks.map(function (c, i) { var lab = n.label ? [{ t: n.label + (i ? ' (ต่อ)' : ''), fs: 13.5, b: true }] : (i ? [{ t: '(ต่อ)', fs: 12, b: true }] : []); var L = lab.concat(c); return { lines: L, h: 2 * pad + L.reduce(function (a, x) { return a + x.fs * MM39.PT * 1.32; }, 0) }; });
  }
  n.kids.forEach(function (k) { mm39Size(k, cols); });
}
/* ความสูงของกิ่ง (รวมกิ่งย่อย) */
function mm39Span(n) {
  var kidsH = n.kids.length ? n.kids.reduce(function (a, k) { return a + mm39Span(k); }, 0) + MM39.VG * (n.kids.length - 1) : 0;
  var selfH = n.parts ? n.parts.reduce(function (a, p) { return a + p.h; }, 0) + MM39.VG * (n.parts.length - 1) : n.h;
  n.span = Math.max(selfH, kidsH);
  return n.span;
}
/* แบ่งหน้า: บรรจุกิ่งหลักลงหน้าละไม่เกินความสูงกระดาษ · กิ่งที่ใหญ่เกินหนึ่งหน้า แบ่งกิ่งย่อยพร้อมกล่องแม่ “(ต่อ)” */
function mm39Split(n, H) {
  if (n.span <= H || !n.kids.length) return [n];
  var out = [], cur = [], hh = 0;
  var selfH = n.parts ? n.parts[0].h : n.h;
  n.kids.forEach(function (k) {
    var pieces = mm39Split(k, H);
    pieces.forEach(function (p) {
      var add = p.span + (cur.length ? MM39.VG : 0);
      if (cur.length && Math.max(selfH, hh + add) > H) { out.push(cur); cur = []; hh = 0; add = p.span; }
      cur.push(p); hh += add;
    });
  });
  if (cur.length) out.push(cur);
  return out.map(function (kids, i) {
    var c = Object.assign({}, n, { kids: kids, cont: i > 0 });
    if (i > 0) { c.parts = null; c.lines = (n.label ? [{ t: n.label + ' (ต่อ)', fs: 13.5, b: true }] : [{ t: '(ต่อ)', fs: 12, b: true }]); c.h = 2 * MM39.PAD + c.lines.reduce(function (a, x) { return a + x.fs * MM39.PT * 1.32; }, 0); }
    mm39Span(c); return c;
  });
}
function mm39PageH(kids) {   /* ความสูงจริงของแผ่นเมื่อจัดด้วยความกว้างตามความลึกของกิ่งในแผ่นนั้น */
  var depth = Math.max(1, 1 + Math.max.apply(null, kids.map(mm39Depth).concat([0]))), cols = mm39Cols(depth);
  return kids.reduce(function (a, k) { mm39Size(k, cols); return a + mm39Span(k); }, 0) + MM39.VG * 1.6 * Math.max(0, kids.length - 1);
}
function mm39Pages(root) {
  var H = MM39.H, pages = [], cur = [], pieces = [];
  root.kids.forEach(function (k) { pieces = pieces.concat(mm39Split(k, H)); });   // แบ่งกิ่งใหญ่ด้วยความกว้างแคบสุด (ปลอดภัย)
  pieces.forEach(function (p) {
    if (cur.length && mm39PageH(cur.concat([p])) > H) { pages.push(cur); cur = []; }
    cur.push(p);
  });
  if (cur.length || !pages.length) pages.push(cur);
  return pages;
}
/* ---------- วาด SVG ---------- */
function mm39Esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function mm39Box(x, y, w, lines, h, lv, cont) {
  var fill = ['#e8edf5', '#f4f6fa', '#ffffff', '#ffffff'][lv], sw = [0.55, 0.45, 0.35, 0.3][lv];
  var o = '<rect x="' + x.toFixed(2) + '" y="' + y.toFixed(2) + '" width="' + w.toFixed(2) + '" height="' + h.toFixed(2) + '" rx="1.6" fill="' + fill + '" stroke="#1f2937" stroke-width="' + sw + '"' + (cont ? ' stroke-dasharray="1.6 1"' : '') + '/>';
  var ty = y + MM39.PAD, anchor = lv === 0 ? 'middle' : 'start', tx = lv === 0 ? x + w / 2 : x + MM39.PAD;
  lines.forEach(function (ln) {
    var lh = ln.fs * MM39.PT * 1.32; ty += lh;
    o += '<text x="' + tx.toFixed(2) + '" y="' + (ty - lh * 0.28).toFixed(2) + '" font-size="' + (ln.fs * MM39.PT).toFixed(3) + '" font-weight="' + (ln.b ? 'bold' : 'normal') + '" text-anchor="' + anchor + '">' + mm39Esc(ln.t) + '</text>';
  });
  return o;
}
function mm39Edge(x1, y1, x2, y2) {
  var mx = (x1 + x2) / 2;
  return '<path d="M' + x1.toFixed(2) + ' ' + y1.toFixed(2) + ' C' + mx.toFixed(2) + ' ' + y1.toFixed(2) + ' ' + mx.toFixed(2) + ' ' + y2.toFixed(2) + ' ' + (x2 - 0.6).toFixed(2) + ' ' + y2.toFixed(2) + '" fill="none" stroke="#334155" stroke-width="0.4" marker-end="url(#mm39a)"/>';
}
function mm39Draw(n, xs, top, out) {
  var x = xs[n.lv], selfH = n.parts ? n.parts.reduce(function (a, p) { return a + p.h; }, 0) + MM39.VG * (n.parts.length - 1) : n.h;
  var y0 = top + (n.span - selfH) / 2, anchors = [];
  if (n.parts) {
    var yy = y0;
    n.parts.forEach(function (p, i) { out.push(mm39Box(x, yy, n.w, p.lines, p.h, n.lv, i > 0)); anchors.push(yy + p.h / 2); if (i) out.push('<path d="M' + (x + n.w / 2).toFixed(2) + ' ' + (yy - MM39.VG).toFixed(2) + ' V' + (yy - 0.6).toFixed(2) + '" stroke="#334155" stroke-width="0.4" marker-end="url(#mm39a)"/>'); yy += p.h + MM39.VG; });
  } else { out.push(mm39Box(x, y0, n.w, n.lines, n.h, n.lv, n.cont)); anchors.push(y0 + n.h / 2); }
  var cy = anchors[0];
  if (n.kids.length) {
    var kidsH = n.kids.reduce(function (a, k) { return a + k.span; }, 0) + MM39.VG * (n.kids.length - 1), ky = top + (n.span - kidsH) / 2;
    n.kids.forEach(function (k) {
      var c = mm39Draw(k, xs, ky, out);
      out.push(mm39Edge(x + n.w, cy, xs[k.lv], c));
      ky += k.span + MM39.VG;
    });
  }
  return cy;
}
function mm39Svg(root, kids, pageNo, total) {
  /* ความกว้างคอลัมน์ตามความลึกของกิ่งในแผ่นนี้ (แผ่นที่ตื้นกว่าได้กล่องกว้างกว่า → สูงน้อยลง จึงยังพอดีหน้าเสมอ) */
  var depth = Math.max(1, 1 + Math.max.apply(null, kids.map(mm39Depth).concat([0]))), cols = mm39Cols(depth), xs = [0], G = MM39.G;
  for (var i = 1; i < cols.length; i++) xs[i] = xs[i - 1] + cols[i - 1] + G;
  kids.forEach(function (k) { mm39Size(k, cols); mm39Span(k); });
  var gap = MM39.VG * 1.6, kidsH = kids.reduce(function (a, k) { return a + k.span; }, 0) + gap * Math.max(0, kids.length - 1);
  var H = MM39.H, top = Math.max(0, (H - kidsH) / 2), out = [];
  var r = Object.assign({}, root, { kids: [] });
  if (pageNo > 1) r.law = (root.law || '') + ' · (ต่อ ' + pageNo + '/' + total + ')';
  mm39Size(r, cols);
  var ry = (H - r.h) / 2;
  out.push(mm39Box(0, ry, r.w, r.lines, r.h, 0, false));
  var rc = ry + r.h / 2, ky = top;
  kids.forEach(function (k) { var c = mm39Draw(k, xs, ky, out); out.push(mm39Edge(r.w, rc, xs[1], c)); ky += k.span + gap; });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + MM39.W + ' ' + H + '" width="' + MM39.W + 'mm" height="' + H + 'mm" font-family="TH Sarabun New, MM39 Sarabun, sans-serif" fill="#000">' +
    '<defs><marker id="mm39a" viewBox="0 0 6 6" refX="5.5" refY="3" markerWidth="4.2" markerHeight="4.2" orient="auto"><path d="M0 0 L6 3 L0 6 z" fill="#334155"/></marker></defs>' + out.join('') + '</svg>';
}
/* ทั้งมาตรา → หน้า SVG (ตรวจความครบ: ตัวอักษรในกล่องทั้งหมด = ตัวบท) */
function mm39Section(l, s) {
  var root = mm39Tree(l, s), depth = Math.max(1, mm39Depth(root)), cols = mm39Cols(depth);
  mm39Size(root, cols); root.kids.forEach(mm39Span);
  var pages = mm39Pages(root);
  /* ตรวจว่าข้อความในกล่องครบ (เทียบตัวอักษรไม่นับช่องว่างกับผลแยกตัวบท) */
  var want = '', got = '';
  var walk = function (n) { if (n.lv > 0) want += String(n.text || ''); n.kids.forEach(walk); };
  root.kids.forEach(walk);
  var seen = {}, walk2 = function (n) {
    if (n.lv > 0 && !n.cont && !seen[n.lv + '|' + n.text]) { seen[n.lv + '|' + n.text] = 1; (n.parts ? [].concat.apply([], n.parts.map(function (p) { return p.lines; })) : n.lines).forEach(function (x) { if (!x.b) got += x.t; }); }
    n.kids.forEach(walk2);
  };
  pages.forEach(function (pg) { pg.forEach(walk2); });
  var strip = function (x) { return String(x).replace(/\s+/g, ''); };
  if (strip(want) !== strip(got)) throw new Error('ข้อความในแผนผังมาตรา ' + s.no + ' ไม่ครบ');
  return pages.map(function (pg, i) { return '<div class="mmp"><div class="mmh"><span>' + esc(l.title) + '</span><span>Mind Map · ' + esc(pr39SecLabel(s)) + (pages.length > 1 ? ' · แผ่นที่ ' + (i + 1) + '/' + pages.length : '') + '</span></div>' + mm39Svg(root, pg, i + 1, pages.length) + '</div>'; }).join('');
}
function mm39Css(F) {
  var ff = F && F.n && F.b ? '@font-face{font-family:"TH Sarabun New";src:url(' + F.n + ') format("woff");font-weight:normal}@font-face{font-family:"TH Sarabun New";src:url(' + F.b + ') format("woff");font-weight:bold}' : fontFace();
  return ff + '@page{size:A4 landscape;margin:12mm 15mm 12mm 15mm;@bottom-right{content:"หน้า " counter(page) " / " counter(pages);font-family:"TH Sarabun New",sans-serif;font-size:11pt}@bottom-left{content:"คลังกฎหมาย · THAI LAW LIBRARY";font-family:"TH Sarabun New",sans-serif;font-size:11pt}}' +
    '*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff;color:#000;font-family:"TH Sarabun New",sans-serif}' +
    '.mmp{width:267mm;height:185mm;break-after:page;page-break-after:always;break-inside:avoid;overflow:hidden}.mmp:last-child{break-after:auto;page-break-after:auto}' +
    '.mmh{display:flex;justify-content:space-between;gap:10mm;font-size:12pt;border-bottom:.6pt solid #000;margin:0 0 3mm;padding-bottom:1mm;white-space:nowrap;overflow:hidden}.mmh span:first-child{overflow:hidden;text-overflow:ellipsis}' +
    'svg{display:block;width:267mm;height:168mm}' +
    '@media screen{html{background:#5b6472}body{padding:12px 0 40px}.mmp{background:#fff;margin:0 auto 14px;padding:6mm;width:281mm;height:auto;box-shadow:0 4px 18px rgba(0,0,0,.35)}}' +
    '@media screen and (max-width:1100px){.mmp{width:auto;margin:0 8px 12px}svg{width:100%;height:auto}}';
}
function mm39Start(law, secs, scopeLabel) {
  secs = secs.filter(function (s) { return s && s.no !== 'ฉบับเต็ม'; });
  if (!secs.length) { toast('ไม่มีมาตราให้จัดทำ Mind Map', '', 'warn'); return; }
  if (PR39.job) PR39.job.dead = true;
  var job = PR39.job = { law: law, secs: secs, i: 0, parts: [], el: pr39Ui('Mind Map · ' + law.title + ' · ' + scopeLabel), dead: false };
  var el = job.el, n = secs.length;
  el.querySelector('[data-x39]').onclick = function () { job.dead = true; el.remove(); };
  el.querySelector('[data-p39]').onclick = function () { pr39DoPrint(job); };
  var run = function () {
    pr39Prog(el, 3, 'เตรียมแบบอักษรสำหรับวัดขนาดกล่องข้อความ…');
    mm39Fonts().then(function () {
      var step = function () {
        if (job.dead) return;
        if (job.i >= n) return fin();
        var end = Math.min(n, job.i + 8), b = job.i;
        try { for (var k = b; k < end; k++) job.parts[k] = mm39Section(law, secs[k]); job.i = end; }
        catch (e) { pr39Prog(el, 5 + 80 * b / n, 'หยุดที่มาตรา ' + secs[job.i].no + ': ' + (e && e.message || e) + ' · กด “ทำต่อจากชุดที่ค้าง”', 'bad'); var rb = el.querySelector('[data-r39]'); rb.hidden = false; rb.onclick = function () { rb.hidden = true; run(); }; return; }
        pr39Prog(el, 5 + 80 * job.i / n, 'จัดแผนผัง ' + fmtN(job.i) + ' / ' + fmtN(n) + ' มาตรา · ตรวจข้อความครบแล้ว');
        setTimeout(step, 0);
      };
      step();
    });
  };
  var fin = function () {
    pr39Prog(el, 90, 'รวมเอกสารและฝังแบบอักษร…');
    pdfFonts14().then(function (F) {
      if (job.dead) return;
      job.html = '<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mind Map · ' + esc(law.title) + ' — คลังกฎหมาย</title><style>' + mm39Css(F) + '</style></head><body>' + job.parts.join('') + '</body></html>';
      var fr = el.querySelector('iframe');
      fr.onload = function () {
        var d = fr.contentWindow.document, check = function () {
          var svgs = d.querySelectorAll('svg').length, pages = (job.html.match(/class="mmp"/g) || []).length;
          if (!svgs || svgs !== pages) { pr39Prog(el, 92, 'ตรวจเอกสารไม่ผ่าน (แผนผัง ' + svgs + '/' + pages + ')', 'bad'); return; }
          pr39Prog(el, 100, 'Mind Map พร้อมพิมพ์ · ' + fmtN(n) + ' มาตรา · ' + fmtN(pages) + ' แผ่น (A4 แนวนอน) · กด “พิมพ์ / บันทึกเป็น PDF”', 'ok');
          el.querySelector('[data-p39]').disabled = false;
        };
        var t = setTimeout(check, 5000); if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { clearTimeout(t); check(); });
      };
      fr.srcdoc = job.html;
    });
  };
  run();
}
/* ---------- เชื่อมกับหน้า Mind Map เดิม ---------- */
document.addEventListener('click', function (e) {
  var p = e.target.closest && e.target.closest('#mm36Print'); if (!p) return;
  var st = MM36.st; if (!st.law || !st.sec || !SECS[st.sec]) return;
  e.preventDefault(); e.stopPropagation();
  mm39Start(LAWS[st.law], [SECS[st.sec]], pr39SecLabel(SECS[st.sec]));
}, true);
document.addEventListener('click', function (e) {
  var p = e.target.closest && e.target.closest('#mm39Many'); if (!p) return;
  var st = MM36.st, l = LAWS[st.law]; if (!l) return;
  e.preventDefault(); e.stopPropagation();
  pr39Picker(l, { kind: 'mind', mode: 'range' });
}, true);
/* สารบัญ Mind Map: แสดงครบทุกมาตรา (เดิมแสดงสูงสุด 400 มาตรา) + ปุ่มพิมพ์ Mind Map หลายมาตรา/ทั้งฉบับ */
VIEWS.mindmap = (function (base) {
  return function (el) {
    base.apply(this, arguments);
    var st = MM36.st, toc = el.querySelector('#mm36T'), si = el.querySelector('#mm36S');
    if (!toc || !si || !st.law || !LAWS[st.law]) return;
    var nav = el.querySelector('.mm36-nav');
    if (nav && !nav.querySelector('#mm39Many')) nav.insertAdjacentHTML('beforeend', '<button class="btn sm k" id="mm39Many">' + ic(ICONS.printer ? 'printer' : 'download') + ' พิมพ์ Mind Map (เลือกมาตรา / ทั้งฉบับ)</button>');
    var secs = (SECS_BY_LAW[st.law] || []).slice().sort(secCmp).filter(function (s) { return s.no !== 'ฉบับเต็ม'; }), shown = 300;
    var paint = function () {
      var v = si.value.trim();
      var list = v ? (typeof v29FindSecs === 'function' ? v29FindSecs(secs, v29Parse(v)) : secs.filter(function (s) { return norm(s.no + ' ' + s.name + ' ' + s.text).indexOf(norm(v)) > -1; })) : secs;
      toc.innerHTML = '<div class="small muted" style="margin-bottom:6px">สารบัญ · ' + fmtN(list.length) + ' มาตรา</div>' + (list.slice(0, shown).map(function (s) { return '<button data-mmgo=\'' + esc(JSON.stringify({ sec: s.id })) + '\'><span class="no">มาตรา ' + esc(s.no) + '</span><span class="grow">' + esc(s.name && !/^มาตรา/.test(s.name) ? s.name : String(s.text || '').slice(0, 70)) + '</span></button>'; }).join('') || '<p class="small muted">ไม่พบมาตราที่ค้นหา</p>') +
        (list.length > shown ? '<button type="button" class="btn sm block" id="mm39More" style="margin-top:8px">แสดงเพิ่ม (' + fmtN(list.length - shown) + ' มาตรา)</button>' : '');
      var mb = toc.querySelector('#mm39More'); if (mb) mb.onclick = function (ev) { ev.stopPropagation(); shown += 300; paint(); };
    };
    var si2 = si.cloneNode(true); si.parentNode.replaceChild(si2, si); si = si2;   // แทนตัวฟังการพิมพ์เดิม (จำกัด 400 รายการ)
    si.addEventListener('input', debounce(function () { st.sq = si.value; shown = 300; paint(); }, 200));
    paint();
  };
})(VIEWS.mindmap);
</script>
