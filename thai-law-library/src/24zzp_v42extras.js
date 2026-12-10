<script>
/* ==========================================================================
   v42 — ฟังก์ชันเสริมที่ยังไม่มีในระบบเดิม (เพิ่มต่อจากของเดิม ไม่แทนที่ ไม่ย้ายปุ่มเดิม)
   1) ป้ายมาตรา: เวลาอ่านโดยประมาณ + แถบความคืบหน้าการอ่าน + ลิงก์ "มาตรา …" ที่อ้างถึงในตัวบท (ฉบับเดียวกัน)
   2) เครื่องเล่นเสียง: ตั้งเวลาปิดเสียง · ดาวน์โหลดไฟล์เสียงที่ฝังไว้ · แจ้งคำที่อ่านออกเสียงผิด (ส่งเข้าแชตผู้ดูแลเดิม)
   3) ตั้งค่า: ระยะห่างบรรทัดของตัวบท (จำค่าไว้)
   4) Game Center: คำถามประจำวัน (ทุกคนได้ข้อเดียวกันในวันเดียวกัน) + สถิติเล่นต่อเนื่อง
   5) ค้นหาคำสั่ง (Ctrl/⌘+K) และปุ่มลัด "/" ไปช่องค้นหา
   ========================================================================== */
var V42 = { sleepT: null, sleepAt: 0 };
function v42Get(k, d) { try { var v = JSON.parse(localStorage.getItem('v42.' + k)); return v === null ? d : v; } catch (e) { return d; } }
function v42Set(k, v) { try { localStorage.setItem('v42.' + k, JSON.stringify(v)); } catch (e) {} }
(function () {
  var st = document.createElement('style');
  st.textContent = [
    '.v42-meta{display:flex;align-items:center;gap:8px;font-size:.8rem;color:var(--muted);margin:2px 0 6px}',
    '.v42-prog{position:sticky;top:0;height:3px;background:var(--line);border-radius:2px;overflow:hidden;z-index:2}.v42-prog i{display:block;height:100%;width:0;background:var(--sky-600);transition:width .1s linear}',
    'a.v42-x{color:var(--sky-700,#1d4ed8);text-decoration:underline dotted;cursor:pointer}',
    '.v42-ab{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.v42-ab .icon-btn{position:relative}.v42-ab .v42-sl{font-size:.7rem;position:absolute;right:-2px;bottom:-2px;background:var(--sky-600);color:#fff;border-radius:8px;padding:0 4px}',
    '.v42-ap{height:3px;background:var(--line);border-radius:2px;overflow:hidden;margin-top:4px}.v42-ap i{display:block;height:100%;width:0;background:var(--sky-600)}',
    ':root{--v42-lh:1.9}.focus .body,.lawtext,.law-body{line-height:var(--v42-lh)}',
    '.v42-daily{border:1px solid var(--card-border,var(--line));border-radius:16px;padding:14px;margin:0 0 14px;background:var(--surface)}',
    '.v42-daily .gc41-opts{margin-top:8px}.v42-streak{display:inline-flex;gap:6px;align-items:center;font-size:.85rem;color:var(--muted)}',
    '.v42-cmd input{width:100%}.v42-cmd .v42-list{max-height:50vh;overflow:auto;display:flex;flex-direction:column;gap:2px;margin-top:8px}',
    '.v42-cmd .v42-it{display:flex;gap:10px;align-items:center;text-align:left;border:0;background:transparent;color:var(--ink);padding:8px 10px;border-radius:10px;cursor:pointer}.v42-cmd .v42-it.on,.v42-cmd .v42-it:hover{background:var(--sky-50)}'
  ].join('\n');
  document.head.appendChild(st);
  try { document.documentElement.style.setProperty('--v42-lh', String(v42Get('lh', 1.9))); } catch (e) {}
})();

