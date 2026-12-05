<script>
/* ==========================================================================
   v30 — อธิบายกฎหมายไทย: คำอธิบายรายมาตรา 7 ส่วน (แสดงทันทีจากที่เก็บถาวร)
   - แสดงตัวบททันที แล้ววางคำอธิบายทีละช่วง (A: ส่วน 1–3 · B: ส่วน 4–5 · C: ส่วน 6–7)
   - เก็บคำอธิบายที่เปิดแล้วไว้ในเครื่อง → เปิดซ้ำ/ย้อนกลับได้ทันที · เตรียมมาตราถัดไปไว้ล่วงหน้า
   - ภาพประกอบการ์ตูน 2D อยู่ถัดจาก “ข้อควรระวัง” · กรอบคำพูดภาษาไทยวาดด้วย SVG (ไม่ล้นกรอบ ไม่บังใบหน้า)
   - โจทย์ฝึกวินิจฉัย: ธงคำตอบตามหลักส่วนที่ 6 (วินิจฉัย) และส่วนที่ 7 (บทสรุป)
   ========================================================================== */
var EX30C = { mem: {}, inflight: {} };
var EX30_NAMES = ['', 'เจตนารมณ์ของมาตรา มุมมองนักวิชาการ และรากฐานทางปรัชญากฎหมาย', 'ถ้อยคำสำคัญ ลักษณะเฉพาะ และการเชื่อมโยงกฎหมายอื่น',
  'การใช้งานแยกทีละวรรค และเจาะลึกทีละอนุมาตรา', 'การแกะรอยคำพิพากษาศาลฎีกา', 'ตัวอย่างเปรียบเทียบข้อแตกต่าง 2 กรณี', 'การวินิจฉัยกฎหมายและการตรวจสอบความครบถ้วน', 'บทสรุป'];
