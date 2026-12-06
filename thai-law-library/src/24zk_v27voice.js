<script>
/* =========================================================================
 *  v27 — เสียงอ่านกฎหมาย (Gemini เสียงผู้ชายเท่านั้น)
 *  1) เร็วขึ้น: ขอเสียงทีละวรรคพร้อมกัน แล้วเริ่มเล่นทันทีที่วรรคแรกพร้อม (ไม่ต้องรอทั้งมาตรา)
 *  2) ไม่เล่นซ้อน: กดเสียงมาตราอื่นเมื่อใด เสียงเดิมหยุดทันที และคำขอเดิมที่ค้างอยู่จะไม่ถูกนำมาเล่น
 *  3) เปลี่ยนความเร็วระหว่างฟัง: เสียงเล่นต่อจากคำเดิม ไม่เริ่มใหม่ (ทั้งฟังรายมาตราและฟังทั้งฉบับ)
 *  4) เพิ่ม “เสียงพระราชบัญญัติ” ต่อจากประมวลกฎหมายและรัฐธรรมนูญ พร้อมจำนวนฉบับ
 * ========================================================================= */
V18_CATS['พระราชบัญญัติ/พระราชกำหนด'] = 1;
V18_CATS['พระราชบัญญัติประกอบรัฐธรรมนูญ'] = 1;
function v27IsAct(l) { return !!(l && (l.cat === 'พระราชบัญญัติ/พระราชกำหนด' || l.cat === 'พระราชบัญญัติประกอบรัฐธรรมนูญ') && /^พระราชบัญญัติ/.test(String(l.title || ''))); }
v18Ok = function (lawId) { var l = LAWS[lawId]; return !!(l && (l.cat === 'ประมวลกฎหมาย' || l.cat === 'รัฐธรรมนูญ' || v27IsAct(l))); };
function v27Acts() { return Object.keys(LAWS).map(function (k) { return LAWS[k]; }).filter(v27IsAct).sort(function (a, b) { return String(a.title).localeCompare(String(b.title), 'th'); }); }

var V27V = { GAP_HEAD: 500, GAP: 750, MAX: 10 };
/* แบ่งวรรคแบบเดียวกับเซิร์ฟเวอร์ (บรรทัดแรก = ชื่อกฎหมาย ชื่อมาตรา เลขมาตรา) */
function v27Parts(text) {
  var lines = String(text || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(String);
  while (lines.length > V27V.MAX) {
    var best = 1, bl = 1e9;
    for (var i = 1; i < lines.length - 1; i++) { var l = lines[i].length + lines[i + 1].length; if (l < bl) { bl = l; best = i; } }
    lines.splice(best, 2, lines[best] + ' ' + lines[best + 1]);
  }
  var out = [];
  lines.forEach(function (ln) { if (ln.length > 4400) out = out.concat(v18Chunks(ln)); else out.push(ln); });
  return out;
}
/* คืน Promise ที่สำเร็จเมื่อวรรคแรกพร้อม · urls เติมต่อเนื่องเมื่อวรรคอื่นพร้อม (urls.total = จำนวนวรรค) */
v18Fetch = function (id) {
  var key = V18.voice + '|' + id;
  var have = V18.cache[key];
  if (have && !have.failed && have[0]) return Promise.resolve(have);
  if (V18.loading[key]) return V18.loading[key];
  var s = SECS[id]; if (!s) return Promise.reject({ msg: 'ไม่พบมาตรา' });
  var parts = v27Parts(v18Text(s, true)), urls = []; urls.total = parts.length; urls.waits = {};
  V18.cache[key] = urls; V18.order.push(key);
  while (V18.order.length > 40) { var old = V18.order.shift(); if (old === key) continue; (V18.cache[old] || []).forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} }); delete V18.cache[old]; }
  var first = new Promise(function (res, rej) {
    parts.forEach(function (t, i) {
      api('tts', { text: t, voice: V18.voice }, { timeout: 90000, noRetry: true }).then(function (r) {
        urls[i] = v18Url(r);
        if (urls.waits[i]) { urls.waits[i].forEach(function (f) { f(); }); delete urls.waits[i]; }
        if (i === 0) res(urls);
      }, function (e) {
        urls.failed = e || { msg: 'สร้างเสียงไม่สำเร็จ' };
        Object.keys(urls.waits).forEach(function (k) { urls.waits[k].forEach(function (f) { f(); }); }); urls.waits = {};
        if (i === 0) rej(e);
      });
    });
  });
  var p = first.then(function (u) { delete V18.loading[key]; return u; }, function (e) { delete V18.loading[key]; delete V18.cache[key]; V25V.err = ((e && e.msg) || 'สร้างเสียงไม่สำเร็จ') + ' · กดปุ่มเล่นเพื่อลองใหม่'; throw e; });
  V18.loading[key] = p; return p;
};
v18Prefetch = function () { var id = V18.queue[V18.idx + 1]; if (id) v18Fetch(id).catch(function () {}); };