/* ---------- 1) ป้ายมาตรา ---------- */
var V42_XREF = /มาตรา\s*([0-9๐-๙]+(?:\/[0-9๐-๙]+)?(?:\s*(?:ทวิ|ตรี|จัตวา|เบญจ|ฉ|สัตต|อัฏฐ|นว|ทศ))?)/g;
function v42Ard(s) { return String(s).replace(/[๐-๙]/g, function (c) { return '๐๑๒๓๔๕๖๗๘๙'.indexOf(c); }).replace(/\s+/g, ' ').trim(); }
function v42FindSec(law, no) { var list = SECS_BY_LAW[law] || [], n = v42Ard(no); for (var i = 0; i < list.length; i++) if (v42Ard(list[i].no) === n) return list[i]; return null; }
function v42Xref(root, law, selfNo) {
  if (!root || !SECS_BY_LAW[law]) return 0;
  var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { return /มาตรา/.test(n.nodeValue) && !(n.parentNode.closest && n.parentNode.closest('a,button,.secno,.top')) ? 1 : 3; } }), nodes = [], n, cnt = 0;
  while ((n = w.nextNode())) nodes.push(n);
  nodes.forEach(function (t) {
    var s = t.nodeValue, out = document.createDocumentFragment(), at = 0, m; V42_XREF.lastIndex = 0;
    while ((m = V42_XREF.exec(s))) {
      var sec = v42FindSec(law, m[1]); if (!sec || v42Ard(sec.no) === v42Ard(selfNo)) continue;
      out.appendChild(document.createTextNode(s.slice(at, m.index)));
      var a = document.createElement('a'); a.className = 'v42-x'; a.setAttribute('data-v42sec', sec.id); a.title = 'เปิดมาตรา ' + sec.no; a.textContent = m[0]; out.appendChild(a); at = m.index + m[0].length; cnt++;
    }
    if (at) { out.appendChild(document.createTextNode(s.slice(at))); t.parentNode.replaceChild(out, t); }
  });
  return cnt;
}
openFocus = (function (base) {
  return function (id) {
    var r = base.apply(this, arguments);
    try {
      var s = SECS[id], f = typeof focusEl !== 'undefined' && focusEl; if (!s || !f) return r;
      var body = f.querySelector('.face.front .body') || f.querySelector('.body');
      if (body && !body.querySelector('.v42-meta')) {
        var chars = String(s.text || '').replace(/\s+/g, '').length, min = Math.max(1, Math.round(chars / 600));   // ประมาณ 600 ตัวอักษร/นาที
        body.insertAdjacentHTML('afterbegin', '<div class="v42-prog" aria-hidden="true"><i></i></div><div class="v42-meta">' + ic('clock') + ' อ่านประมาณ ' + min + ' นาที · ' + fmtN(chars) + ' ตัวอักษร</div>');
        var bar = body.querySelector('.v42-prog i'), sc = function () { var el = body.scrollHeight > body.clientHeight + 4 ? body : f, p = el.scrollHeight - el.clientHeight; bar.style.width = (p > 4 ? Math.min(100, el.scrollTop / p * 100) : 100) + '%'; };
        body.addEventListener('scroll', sc, { passive: true }); f.addEventListener('scroll', sc, { passive: true }); setTimeout(sc, 50);
      }
      v42Xref(body, s.law, s.no);
      f.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-v42sec]'); if (!a) return; e.preventDefault(); e.stopPropagation(); openFocus(a.getAttribute('data-v42sec')); }, true);
    } catch (e) {}
    return r;
  };
})(openFocus);

