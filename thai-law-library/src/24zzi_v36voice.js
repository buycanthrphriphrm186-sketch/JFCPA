<script>
/* ==========================================================================
   v36 — เสียงกฎหมาย: สถานะระหว่างรอ + ไม่ส่งคำขอซ้ำ + บันทึกคำค้นที่ไม่พบผล
   1) ระหว่างเตรียมเสียง แสดงเวลาที่รอ (วินาที) ให้สมาชิกเห็นว่าระบบกำลังทำงาน
   2) กดปุ่มเล่นซ้ำรัว ๆ ที่มาตราเดิม → ไม่เริ่มคำขอใหม่
   3) โหลดล่วงหน้าเฉพาะมาตราถัดไป 1 มาตรา (เดิม 2) เพื่อไม่แย่งโควตาบริการเสียงกับมาตราที่กดฟัง
   4) คำค้นที่ไม่พบผล ส่งให้ผู้ดูแลระบบดู (เฉพาะคำค้น)
   ========================================================================== */
(function () {
  var last = { i: -1, t: 0 }, tick = null;
  function stEl() { return V18.bar && V18.bar.isConnected ? V18.bar.querySelector('.v29-st') : null; }
  v18PlayAt = (function (base) {
    return function (i) {
      var now = Date.now();
      if (i === last.i && V18.playing && now - last.t < 800 && V18.queue[i] === last.id) return;   /* กดซ้ำ */
      last = { i: i, t: now, id: V18.queue[i] };
      clearInterval(tick);
      var r = base.apply(this, arguments), tok = V18.on, t0 = now;
      tick = setInterval(function () {
        var a = V18.audio, el = stEl();
        if (V18.on !== tok || !V18.playing || (a && !a.paused && a.currentTime > 0)) { clearInterval(tick); return; }
        if (!el) return;
        var txt = el.textContent.replace(/ · รอ \d+ วินาที$/, '');
        if (!/^กำลัง/.test(txt)) return;
        el.textContent = txt + ' · รอ ' + Math.round((Date.now() - t0) / 1000) + ' วินาที';
      }, 1000);
      return r;
    };
  })(v18PlayAt);
  v18Prefetch = function () { var id = V18.queue[V18.idx + 1]; if (id) v29Get(id).catch(function () {}); };
})();

/* คำค้นที่ไม่พบผล */
(function () {
  var cur = null, tm = null, sent = {};
  function note(q, empty, where) {
    q = String(q || '').trim(); if (q.length < 2) return;
    cur = { q: q, empty: empty, w: where };
    clearTimeout(tm);
    tm = setTimeout(function () {
      var c = cur; if (!c || !c.empty || sent[c.q] || !S.token) return;
      sent[c.q] = 1; api('miss36', { q: c.q, w: c.w }, { noRetry: true }).catch(function () {});
    }, 2500);
  }
  if (typeof v29FindLaws === 'function') v29FindLaws = (function (base) {
    return function (pool, P) { var r = base.apply(this, arguments); try { note(typeof P === "string" ? P : P && P.raw, !r.length, 'voice'); } catch (e) {} return r; };
  })(v29FindLaws);
  searchAll = (function (base) {
    return function (q) { var r = base.apply(this, arguments); try { note(q, !(r.laws.length || r.sections.length), 'search'); } catch (e) {} return r; };
  })(searchAll);
})();
/* ผู้ดูแลระบบ (ในโหมดดีบั๊กของหน้าตั้งค่า): สถานะเสียงหลัก/สำรอง เวลาตอบสนอง เสียงที่ล้มเหลว และคำค้นที่ไม่พบ */
document.addEventListener('click', function (e) {
  if (!e.target.closest || !e.target.closest('#mDebug')) return;
  setTimeout(function () {
    var box = document.getElementById('dbgBox'); if (!box || box.querySelector('#v36Stat')) return;
    box.insertAdjacentHTML('beforeend', '<div class="panel flat" style="margin-top:8px"><div class="row"><b class="grow">สถานะระบบเสียงและการค้นหา</b><button class="btn sm" id="v36Stat">' + ic('activity') + ' ตรวจสอบ</button></div><div id="v36StatBox" class="small" style="margin-top:6px;overflow-wrap:anywhere"></div></div>');
    box.querySelector('#v36Stat').onclick = function () {
      var out = box.querySelector('#v36StatBox'); out.textContent = 'กำลังโหลด…';
      api('voice32', { a: 'log' }, { timeout: 30000, noRetry: true }).then(function (r) {
        var pv = Object.keys(r.providers || {}).map(function (k) { var x = r.providers[k]; return esc(k) + (k === r.primary ? ' (หลัก)' : '') + ': ' + (x.key ? (x.down ? 'ไม่ว่างชั่วคราว' : 'พร้อม') : 'ไม่ได้ตั้งค่า'); }).join(' · ');
        var rows = (r.log || []).slice(0, 20).map(function (x) { return '<div>' + esc(String(x.t).slice(5, 19).replace('T', ' ')) + ' · ' + esc(x.law + '/' + x.id) + ' · ' + (x.ok ? (x.cached ? 'มีไฟล์แล้ว' : 'สร้างใหม่ ' + esc(x.prov || '')) : '<b style="color:#b91c1c">ล้มเหลว ' + esc(x.code) + '</b>') + ' · ' + fmtN(x.ms) + ' ms</div>'; }).join('');
        var miss = (r.searchMiss || []).slice(0, 20).map(function (x) { return '<span class="chip">' + esc(x.q) + '</span>'; }).join(' ');
        out.innerHTML = '<p>ลำดับผู้ให้บริการเสียง: ' + esc((r.chainTh || []).join(' → ') || '-') + '</p><p>' + pv + '</p>' +
          '<p>คำขอเสียงล่าสุด ' + fmtN(r.n) + ' ครั้ง · ล้มเหลว ' + fmtN(r.fail) + ' · มัธยฐาน ' + (r.p50 == null ? '-' : fmtN(r.p50) + ' ms') + ' · สูงสุด ' + (r.max == null ? '-' : fmtN(r.max) + ' ms') + ' · งบเวลาต่อคำขอ ' + fmtN(r.budgetMs) + ' ms</p>' +
          (rows || '<p class="muted">ยังไม่มีคำขอเสียงในช่วง 6 ชั่วโมงล่าสุด</p>') +
          '<p style="margin-top:6px"><b>คำค้นที่ไม่พบผล</b></p>' + (miss || '<p class="muted">ไม่มี</p>');
      }).catch(function (er) { out.textContent = 'โหลดสถานะไม่สำเร็จ: ' + ((er && (er.msg || er.code)) || ''); });
    };
  }, 50);
}, false);
</script>