(function () {
  var st = document.createElement('style');
  st.textContent = [
    '.ex30{max-width:900px;margin:0 auto}.ex30 section{margin:0 0 18px}.ex30 h3{font-size:1.08rem;margin:0 0 8px;display:flex;gap:8px;align-items:baseline}',
    '.ex30 h3 .no{flex:none;display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;background:#0f172a;color:#fff;font-size:.85rem}',
    '.ex30 h4{font-size:1rem;margin:12px 0 6px;color:var(--ink,#0f172a)}',
    '.ex30 p{line-height:1.9;margin:0 0 10px;text-align:justify;text-align-last:left;overflow-wrap:anywhere}',
    '.ex30 .ex30-wait{display:flex;gap:10px;align-items:center;color:var(--muted,#64748b);font-size:.92rem;padding:10px 12px;border:1px dashed var(--line,#dbe3ee);border-radius:12px}',
    '.ex30 .ex30-figs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:14px}',
    '.ex30 .ex30-pair{grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:14px}',
    '.ex30 figure{margin:0;border:1px solid var(--line,#dbe3ee);border-radius:14px;overflow:hidden;background:var(--card,#fff)}',
    '.ex30 figure .ex30-img{position:relative;aspect-ratio:3/2;background:#eef2f7}',
    '.ex30 figure .ex30-img img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}',
    '.ex30 figure .ex30-img svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}',
    '.ex30 figure .ex30-ph{position:absolute;inset:0;display:grid;place-items:center;color:var(--muted,#64748b);font-size:.9rem;text-align:center;padding:12px}',
    '.ex30 figcaption{padding:10px 12px;font-size:.92rem;line-height:1.7}.ex30 figcaption b{display:block;margin-bottom:2px}',
    '.ex30 .tag-yes{color:#166534}.ex30 .tag-no{color:#9a3412}',
    '.ex30 .ex30-ans{border-left:3px solid #16a34a;padding-left:12px;margin-top:10px}',
    '[data-perf-tier="lite"] .ex30 figure{box-shadow:none}'
  ].join('');
  document.head.appendChild(st);
})();
function ex30Load(id, part) { try { var v = localStorage.getItem('tll.ex30.' + part + '.' + id); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
function ex30Save(id, part, d) {
  try {
    var k = 'tll.ex30.' + part + '.' + id, ix = JSON.parse(localStorage.getItem('tll.ex30.ix') || '[]').filter(function (x) { return x !== k; });
    ix.push(k); while (ix.length > 90) localStorage.removeItem(ix.shift());
    localStorage.setItem(k, JSON.stringify(d)); localStorage.setItem('tll.ex30.ix', JSON.stringify(ix));
  } catch (e) { try { localStorage.removeItem('tll.ex30.ix'); } catch (x) {} }
}
/* ดึงคำอธิบายหนึ่งช่วง (หน่วยความจำ → เครื่อง → เซิร์ฟเวอร์) */
function ex30Part(id, part, peek) {
  var k = part + '|' + id;
  if (EX30C.mem[k]) return Promise.resolve(EX30C.mem[k]);
  var local = ex30Load(id, part); if (local) { EX30C.mem[k] = local; return Promise.resolve(local); }
  if (EX30C.inflight[k] && !peek) return EX30C.inflight[k];
  var p = api('ex30', { secId: id, part: part, peek: peek ? 1 : '' }, { timeout: 300000, noRetry: true }).then(function (r) {
    if (r && r.data) { EX30C.mem[k] = r.data; ex30Save(id, part, r.data); return r.data; }
    return null;
  });
  if (!peek) { EX30C.inflight[k] = p; p.then(function () { delete EX30C.inflight[k]; }, function () { delete EX30C.inflight[k]; }); }
  return p;
}
function ex30P(t) { return String(t || '').split(/\n{1,}/).map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join(''); }
function ex30Arr(a) { return Array.isArray(a) ? a : (a ? [{ h: '', t: String(a) }] : []); }
function ex30Sec(n, items) {
  return '<section class="ex30-p' + n + '"><h3><span class="no">' + n + '</span><span>' + esc(EX30_NAMES[n]) + '</span></h3>' +
    ex30Arr(items).map(function (x) { return (x.h ? '<h4>' + esc(x.h) + '</h4>' : '') + ex30P(x.t || x.text || ''); }).join('') + '</section>';
}
function ex30Wait(msg) { return '<div class="ex30-wait"><span class="sp21 sm"></span><span>' + esc(msg) + '</span></div>'; }

/* ---------- กรอบคำพูดมังงะ (SVG) ---------- */
function ex30Wrap(text, max) {
  var seg = (typeof Intl !== 'undefined' && Intl.Segmenter) ? Array.from(new Intl.Segmenter('th', { granularity: 'word' }).segment(text), function (s) { return s.segment; }) : String(text).split(/(\s+)/);
  var lines = [], cur = '';
  seg.forEach(function (w) { if ((cur + w).length > max && cur.trim()) { lines.push(cur.trim()); cur = w.trim(); } else cur += w; });
  if (cur.trim()) lines.push(cur.trim());
  return lines.slice(0, 4);
}
function ex30Bubbles(list) {
  var W = 600, H = 400, out = '';
  (list || []).slice(0, 2).forEach(function (b, i) {
    var side = b.side === 'right' || (!b.side && i === 1) ? 'right' : 'left';
    var lines = ex30Wrap(String(b.text || '').slice(0, 60), 15), fs = 19, lh = 26, pad = 14;
    var who = String(b.who || '').slice(0, 18);
    var tw = Math.min(250, Math.max.apply(null, lines.map(function (l) { return l.length * fs * 0.62; }).concat([who.length * 13 * 0.62, 90]))), bw = tw + pad * 2, bh = lines.length * lh + pad * 2 + (who ? 18 : 0);
    var x = side === 'left' ? 14 : W - bw - 14, y = 12, tx = side === 'left' ? x + bw * 0.62 : x + bw * 0.38;
    out += '<g><path d="M' + (tx - 14) + ',' + (y + bh - 2) + ' L' + (tx + (side === 'left' ? 30 : -30)) + ',' + (y + bh + 34) + ' L' + (tx + 14) + ',' + (y + bh - 2) + ' Z" fill="#fff" stroke="#111" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + bh + '" rx="22" fill="#fff" stroke="#111" stroke-width="2.5"/>' +
      '<rect x="' + (tx - 12) + '" y="' + (y + bh - 4) + '" width="24" height="5" fill="#fff"/>' +
      (who ? '<text x="' + (x + pad) + '" y="' + (y + pad + 12) + '" font-size="13" font-weight="700" fill="#475569" font-family="Sarabun,TH Sarabun New,sans-serif">' + esc(who) + '</text>' : '') +
      lines.map(function (l, k) { return '<text x="' + (x + pad) + '" y="' + (y + pad + (who ? 18 : 0) + fs + k * lh) + '" font-size="' + fs + '" fill="#0f172a" font-family="Sarabun,TH Sarabun New,sans-serif">' + esc(l) + '</text>'; }).join('') + '</g>';
  });
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + out + '</svg>';
}
function ex30Figs(id, c) {
  var il = (c && c.illus) || []; if (!il.length) return '';
  var fig = function (it, i) {
    var tag = it.kind === 'yes' ? '<span class="tag-yes">กรณีเข้าข่ายตามมาตรานี้</span> · ' : it.kind === 'no' ? '<span class="tag-no">กรณีที่มีข้อแตกต่างและไม่เข้าข่าย</span> · ' : '';
    return '<figure data-ex30img="' + i + '"><div class="ex30-img"><div class="ex30-ph">ภาพประกอบ: ' + esc(it.label || '') + '</div></div>' +
      '<figcaption><b>' + tag + esc(it.label || '') + '</b>' + esc(it.caption || '') + '</figcaption></figure>';
  };
  var pair = il.map(function (it, i) { return [it, i]; }).filter(function (x) { return x[0].kind === 'yes' || x[0].kind === 'no'; });
  var rest = il.map(function (it, i) { return [it, i]; }).filter(function (x) { return x[0].kind !== 'yes' && x[0].kind !== 'no'; });
  return '<section class="ex30-ill"><h3>' + ic('image') + '<span>ภาพประกอบ</span></h3><div class="ex30-figs">' + rest.map(function (x) { return fig(x[0], x[1]); }).join('') +
    (pair.length ? '<div class="ex30-pair">' + pair.map(function (x) { return fig(x[0], x[1]); }).join('') + '</div>' : '') + '</div></section>';
}
function ex30LoadImgs(box, id, c) {
  var figs = $$('[data-ex30img]', box); if (!figs.length) return;
  var go = function (f) {
    if (f.__ld) return; f.__ld = 1;
    var i = Number(f.getAttribute('data-ex30img')), it = c.illus[i] || {}, holder = f.querySelector('.ex30-img');
    var k = 'tll.ex30img.' + id + '.' + i;
    api('ex30img', { secId: id, i: i }, { timeout: 180000, noRetry: true }).then(function (r) {
      if (!holder.isConnected) return;
      holder.innerHTML = '<img alt="' + esc(it.label || 'ภาพประกอบ') + '" loading="lazy" decoding="async" src="data:' + esc(r.mime || 'image/png') + ';base64,' + r.b64 + '">' + ex30Bubbles(it.bubbles);
    }).catch(function (e) { if (holder.isConnected) { var ph = holder.querySelector('.ex30-ph'); if (ph) ph.textContent = (e && e.msg) || 'ยังแสดงภาพประกอบไม่ได้'; } });
  };
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (ents) { ents.forEach(function (en) { if (en.isIntersecting) { io.unobserve(en.target); go(en.target); } }); }, { rootMargin: '300px' });
    figs.forEach(function (f) { io.observe(f); });
  } else figs.forEach(go);
}