/* ---------- 2) เครื่องเล่นเสียง ---------- */
function v42SleepTxt() { if (!V42.sleepAt) return ''; var m = Math.max(0, Math.round((V42.sleepAt - Date.now()) / 60000)); return m + ''; }
function v42SetSleep(min) {
  clearTimeout(V42.sleepT); V42.sleepAt = 0;
  if (min) { V42.sleepAt = Date.now() + min * 60000; V42.sleepT = setTimeout(function () { V42.sleepAt = 0; try { v18Stop(); } catch (e) {} toast('ปิดเสียงตามเวลาที่ตั้งไว้', '', 'info'); }, min * 60000); toast('ตั้งเวลาปิดเสียง', 'เสียงจะหยุดใน ' + min + ' นาที', 'info'); }
  else toast('ยกเลิกการตั้งเวลาปิดเสียง', '', 'info');
  v42Paint();
}
function v42Paint() { var b = V18.bar && V18.bar.querySelector('.v42-sl'); if (b) { b.textContent = v42SleepTxt(); b.style.display = V42.sleepAt ? '' : 'none'; } }
v18Bar = (function (base) {
  return function () {
    var bar = base.apply(this, arguments);
    try {
      if (bar && !bar.querySelector('.v42-ab')) {
        var c = bar.querySelector('.v18-c') || bar;
        c.insertAdjacentHTML('beforeend', '<span class="v42-ab"><button class="icon-btn" data-v42a="sleep" aria-label="ตั้งเวลาปิดเสียง" title="ตั้งเวลาปิดเสียง">' + ic('clock') + '<span class="v42-sl" style="display:none"></span></button><button class="icon-btn" data-v42a="dl" aria-label="ดาวน์โหลดไฟล์เสียงมาตรานี้" title="ดาวน์โหลดไฟล์เสียง">' + ic('download') + '</button><button class="icon-btn" data-v42a="pron" aria-label="แจ้งคำที่อ่านออกเสียงผิด" title="แจ้งคำที่อ่านออกเสียงผิด">' + ic('alert') + '</button></span>');
        (bar.querySelector('.v18-t') || bar).insertAdjacentHTML('beforeend', '<div class="v42-ap" aria-hidden="true"><i></i></div>');
        bar.addEventListener('click', function (e) {
          var b = e.target.closest('[data-v42a]'); if (!b) return; e.stopPropagation(); var a = b.getAttribute('data-v42a');
          if (a === 'sleep') { var seq = [0, 15, 30, 60], cur = V42.sleepAt ? Math.round((V42.sleepAt - Date.now()) / 60000) : 0, nx = seq.filter(function (x) { return x > cur + 1; })[0]; v42SetSleep(nx === undefined ? 0 : nx); }
          if (a === 'dl') { var src = V18.audio && (V18.audio.getAttribute('src') || ''), net = (V29C.meta && V29C.cache && Object.keys(V29C.cache).map(function (k) { return V29C.cache[k]; }).filter(function (o) { return o && o.omni && o.id === V29C.meta.id; })[0]) || null; var url = net ? net.net : /^https?:/.test(src) && /\.mp3/.test(src) ? src : ''; if (!url) { toast('ไม่มีไฟล์เสียงที่ฝังไว้สำหรับมาตรานี้', 'ดาวน์โหลดได้เฉพาะมาตราที่มีไฟล์เสียงฝังอยู่แล้ว', 'warn'); return; } var s = SECS[V29C.meta && V29C.meta.id] || {}; fetch(url).then(function (r) { return r.blob(); }).then(function (bl) { var u = URL.createObjectURL(bl), l = document.createElement('a'); l.href = u; l.download = (s.law || 'law') + '-' + v34File(s.no || '') + '.mp3'; document.body.appendChild(l); l.click(); setTimeout(function () { URL.revokeObjectURL(u); l.remove(); }, 2000); }, function () { toast('ดาวน์โหลดไม่สำเร็จ', 'โปรดลองใหม่', 'error'); }); }
          if (a === 'pron') { var sid = V29C.meta && V29C.meta.id, sx = SECS[sid] || {}; modal({ title: 'แจ้งคำที่อ่านออกเสียงผิด', sub: ((LAWS[sx.law] || {}).title || '') + (sx.no ? ' มาตรา ' + sx.no : ''), icon: 'alert', html: '<label class="field"><span class="lbl">คำหรือข้อความที่อ่านผิด</span><input class="input" id="v42w" maxlength="120"></label><label class="field"><span class="lbl">ควรอ่านว่า (ถ้าทราบ)</span><input class="input" id="v42r" maxlength="120"></label><p class="tiny muted">ส่งถึงผู้ดูแลผ่านแชตเดิมของเว็บไซต์ เพื่อแก้คำอ่านและสร้างเสียงมาตรานี้ใหม่</p>', ok: 'ส่งแจ้ง', onOpen: function (m) { var w = m.closest('.modal-wrap'); if (w) w.style.zIndex = '9600'; }, onOk: function (m) { var w = m.querySelector('#v42w').value.trim(), rr = m.querySelector('#v42r').value.trim(); if (!w) { toast('กรอกคำที่อ่านผิด', '', 'warn'); return false; } return api('chatSend', { text: '[แจ้งออกเสียงผิด] ' + ((LAWS[sx.law] || {}).title || '') + ' มาตรา ' + (sx.no || '') + ' · คำ: ' + w + (rr ? ' · ควรอ่าน: ' + rr : '') + ' · เวลาในไฟล์ ' + (V18.audio ? Math.round(V18.audio.currentTime) : 0) + ' วินาที', cid: 'v42-' + Date.now() }, { noRetry: true, timeout: 20000 }).then(function () { toast('ส่งแจ้งแล้ว', 'ขอบคุณที่ช่วยปรับปรุงเสียงอ่าน', 'ok'); }, function (er) { toast('ส่งไม่สำเร็จ', (er && er.message) || 'โปรดเข้าสู่ระบบแล้วลองใหม่', 'error'); return false; }); } }); }
        });
        var tick = function () { if (!bar.isConnected) return; var au = V18.audio, i = bar.querySelector('.v42-ap i'); if (i && au && au.duration) i.style.width = Math.min(100, au.currentTime / au.duration * 100) + '%'; v42Paint(); };
        setInterval(tick, 500);
      }
    } catch (e) {}
    return bar;
  };
})(v18Bar);

