<script>
/* ==========================================================================
   v39 — ระบบจัดเรียงและสั่งพิมพ์กฎหมายรายมาตรา (แทนการจัดหน้าแบบเดิมที่ทำให้หน้าเว็บค้างเมื่อพิมพ์ทั้งฉบับ)
   ต้นเหตุเดิม: ตัวจัดหน้า pv22 แทรก <span> ทีละคำและวัดความสูงทีละหน้าในเธรดหลัก → ป.พ.พ. (1,800+ มาตรา) ค้าง/ล่ม
   วิธีใหม่:
     1) ผู้ใช้เลือกขอบเขต (มาตราเดียว / หลายมาตรา / ช่วงเลขมาตรา / ทั้งหมวด / ทั้งฉบับ)
     2) ตรวจจำนวนมาตรา → แบ่งเป็นชุดละ 60 มาตรา
     3) จัดรูปแบบทีละชุดใน Web Worker (ตัดคำภาษาไทยเพื่อจัดชิดซ้าย–ขวา) ไม่บล็อกหน้าเว็บ · แถบความคืบหน้า
     4) ตรวจความครบถ้วนของแต่ละชุด (จำนวนมาตรา + จำนวนตัวอักษรตรงกับตัวบททุกตัว) · ชุดที่ล้มเหลวลองใหม่ 3 ครั้ง
        ถ้ายังไม่สำเร็จ หยุดพร้อมปุ่ม “ทำต่อจากชุดที่ค้าง” (ไม่ต้องเริ่มใหม่ทั้งหมด)
     5) รวมตามลำดับมาตรา → จัดหน้าด้วย CSS Paged Media ของเบราว์เซอร์ (A4, หัว/ท้ายกระดาษ, เลขหน้า) + ฝังฟอนต์ TH Sarabun New
     6) ตรวจเอกสารที่จัดหน้าแล้วอีกครั้ง (จำนวนมาตราในเอกสาร) → จึงเปิดปุ่ม “พิมพ์ / บันทึกเป็น PDF” และแจ้งสำเร็จ
   ไม่แก้ไข/ไม่ตัดทอนตัวบท · ไม่สร้างเลขมาตราเอง
   ========================================================================== */
var PR39 = { batch: 60, job: null, worker: null, wfail: false, seq: 0, pend: {} };

/* ---------- Worker: แทรกจุดยืดที่มองไม่เห็นระหว่างคำภาษาไทย (string ล้วน ไม่แตะ DOM) ---------- */
var PR39_WSRC = 'var seg=null;try{seg=new Intl.Segmenter("th",{granularity:"word"});}catch(e){}' +
  'function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}' +
  'var TH=/[\\u0E00-\\u0E7F]/;' +
  'function just(t){if(!seg||!TH.test(t))return esc(t);var o="",pw="",ws=true;for(var x of seg.segment(t)){var w=x.segment;if(/^\\s+$/.test(w)){o+=w;ws=true;pw="";continue;}if(!ws&&TH.test(pw.slice(-1))&&TH.test(w.charAt(0)))o+="<span class=z> </span>";o+=esc(w);ws=false;pw=w;}return o;}' +
  'onmessage=function(e){var d=e.data;try{postMessage({id:d.id,out:d.items.map(just)});}catch(err){postMessage({id:d.id,err:String(err&&err.message||err)});}};';
function pr39MainJust(items) {   // สำรองเมื่อเบราว์เซอร์ไม่อนุญาต Worker (ทำงานทีละชุดเล็ก ๆ เช่นกัน)
  var seg = null; try { seg = new Intl.Segmenter('th', { granularity: 'word' }); } catch (e) {}
  var TH = /[฀-๿]/, e2 = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  return items.map(function (t) {
    if (!seg || !TH.test(t)) return e2(t);
    var o = '', pw = '', ws = true;
    Array.from(seg.segment(t)).forEach(function (x) { var w = x.segment; if (/^\s+$/.test(w)) { o += w; ws = true; pw = ''; return; } if (!ws && TH.test(pw.slice(-1)) && TH.test(w.charAt(0))) o += '<span class=z> </span>'; o += e2(w); ws = false; pw = w; });
    return o;
  });
}
function pr39Just(items) {
  if (!PR39.worker && !PR39.wfail) {
    try {
      PR39.worker = new Worker(URL.createObjectURL(new Blob([PR39_WSRC], { type: 'text/javascript' })));
      PR39.worker.onmessage = function (e) { var p = PR39.pend[e.data.id]; if (!p) return; delete PR39.pend[e.data.id]; clearTimeout(p.t); if (e.data.err) p.rej(new Error(e.data.err)); else p.res(e.data.out); };
      PR39.worker.onerror = function () { PR39.wfail = true; try { PR39.worker.terminate(); } catch (x) {} PR39.worker = null; Object.keys(PR39.pend).forEach(function (k) { var p = PR39.pend[k]; delete PR39.pend[k]; clearTimeout(p.t); p.rej(new Error('worker')); }); };
    } catch (e) { PR39.wfail = true; PR39.worker = null; }
  }
  if (!PR39.worker) return new Promise(function (res) { setTimeout(function () { res(pr39MainJust(items)); }, 0); });
  return new Promise(function (res, rej) {
    var id = ++PR39.seq;
    PR39.pend[id] = { res: res, rej: rej, t: setTimeout(function () { delete PR39.pend[id]; rej(new Error('หมดเวลาประมวลผลชุดข้อมูล')); }, 30000) };
    PR39.worker.postMessage({ id: id, items: items });
  });
}