/* ไปวรรคถัดไป (รอถ้ายังโหลดไม่เสร็จ) พร้อมเว้นช่วงหายใจระหว่างวรรค */
function v27Next(a, tok) {
  var urls = V18.cache[V18.voice + '|' + V18.queue[V18.idx]] || [];
  var n = V18.chunk + 1;
  if (n < (urls.total || urls.length)) {
    var go = function () {
      if (V18.on !== tok || !V18.playing) return;
      if (!urls[n]) { if (urls.failed) { V18.playing = false; v18Paint(((urls.failed && urls.failed.msg) || 'สร้างเสียงไม่สำเร็จ') + ' · กดปุ่มเล่นเพื่อลองใหม่'); return; } v18Paint('กำลังเตรียมเสียงวรรคถัดไป…'); (urls.waits[n] = urls.waits[n] || []).push(go); return; }
      V18.chunk = n; a.src = urls[n]; v25ApplyRate(); a.play().catch(function () {}); v18Paint();
    };
    clearTimeout(V18.gapT); V18.gapT = setTimeout(go, Math.round((n === 1 ? V27V.GAP_HEAD : V27V.GAP) / (V25V.rate || 1)));
    return;
  }
  if (V18.idx < V18.queue.length - 1) { clearTimeout(V18.gapT); V18.gapT = setTimeout(function () { if (V18.playing && V18.on === tok) v18PlayAt(V18.idx + 1); }, 2000); }
  else { V18.playing = false; v18Paint('ฟังจบแล้ว'); }
}
v18Audio = function () {
  if (V18.audio) return V18.audio;
  var a = V18.audio = new Audio(); a.preload = 'auto';
  try { a.preservesPitch = true; a.webkitPreservesPitch = true; } catch (e) {}
  ['play', 'loadedmetadata', 'playing'].forEach(function (ev) { a.addEventListener(ev, v25ApplyRate); });
  a.addEventListener('ended', function () { if (V18.playing) v27Next(a, V18.on); });
  a.addEventListener('error', function () { if (V18.playing && a.getAttribute('src')) { V18.playing = false; v18Paint('เล่นเสียงไม่สำเร็จ · กดปุ่มเล่นเพื่อลองใหม่'); } });
  v25ApplyRate();
  return a;
};
v18PlayAt = function (i) {
  clearTimeout(V18.gapT);
  var a = v18Audio(), id = V18.queue[i]; if (!id) return;
  /* หยุดเสียงเดิมทันที ไม่ให้เล่นซ้อนกับมาตราที่กดใหม่ */
  try { HTMLMediaElement.prototype.pause.call(a); a.removeAttribute('src'); a.load(); } catch (e) {}
  V18.idx = i; V18.chunk = 0; V18.playing = true; v18Paint('กำลังเตรียมเสียง…');
  var tok = V18.on = {};
  v18Fetch(id).then(function (urls) {
    if (V18.on !== tok || !V18.playing) return;
    a.src = urls[0]; v25ApplyRate();
    var pr = a.play(); if (pr && pr.catch) pr.catch(function () { if (V18.on === tok) { V18.playing = false; v18Paint('แตะปุ่มเล่นเพื่อฟัง'); } });
    v18Paint(); v18Prefetch();
  }).catch(function (e) {
    if (V18.on !== tok) return; V18.playing = false;
    v18Paint(((e && e.msg) || 'สร้างเสียงไม่สำเร็จ') + ' · กดปุ่มเล่นเพื่อลองใหม่');
  });
};
/* ปุ่มเล่น/หยุดชั่วคราว: เล่นต่อจากตำแหน่งเดิม */
(function () {
  var baseStop = v18Stop;
  v18Stop = function () { V18.on = null; clearTimeout(V18.gapT); return baseStop.apply(this, arguments); };
})();
/* เปลี่ยนความเร็ว: คงตำแหน่งเดิม (เปลี่ยนเฉพาะ playbackRate ของไฟล์ที่กำลังเล่น ไม่โหลดใหม่) */
v25SetRate = function (r) {
  V25V.rate = r; try { localStorage.setItem('tll.v25.rate', String(r)); } catch (e) {}
  var a = V18.audio;
  if (a) { var t = a.currentTime; v25ApplyRate(); try { if (Math.abs(a.currentTime - t) > 0.25) a.currentTime = t; } catch (e) {} }
  var b = V18.bar; if (b) { var l = b.querySelector('.v25-rate b'); if (l) l.textContent = V25V.rate.toFixed(2).replace(/0$/, '') + '×'; }
};

