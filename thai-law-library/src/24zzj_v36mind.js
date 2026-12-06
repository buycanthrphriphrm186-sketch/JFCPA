<script>
/* ==========================================================================
   v36 — Mind Map (แผนผังความคิดรายมาตรา แบบหนังสือสรุปกฎหมาย)
   ปุ่มอยู่ใต้ “เขียนกฎหมาย” ในเมนูหลัก · ขอบเขต 6 หมวด: ป.พ.พ. ป.วิ.พ. ป.อ. ป.วิ.อ.
   รัฐธรรมนูญ และพระราชบัญญัติ (ไม่รวมพระราชกำหนด)
   เนื้อหาทุกกล่องมาจากตัวบทในฐานข้อมูลเท่านั้น (ไม่สร้าง/ไม่สรุปด้วย AI):
     - แถบหัวเรื่อง “ม.X ชื่อมาตรา”
     - วรรค → กล่องละหนึ่งวรรค เชื่อมด้วยลูกศรตามลำดับ
     - บทนิยาม “คำ” หมายความว่า … → กล่องคำ = กล่องความหมาย
     - อนุมาตรา (๑) (๒) … → ลูกศรแตกแขนงจากกล่องวรรคที่อนุมาตรานั้นสังกัด
   ========================================================================== */
var MM36 = { st: { lvl: '', law: '', sec: '', q: '' } };
var MM36_CODES = [['K01', 'ป.พ.พ.', 'ประมวลกฎหมายแพ่งและพาณิชย์'], ['K03', 'ป.วิ.พ.', 'ประมวลกฎหมายวิธีพิจารณาความแพ่ง'], ['K02', 'ป.อ.', 'ประมวลกฎหมายอาญา'], ['K04', 'ป.วิ.อ.', 'ประมวลกฎหมายวิธีพิจารณาความอาญา']];
(function () {
  var css = document.createElement('style'); css.id = 'mm36css';
  css.textContent = [
    '.mm36-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}',
    '.mm36-tile{display:flex;gap:10px;align-items:center;text-align:left;padding:14px;border:1px solid var(--line,#e2e8f0);border-radius:14px;background:var(--card,#fff);cursor:pointer;color:inherit;font:inherit}',
    '.mm36-tile .mi{flex:none}.mm36-tile b{display:block}',
    '.mm36-toc{border:1px solid #94a3b8;border-radius:6px;padding:12px 14px;background:var(--card,#fff)}',
    '.mm36-toc button{display:flex;gap:12px;width:100%;text-align:left;background:none;border:0;padding:6px 2px;border-bottom:1px dashed #e2e8f0;cursor:pointer;color:inherit;font:inherit}',
    '.mm36-toc button .no{flex:none;min-width:84px;font-weight:600}',
    '.mm36{font-size:16px;line-height:1.7;color:#111;background:#fff;padding:14px;border-radius:10px;border:1px solid #cbd5e1}',
    '.mm36-hd{background:#9ca3af;color:#111;font-weight:700;text-align:center;padding:8px 12px;border-radius:4px;margin-bottom:14px}',
    '.mm36-p{display:flex;align-items:flex-start;gap:0;margin:0 0 4px}',
    '.mm36-box{border:1.5px solid #475569;border-radius:4px;padding:8px 12px;background:#fff;overflow-wrap:anywhere;white-space:pre-wrap}',
    '.mm36-lab{flex:none;font-size:13px;font-weight:700;color:#334155;margin:0 0 2px}',
    '.mm36-dn{text-align:center;font-size:22px;line-height:1;color:#334155;margin:2px 0}',
    '.mm36-def{display:grid;grid-template-columns:minmax(0,2fr) auto minmax(0,3fr);gap:8px;align-items:center;margin:8px 0}',
    '.mm36-eq{font-size:22px;font-weight:700;color:#334155}',
    '.mm36-br{margin:6px 0 4px 26px;border-left:2px solid #475569;padding-left:0}',
    '.mm36-it{display:flex;align-items:flex-start;margin:6px 0}.mm36-it:before{content:"";flex:none;width:18px;height:2px;background:#475569;margin-top:18px}',
    '.mm36-it>.mm36-box:before{content:"\\25B6";font-size:10px;color:#475569;margin:0 6px 0 -4px}',
    '.mm36-nav{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}',
    '@media (max-width:560px){.mm36-def{grid-template-columns:1fr}.mm36-eq{text-align:center}}'
  ].join('\n');
  document.head.appendChild(css);
})();
I18N.th.mindmap = 'Mind Map';