/* ---------- หน้าแสดงคำอธิบาย ---------- */
function ex30Render(box, head, pager, s, l) {
  var id = s.id;
  var html = function (A, B, C, msg) {
    return head + pager + '<article class="panel ex19 ex30">' +
      '<div class="ex19-h"><button class="btn sm k ex21-print" id="ex30Print"' + (A ? '' : ' disabled') + '>' + ic('download') + ' พิมพ์ PDF</button><span class="st-badge">' + ic('book') + ' อธิบายกฎหมายไทย</span><h2>' + esc(lawShort(l)) + ' มาตรา ' + esc(s.no) + '</h2><div class="small muted">' + esc(l.title || '') + '</div></div>' +
      '<section><h3>ตัวบท</h3><div class="ex19-text">' + lawHtml(s.text) + '</div></section>' +
      (A ? ex30Sec(1, A.p1) + ex30Sec(2, A.p2) + ex30Sec(3, A.p3) : ex30Wait(msg || 'กำลังเรียบเรียงคำอธิบาย ส่วนที่ 1–3')) +
      (A ? (B ? ex30Sec(4, B.p4) + ex30Sec(5, B.p5) : ex30Wait('กำลังเรียบเรียงคำอธิบาย ส่วนที่ 4–5')) : '') +
      (A && B ? (C ? ex30Sec(6, C.p6) + ex30Sec(7, C.p7) + (C.notes ? '<section><h3>' + ic('alert') + '<span>ข้อควรระวัง</span></h3>' + ex30P(C.notes) + '</section>' : '') + ex30Figs(id, C) +
        (C.quiz ? '<section class="ex19-quiz"><h3>' + ic('edit') + '<span>โจทย์ฝึกวินิจฉัย (ตัวละครสมมุติ)</span></h3>' + ex30P(C.quiz.scenario) + '<p><b>คำถาม</b> ' + esc(C.quiz.question || '') + '</p>' +
          '<button class="btn k" id="ex30Ans">' + ic('eye') + ' แสดงคำตอบ</button><div class="ex30-ans" hidden><h4>ธงคำตอบ</h4><h4>วินิจฉัย</h4>' + ex30P(C.quiz.analysis) + '<h4>บทสรุป</h4>' + ex30P(C.quiz.conclusion) + '</div></section>' : '')
        : ex30Wait('กำลังเรียบเรียงคำอธิบาย ส่วนที่ 6–7 ข้อควรระวัง และภาพประกอบ')) : '') +
      '<p class="tiny muted ex19-note">คำอธิบายนี้เรียบเรียงโดยระบบ AI จากตัวบทในฐานข้อมูลของเว็บไซต์ เพื่อการศึกษาเท่านั้น มิใช่คำปรึกษาทางกฎหมาย โปรดตรวจสอบกับตัวบทฉบับทางการและคำพิพากษาฉบับเต็มก่อนนำไปใช้อ้างอิง</p></article>' + pager;
  };
  var st = { A: null, B: null, C: null }, alive = function () { return box.isConnected && S.ui.content.ex19 && S.ui.content.ex19.sec === id; };
  var paint = function (msg) { if (!alive()) return; var y = window.scrollY; box.innerHTML = html(st.A, st.B, st.C, msg); window.scrollTo(0, y); EX30C.last = { s: s, l: l, A: st.A, B: st.B, C: st.C }; if (st.C) ex30LoadImgs(box, id, st.C); };
  /* ช่วงที่มีอยู่แล้วในเครื่อง → แสดงทันที */
  ['A', 'B', 'C'].forEach(function (p) { st[p] = EX30C.mem[p + '|' + id] || ex30Load(id, p); });
  paint();
  var chain = Promise.resolve();
  ['A', 'B', 'C'].forEach(function (p) {
    chain = chain.then(function () {
      if (st[p] || !alive()) return;
      return ex30Part(id, p).then(function (d) { st[p] = d; paint(); });
    });
  });
  chain.then(function () { if (!alive()) return; var all = (SECS_BY_LAW[s.law] || []).slice().sort(secCmp), k = all.indexOf(s), nx = all[k + 1]; if (nx) ['A', 'B', 'C'].forEach(function (p) { ex30Part(nx.id, p, true).catch(function () {}); }); })
    .catch(function (e) { paint((e && e.msg) || 'ยังแสดงคำอธิบายไม่ได้ กรุณาลองอีกครั้ง'); var w = box.querySelector('.ex30-wait'); if (w) w.innerHTML = ic('alert') + ' <span>' + esc((e && e.msg) || 'ยังแสดงคำอธิบายไม่ได้') + '</span> <button class="btn sm" id="ex19Retry">' + ic('refresh') + ' ลองอีกครั้ง</button>'; });
}
(function () {
  var base = ex19Render;
  ex19Render = function (box) {
    var ex = S.ui.content && S.ui.content.ex19;
    if (!ex || !ex.sec || !SECS[ex.sec]) return base.apply(this, arguments);
    var s = SECS[ex.sec], l = LAWS[ex.law] || LAWS[s.law] || {};
    var head = '<div class="ex19-nav"><button class="btn sm ghost" data-ex19back="1">' + ic('arrowL') + ' ย้อนกลับ</button><b>อธิบายกฎหมายไทย</b> <span class="muted small">› ' + esc(ex.cat || '') + ' › ' + esc(lawShort(l)) + ' › มาตรา ' + esc(s.no) + '</span></div>';
    var all = (SECS_BY_LAW[s.law] || []).slice().sort(secCmp), k = all.indexOf(s);
    var pager = '<div class="row ex19-pg">' + (k > 0 ? '<button class="btn sm" data-ex19sec="' + esc(all[k - 1].id) + '">' + ic('arrowL') + ' มาตรา ' + esc(all[k - 1].no) + '</button>' : '<span></span>') + (k < all.length - 1 ? '<button class="btn sm" data-ex19sec="' + esc(all[k + 1].id) + '">มาตรา ' + esc(all[k + 1].no) + ' ' + ic('arrowR') + '</button>' : '') + '</div>';
    ex30Render(box, head, pager, s, l);
  };
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('#ex30Ans');
    if (a) { var box = a.parentNode.querySelector('.ex30-ans'); box.hidden = !box.hidden; a.innerHTML = ic(box.hidden ? 'eye' : 'eyeOff') + (box.hidden ? ' แสดงคำตอบ' : ' ซ่อนคำตอบ'); return; }
    var r = e.target.closest && e.target.closest('#ex19Retry');
    if (r && S.ui.content && S.ui.content.ex19 && S.ui.content.ex19.sec) { ['A', 'B', 'C'].forEach(function (p) { delete EX30C.mem[p + '|' + S.ui.content.ex19.sec]; }); }
    if (e.target.closest && e.target.closest('#ex30Print') && EX30C.last) { e.preventDefault(); ex30Print(EX30C.last); }
  });
})();
function ex30Print(x) {
  var s = x.s, l = x.l || {}, name = lawShort(l) + ' มาตรา ' + s.no;
  var sec = function (n, items) { return '<h3>' + n + '. ' + esc(EX30_NAMES[n]) + '</h3>' + ex30Arr(items).map(function (it) { return (it.h ? '<p class="ni"><b>' + esc(it.h) + '</b></p>' : '') + paras21(it.t || ''); }).join(''); };
  var A = x.A || {}, B = x.B || {}, C = x.C || {};
  return printDoc21({
    title: 'คำอธิบาย ' + name, hdrLeft: name, footLeft: 'คลังกฎหมาย · คำอธิบายกฎหมายรายมาตรา',
    srcNote: 'ตัวบทจากฐานข้อมูลของเว็บไซต์ คำอธิบายเรียบเรียงโดยระบบ AI เพื่อการศึกษา',
    body: '<h2>คำอธิบาย' + esc(l.title || '') + ' มาตรา ' + esc(s.no) + '</h2><h3>ตัวบท</h3>' + paras21(String(s.text || '')) +
      (x.A ? sec(1, A.p1) + sec(2, A.p2) + sec(3, A.p3) : '') + (x.B ? sec(4, B.p4) + sec(5, B.p5) : '') + (x.C ? sec(6, C.p6) + sec(7, C.p7) + (C.notes ? '<h3>ข้อควรระวัง</h3>' + paras21(C.notes) : '') : ''),
    extra: C.quiz ? '<h2>โจทย์ฝึกวินิจฉัย</h2>' + paras21(C.quiz.scenario) + '<p class="pa"><b>คำถาม</b> ' + just21(C.quiz.question || '') + '</p><h2>ธงคำตอบ</h2><h3>วินิจฉัย</h3>' + paras21(C.quiz.analysis || '') + '<h3>บทสรุป</h3>' + paras21(C.quiz.conclusion || '') : ''
  });
}
</script>