/* ---------- 3) ระยะห่างบรรทัด (หน้าตั้งค่า ต่อจากขนาดตัวอักษร) ---------- */
SETTINGS_UI.general = (function (base) {
  return function (b) {
    var r = base.apply(this, arguments);
    try {
      var fs = b.querySelector('#gFont'), fld = fs && fs.closest('.field');
      if (fld && !b.querySelector('#v42lh')) {
        var v = v42Get('lh', 1.9);
        fld.insertAdjacentHTML('afterend', '<div class="field" style="margin-top:14px"><label for="v42lh">ระยะห่างบรรทัดของตัวบท <b id="v42lhV">' + v.toFixed(1) + '</b></label><input type="range" id="v42lh" min="1.5" max="2.4" step="0.1" value="' + v + '"></div>');
        b.querySelector('#v42lh').oninput = function () { var x = +this.value; document.documentElement.style.setProperty('--v42-lh', String(x)); b.querySelector('#v42lhV').textContent = x.toFixed(1); v42Set('lh', x); };
      }
    } catch (e) {}
    return r;
  };
})(SETTINGS_UI.general);

/* ---------- 4) คำถามประจำวัน + สถิติต่อเนื่อง ---------- */
function v42Day(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function v42Daily(box) {
  var m = GC41.meta; if (!m || !box || box.querySelector('.v42-daily')) return;
  var day = v42Day(), games = m.games.filter(function (g) { return g.kind !== 'wheel' && g.counts[1] > 0; }), h = 0; for (var i = 0; i < day.length; i++) h = (h * 31 + day.charCodeAt(i)) >>> 0;
  var g = games[h % games.length], st = v42Get('daily', { last: '', streak: 0, best: 0, done: {} }), done = st.done[day];
  var el = document.createElement('div'); el.className = 'v42-daily';
  el.innerHTML = '<div class="row gap" style="justify-content:space-between;align-items:center"><b>' + ic('calendar') + ' คำถามประจำวัน · ' + esc(g.th) + '</b><span class="v42-streak">' + ic('activity') + ' ต่อเนื่อง ' + st.streak + ' วัน · สูงสุด ' + st.best + ' วัน</span></div><div class="v42-dq small muted">กำลังโหลดคำถาม…</div>';
  box.insertBefore(el, box.firstChild);
  gc41Bank(g.n).then(function (bank) {
    var pool = bank.q.filter(function (q) { return q.lvl === 1 && (q.t === 'mc' || q.t === 'tf'); }); if (!pool.length) { el.remove(); return; }
    var q = gc41Prep(pool[h % pool.length], gc41Rng(day)), dq = el.querySelector('.v42-dq');
    dq.className = 'v42-dq'; dq.innerHTML = '<div class="gc41-q">' + esc(q.q).replace(/\n/g, '<br>') + '</div><div class="gc41-opts">' + q.optsS.map(function (o, i) { return '<button class="gc41-opt" data-dq="' + i + '"><span class="gc41-k">' + 'กขคง'[i] + '</span><span>' + esc(o) + '</span></button>'; }).join('') + '</div><div class="v42-dfb"></div>';
    var show = function (given) {
      dq.querySelectorAll('[data-dq]').forEach(function (b) { b.disabled = true; var i = +b.getAttribute('data-dq'); if (i === q.aS) b.classList.add('ok'); else if (i === given) b.classList.add('bad'); });
      dq.querySelector('.v42-dfb').innerHTML = '<div class="gc41-fb ' + (given === q.aS ? 'ok' : 'bad') + '"><b>' + (given === q.aS ? 'ถูกต้อง' : 'ยังไม่ถูก') + '</b><div class="small gc41-ex">' + esc(q.expl || '') + '</div><div class="tiny muted">แหล่งที่มา: ' + esc((q.src || {}).title || '') + ((q.src || {}).no ? ' มาตรา ' + esc(q.src.no) : '') + ' · มาเล่นใหม่พรุ่งนี้</div></div>';
    };
    if (done !== undefined) { show(done); return; }
    dq.querySelectorAll('[data-dq]').forEach(function (b) { b.onclick = function () {
      var given = +b.getAttribute('data-dq'), y = new Date(); y.setDate(y.getDate() - 1);
      st.streak = st.last === v42Day(y) ? st.streak + 1 : st.last === day ? st.streak : 1; st.last = day; st.best = Math.max(st.best, st.streak); st.done[day] = given;
      var keys = Object.keys(st.done).sort(); if (keys.length > 60) keys.slice(0, keys.length - 60).forEach(function (k) { delete st.done[k]; });
      v42Set('daily', st); el.querySelector('.v42-streak').innerHTML = ic('activity') + ' ต่อเนื่อง ' + st.streak + ' วัน · สูงสุด ' + st.best + ' วัน'; show(given);
    }; });
  }, function () { el.remove(); });
}
gc41List = (function (base) { return function (box, m) { var r = base.apply(this, arguments); try { v42Daily(box); } catch (e) {} return r; }; })(gc41List);

/* ---------- 5) ค้นหาคำสั่ง (Ctrl/⌘+K) + ปุ่มลัด ---------- */
var V42_CMDS = [['home', 'หน้าแรก', 'home'], ['games', 'เกมกฎหมาย', 'trophy'], ['mindmap', 'Mind Map', 'layers'], ['ai', 'ผู้ช่วย AI', 'ai'], ['chat', 'แชตกับผู้ดูแล', 'chat'], ['lawwrite', 'เขียนกฎหมาย', 'edit']];
function v42Palette() {
  if (document.querySelector('.v42-cmd')) return;
  var cmds = V42_CMDS.filter(function (c) { return VIEWS[c[0]]; });
  modal({ title: 'ค้นหาคำสั่ง', sub: 'พิมพ์ชื่อหน้า หรือ “ชื่อย่อกฎหมาย เลขมาตรา” เช่น ป.อ. 288 · Enter เพื่อเปิด', icon: 'search', ok: 'เปิด', cancel: 'ปิด', html: '<div class="v42-cmd"><input class="input" id="v42q" autocomplete="off" placeholder="เช่น เกม หรือ ป.วิ.อ. 134"><div class="v42-list" id="v42l"></div></div>',
    onOpen: function (m, api_) {
      var inp = m.querySelector('#v42q'), list = m.querySelector('#v42l'), items = [], sel = 0;
      var draw = function () {
        var q = inp.value.trim(), out = [], mm = q.match(/^(.*?)\s*(?:มาตรา|ม\.)?\s*([0-9๐-๙]+(?:\/[0-9๐-๙]+)?)\s*$/);
        if (mm && mm[1]) { var key = mm[1].replace(/\s+/g, '').toLowerCase(); Object.keys(LAWS).forEach(function (id) { var L = LAWS[id], sh = String(L.short || '').replace(/\s+/g, '').toLowerCase(); if (sh && (sh === key || sh.replace(/\./g, '') === key.replace(/\./g, '')) && out.length < 5) out.push({ t: 'sec', law: id, no: v42Ard(mm[2]), label: (L.short || L.title) + ' มาตรา ' + v42Ard(mm[2]), ic: 'book' }); }); }
        cmds.forEach(function (c) { if (!q || c[1].indexOf(q) >= 0 || c[0].indexOf(q.toLowerCase()) >= 0) out.push({ t: 'view', v: c[0], label: c[1], ic: c[2] }); });
        items = out; sel = 0;
        list.innerHTML = out.length ? out.map(function (x, i) { return '<button class="v42-it' + (i ? '' : ' on') + '" data-i="' + i + '">' + ic(x.ic) + '<span>' + esc(x.label) + '</span></button>'; }).join('') : '<div class="small muted">ไม่พบคำสั่ง</div>';
      };
      var go = function (x) { if (!x) return; api_.close(true); if (x.t === 'view') nav(x.v); else ensureLaw(x.law).then(function () { var s = v42FindSec(x.law, x.no); if (s) openFocus(s.id); else toast('ไม่พบมาตรานี้', x.label, 'warn'); }); };
      inp.oninput = draw; draw();
      inp.onkeydown = function (e) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(1, items.length); list.querySelectorAll('.v42-it').forEach(function (b, i) { b.classList.toggle('on', i === sel); }); } else if (e.key === 'Enter') { e.preventDefault(); go(items[sel]); } };
      list.onclick = function (e) { var b = e.target.closest('[data-i]'); if (b) go(items[+b.getAttribute('data-i')]); };
      m.closest('.modal-wrap').classList.add('v42-cmd-wrap'); m.classList.add('v42-cmd');
    },
    onOk: function (m) { var b = m.querySelector('.v42-it.on'); if (b) b.click(); return false; } });
}
document.addEventListener('keydown', function (e) {
  var t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); v42Palette(); return; }
  if (!typing && e.key === '/' && !e.ctrlKey && !e.metaKey) { var s = document.querySelector('#view input[type=search],#view .search input,#q,#view input.input'); if (s) { e.preventDefault(); s.focus(); } }
});
</script>