/* เมนูเสียงกฎหมาย: เพิ่ม “เสียงพระราชบัญญัติ” ต่อจากรัฐธรรมนูญ */
(function () {
  var baseView = VIEWS.voice;
  VIEWS.voice = function (el) {
    var st = S.ui.voice = S.ui.voice || { lvl: 'root' };
    if (st.lvl === 'acts') {
      var q = st.q || '', all = v27Acts(), ls = all.filter(function (l) { return !q || norm(l.title).indexOf(norm(q)) > -1; }), lim = st.lim || 100;
      el.innerHTML = '<div class="v18v"><div class="view-head"><div><button class="btn sm ghost v18-back" data-v27n="root">' + ic('arrowL') + ' ย้อนกลับ</button><h1>เสียงพระราชบัญญัติ</h1><p class="sub">พระราชบัญญัติในฐานข้อมูลทั้งหมด ' + fmtN(all.length) + ' ฉบับ' + (q ? ' · พบ ' + fmtN(ls.length) + ' ฉบับ' : '') + '</p></div></div>' +
        '<div class="row v18-q"><div class="input grow">' + ic('search') + '<input id="v27Q" placeholder="ค้นหาชื่อพระราชบัญญัติ" value="' + esc(q) + '"></div><button class="btn" id="v27QC">' + ic('x') + ' ล้าง</button></div>' +
        '<div class="col">' + ls.slice(0, lim).map(function (l) { return '<button class="law-item" data-v27law="' + esc(l.id) + '"><span class="li-ic">' + ic('speaker') + '</span><span class="grow"><span class="li-t">' + esc(l.title) + '</span><br><span class="li-s">' + fmtN(l.n || 0) + ' มาตรา</span></span>' + ic('chevR') + '</button>'; }).join('') + '</div>' +
        (ls.length > lim ? '<button class="btn block" id="v27More">แสดงเพิ่มเติม (' + fmtN(ls.length - lim) + ')</button>' : '') + '</div>';
      var go = function (o) { S.ui.voice = o; store.set('ui', S.ui); refreshCurrent(); window.scrollTo({ top: 0, behavior: 'instant' }); };
      el.onclick = function (e) {
        var t = e.target.closest('[data-v27n],[data-v27law],#v27QC,#v27More'); if (!t) return;
        if (t.hasAttribute('data-v27n')) go({ lvl: 'root', q: '' });
        else if (t.hasAttribute('data-v27law')) go({ lvl: 'law', law: t.getAttribute('data-v27law'), q: '', from: 'acts' });
        else if (t.id === 'v27QC') { st.q = ''; store.set('ui', S.ui); refreshCurrent(); }
        else if (t.id === 'v27More') { st.lim = lim + 150; refreshCurrent(); }
      };
      var inp = el.querySelector('#v27Q'), tm = null;
      if (inp) inp.oninput = function () { var self = this; clearTimeout(tm); tm = setTimeout(function () { st.q = self.value;   /* v36: อ่านค่าจากช่องที่ผู้ใช้พิมพ์จริง (v23 คงช่องเดิมไว้และย้ายเฉพาะตัวจัดการ) */ store.set('ui', S.ui); refreshCurrent(); var x = document.getElementById('v27Q'); if (x) { x.focus(); x.setSelectionRange(x.value.length, x.value.length); } }, 300); };
      return;
    }
    var r = baseView.apply(this, arguments);
    if (st.lvl === 'root') {
      var tiles = el.querySelector('.v18-tiles');
      if (tiles && !tiles.querySelector('[data-v27acts]')) {
        tiles.insertAdjacentHTML('beforeend', '<button class="v18-tile" data-v27acts="1"><span class="mi">' + ic('book') + '</span><span class="grow"><b>เสียงพระราชบัญญัติ</b><br><span class="small muted">พระราชบัญญัติทุกฉบับในฐานข้อมูล ' + fmtN(v27Acts().length) + ' ฉบับ</span></span>' + ic('chevR') + '</button>');
        tiles.querySelector('[data-v27acts]').addEventListener('click', function (e) { e.stopPropagation(); S.ui.voice = { lvl: 'acts', q: '' }; store.set('ui', S.ui); refreshCurrent(); window.scrollTo({ top: 0, behavior: 'instant' }); });
      }
      var sub = el.querySelector('.view-head .sub'); if (sub) sub.textContent = 'ฟังตัวบทประมวลกฎหมาย รัฐธรรมนูญ และพระราชบัญญัติทุกฉบับ ด้วยเสียงผู้ชาย';
    }
    if (st.lvl === 'law' && v27IsAct(LAWS[st.law])) { var bk = el.querySelector('.v18-back'); if (bk) bk.setAttribute('data-v18n', 'acts'); }
    return r;
  };
})();
</script>
<script>
(function () {
  var baseMenu = openMainMenu;
  openMainMenu = function () { var r = baseMenu.apply(this, arguments); var x = document.querySelector('.drawer [data-v="voice"] .ms'); if (x) x.textContent = 'ฟังประมวลกฎหมาย รัฐธรรมนูญ และพระราชบัญญัติ เสียงผู้ชาย · โฟลเดอร์สำหรับท่องจำ'; return r; };
})();
</script>