function mm36Laws(lvl) {
  var all = (S.catalog && S.catalog.laws) || [];
  if (lvl === 'consts') return all.filter(function (l) { return l.cat === 'รัฐธรรมนูญ'; });
  if (lvl === 'acts') return all.filter(function (l) { return typeof v27IsAct === 'function' ? v27IsAct(l) : /^พระราชบัญญัติ/.test(String(l.title || '')); });
  return [];
}
/* แยกตัวบทเป็นโครงสร้าง: วรรค / บทนิยาม / อนุมาตรา (ข้อความตามตัวบททุกตัวอักษร) */
var MM36_ITEM = /^\(?[๐-๙0-9]+\)\s*|^\([ก-ฮ]\)\s*/;
var MM36_DEF = /^[“"]([^”"]{1,80})[”"]\s*(หมายความว่า|หมายความรวมถึง|หมายถึง|ให้หมายความรวมถึง)\s*([\s\S]*)$/;
function mm36Parse(text) {
  var paras = String(text || '').replace(/\r/g, '').split(/\n+/).map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
  var out = [], cur = null;
  paras.forEach(function (para) {
    /* แยกบทนิยามและอนุมาตราภายในวรรคด้วยตัวแยกเดียวกับหน้าอ่านตัวบท/เขียนกฎหมาย */
    var bits = [];
    (typeof v25DefSplit === 'function' ? v25DefSplit(para) : [para]).forEach(function (d) { (typeof splitInlineItems === 'function' ? splitInlineItems(d) : [d]).forEach(function (x) { x = String(x).trim(); if (x) bits.push(x); }); });
    var head = null;
    bits.forEach(function (p, bi) {
      var mk = (MM36_ITEM.exec(p) || [''])[0], body = p.slice(mk.length), d = MM36_DEF.exec(body);
      if (d) { var node = { k: 'def', no: mk.trim(), term: d[1], verb: d[2], mean: d[3], items: [] }; out.push(node); cur = node; return; }
      if (mk && cur && bi > 0) { cur.items.push(p); return; }
      if (bi === 0 || !head) { head = cur = { k: 'para', text: p, items: [] }; out.push(cur); return; }
      cur.items.push(p);
    });
  });
  return out;
}
function mm36Html(l, s) {
  var parts = mm36Parse(s.text), n = 0, h = '';
  h += '<div class="mm36-hd">ม.' + esc(s.no) + (s.name && !/^มาตรา/.test(s.name) ? ' ' + esc(s.name) : '') + '</div>';
  parts.forEach(function (x, i) {
    var items = x.items.length ? '<div class="mm36-br">' + x.items.map(function (t) { return '<div class="mm36-it"><div class="mm36-box">' + esc(t) + '</div></div>'; }).join('') + '</div>' : '';
    if (x.k === 'def') {
      h += '<div class="mm36-def"><div class="mm36-box">' + (x.no ? esc(x.no) + ' ' : '') + '<b>“' + esc(x.term) + '”</b> ' + esc(x.verb) + '</div>' + (x.mean ? '<div class="mm36-eq">=</div><div class="mm36-box">' + esc(x.mean) + '</div>' : '') + '</div>' + items;
    } else {
      if (n) h += '<div class="mm36-dn">↓</div>';
      n++;
      h += '<div class="mm36-lab">วรรค ' + n + '</div><div class="mm36-box">' + esc(x.text) + '</div>' + items;
    }
  });
  if (!parts.length) h += '<div class="mm36-box">' + esc(s.text || '') + '</div>';
  return h;
}

VIEWS.mindmap = function (el) {
  var st = MM36.st;
  el.innerHTML = '<div class="view-head"><div><h1>Mind Map</h1><p class="sub">แผนผังความคิดรายมาตราแบบหนังสือสรุปกฎหมาย: กล่องวรรค บทนิยาม และอนุมาตรา พร้อมลูกศร · ข้อความทุกกล่องมาจากตัวบท</p></div></div><div id="mm36"></div>';
  var box = $('#mm36', el);
  if (!S.catalog) { box.innerHTML = '<div class="skeleton" style="height:80px"></div>'; loadCatalog().then(function () { if (box.isConnected) VIEWS.mindmap(el); }); return; }
  var go = function (o) { Object.assign(st, o); refreshCurrent(); window.scrollTo({ top: 0, behavior: 'instant' }); };
  var back = function (lbl, o) { return '<button class="btn sm ghost" data-mmgo=\'' + esc(JSON.stringify(o)) + '\'>' + ic('arrowL') + ' ' + esc(lbl) + '</button>'; };
  el.onclick = function (e) {
    var b = e.target.closest('[data-mmgo]'); if (b) { go(JSON.parse(b.getAttribute('data-mmgo'))); return; }
    var p = e.target.closest('#mm36Print'); if (p && st.law && st.sec && SECS[st.sec]) { var l = LAWS[st.law], s = SECS[st.sec]; printDoc('Mind Map · ' + (l.title || ''), 'มาตรา ' + s.no, '<style>' + document.getElementById('mm36css').textContent + '.mm36{border:0;padding:0}</style><div class="mm36">' + mm36Html(l, s) + '</div>'); }
  };
  if (!st.law && !st.lvl) {
    box.innerHTML = '<div class="mm36-tiles">' + MM36_CODES.filter(function (c) { return LAWS[c[0]]; }).map(function (c) {
      return '<button class="mm36-tile" data-mmgo=\'' + esc(JSON.stringify({ law: c[0], lvl: 'codes', sec: '', q: '' })) + '\'><span class="mi">' + ic('book') + '</span><span class="grow"><b>' + esc(c[1]) + '</b><span class="small muted">' + esc(c[2]) + ' · ' + fmtN(LAWS[c[0]].n || 0) + ' มาตรา</span></span></button>';
    }).join('') +
      '<button class="mm36-tile" data-mmgo=\'{"lvl":"consts","law":"","sec":"","q":""}\'><span class="mi">' + ic('scale') + '</span><span class="grow"><b>รัฐธรรมนูญ</b><span class="small muted">' + fmtN(mm36Laws('consts').length) + ' ฉบับ</span></span></button>' +
      '<button class="mm36-tile" data-mmgo=\'{"lvl":"acts","law":"","sec":"","q":""}\'><span class="mi">' + ic('file') + '</span><span class="grow"><b>พระราชบัญญัติ</b><span class="small muted">' + fmtN(mm36Laws('acts').length) + ' ฉบับ (ไม่รวมพระราชกำหนด)</span></span></button></div>';
    return;
  }
  if (!st.law) {
    var pool = mm36Laws(st.lvl), name = st.lvl === 'consts' ? 'รัฐธรรมนูญ' : 'พระราชบัญญัติ';
    box.innerHTML = '<div class="mm36-nav">' + back('หมวดหมู่', { lvl: '', law: '', sec: '', q: '' }) + '<b style="align-self:center">' + name + '</b></div>' +
      '<div class="row v18-q"><div class="input grow">' + ic('search') + '<input id="mm36Q" placeholder="ค้นหาชื่อ' + name + '" value="' + esc(st.q) + '"></div></div><div id="mm36R" class="col" style="margin-top:10px"></div>';
    var q = $('#mm36Q', box), res = $('#mm36R', box);
    var paint = function () {
      var v = q.value.trim(); st.q = q.value;
      var list = v ? (typeof v29FindLaws === 'function' ? v29FindLaws(pool, v) : pool.filter(function (l) { return norm(l.title).indexOf(norm(v)) > -1; })) : pool.slice().sort(function (a, b) { return String(a.title).localeCompare(String(b.title), 'th'); });
      res.innerHTML = list.length ? list.slice(0, 150).map(function (l) { return '<button class="law-item" data-mmgo=\'' + esc(JSON.stringify({ law: l.id, sec: '', q: '' })) + '\'><span class="li-ic">' + ic('layers') + '</span><span class="grow"><span class="li-t">' + esc(l.title) + '</span><br><span class="li-s">' + fmtN(l.n || 0) + ' มาตรา</span></span>' + ic('chevR') + '</button>'; }).join('') : '<div class="panel flat"><p class="small muted">ไม่พบ “' + esc(v) + '” ใน' + name + '</p></div>';
    };
    q.addEventListener('input', debounce(paint, 200)); paint();
    return;
  }
  var l = LAWS[st.law]; if (!l) { go({ law: '', sec: '' }); return; }
  if (!LAW_LOADED[l.id]) { box.innerHTML = '<div class="v18-sec v21-ld"><span class="sp21 sm"></span><div class="grow">กำลังโหลดตัวบท…</div></div>'; ensureLaw(l.id).then(function () { if (box.isConnected) refreshCurrent(); }); return; }
  var secs = (SECS_BY_LAW[l.id] || []).slice().sort(secCmp).filter(function (s) { return s.no !== 'ฉบับเต็ม'; });
  var upTo = st.lvl === 'codes' || !st.lvl ? { lvl: '', law: '', sec: '', q: '' } : { lvl: st.lvl, law: '', sec: '' };
  if (!st.sec || !SECS[st.sec]) {
    var sq = st.sq || '';
    box.innerHTML = '<div class="mm36-nav">' + back('ย้อนกลับ', upTo) + '</div><h2 style="margin:0 0 8px">' + esc(l.title) + '</h2>' +
      '<div class="row v18-q"><div class="input grow">' + ic('search') + '<input id="mm36S" placeholder="ค้นหาเลขมาตราหรือคำในตัวบท" value="' + esc(sq) + '"></div></div><div class="mm36-toc" id="mm36T" style="margin-top:10px"></div>';
    var si = $('#mm36S', box), toc = $('#mm36T', box);
    var paintT = function () {
      st.sq = si.value; var v = si.value.trim();
      var list = v ? (typeof v29FindSecs === 'function' ? v29FindSecs(secs, v29Parse(v)) : secs.filter(function (s) { return norm(s.no + ' ' + s.name + ' ' + s.text).indexOf(norm(v)) > -1; })) : secs;
      toc.innerHTML = '<div class="small muted" style="margin-bottom:6px">สารบัญ · ' + fmtN(list.length) + ' มาตรา</div>' + (list.slice(0, 400).map(function (s) { return '<button data-mmgo=\'' + esc(JSON.stringify({ sec: s.id })) + '\'><span class="no">มาตรา ' + esc(s.no) + '</span><span class="grow">' + esc(s.name && !/^มาตรา/.test(s.name) ? s.name : String(s.text || '').slice(0, 70)) + '</span></button>'; }).join('') || '<p class="small muted">ไม่พบมาตราที่ค้นหา</p>');
    };
    si.addEventListener('input', debounce(paintT, 200)); paintT();
    return;
  }
  var s = SECS[st.sec], i = secs.indexOf(s), pv = secs[i - 1], nx = secs[i + 1];
  box.innerHTML = '<div class="mm36-nav">' + back('สารบัญ ' + (l.short || ''), { sec: '' }) +
    (pv ? '<button class="btn sm" data-mmgo=\'' + esc(JSON.stringify({ sec: pv.id })) + '\'>' + ic('arrowL') + ' มาตรา ' + esc(pv.no) + '</button>' : '') +
    (nx ? '<button class="btn sm" data-mmgo=\'' + esc(JSON.stringify({ sec: nx.id })) + '\'>มาตรา ' + esc(nx.no) + ' ' + ic('chevR') + '</button>' : '') +
    '<button class="btn sm" id="mm36Print">' + ic(ICONS.printer ? 'printer' : 'download') + ' พิมพ์ / PDF</button></div>' +
    '<div class="small muted" style="margin-bottom:6px">' + esc(l.title) + '</div><div class="mm36">' + mm36Html(l, s) + '</div>';
};

/* เมนูหลัก: ปุ่ม Mind Map ต่อจาก “เขียนกฎหมาย” พร้อมรายละเอียด */
(function () {
  var baseMenu = openMainMenu;
  openMainMenu = function () {
    var r = baseMenu.apply(this, arguments);
    var list = document.querySelector('.drawer .menu-list'), lw = list && list.querySelector('[data-v="lawwrite"]');
    if (lw && !list.querySelector('[data-v="mindmap"]')) {
      lw.insertAdjacentHTML('afterend', '<button class="menu-item" data-v="mindmap"><span class="mi">' + ic('layers') + '</span><span class="grow"><span class="mt">Mind Map</span><br><span class="ms">แผนผังความคิดรายมาตราแบบหนังสือสรุป: กล่องวรรค บทนิยาม อนุมาตรา พร้อมลูกศร · ป.พ.พ. ป.วิ.พ. ป.อ. ป.วิ.อ. รัฐธรรมนูญ และพระราชบัญญัติ</span></span></button>');
    }
    return r;
  };
})();
</script>
