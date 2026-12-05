<script>
/* ==========================================================================
   v29 — ค้นหาอัจฉริยะ (ใช้ทุกช่องค้นหา เน้น “เสียงกฎหมาย”)
   - ชื่อกฎหมายตรงฉบับ: รองรับคำย่อ (ป.อ. ป.วิ.พ. พ.ร.บ. พรบ คอม …) เลขไทย/อารบิก เว้นวรรค/จุดไม่ตรง
     ปี พ.ศ. และพิมพ์ผิดเล็กน้อย (ถ้าไม่พบแบบตรงทุกคำ ใช้ความคล้ายของตัวอักษร) → ไม่ขึ้น “ไม่พบ” ถ้ามีกฎหมายนั้นจริง
   - เลขมาตราตรงเลข: “มาตรา 4”, “ม.4”, “4 ทวิ”, “4/1”, “ป.อ. 112”, “section 420”
   ========================================================================== */
var V29S = { SUF: 'ทวิ|ตรี|จัตวา|เบญจ|ฉ|สัตต|อัฏฐ|นว|ทศ|เอกาทศ|ทวาทศ|เตรส' };
function v29Dg(s) { return String(s || '').replace(/[๐-๙]/g, function (d) { return String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d)); }); }
function v29N(s) { return v29Dg(s).toLowerCase().replace(/[\s.,'"“”‘’()\-–—_/]+/g, ''); }
function v29NoKey(no) { return v29Dg(no).toLowerCase().replace(/\s+/g, '').replace(/\./g, ''); }
/** แยกคำค้น → { words: [...], no: 'เลขมาตรา' | null, raw } */
function v29Parse(q) {
  var raw = v29Dg(String(q || '').trim()), no = null;
  var re = new RegExp('(?:มาตรา|ม\\.|section|sec\\.?|s\\.)\\s*(\\d+(?:\\s*/\\s*\\d+)?(?:\\s*(?:' + V29S.SUF + '))?)', 'i');
  var m = raw.match(re);
  if (m) { no = m[1]; raw = raw.replace(m[0], ' '); }
  else {
    var m2 = raw.match(new RegExp('(?:^|\\s)(\\d{1,4}(?:\\s*/\\s*\\d+)?(?:\\s*(?:' + V29S.SUF + '))?)\\s*$'));
    // ตัวเลขท้ายคำค้นที่ไม่ใช่ปี พ.ศ. (4 หลักขึ้นต้น 24/25) = เลขมาตรา
    if (m2 && !/^(24|25)\d\d$/.test(m2[1].replace(/\s/g, ''))) { no = m2[1]; raw = raw.slice(0, m2.index) + ' '; }
  }
  var words = [];
  (typeof expandQuery === 'function' ? expandQuery(raw.trim()) : [raw]).slice(0, 4).forEach(function (x, i) { if (i === 0 || x !== raw) words.push(x); });
  return { raw: raw.trim(), no: no ? v29NoKey(no) : null, alts: words.filter(Boolean) };
}
var V29S_STOP = /^(พระราชบัญญัติ|พรบ|พระราชกำหนด|พรก|กฎหมาย|ฉบับ|ฉบับที่|พศ|พุทธศักราช|แห่ง|ว่าด้วย|และ|the|act|law|of)$/;
function v29Tokens(s) { return v29Dg(s).toLowerCase().split(/[\s,]+/).map(function (w) { return w.replace(/[.'"“”()]/g, ''); }).filter(function (w) { return w && !V29S_STOP.test(w); }); }
function v29Hay(l) { return l.__h29 || (l.__h29 = v29N((l.title || '') + ' ' + (l.short || '') + ' ' + (l.year || '') + ' ' + (l.cat || ''))); }
function v29Bi(s) { var o = {}; for (var i = 0; i < s.length - 1; i++) { var b = s.substr(i, 2); o[b] = (o[b] || 0) + 1; } return o; }
function v29Dice(a, b) {
  if (!a || !b) return 0; if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
  var A = v29Bi(a), B = v29Bi(b), n = 0, ta = 0, tb = 0, k;
  for (k in A) { ta += A[k]; if (B[k]) n += Math.min(A[k], B[k]); } for (k in B) tb += B[k];
  return 2 * n / (ta + tb);
}
/** คะแนนความตรงของกฎหมายกับคำค้น (0 = ไม่ตรง) */
function v29LawScore(l, P) {
  if (!P.raw && P.alts.length <= 1) return 1;
  var hay = v29Hay(l), best = 0, t = v29N(l.title);
  P.alts.forEach(function (alt) {
    var nq = v29N(alt), tk = v29Tokens(alt);
    if (!nq) { best = Math.max(best, 1); return; }
    if (t === nq) best = Math.max(best, 100);
    else if (t.indexOf(nq) === 0) best = Math.max(best, 80);
    else if (hay.indexOf(nq) > -1) best = Math.max(best, 60);
    else if (tk.length && tk.every(function (w) { return hay.indexOf(v29N(w)) > -1; })) best = Math.max(best, 40);
  });
  return best;
}
/** ค้นกฎหมายจากรายการ · คืนรายการที่เรียงตามความตรง (มีผลเสมอถ้ามีฉบับที่ใกล้เคียง) */
function v29FindLaws(list, q) {
  var P = typeof q === 'string' ? v29Parse(q) : q;
  if (!P.raw) return list.slice();
  var sc = list.map(function (l) { return [v29LawScore(l, P), l]; }).filter(function (x) { return x[0] > 0; });
  if (!sc.length) {
    // พิมพ์ผิด/สะกดต่าง → ใช้ความคล้ายของตัวอักษร
    var nq = v29N(P.alts[P.alts.length - 1] || P.raw).replace(/^(พระราชบัญญัติ|พรบ)/, '');
    sc = list.map(function (l) {
      var t = v29N(l.title).replace(/^พระราชบัญญัติ/, ''), d = v29Dice(nq, t.slice(0, Math.max(nq.length + 6, 12)));
      for (var i = 0; i + nq.length <= t.length && i < 200; i += 3) d = Math.max(d, v29Dice(nq, t.substr(i, nq.length + 2)));
      return [d * 30, l];
    }).filter(function (x) { return x[0] >= 15; });
  }
  sc.sort(function (a, b) { return b[0] - a[0] || String(a[1].title).length - String(b[1].title).length; });
  return sc.map(function (x) { return x[1]; });
}
/** มาตราที่ตรงคำค้นภายในกฎหมายฉบับเดียว */
function v29FindSecs(secs, q) {
  var P = typeof q === 'string' ? v29Parse(q) : q, raw = String(q && q.raw !== undefined ? q.raw : q || '').trim();
  if (P.no) {
    var exact = secs.filter(function (s) { return v29NoKey(s.no) === P.no; });
    if (exact.length) return exact;
    var pre = secs.filter(function (s) { return v29NoKey(s.no).indexOf(P.no) === 0; });
    if (pre.length) return pre;
  }
  if (!P.raw) return P.no ? [] : secs.slice();
  // ตัวเลขล้วน = เลขมาตรา
  if (/^\d+(?:\/\d+)?$/.test(P.raw)) { var ex = secs.filter(function (s) { return v29NoKey(s.no) === P.raw; }); if (ex.length) return ex; }
  var tk = v29Tokens(P.raw);
  return secs.filter(function (s) { var hay = v29N((s.name || '') + ' ' + (s.text || '') + ' ' + (s.tags || '')); return tk.length ? tk.every(function (w) { return hay.indexOf(v29N(w)) > -1; }) : hay.indexOf(v29N(P.raw)) > -1; });
}

/* ---------- ช่องค้นหาหลักของเว็บไซต์ ---------- */
searchAll = (function (base) {
  return function (q, opt) {
    var r = base.apply(this, arguments);
    try {
      opt = opt || {};
      if (!S.catalog || !String(q || '').trim()) return r;
      var P = v29Parse(q), pool = S.catalog.laws.filter(function (l) { return (!opt.cat || l.cat === opt.cat) && (!opt.year || String(l.year) === String(opt.year)); });
      var laws = P.raw ? v29FindLaws(pool, P) : [];
      if (laws.length) { var seen = {}; r.laws = laws.slice(0, 60).concat(r.laws).filter(function (l) { if (seen[l.id]) return false; seen[l.id] = 1; return true; }); }
      if (P.no && laws.length) {
        var top = laws.slice(0, 3), hits = [];
        top.forEach(function (l) {
          if (!LAW_LOADED[l.id]) { ensureLaw(l.id).then(function () { var qi = document.getElementById('qsIn'); if (qi) qi.dispatchEvent(new Event('input', { bubbles: true })); else if (S.ui && S.ui.view === 'search') refreshCurrent(); }); return; }
          hits = hits.concat(v29FindSecs(SECS_BY_LAW[l.id] || [], { raw: '', no: P.no, alts: [] }));
        });
        if (hits.length) { var sn = {}; r.sections = hits.concat(r.sections).filter(function (s) { if (sn[s.id]) return false; sn[s.id] = 1; return true; }); }
      }
    } catch (e) {}
    return r;
  };
})(searchAll);

/* ---------- เสียงกฎหมาย ---------- */
(function () {
  var baseView = VIEWS.voice;
  var pool = function (lvl) {
    return Object.keys(LAWS).map(function (k) { return LAWS[k]; }).filter(function (l) {
      if (lvl === 'codes') return l.cat === 'ประมวลกฎหมาย'; if (lvl === 'consts') return l.cat === 'รัฐธรรมนูญ'; if (lvl === 'acts') return v27IsAct(l);
      return v18Ok(l.id);
    });
  };
  var row = function (l, no) {
    return '<div class="v18-sec v29-lr"><button class="grow law-item" data-v18law="' + esc(l.id) + '"><span class="li-ic">' + ic('speaker') + '</span><span class="grow"><span class="li-t">' + esc(l.title) + '</span><br><span class="li-s">' + esc(l.cat) + ' · ' + fmtN(l.n || 0) + ' มาตรา</span></span>' + ic('chevR') + '</button>' +
      (no ? '<button class="btn k sm" data-v29play="' + esc(l.id) + '" data-no="' + esc(no) + '">' + ic('play') + ' ฟังมาตรา ' + esc(no) + '</button>' : '') + '</div>';
  };
  var st29 = document.createElement('style');
  st29.textContent = '.v29-lr{align-items:center;gap:8px;flex-wrap:wrap}.v29-lr .law-item{border:0;background:transparent;padding:0;text-align:left;min-width:0}.v29-lr .li-t{overflow-wrap:anywhere}.v29-sq{margin:14px 0 10px}.v29-hint{margin:6px 2px 12px}';
  document.head.appendChild(st29);
  function playNo(lawId, no) {
    ensureLaw(lawId).then(function () {
      var hit = v29FindSecs(SECS_BY_LAW[lawId] || [], { raw: '', no: v29NoKey(no), alts: [] })[0];
      if (!hit) return toast('ไม่พบมาตรา ' + no, 'ใน' + ((LAWS[lawId] || {}).title || 'กฎหมายฉบับนี้'), 'warn');
      v18Play([hit.id], hit.id);
    });
  }
  VIEWS.voice = function (el) {
    var st = S.ui.voice = S.ui.voice || { lvl: 'root' }, q = st.q || '';
    var r = baseView.apply(this, arguments);
    var P = v29Parse(q);
    if (st.lvl === 'root') {
      var tiles = el.querySelector('.v18-tiles');
      if (tiles && !el.querySelector('#v29Q')) {
        tiles.insertAdjacentHTML('beforebegin', '<div class="row v18-q v29-sq"><div class="input grow">' + ic('search') + '<input id="v29Q" placeholder="ค้นหากฎหมายหรือเลขมาตรา เช่น ป.อ. มาตรา 112, พ.ร.บ. คอมพิวเตอร์ 14, รัฐธรรมนูญ 2560" value="' + esc(q) + '"></div><button class="btn" id="v29QC">' + ic('x') + ' ล้าง</button></div><div id="v29R"></div>');
      }
      var box = el.querySelector('#v29R');
      if (box && q) {
        var ls = v29FindLaws(pool('all'), P).slice(0, 40);
        box.innerHTML = '<p class="small muted v29-hint">พบ ' + fmtN(ls.length) + ' ฉบับ' + (P.no ? ' · มาตรา ' + esc(P.no) : '') + '</p><div class="col">' + ls.map(function (l) { return row(l, P.no); }).join('') + '</div>' + (ls.length ? '' : '<div class="panel flat"><p class="small muted">ไม่พบกฎหมายที่ตรงกับ “' + esc(q) + '” ในหมวดเสียงกฎหมาย ลองพิมพ์ชื่อย่อ เช่น ป.พ.พ. หรือคำสำคัญในชื่อกฎหมาย</p></div>');
      }
      var qi = el.querySelector('#v29Q');
      if (qi && !qi.__v29) {
        qi.__v29 = 1;
        qi.addEventListener('input', debounce(function () { st.q = qi.value; store.set('ui', S.ui); var pos = qi.selectionStart; refreshCurrent(); var n = document.getElementById('v29Q'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) {} } }, 300));
        if (typeof attachSuggest === 'function') try { attachSuggest(qi, {}); } catch (e) {}
      }
    } else if ((st.lvl === 'codes' || st.lvl === 'consts' || st.lvl === 'acts') && q) {
      var list = el.querySelector('.v18v > .col') || el.querySelector('.col');
      var found = v29FindLaws(pool(st.lvl), P);
      if (list) list.innerHTML = found.slice(0, st.lim || 150).map(function (l) { return row(l, P.no); }).join('') || '<div class="panel flat"><p class="small muted">ไม่พบ “' + esc(q) + '”</p></div>';
      var more = el.querySelector('#v27More'); if (more) more.remove();
      var sub = el.querySelector('.view-head .sub'); if (sub) sub.textContent = 'พบ ' + fmtN(found.length) + ' ฉบับ' + (P.no ? ' · กด “ฟังมาตรา ' + P.no + '” เพื่อฟังทันที' : '');
    } else if (st.lvl === 'law' && q && LAW_LOADED[st.law]) {
      var secs = v29FindSecs((SECS_BY_LAW[st.law] || []).slice().sort(secCmp), P), wrap = el.querySelector('.v18-secs');
      if (wrap) {
        wrap.innerHTML = secs.slice(0, 200).map(function (s) { return '<div class="v18-sec"><button class="icon-btn v18-ps v18b" data-v18="' + esc(s.id) + '" aria-label="ฟังมาตรา ' + esc(s.no) + '">' + ic('play') + '</button><div class="grow"><b>มาตรา ' + esc(s.no) + (s.name && !/^มาตรา/.test(s.name) ? ' · ' + esc(s.name) : '') + '</b><div class="small muted v18-pv">' + esc(String(s.text || '').slice(0, 140)) + '…</div></div><button class="icon-btn" data-v18add="' + esc(s.id) + '" aria-label="เพิ่มลงโฟลเดอร์">' + ic('plus') + '</button></div>'; }).join('') || '<div class="panel flat"><p class="small muted">ไม่พบมาตราที่ตรงกับ “' + esc(q) + '”</p></div>';
        var mb = el.querySelector('#v18More'); if (mb) mb.remove();
      }
    }
    if (!el.__v29) {
      el.__v29 = 1;
      el.addEventListener('click', function (e) {
        var p = e.target.closest('[data-v29play]'); if (p) { e.stopPropagation(); playNo(p.getAttribute('data-v29play'), p.getAttribute('data-no')); return; }
        var c = e.target.closest('#v29QC'); if (c) { e.stopPropagation(); (S.ui.voice || {}).q = ''; store.set('ui', S.ui); refreshCurrent(); }
        var lw = e.target.closest('.v29-lr [data-v18law]'); var lv29 = (S.ui.voice || {}).lvl; if (lw && lv29 !== 'root' && lv29 !== 'acts') return;   /* v32: ผลค้นหาในหมวด พ.ร.บ. กดเปิดได้ */
        if (lw) { e.stopPropagation(); var from = (S.ui.voice || {}).lvl; S.ui.voice = { lvl: 'law', law: lw.getAttribute('data-v18law'), q: '', from: from }; store.set('ui', S.ui); refreshCurrent(); window.scrollTo({ top: 0, behavior: 'instant' }); }
      }, true);
    }
    return r;
  };
})();
</script>