/* ---------- แยกตัวบทเป็นย่อหน้า/อนุมาตรา (ตัวแยกเดียวกับหน้าอ่านตัวบท) ---------- */
function pr39Paras(text) {
  var out = [];
  String(text || '').replace(/\r/g, '').split(/\n+/).map(function (s) { return s.replace(/[ \t ]+/g, ' ').trim(); }).filter(String).forEach(function (ln) {
    (typeof v25DefSplit === 'function' ? v25DefSplit(ln) : [ln]).forEach(function (d) {
      (typeof splitInlineItems === 'function' ? splitInlineItems(d) : [d]).forEach(function (x) {
        x = String(x).trim(); if (!x) return;
        var cls = /^\(\s*[ก-ฮ]\s*\)/.test(x) ? 'item sub' : (/^\(\s*[0-9๐-๙]{1,3}\s*\)/.test(x) ? 'item' : '');
        out.push({ cls: cls, t: x });
      });
    });
  });
  return out;
}
function pr39Strip(s) { return String(s || '').replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ''); }
function pr39SecLabel(s) { return s.no === 'ฉบับเต็ม' ? 'ตัวบทฉบับเต็ม' : 'มาตรา ' + thd(s.no); }

/* ---------- เอกสารพิมพ์ (CSS Paged Media) ---------- */
function pr39Css(F, job) {
  /* คำสั่งที่ 3: รูปแบบเดียวกับการพิมพ์คำพิพากษาศาลฎีกา (หัวกระดาษมีเส้นใต้ · ท้ายกระดาษมีเส้นบน · หัวข้อตัวหนาขีดเส้นใต้กึ่งกลาง)
     บรรพ/ลักษณะ/หมวด/ส่วน (h2) ขึ้นหน้าใหม่ทุกครั้งที่เริ่มหัวข้อใหม่ · ชื่อมาตรา (h3) ไม่บังคับขึ้นหน้าใหม่ แต่ห้ามค้างท้ายหน้า */
  var ff = F && F.n && F.b ? '@font-face{font-family:"TH Sarabun New";src:url(' + F.n + ') format("woff");font-weight:normal}@font-face{font-family:"TH Sarabun New";src:url(' + F.b + ') format("woff");font-weight:bold}' : fontFace();
  var mb = 'font-family:"TH Sarabun New",sans-serif;font-size:13pt;color:#000;';
  var cs = function (t) { return '"' + String(t || '').replace(/[\\"]/g, '\\$&').replace(/[\r\n]+/g, ' ').replace(/</g, '\\3c ') + '"'; };   /* เบราว์เซอร์ส่วนใหญ่ไม่รองรับ string-set จึงใส่ข้อความหัว/ท้ายกระดาษตรง ๆ */
  var lt = job && job.law ? cs(job.law.title) : 'string(lawt)', stp = job ? cs('พิมพ์เมื่อ ' + String(printStamp()).replace(/^วันที่ /, '')) : 'string(stamp)';
  return ff +
    '@page{size:A4 portrait;margin:2cm 2cm 1.9cm 3cm;' +
      '@top-left{content:' + lt + ';' + mb + 'vertical-align:bottom;padding-bottom:3pt;border-bottom:.75pt solid #000;margin-bottom:6mm}' +
      '@top-center{content:"";vertical-align:bottom;border-bottom:.75pt solid #000;margin-bottom:6mm}' +
      '@top-right{content:"คลังกฎหมาย · THAI LAW LIBRARY";' + mb + 'font-weight:bold;vertical-align:bottom;padding-bottom:3pt;border-bottom:.75pt solid #000;margin-bottom:6mm}' +
      '@bottom-left{content:' + stp + ';' + mb + 'vertical-align:top;padding-top:3pt;border-top:.75pt solid #000;margin-top:6mm}' +
      '@bottom-center{content:"";vertical-align:top;border-top:.75pt solid #000;margin-top:6mm}' +
      '@bottom-right{content:"หน้า " counter(page) " / " counter(pages);' + mb + 'vertical-align:top;padding-top:3pt;border-top:.75pt solid #000;margin-top:6mm}}' +
    '*{font-family:"TH Sarabun New","TH SarabunPSK",sans-serif !important;box-sizing:border-box;letter-spacing:0}' +
    'html,body{margin:0;padding:0;background:#fff;color:#000}body{font-size:14pt;line-height:1.7;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    '.cover{text-align:center;margin:0 0 6pt}.cover img.lg{width:20mm;height:20mm;border-radius:50%}.cover .qr{float:right;width:18mm;height:18mm}' +
    '.cover .br{font-size:13pt;font-weight:bold}.cover h1{font-size:16pt;font-weight:bold;text-decoration:underline;text-underline-offset:3pt;margin:6pt 0 4pt;line-height:1.45;string-set:lawt content()}' +
    '.cover .meta{font-size:13pt}.cover .stamp{font-size:13pt;string-set:stamp content()}' +
    '.cover:after{content:"";display:block;width:45%;margin:10pt auto 4pt;border-top:.75pt solid #000}' +
    'h2{font-size:15pt;font-weight:bold;text-align:center;text-decoration:underline;text-underline-offset:3pt;margin:0 0 10pt;line-height:1.5;break-before:page;page-break-before:always;break-after:avoid;page-break-after:avoid}' +
    'body>h2:first-of-type{break-before:auto;page-break-before:auto;margin-top:10pt}' +
    'h3{font-size:14pt;font-weight:bold;margin:10pt 0 3pt;line-height:1.5;break-after:avoid;page-break-after:avoid;break-inside:avoid}' +
    'h3 .nm{font-weight:normal}' +
    'p{margin:0 0 4pt;text-indent:2.5em;text-align:justify;text-align-last:left;orphans:3;widows:3;overflow-wrap:anywhere;font-size:14pt}' +
    'h3+p{break-before:avoid;page-break-before:avoid}' +
    'p.item{text-indent:0;padding-left:1.5cm}p.item.sub{padding-left:2.5cm}span.z{font-size:0}' +
    '.sec{margin:0 0 6pt}.end{margin-top:16pt;border-top:.75pt solid #000;padding-top:6pt;font-size:12pt;line-height:1.5;break-inside:avoid}.end p{font-size:12pt;text-indent:0;text-align:left}' +
    '@media screen{html{background:#5b6472}body{width:210mm;margin:12px auto 40px;padding:20mm 20mm 19mm 30mm;box-shadow:0 4px 18px rgba(0,0,0,.35)}}' +
    '@media screen and (max-width:820px){body{width:auto;margin:0;padding:14px}}';
}
function pr39DocHtml(job, body, F, qr) {
  var l = job.law, stamp = printStamp();
  var scope = job.scopeLabel + ' · ' + fmtN(job.secs.length) + ' มาตรา';
  return '<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(l.title) + ' — คลังกฎหมาย</title><style>' + pr39Css(F, job) + '</style></head><body>' +
    '<div class="cover">' + (qr ? '<img class="qr" src="' + qr + '" alt="QR">' : '') + '<img class="lg" src="' + LOGO + '" alt=""><div class="br">คลังกฎหมาย · THAI LAW LIBRARY</div>' +
    '<h1>' + esc(l.title) + '</h1><div class="meta">' + esc(scope) + (l.status ? ' · สถานะ: ' + (typeof isRepealedTitle === 'function' && isRepealedTitle(l.title, l.status) ? 'ยกเลิกแล้ว' : 'มีผลบังคับใช้') : '') + '</div>' +
    '<div class="stamp">พิมพ์เมื่อ ' + esc(stamp) + '</div></div>' + body +
    '<div class="end"><p><b>ที่มา:</b> ' + esc(typeof shortSrc === 'function' ? shortSrc(l.source || l.src || '') : (l.source || l.src || 'ฐานข้อมูลคลังกฎหมาย')) + '</p>' +
    '<p>เอกสารนี้จัดพิมพ์จากฐานข้อมูลเว็บไซต์คลังกฎหมาย (thailawlibrary.vercel.app) เพื่อการศึกษาและอ้างอิงเบื้องต้น โปรดตรวจสอบตัวบทฉบับปัจจุบันกับราชกิจจานุเบกษาหรือหน่วยงานเจ้าของข้อมูลก่อนนำไปใช้ทางราชการหรือในศาล · ห้ามนำไปดัดแปลงหรือเผยแพร่ในลักษณะที่ทำให้ผู้อื่นเข้าใจผิด (พระราชบัญญัติว่าด้วยการกระทำความผิดเกี่ยวกับคอมพิวเตอร์)</p></div>' +
    '</body></html>';
}

/* ---------- หน้าต่างความคืบหน้า + ตัวอย่างก่อนพิมพ์ ---------- */
(function () {
  var st = document.createElement('style'); st.id = 'pr39css';
  st.textContent = [
    '.pr39{position:fixed;inset:0;z-index:2147482000;background:rgba(15,23,42,.72);display:flex;flex-direction:column}',
    '.pr39-bar{display:flex;flex-wrap:wrap;gap:8px 10px;align-items:center;padding:10px 12px;background:var(--card,#fff);color:var(--ink,#0f172a);border-bottom:1px solid var(--line,#e2e8f0)}',
    '.pr39-t{flex:1 1 260px;min-width:0}.pr39-t b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.pr39-st{font-size:13px;color:var(--muted,#475569);display:block;margin-top:2px}',
    '.pr39-pg{height:8px;border-radius:6px;background:#e2e8f0;overflow:hidden;margin-top:6px}.pr39-pg i{display:block;height:100%;width:0;background:#1d4ed8;transition:width .25s}',
    '.pr39-pg.bad i{background:#b91c1c}.pr39-pg.ok i{background:#15803d}',
    '.pr39 iframe{flex:1 1 auto;width:100%;border:0;background:#5b6472}',
    '.pr39-acts{display:flex;gap:8px;flex-wrap:wrap}',
    '.pp39 .seg39{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:6px;margin:0 0 10px}',
    '.pp39 .seg39 label{display:flex;gap:8px;align-items:center;border:1px solid var(--line,#cbd5e1);border-radius:10px;padding:8px 10px;cursor:pointer}',
    '.pp39 .seg39 input{accent-color:#1d4ed8}.pp39 .seg39 label.on{border-color:#1d4ed8;background:rgba(29,78,216,.07)}',
    '.pp39 .opt{display:none;margin:0 0 10px}.pp39 .opt.on{display:block}.pp39 select,.pp39 .inp{width:100%;min-height:40px;border:1px solid var(--line,#cbd5e1);border-radius:10px;padding:6px 10px;background:var(--card,#fff);color:inherit;font:inherit}',
    '.pp39 .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '.pp39 .lst{max-height:min(46vh,420px);overflow:auto;border:1px solid var(--line,#e2e8f0);border-radius:10px;padding:4px 8px;margin-top:6px}',
    '.pp39 .lst label{display:flex;gap:8px;align-items:flex-start;padding:5px 2px;border-bottom:1px dashed var(--line,#e2e8f0);cursor:pointer}',
    '.pp39 .lst label span{min-width:0;overflow-wrap:anywhere}',
    '.pp39 .cnt{font-weight:600;margin:6px 0 0}.pp39 .law39{margin:0 0 10px}',
    '.pr39-sec{flex:none;display:inline-flex;align-items:center;gap:4px}',
    '.doc-sec h4 .pr39-sec{margin-left:8px;vertical-align:middle}',
    '@media (max-width:560px){.pp39 .two{grid-template-columns:1fr}}'
  ].join('\n');
  document.head.appendChild(st);
})();
function pr39Ui(title) {
  var old = document.querySelector('.pr39'); if (old) old.remove();
  var el = h('<div class="pr39" role="dialog" aria-modal="true" aria-label="จัดพิมพ์กฎหมาย"><div class="pr39-bar"><div class="pr39-t"><b></b><span class="pr39-st" aria-live="polite">กำลังเตรียมข้อมูล…</span><div class="pr39-pg" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div></div>' +
    '<div class="pr39-acts"><button class="btn" data-r39 hidden>' + ic('refresh') + ' ทำต่อจากชุดที่ค้าง</button><button class="btn k" data-p39 disabled>' + ic('download') + ' พิมพ์ / บันทึกเป็น PDF</button><button class="btn" data-x39>' + ic('x') + ' ปิด</button></div></div><iframe title="ตัวอย่างเอกสารก่อนพิมพ์"></iframe></div>');
  el.querySelector('b').textContent = title;
  document.body.appendChild(el);
  return el;
}
function pr39Prog(el, pct, msg, tone) {
  var g = el.querySelector('.pr39-pg'); g.className = 'pr39-pg' + (tone ? ' ' + tone : '');
  g.firstChild.style.width = Math.max(0, Math.min(100, pct)) + '%'; g.setAttribute('aria-valuenow', Math.round(pct));
  el.querySelector('.pr39-st').textContent = Math.round(pct) + '% · ' + msg;
}

/* ---------- งานจัดพิมพ์ (แบ่งชุด · ตรวจครบ · ทำต่อได้) ---------- */
function pr39Start(law, secs, scopeLabel) {
  secs = secs.filter(Boolean);
  if (!secs.length) { toast('ไม่มีมาตราให้พิมพ์', 'กรุณาเลือกอย่างน้อย 1 มาตรา', 'warn'); return; }
  if (PR39.job && PR39.job.el && PR39.job.el.isConnected) PR39.job.dead = true;
  var job = PR39.job = { law: law, secs: secs, scopeLabel: scopeLabel, parts: [], i: 0, el: pr39Ui(law.title + ' · ' + scopeLabel), dead: false };
  var el = job.el;
  el.querySelector('[data-x39]').onclick = function () { job.dead = true; el.remove(); };
  el.querySelector('[data-r39]').onclick = function () { this.hidden = true; pr39Run(job); };
  el.querySelector('[data-p39]').onclick = function () { pr39DoPrint(job); };
  pr39Prog(el, 2, 'ตรวจจำนวนมาตรา: ' + fmtN(secs.length) + ' มาตรา · แบ่งเป็น ' + Math.ceil(secs.length / PR39.batch) + ' ชุด');
  pr39Run(job);
}
function pr39Batch(job, from) {
  var list = job.secs.slice(from, from + PR39.batch), items = [], map = [];
  list.forEach(function (s, k) { pr39Paras(s.text).forEach(function (p) { map.push([k, p.cls]); items.push(p.t); }); });
  return pr39Just(items).then(function (out) {
    if (!out || out.length !== items.length) throw new Error('ผลลัพธ์ไม่ครบ');
    var html = [], lastHead = from > 0 ? (job.secs[from - 1].head || '') : null, cur = -1, buf = [];
    var flush = function () {
      if (cur < 0) return;
      var s = list[cur];
      if (s.head && s.head !== lastHead) html.push('<h2>' + esc(thd(s.head)) + '</h2>');
      lastHead = s.head || lastHead;
      var nm = s.name && !/^มาตรา/.test(s.name) && s.no !== 'ฉบับเต็ม' ? ' <span class="nm">' + esc(s.name) + '</span>' : '';
      html.push('<div class="sec" data-s39="' + esc(s.id) + '"><h3>' + esc(pr39SecLabel(s)) + nm + '</h3>' + buf.join('') + '</div>');
      buf = [];
    };
    out.forEach(function (x, i) { var k = map[i][0]; if (k !== cur) { flush(); for (var z = cur + 1; z < k; z++) { cur = z; flush(); } cur = k; } buf.push('<p' + (map[i][1] ? ' class="' + map[i][1] + '"' : '') + '>' + x + '</p>'); });
    flush(); for (var z = cur + 1; z < list.length; z++) { cur = z; flush(); }
    /* ตรวจความครบถ้วนของชุด: จำนวนมาตรา + ตัวอักษรทุกตัวของตัวบท */
    var joined = html.join('');
    var nSec = (joined.match(/data-s39=/g) || []).length;
    if (nSec !== list.length) throw new Error('จำนวนมาตราในชุดไม่ครบ (' + nSec + '/' + list.length + ')');
    var tp = document.createElement('template'); tp.innerHTML = out.join('');   /* ถอดรหัส HTML จริง (รวม &quot; &#39;) แล้วเทียบกับตัวบทดิบ */
    var src = list.map(function (s) { return String(s.text || '').replace(/\s+/g, ''); }).join(''), got = tp.content.textContent.replace(/\s+/g, '');
    if (src !== got) throw new Error('ตัวอักษรในชุดไม่ตรงกับตัวบท');
    return joined;
  });
}
function pr39Run(job) {
  var el = job.el, n = job.secs.length, nb = Math.ceil(n / PR39.batch);
  var step = function () {
    if (job.dead) return;
    if (job.i >= nb) return pr39Finish(job);
    var b = job.i, tries = 0;
    var attempt = function () {
      pr39Batch(job, b * PR39.batch).then(function (html) {
        if (job.dead) return;
        job.parts[b] = html; job.i = b + 1;
        pr39Prog(el, 5 + 80 * job.i / nb, 'ประมวลผลชุดที่ ' + job.i + ' / ' + nb + ' (' + fmtN(Math.min(n, job.i * PR39.batch)) + ' / ' + fmtN(n) + ' มาตรา) · ตรวจครบถ้วนแล้ว');
        setTimeout(step, 0);   // คืนเธรดให้หน้าเว็บระหว่างชุด
      }).catch(function (e) {
        if (job.dead) return;
        if (++tries < 3) { pr39Prog(el, 5 + 80 * b / nb, 'ชุดที่ ' + (b + 1) + ' ขัดข้อง (' + (e && e.message || e) + ') · ลองใหม่ครั้งที่ ' + tries, 'bad'); setTimeout(attempt, 600 * tries); return; }
        pr39Prog(el, 5 + 80 * b / nb, 'หยุดที่ชุดที่ ' + (b + 1) + ' / ' + nb + ': ' + (e && e.message || e) + ' · กด “ทำต่อจากชุดที่ค้าง” เพื่อทำต่อ (ชุดที่เสร็จแล้วไม่ต้องทำซ้ำ)', 'bad');
        el.querySelector('[data-r39]').hidden = false;
      });
    };
    attempt();
  };
  step();
}
function pr39Finish(job) {
  var el = job.el;
  pr39Prog(el, 88, 'รวมเอกสารตามลำดับมาตราและฝังแบบอักษร…');
  Promise.all([pdfFonts14(), typeof qr21 === 'function' ? qr21().catch(function () { return ''; }) : Promise.resolve('')]).then(function (x) {
    if (job.dead) return;
    var html = pr39DocHtml(job, job.parts.join(''), x[0], x[1]);
    job.html = html;
    var fr = el.querySelector('iframe');
    pr39Prog(el, 92, 'จัดหน้าเอกสาร A4…');
    fr.onload = function () {
      var d = fr.contentWindow.document, fonts = d.fonts;
      var check = function () {
        if (job.dead) return;
        var got = d.querySelectorAll('.sec').length;
        if (got !== job.secs.length) { pr39Prog(el, 92, 'ตรวจเอกสารไม่ผ่าน: พบ ' + got + ' จาก ' + job.secs.length + ' มาตรา · กรุณากดทำต่อ', 'bad'); job.i = 0; job.parts = []; el.querySelector('[data-r39]').hidden = false; return; }
        pr39Prog(el, 100, 'เอกสารพร้อมพิมพ์ · ' + fmtN(got) + ' มาตรา ครบถ้วนตามที่เลือก · กด “พิมพ์ / บันทึกเป็น PDF” แล้วเลือกปลายทาง “บันทึกเป็น PDF”', 'ok');
        el.querySelector('[data-p39]').disabled = false;
        toast('จัดเอกสารเสร็จแล้ว', fmtN(got) + ' มาตรา พร้อมพิมพ์', 'ok');
      };
      var t = setTimeout(check, 6000);
      if (fonts && fonts.ready) fonts.ready.then(function () { clearTimeout(t); check(); });
    };
    fr.srcdoc = html;
  }).catch(function (e) { pr39Prog(el, 88, 'เตรียมแบบอักษรไม่สำเร็จ: ' + (e && e.message || e) + ' · กรุณากดทำต่อ', 'bad'); job.i = Math.ceil(job.secs.length / PR39.batch); el.querySelector('[data-r39]').hidden = false; });
}
function pr39IsIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
function pr39DoPrint(job) {
  var fr = job.el.querySelector('iframe');
  if (pr39IsIOS()) {   // Safari บน iPad/iPhone พิมพ์เนื้อหาในกรอบย่อยไม่ได้ → เปิดเอกสารในแท็บใหม่แล้วสั่งพิมพ์
    var w = window.open('', '_blank');
    if (w) { w.document.open(); w.document.write(job.html.replace('</body>', '<script>setTimeout(function(){print()},900)<\/script></body>')); w.document.close(); return; }
  }
  try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { toast('ไม่สามารถเปิดหน้าพิมพ์ได้', 'กรุณาอนุญาตป๊อปอัปแล้วลองใหม่', 'warn'); }
}

/* ---------- หน้าต่างเลือกขอบเขตการพิมพ์ (Print All) ---------- */
function pr39Secs(l) { return (SECS_BY_LAW[l.id] || []).slice(); }
function pr39LawOptions(cur) {
  var all = (S.catalog && S.catalog.laws) || [];
  var codes = [['K01', 'ประมวลกฎหมายแพ่งและพาณิชย์'], ['K02', 'ประมวลกฎหมายอาญา'], ['K03', 'ประมวลกฎหมายวิธีพิจารณาความแพ่ง'], ['K04', 'ประมวลกฎหมายวิธีพิจารณาความอาญา']].filter(function (c) { return LAWS[c[0]]; });
  var other = all.filter(function (l) { return l.cat === 'ประมวลกฎหมาย' && ['K01', 'K02', 'K03', 'K04'].indexOf(l.id) < 0; });
  var cons = all.filter(function (l) { return l.cat === 'รัฐธรรมนูญ'; });
  var o = function (id, t) { return '<option value="' + esc(id) + '"' + (id === cur ? ' selected' : '') + '>' + esc(t) + '</option>'; };
  var h2 = '<optgroup label="ประมวลกฎหมายหลัก">' + codes.map(function (c) { return o(c[0], c[1]); }).join('') + '</optgroup>';
  if (other.length) h2 += '<optgroup label="ประมวลกฎหมายอื่น">' + other.map(function (l) { return o(l.id, l.title); }).join('') + '</optgroup>';
  if (cons.length) h2 += '<optgroup label="รัฐธรรมนูญ">' + cons.map(function (l) { return o(l.id, l.title); }).join('') + '</optgroup>';
  var L = LAWS[cur]; if (L && !codes.some(function (c) { return c[0] === cur; }) && other.indexOf(L) < 0 && cons.indexOf(L) < 0) h2 = '<optgroup label="ฉบับที่เปิดอยู่">' + o(L.id, L.title) + '</optgroup>' + h2;
  return h2;
}
function pr39Picker(l0, preset) {
  var st = { law: l0, mode: (preset && preset.mode) || 'all', sel: {}, q: '', shown: 300 };
  if (preset && preset.sec) st.sel[preset.sec] = 1;
  modal({ title: preset && preset.kind === 'mind' ? 'พิมพ์ Mind Map' : 'สั่งพิมพ์กฎหมาย', sub: 'เลือกกฎหมายและขอบเขตการจัดพิมพ์ · เรียงตามลำดับมาตรา', icon: 'download', wide: true, ok: 'ยืนยันการพิมพ์', cancel: 'ยกเลิก',
    html: '<div class="pp39"><div class="law39"><label class="small muted" for="pp39L">กฎหมาย</label><select id="pp39L">' + pr39LawOptions(l0.id) + '</select>' +
      '<div class="row" style="margin-top:6px"><div class="input grow">' + ic('search') + '<input id="pp39A" placeholder="หรือค้นหาชื่อพระราชบัญญัติ / กฎหมายอื่นที่มีในระบบ"></div></div><div id="pp39AR" class="col" style="margin-top:4px"></div></div>' +
      '<div class="seg39" role="radiogroup" aria-label="ขอบเขตการพิมพ์">' +
      [['one', 'พิมพ์รายมาตรา'], ['multi', 'พิมพ์หลายมาตราที่เลือก'], ['range', 'พิมพ์ตามช่วงเลขมาตรา'], ['head', 'พิมพ์ทั้งหมวด'], ['all', 'พิมพ์ทั้งฉบับ']].map(function (x) { return '<label data-m="' + x[0] + '"><input type="radio" name="pp39m" value="' + x[0] + '"><span>' + x[1] + '</span></label>'; }).join('') +
      '</div><div id="pp39O"></div><div class="cnt" id="pp39N" aria-live="polite"></div></div>',
    onOpen: function (m) {
      var box = $('#pp39O', m), cnt = $('#pp39N', m);
      var paint = function () {
        var l = st.law, secs = pr39Secs(l);
        $$('.seg39 label', m).forEach(function (b) { var on2 = b.getAttribute('data-m') === st.mode; b.classList.toggle('on', on2); b.querySelector('input').checked = on2; });
        if (!secs.length) { box.innerHTML = '<div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังโหลดตัวบท…</div></div>'; cnt.textContent = ''; ensureLaw(l.id).then(function () { if (m.isConnected) paint(); }); return; }
        var opt = function (s, i) { return '<option value="' + i + '">' + esc(pr39SecLabel(s) + (s.name && !/^มาตรา/.test(s.name) ? ' ' + s.name : '')).slice(0, 90) + '</option>'; };
        var heads = []; secs.forEach(function (s) { var hh = s.head || 'ไม่ระบุหมวด'; if (!heads.length || heads[heads.length - 1].h !== hh) heads.push({ h: hh, from: secs.indexOf(s), n: 0 }); heads[heads.length - 1].n++; });
        if (st.mode === 'one') box.innerHTML = '<select id="pp39One">' + secs.map(opt).join('') + '</select>';
        else if (st.mode === 'range') box.innerHTML = '<div class="two"><div><label class="small muted">ตั้งแต่</label><select id="pp39F">' + secs.map(opt).join('') + '</select></div><div><label class="small muted">ถึง</label><select id="pp39T">' + secs.map(opt).join('') + '</select></div></div>';
        else if (st.mode === 'head') box.innerHTML = '<select id="pp39H">' + heads.map(function (x, i) { return '<option value="' + i + '">' + esc(thd(x.h)) + ' (' + fmtN(x.n) + ' มาตรา)</option>'; }).join('') + '</select>';
        else if (st.mode === 'multi') box.innerHTML = '<div class="row" style="gap:6px;flex-wrap:wrap"><div class="input grow">' + ic('search') + '<input id="pp39Q" placeholder="ค้นหาเลขมาตราหรือคำในตัวบท" value="' + esc(st.q) + '"></div><button type="button" class="btn sm" data-pa="1">' + ic('check') + ' เลือกที่แสดง</button><button type="button" class="btn sm" data-pa="0">' + ic('x') + ' ล้าง</button></div><div class="lst" id="pp39List"></div>';
        else box.innerHTML = '<p class="small muted">พิมพ์ทุกมาตราของ ' + esc(l.title) + ' เรียงตามลำดับมาตรา (ประมวลผลเป็นชุดพร้อมแถบความคืบหน้า หน้าเว็บไม่ค้าง)</p>';
        if (st.mode === 'one' && st.one != null) $('#pp39One', m).value = st.one;
        if (st.mode === 'range') { $('#pp39F', m).value = st.f != null ? st.f : 0; $('#pp39T', m).value = st.t != null ? st.t : Math.min(secs.length - 1, 9); }
        if (st.mode === 'multi') paintList();
        count();
      };
      var filtered = function () {
        var secs = pr39Secs(st.law), v = st.q.trim(); if (!v) return secs;
        if (typeof v29FindSecs === 'function' && typeof v29Parse === 'function') { try { return v29FindSecs(secs, v29Parse(v)); } catch (e) {} }
        var q = norm(thaiDigitsToArabic(v)); return secs.filter(function (s) { return norm(thaiDigitsToArabic(s.no + ' ' + (s.name || '') + ' ' + s.text)).indexOf(q) > -1; });
      };
      var paintList = function () {
        var lst = $('#pp39List', m); if (!lst) return;
        var list = filtered();
        lst.innerHTML = list.slice(0, st.shown).map(function (s) { return '<label><input type="checkbox" data-sid="' + esc(s.id) + '"' + (st.sel[s.id] ? ' checked' : '') + '><span><b>' + esc(pr39SecLabel(s)) + '</b> ' + esc((s.name && !/^มาตรา/.test(s.name) ? s.name : String(s.text || '').slice(0, 80))) + '</span></label>'; }).join('') +
          (list.length > st.shown ? '<button type="button" class="btn sm block" data-more39 style="margin:8px 0">แสดงเพิ่ม (' + fmtN(list.length - st.shown) + ')</button>' : '') + (list.length ? '' : '<p class="small muted">ไม่พบมาตราที่ค้นหา</p>');
      };
      var picked = function () {
        var secs = pr39Secs(st.law); if (!secs.length) return [];
        if (st.mode === 'one') { var i = +($('#pp39One', m) || {}).value || 0; st.one = i; return [secs[i]]; }
        if (st.mode === 'range') { var a = +$('#pp39F', m).value, b = +$('#pp39T', m).value; st.f = a; st.t = b; if (a > b) { var c = a; a = b; b = c; } return secs.slice(a, b + 1); }
        if (st.mode === 'head') { var hi = +$('#pp39H', m).value, hs = []; secs.forEach(function (s) { var hh = s.head || 'ไม่ระบุหมวด'; if (!hs.length || hs[hs.length - 1].h !== hh) hs.push({ h: hh, list: [] }); hs[hs.length - 1].list.push(s); }); st.hlabel = hs[hi] ? thd(hs[hi].h) : ''; return hs[hi] ? hs[hi].list : []; }
        if (st.mode === 'multi') return secs.filter(function (s) { return st.sel[s.id]; });
        return secs;
      };
      var count = function () { var n = picked().length; cnt.textContent = n ? 'จะพิมพ์ ' + fmtN(n) + ' มาตรา' : 'ยังไม่ได้เลือกมาตรา'; };
      m.addEventListener('change', function (e) {
        var t = e.target;
        if (t.name === 'pp39m') { st.mode = t.value; paint(); return; }
        if (t.id === 'pp39L') { st.law = LAWS[t.value]; st.sel = {}; st.q = ''; paint(); return; }
        if (t.getAttribute('data-sid')) { if (t.checked) st.sel[t.getAttribute('data-sid')] = 1; else delete st.sel[t.getAttribute('data-sid')]; }
        count();
      });
      on(m, 'click', '[data-pa]', function (e, b) { var v = b.getAttribute('data-pa') === '1'; if (v) filtered().slice(0, st.shown).forEach(function (s) { st.sel[s.id] = 1; }); else st.sel = {}; paintList(); count(); });
      on(m, 'click', '[data-more39]', function () { st.shown += 300; paintList(); });
      on(m, 'click', '[data-law39]', function (e, b) { var L = LAWS[b.getAttribute('data-law39')]; if (!L) return; st.law = L; st.sel = {}; st.q = ''; var sel = $('#pp39L', m); sel.innerHTML = pr39LawOptions(L.id); $('#pp39AR', m).innerHTML = ''; $('#pp39A', m).value = ''; paint(); });
      m.addEventListener('input', debounce(function (e) {
        if (e.target.id === 'pp39Q') { st.q = e.target.value; st.shown = 300; paintList(); }
        if (e.target.id === 'pp39A') {
          var v = e.target.value.trim(), out = $('#pp39AR', m), pool = (S.catalog && S.catalog.laws) || [];
          if (!v) { out.innerHTML = ''; return; }
          var res = typeof v29FindLaws === 'function' ? v29FindLaws(pool, v) : pool.filter(function (l) { return norm(l.title).indexOf(norm(v)) > -1; });
          out.innerHTML = res.slice(0, 8).map(function (l) { return '<button type="button" class="law-item" data-law39="' + esc(l.id) + '"><span class="grow"><span class="li-t">' + esc(l.title) + '</span><br><span class="li-s">' + esc(l.cat || '') + ' · ' + fmtN(l.n || 0) + ' มาตรา</span></span></button>'; }).join('') || '<p class="small muted">ไม่พบกฎหมายชื่อนี้</p>';
        }
      }, 200));
      paint();
      if (preset && preset.sec) { var secs = pr39Secs(st.law), i = secs.findIndex(function (s) { return s.id === preset.sec; }); if (i > -1 && $('#pp39One', m)) { $('#pp39One', m).value = i; count(); } }
      st.picked = picked;
    },
    onOk: function () {
      var list = st.picked ? st.picked() : [];
      if (!list.length) { toast('กรุณาเลือกอย่างน้อย 1 มาตรา', '', 'warn'); return false; }
      var lbl = { one: pr39SecLabel(list[0]), multi: 'มาตราที่เลือก', range: pr39SecLabel(list[0]) + ' – ' + pr39SecLabel(list[list.length - 1]).replace(/^มาตรา /, ''), head: st.hlabel || 'ทั้งหมวด', all: 'ทั้งฉบับ' }[st.mode];
      setTimeout(function () { (preset && preset.kind === 'mind' && typeof mm39Start === 'function' ? mm39Start : pr39Start)(st.law, list, lbl); }, 320);
      return true;
    } });
}

/* ---------- เชื่อมเข้ากับปุ่มเดิม: “พิมพ์ PDF” ของกฎหมาย → หน้าต่างเลือกขอบเขตใหม่ ---------- */
printThaiLaw = function (l) {
  if (!l) return;
  if (!LAW_LOADED[l.id] && !(SECS_BY_LAW[l.id] || []).length) { ensureLaw(l.id).then(function (ok) { if (ok) pr39Picker(l); }); return; }
  pr39Picker(l);
};
/* ปุ่มสั่งพิมพ์ข้างแต่ละมาตรา: พิมพ์เฉพาะมาตรานั้นทันที (ไม่โหลด/ไม่ประมวลผลกฎหมายฉบับอื่น) */
function pr39PrintOne(id) {
  var s = SECS[id], l = s && LAWS[s.law];
  if (!s || !l) { toast('ไม่พบมาตรานี้', '', 'warn'); return; }
  pr39Start(l, [s], pr39SecLabel(s));
}
cardHtml = (function (base) {
  return function (s) {
    var out = base.apply(this, arguments);
    return out.replace('<span class="open-hint">', '<button class="cbtn pr39-sec" data-act="print39" aria-label="สั่งพิมพ์มาตรา ' + esc(s.no) + '">' + ic(ICONS.printer ? 'printer' : 'download') + '<span>สั่งพิมพ์</span></button><span class="open-hint">');
  };
})(cardHtml);
if (typeof docSecHtml === 'function') docSecHtml = (function (base) {
  return function (s) {
    var out = base.apply(this, arguments);
    if (s.no === 'ฉบับเต็ม') return out;
    return out.replace('</h4>', '<button class="btn sm pr39-sec" data-print39="' + esc(s.id) + '" aria-label="สั่งพิมพ์มาตรา ' + esc(s.no) + '">' + ic(ICONS.printer ? 'printer' : 'download') + ' สั่งพิมพ์</button></h4>');
  };
})(docSecHtml);
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-act="print39"],[data-print39]'); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  var id = b.getAttribute('data-print39') || (b.closest('.flip') || {}).getAttribute && b.closest('.flip').getAttribute('data-id');
  if (id) pr39PrintOne(id);
}, true);
/* ปุ่มพิมพ์ทั้งหมดของกฎหมาย: ป้ายชัดเจน */
(function () {
  var base = renderLaw;
  renderLaw = function (box, l) {
    var r = base.apply(this, arguments);
    var pb = document.getElementById('lawPrint');
    if (pb && !pb.getAttribute('data-v39')) { pb.setAttribute('data-v39', '1'); pb.innerHTML = ic(ICONS.printer ? 'printer' : 'download') + ' พิมพ์ทั้งหมด / เลือกมาตรา'; }
    return r;
  };
})();
</script>
