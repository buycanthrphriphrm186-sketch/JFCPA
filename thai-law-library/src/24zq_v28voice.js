<script>
/* ==========================================================================
   v28 — เสียงกฎหมาย
   - หน้าแรก 4 ปุ่มแยกจากเนื้อกฎหมาย: ประมวลกฎหมาย · รัฐธรรมนูญ · พระราชบัญญัติ · โฟลเดอร์
   - โฟลเดอร์แยกมาตราตามกฎหมายแต่ละฉบับ (ไม่ปนกฎหมายคนละฉบับ) ทั้งการแสดงผลและลำดับการฟัง
   - ขอเสียงพร้อมกันไม่เกิน 3 ช่วง และลองใหม่อัตโนมัติเมื่อบริการเสียงไม่ว่าง (ไม่ต้องกดซ้ำ)
   ========================================================================== */
var V28V = { max: 3, run: 0, q: [] };
function v28Tts(t) {
  return new Promise(function (res, rej) {
    var go = function (n) {
      V28V.run++;
      api('tts', { text: t, voice: V18.voice }, { timeout: 90000, noRetry: true }).then(function (r) { V28V.run--; next(); res(r); }, function (e) {
        V28V.run--; next();
        var busy = e && (e.code === 'TTS_FAIL' || e.code === 'NETWORK' || e.code === 'TIMEOUT' || e.code === 'RATE_LIMIT' || /ลองใหม่|หนาแน่น|ไม่ว่าง/.test(e.msg || ''));
        if (busy && n < 3) { if (n === 0) v18Paint('บริการเสียงกำลังทำงานหนัก ระบบกำลังลองใหม่ให้อัตโนมัติ…'); setTimeout(function () { enq(function () { go(n + 1); }); }, 2500 * (n + 1)); }
        else rej(e);
      });
    };
    enq(function () { go(0); });
  });
  function enq(f) { if (V28V.run < V28V.max) f(); else V28V.q.push(f); }
  function next() { var f = V28V.q.shift(); if (f) f(); }
}
v18Fetch = (function (orig) {
  return function (id) {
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
        v28Tts(t).then(function (r) {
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
})(v18Fetch);

/* โฟลเดอร์: จัดมาตราให้อยู่กลุ่มเดียวกันตามกฎหมายแต่ละฉบับ (ลำดับในฉบับเดียวกันคงเดิม) */
function v28GroupFolder(f) {
  if (!f || !f.items) return f;
  var order = [], by = {};
  f.items.forEach(function (id) { var s = SECS[id], law = (s && s.law) || String(id).split(/[_:-]/)[0]; if (!by[law]) { by[law] = []; order.push(law); } by[law].push(id); });
  var g = []; order.forEach(function (l) { g = g.concat(by[l]); });
  if (g.join() !== f.items.join()) { f.items = g; try { v18SaveFolders(); } catch (e) {} }
  return f;
}
(function () {
  var st28 = document.createElement('style');
  st28.textContent = '.v28-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}.v28-law{margin:14px 0 6px;font-weight:700;display:flex;align-items:center;gap:8px}.v28-law .tiny{font-weight:400}';
  document.head.appendChild(st28);
  var baseView = VIEWS.voice;
  VIEWS.voice = function (el) {
    var st = S.ui.voice = S.ui.voice || { lvl: 'root' };
    if (st.lvl === 'codesHome') { st.lvl = 'codes'; }
    if (st.lvl === 'folder') { var f0 = v18Folders().filter(function (x) { return x.id === st.folder; })[0]; v28GroupFolder(f0); }
    var r = baseView.apply(this, arguments);
    $$('[data-v18n="codesHome"]', el).forEach(function (b) { b.setAttribute('data-v18n', 'root'); });
    if (st.lvl === 'folders') { var bk = el.querySelector('.v18-back'); if (bk) bk.setAttribute('data-v18n', 'root'); var sb = el.querySelector('.view-head .sub'); if (sb) sb.textContent = 'เก็บมาตราไว้ฟังตามวิชาหรือหัวข้อ · ในแต่ละโฟลเดอร์แยกมาตราตามกฎหมายแต่ละฉบับ'; }
    if (st.lvl === 'root') {
      var tiles = el.querySelector('.v18-tiles');
      if (tiles) {
        var t = function (attr, icn, title, d) { return '<button class="v18-tile" ' + attr + '><span class="mi">' + ic(icn) + '</span><span class="grow"><b>' + esc(title) + '</b><br><span class="small muted">' + esc(d) + '</span></span>' + ic('chevR') + '</button>'; };
        var nCode = 0, nConst = 0; Object.keys(LAWS).forEach(function (k) { var c = LAWS[k].cat; if (c === 'ประมวลกฎหมาย') nCode++; else if (c === 'รัฐธรรมนูญ') nConst++; });
        tiles.className = 'v18-tiles v28-tiles';
        tiles.innerHTML = t('data-v18n="codes"', 'book', 'ประมวลกฎหมาย', 'ประมวลกฎหมายทุกฉบับ ' + fmtN(nCode) + ' ฉบับ') +
          t('data-v18n="consts"', 'scale', 'รัฐธรรมนูญ', 'รัฐธรรมนูญแห่งราชอาณาจักรไทยทุกฉบับ ' + fmtN(nConst) + ' ฉบับ') +
          t('data-v28acts="1"', 'speaker', 'พระราชบัญญัติ', 'พระราชบัญญัติทุกฉบับในฐานข้อมูล ' + fmtN(v27Acts().length) + ' ฉบับ') +
          t('data-v18n="folders"', 'folder', 'โฟลเดอร์', 'โฟลเดอร์ของท่าน ' + fmtN(v18Folders().length) + ' โฟลเดอร์ · แยกตามกฎหมายแต่ละฉบับ');
        tiles.querySelector('[data-v28acts]').addEventListener('click', function (e) { e.stopPropagation(); S.ui.voice = { lvl: 'acts', q: '' }; store.set('ui', S.ui); refreshCurrent(); window.scrollTo({ top: 0, behavior: 'instant' }); });
      }
      var sub = el.querySelector('.view-head .sub'); if (sub) sub.textContent = 'เลือกหมวดที่ต้องการฟัง: ประมวลกฎหมาย รัฐธรรมนูญ พระราชบัญญัติ หรือโฟลเดอร์ของท่าน · เสียงผู้ชาย';
    }
    if (st.lvl === 'folder') {
      var last = null, rows = $$('.v18-sec [data-v18]', el).map(function (b) { return b.closest('.v18-sec'); });
      var cnt = {}; rows.forEach(function (row) { var s = SECS[row.querySelector('[data-v18]').getAttribute('data-v18')] || {}; cnt[s.law || '?'] = (cnt[s.law || '?'] || 0) + 1; });
      rows.forEach(function (row) {
        var s = SECS[row.querySelector('[data-v18]').getAttribute('data-v18')] || {}, law = s.law || '?';
        if (law !== last) { row.insertAdjacentHTML('beforebegin', '<div class="v28-law">' + ic('book') + '<span>' + esc(LAWS[law] ? LAWS[law].title : 'กำลังโหลด…') + '</span><span class="tiny muted">' + cnt[law] + ' มาตรา</span></div>'); last = law; }
      });
      var sb2 = el.querySelector('.view-head .sub'); if (sb2) sb2.textContent += ' · ' + Object.keys(cnt).length + ' ฉบับ (แยกตามกฎหมาย)';
    }
    return r;
  };
})();
</script>
