<script>
/* ==========================================================================
   v41 — Thai Law Game Center (เมนู "เกม" ต่อจาก Mind Map)
   - คลังคำถามสร้างล่วงหน้าจากตัวบทในฐานข้อมูลของเว็บ (tools/games/build_bank.js) → db/games/g<n>.json.gz
     โหลดทีละเกมเมื่อเริ่มเล่น ไม่สร้างคำถามบนเบราว์เซอร์ ไม่โหลดทุกเกมพร้อมกัน
   - จำนวนคำถามที่แสดง = จำนวนจริงในคลัง (meta.json) ไม่ใช่ตัวเลขเป้าหมาย
   - สุ่มด้วย Fisher–Yates + seed ต่ออุปกรณ์/ผู้เล่น · ไม่ซ้ำภายในเกม · จำข้อที่เคยเล่นแล้ว (ต่อเกม) เพื่อไม่ให้ซ้ำรอบถัดไป
   - คะแนนสูงสุด/ประวัติ เก็บในเครื่องผู้เล่น (localStorage)
   ========================================================================== */
I18N.th.games = 'เกม';
ICONS.trophy = ICONS.trophy || '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>';
var GC41 = { meta: null, banks: {}, st: { view: 'list' }, play: null };
function gc41Url(f) { return DB_RAW + 'games/' + f; }
function gc41Meta() {
  if (GC41.meta) return Promise.resolve(GC41.meta);
  return fetch(gc41Url('meta.json'), { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (m) { GC41.meta = m; return m; });
}
function gc41Bank(n) { if (GC41.banks[n]) return Promise.resolve(GC41.banks[n]); return loadIndex(gc41Url('g' + n + '.json.gz') + '?v=' + (GC41.meta ? GC41.meta.ver + '.' + GC41.meta.built : '1')).then(function (b) { GC41.banks[n] = b; return b; }); }
function gc41Store(k, d) { try { return JSON.parse(localStorage.getItem('gc41.' + k)) || d; } catch (e) { return d; } }
function gc41Save(k, v) { try { localStorage.setItem('gc41.' + k, JSON.stringify(v)); } catch (e) {} }
function gc41Seed() { var u = (S.user && (S.user.id || S.user.email)) || 'guest', r = ''; try { var a = new Uint32Array(2); crypto.getRandomValues(a); r = a[0] + '.' + a[1]; } catch (e) { r = String(Math.random()); } return u + '|' + Date.now() + '|' + r; }
function gc41Rng(seed) { var a = 0; for (var i = 0; i < seed.length; i++) a = (Math.imul(a, 31) + seed.charCodeAt(i)) | 0; return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gc41Shuffle(arr, rnd) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
var GC41_HOW = {
  std: 'ระดับ 1 ระบุส่วนของกฎหมาย (บรรพ/ลักษณะ/หมวด) หรือความหมายตามบทนิยาม · ระดับ 2 ระบุมาตราจากบทบัญญัติ · ระดับ 3 เติมตัวเลข ระยะเวลา จำนวนเงิน หรืออัตราโทษให้ตรงตัวบท · ระดับ 4 ระบุมาตราของวรรค/อนุมาตราเมื่อตัวเลือกเป็นมาตราข้างเคียง',
  term: 'ระดับ 1 คำ → ความหมาย · ระดับ 2 ความหมาย → คำ · ระดับ 3 ระบุกฎหมายที่บัญญัติบทนิยาม · ระดับ 4 แยกความหมายของคำที่ใกล้เคียงกัน',
  case: 'อ่านลักษณะการกระทำที่กฎหมายกำหนดเป็นความผิด ระดับ 1 ระบุกฎหมาย · ระดับ 2 ระบุโทษ · ระดับ 3–4 ระบุมาตรา (ระดับ 4 ตัวเลือกเป็นมาตราข้างเคียง)',
  order: 'แตะบทบัญญัติตามลำดับมาตราจากน้อยไปมาก (แตะซ้ำเพื่อยกเลิก) แล้วกดส่งคำตอบ · ระดับยิ่งสูง มาตรายิ่งอยู่ใกล้กัน',
  logic: 'ระดับ 1 และ 3 ถูก/ผิด: ข้อความตรงตัวบทหรือถูกแก้ตัวเลข · ระดับ 2 จับคู่ศัพท์กับความหมาย · ระดับ 4 จับคู่มาตรากับบทบัญญัติ',
  deka: 'ระบุกฎหมายหรือมาตราที่คำพิพากษาศาลฎีกาอ้างอิง ระดับ 1 ระบุกฎหมาย · ระดับ 2–4 ระบุมาตรา (ระดับยิ่งสูง ตัวเลือกยิ่งใกล้กัน)',
  wheel: 'กดหมุนวงล้อ ระบบสุ่มหมวดกฎหมายจากเกมที่มีคำถามในระดับที่เลือก แล้วสุ่มคำถามจากคลังของหมวดนั้น 1 ข้อต่อการหมุน'
};
VIEWS.games = function (el) {
  el.innerHTML = '<div class="view-head"><div><h1>เกมกฎหมาย</h1><p class="sub">Thai Law Game Center · 20 เกม · คำถามสร้างจากตัวบทในฐานข้อมูลของเว็บ ทุกข้อแสดงแหล่งที่มา (กฎหมาย มาตรา หรือเลขคำพิพากษา)</p></div></div><div id="gc41"></div>';
  var box = $('#gc41', el);
  if (GC41.play && GC41.st.view === 'play') { gc41Render(box); return; }
  box.innerHTML = '<div class="skeleton" style="height:120px"></div>';
  gc41Meta().then(function (m) { if (box.isConnected) gc41List(box, m); }, function (e) { box.innerHTML = '<div class="card pad"><p>โหลดรายการเกมไม่สำเร็จ (' + esc(e.message) + ') · โปรดลองใหม่</p><button class="btn" id="gc41Retry">' + ic('refresh') + ' ลองใหม่</button></div>'; $('#gc41Retry', box).onclick = function () { VIEWS.games(el); }; });
};
function gc41Total(m, g, l) { if (g.kind !== 'wheel') return l === undefined ? g.total : g.counts[l]; var t = 0; m.games.forEach(function (x) { if (x.kind !== 'wheel') t += l === undefined ? x.total : x.counts[l]; }); return t; }
function gc41List(box, m) {
  var best = gc41Store('best', {}), hist = gc41Store('hist', []);
  box.innerHTML = '<div class="gc41-sum small muted">คลังคำถามทั้งหมด ' + fmtN(m.total) + ' ข้อ (ตัดข้อซ้ำข้ามเกมแล้ว ' + fmtN(m.dupRemoved) + ' ข้อ) · ปรับปรุงคลัง ' + esc(String(m.built).slice(0, 10)) + '</div><div class="gc41-grid">' + m.games.map(function (g) {
    var tot = gc41Total(m, g), b = best[g.n], played = hist.some(function (x) { return x.n === g.n; });
    var lv = g.counts.map(function (c, i) { return c > 0 ? i : -1; }).filter(function (i) { return i >= 0; });
    var lvTxt = g.kind === 'wheel' ? 'ทุกระดับ' : lv.length ? (lv.length === 4 ? 'ง่ายมาก – ยากมาก' : lv.map(function (i) { return m.levels[i]; }).join(' · ')) : '—';
    return '<button class="gc41-card" data-gc="' + g.n + '"' + (tot ? '' : ' disabled') + '><span class="gc41-no">' + g.n + '</span><span class="gc41-ic">' + ic(g.icon || 'book') + '</span><b class="gc41-name">' + esc(g.th) + '</b><span class="gc41-en small muted">' + esc(g.name) + '</span><span class="gc41-desc small">' + esc(g.desc) + '</span>' +
      '<span class="gc41-meta small"><span>' + ic('layers') + ' คลัง ' + fmtN(tot) + ' ข้อ' + (g.kind === 'wheel' ? ' (จากเกมอื่น)' : '') + '</span><span>' + ic('activity') + ' ' + esc(lvTxt) + '</span><span>' + ic('trophy') + ' สูงสุด ' + (b ? fmtN(b.score) : '—') + '</span><span>' + ic(played ? 'check' : 'clock') + ' ' + (played ? 'เคยเล่นแล้ว' : 'ยังไม่เคยเล่น') + '</span></span>' +
      '<span class="btn sm k gc41-go">' + ic('play') + ' เริ่มเกม</span></button>';
  }).join('') + '</div>';
  box.onclick = function (e) { var c = e.target.closest('[data-gc]'); if (c && !c.disabled) gc41Setup(Number(c.getAttribute('data-gc'))); };
}
function gc41Setup(n) {
  var m = GC41.meta, g = m.games.filter(function (x) { return x.n === n; })[0]; if (!g) return;
  var seen = gc41Store('seen.' + n, []), lvl0 = 0; while (lvl0 < 3 && !gc41Total(m, g, lvl0)) lvl0++;
  var html = '<div class="gc41-setup"><p class="small">' + esc(g.desc) + '</p><p class="small"><b>วิธีเล่น:</b> ' + esc(GC41_HOW[g.kind] || GC41_HOW.std) + '</p>' +
    '<div class="field"><span class="lbl">ระดับความยาก</span><div class="gc41-lv">' + m.levels.map(function (t, i) { var c = gc41Total(m, g, i); return '<label class="check' + (c ? '' : ' muted') + '"><input type="radio" name="gc41lv" value="' + i + '"' + (i === lvl0 ? ' checked' : '') + (c ? '' : ' disabled') + '><span>ระดับ ' + (i + 1) + ' ' + esc(t) + ' · ' + fmtN(c) + ' ข้อ</span></label>'; }).join('') + '</div></div>' +
    '<label class="field"><span class="lbl">จำนวนข้อที่ต้องการเล่น</span><input class="input" id="gc41N" type="number" inputmode="numeric" min="1" step="1" value="20"><span class="hint" id="gc41Hint"></span></label>' +
    '<label class="check"><input type="checkbox" id="gc41T"><span>จับเวลา 45 วินาทีต่อข้อ (ตอบเร็วได้คะแนนโบนัส)</span></label>' +
    '<p class="tiny muted">คะแนน: ตอบถูกได้ 10 × ระดับ (ระดับ 1 = 10, ระดับ 4 = 40) · โบนัสเวลา 1 คะแนนต่อ 3 วินาทีที่เหลือ · ข้อที่เคยเล่นในเครื่องนี้ ' + fmtN(seen.length) + ' ข้อ จะถูกเลือกทีหลัง</p></div>';
  modal({ title: g.n + '. ' + g.th, sub: g.name, icon: g.icon || 'book', html: html, ok: 'เริ่มเล่น', cancel: 'ยกเลิก', wide: true,
    onOpen: function (mm) {
      var upd = function () { var l = Number((mm.querySelector('input[name=gc41lv]:checked') || {}).value || 0), max = gc41Total(m, g, l); var inp = mm.querySelector('#gc41N'); inp.max = max; mm.querySelector('#gc41Hint').textContent = 'เล่นได้ 1 – ' + fmtN(max) + ' ข้อในระดับนี้ (จำนวนคำถามจริงในคลัง)'; };
      mm.querySelectorAll('input[name=gc41lv]').forEach(function (r) { r.onchange = upd; }); upd();
    },
    onOk: function (mm) {
      var l = Number((mm.querySelector('input[name=gc41lv]:checked') || {}).value), max = gc41Total(m, g, l), v = mm.querySelector('#gc41N').value.trim(), cnt = Number(v);
      if (!/^\d+$/.test(v) || cnt < 1) { toast('จำนวนข้อไม่ถูกต้อง', 'กรอกเป็นตัวเลขจำนวนเต็มตั้งแต่ 1 ขึ้นไป', 'warn'); return false; }
      if (cnt > max) { toast('จำนวนข้อเกินคลังคำถาม', 'ระดับนี้มีคำถามจริง ' + fmtN(max) + ' ข้อ', 'warn'); return false; }
      return gc41Start(g, l, cnt, mm.querySelector('#gc41T').checked).then(function () { return true; }, function (e) { toast('เริ่มเกมไม่สำเร็จ', e.message, 'error'); return false; });
    } });
}
function gc41Start(g, lvl, cnt, timed) {
  var m = GC41.meta, rnd = gc41Rng(gc41Seed());
  var load = g.kind === 'wheel' ? Promise.resolve([]) : gc41Bank(g.n).then(function (b) { return b.q.filter(function (q) { return q.lvl === lvl; }); });
  return load.then(function (pool) {
    var qs = [];
    if (g.kind !== 'wheel') {
      var seen = gc41Store('seen.' + g.n, []), seenSet = {}; seen.forEach(function (id) { seenSet[id] = 1; });
      var fresh = pool.filter(function (q) { return !seenSet[q.id]; }), old = pool.filter(function (q) { return seenSet[q.id]; });
      qs = gc41Shuffle(fresh, rnd).concat(gc41Shuffle(old, rnd)).slice(0, cnt);   // ข้อใหม่ก่อน ไม่ซ้ำภายในเกม
      if (fresh.length < cnt) toast('ข้อใหม่ไม่พอ', 'ระดับนี้มีข้อที่ยังไม่เคยเล่น ' + fmtN(fresh.length) + ' ข้อ จึงนำข้อที่เคยเล่นมาเติมให้ครบ ' + fmtN(cnt) + ' ข้อ', 'info');
    }
    GC41.play = { g: g, lvl: lvl, cnt: cnt, timed: timed, qs: qs.map(function (q) { return gc41Prep(q, rnd); }), i: 0, score: 0, ok: 0, ans: [], t0: Date.now(), rnd: rnd, picked: [] };
    GC41.st.view = 'play'; nav('games');
  });
}
/* สลับตัวเลือก (เก็บตำแหน่งคำตอบที่ถูกไว้) */
function gc41Prep(q, rnd) {
  q = Object.assign({}, q);
  if (q.t === 'mc') { var ord = gc41Shuffle(q.opts.map(function (_, i) { return i; }), rnd); q.optsS = ord.map(function (i) { return q.opts[i]; }); q.aS = ord.indexOf(q.a); }
  if (q.t === 'tf') { q.optsS = q.opts; q.aS = q.a; }
  if (q.t === 'order') { q.ordS = gc41Shuffle([0, 1, 2, 3], rnd); }
  if (q.t === 'match') { q.rS = gc41Shuffle([0, 1, 2, 3], rnd); }
  return q;
}
function gc41Render(box) {
  var P = GC41.play, g = P.g;
  if (P.i >= P.cnt) return gc41Done(box);
  if (g.kind === 'wheel' && !P.qs[P.i]) return gc41Wheel(box);
  var q = P.qs[P.i], head = '<div class="gc41-bar"><button class="btn sm ghost" id="gc41Quit">' + ic('x') + ' ออก</button><span class="grow small"><b>' + esc(g.th) + '</b> · ระดับ ' + (P.lvl + 1) + ' · ข้อ ' + (P.i + 1) + '/' + P.cnt + '</span><span class="small">' + ic('trophy') + ' ' + fmtN(P.score) + '</span>' + (P.timed ? '<span class="gc41-time small" id="gc41Tm">45</span>' : '') + '</div>';
  var qt = esc(q.q).replace(/\n/g, '<br>'), body = '';
  if (q.t === 'mc' || q.t === 'tf') body = '<div class="gc41-opts">' + q.optsS.map(function (o, i) { return '<button class="gc41-opt" data-o="' + i + '"><span class="gc41-k">' + 'กขคง'[i] + '</span><span>' + esc(o) + '</span></button>'; }).join('') + '</div>';
  if (q.t === 'order') body = '<div class="gc41-opts">' + q.ordS.map(function (k) { return '<button class="gc41-opt" data-ord="' + k + '"><span class="gc41-k gc41-pos"></span><span>' + esc(q.items[k]) + '</span></button>'; }).join('') + '</div><div class="row gap"><button class="btn sm" id="gc41Clr">' + ic('reset') + ' เริ่มเรียงใหม่</button><button class="btn sm k" id="gc41Sub" disabled>' + ic('check') + ' ส่งคำตอบ</button></div>';
  if (q.t === 'match') body = '<div class="gc41-match">' + q.left.map(function (l, i) { return '<label class="gc41-mrow"><b>' + esc(l) + '</b><select class="input" data-m="' + i + '"><option value="">— เลือกคู่ —</option>' + q.rS.map(function (k) { return '<option value="' + k + '">' + esc(q.right[k]) + '</option>'; }).join('') + '</select></label>'; }).join('') + '</div><button class="btn sm k" id="gc41Sub">' + ic('check') + ' ส่งคำตอบ</button>';
  box.innerHTML = '<div class="gc41-play card pad">' + head + '<div class="gc41-q">' + qt + '</div>' + body + '<div id="gc41Fb"></div></div>';
  var answered = false, left = 45, tmr = null;
  var finish = function (correct, given) {
    if (answered) return; answered = true; if (tmr) clearInterval(tmr);
    var pts = correct ? 10 * (P.lvl + 1) + (P.timed ? Math.floor(left / 3) : 0) : 0; P.score += pts; if (correct) P.ok++;
    P.ans.push({ id: q.id, ok: correct, q: q.q, given: given, right: q.t === 'mc' || q.t === 'tf' ? q.opts[q.a] : q.expl, src: q.src, expl: q.expl });
    var seen = gc41Store('seen.' + (q.gn || g.n), []); if (seen.indexOf(q.id) < 0) { seen.push(q.id); if (seen.length > 20000) seen = seen.slice(-20000); gc41Save('seen.' + (q.gn || g.n), seen); }
    box.querySelectorAll('.gc41-opt,select,#gc41Sub,#gc41Clr').forEach(function (b) { b.disabled = true; });
    if (q.t === 'mc' || q.t === 'tf') box.querySelectorAll('.gc41-opt').forEach(function (b) { var i = Number(b.getAttribute('data-o')); if (i === q.aS) b.classList.add('ok'); else if (String(i) === String(given)) b.classList.add('bad'); });
    var src = q.src || {}, can = src.id && src.law;
    $('#gc41Fb', box).innerHTML = '<div class="gc41-fb ' + (correct ? 'ok' : 'bad') + '"><b>' + (correct ? ic('check') + ' ถูกต้อง +' + pts : given === 'timeout' ? ic('clock') + ' หมดเวลา' : ic('x') + ' ยังไม่ถูก') + '</b><div class="small gc41-ex">' + esc(q.expl || '').replace(/\n/g, '<br>') + '</div><div class="tiny muted">แหล่งที่มา: ' + esc(src.title || '') + (src.no ? ' มาตรา ' + esc(src.no) : '') + (src.deka ? ' · คำพิพากษาศาลฎีกาที่ ' + esc(src.deka) : '') + '</div><div class="row gap">' + (can ? '<button class="btn sm ghost" id="gc41Open">' + ic('book') + ' เปิดมาตรา</button>' : '') + '<button class="btn sm k" id="gc41Next">' + (P.i + 1 >= P.cnt ? 'ดูผลคะแนน' : 'ข้อถัดไป') + ' ' + ic('arrowR') + '</button></div></div>';
    $('#gc41Next', box).onclick = function () { P.i++; gc41Render(box); window.scrollTo({ top: 0, behavior: 'instant' }); };
    var ob = $('#gc41Open', box); if (ob) ob.onclick = function () { ensureLaw(src.law).then(function () { if (SECS[src.id]) openFocus(src.id); }); };
  };
  if (P.timed) tmr = setInterval(function () { left--; var t = $('#gc41Tm', box); if (!t || !t.isConnected) { clearInterval(tmr); return; } t.textContent = left; if (left <= 0) finish(false, 'timeout'); }, 1000);
  $('#gc41Quit', box).onclick = function () { if (tmr) clearInterval(tmr); confirmBox('ออกจากเกม', 'คะแนนรอบนี้จะไม่ถูกบันทึก', { ok: 'ออก' }).then(function (y) { if (y) { GC41.play = null; GC41.st.view = 'list'; refreshCurrent(); } else if (P.timed && !answered) gc41Render(box); }); };
  box.querySelectorAll('[data-o]').forEach(function (b) { b.onclick = function () { var i = Number(b.getAttribute('data-o')); finish(i === q.aS, i); }; });
  if (q.t === 'order') {
    var seq = [], sub = $('#gc41Sub', box), paint = function () { box.querySelectorAll('[data-ord]').forEach(function (b) { var k = Number(b.getAttribute('data-ord')), p = seq.indexOf(k); b.querySelector('.gc41-pos').textContent = p >= 0 ? p + 1 : ''; b.classList.toggle('sel', p >= 0); }); sub.disabled = seq.length < 4; };
    box.querySelectorAll('[data-ord]').forEach(function (b) { b.onclick = function () { var k = Number(b.getAttribute('data-ord')), p = seq.indexOf(k); if (p >= 0) seq.splice(p, 1); else seq.push(k); paint(); }; });
    $('#gc41Clr', box).onclick = function () { seq = []; paint(); }; paint();
    sub.onclick = function () { finish(seq.join() === '0,1,2,3', seq.join()); };
  }
  if (q.t === 'match') $('#gc41Sub', box).onclick = function () { var v = [].map.call(box.querySelectorAll('[data-m]'), function (s) { return s.value; }); if (v.some(function (x) { return x === ''; })) { toast('ยังจับคู่ไม่ครบ', 'เลือกคู่ให้ครบทุกข้อก่อนส่งคำตอบ', 'warn'); return; } finish(v.join() === '0,1,2,3', v.join()); };
}
/* เกม 19: หมุนวงล้อ → สุ่มเกมที่มีคำถามในระดับที่เลือก → สุ่มคำถาม 1 ข้อจากคลังจริงของเกมนั้น */
function gc41Wheel(box) {
  var P = GC41.play, m = GC41.meta, cats = m.games.filter(function (x) { return x.kind !== 'wheel' && x.counts[P.lvl] > 0; });
  box.innerHTML = '<div class="gc41-play card pad"><div class="gc41-bar"><button class="btn sm ghost" id="gc41Quit">' + ic('x') + ' ออก</button><span class="grow small"><b>วงล้อกฎหมาย</b> · ระดับ ' + (P.lvl + 1) + ' · ข้อ ' + (P.i + 1) + '/' + P.cnt + '</span><span class="small">' + ic('trophy') + ' ' + fmtN(P.score) + '</span></div>' +
    '<div class="gc41-wheel"><div class="gc41-wh" id="gc41Wh">' + cats.map(function (c, i) { return '<span style="--i:' + i + ';--n:' + cats.length + '">' + c.n + '</span>'; }).join('') + '</div><div class="gc41-pin">▼</div></div><p class="small center" id="gc41Cat">กดหมุนเพื่อสุ่มหมวดกฎหมาย</p><div class="center"><button class="btn k" id="gc41Spin">' + ic('refresh') + ' หมุนวงล้อ</button></div></div>';
  $('#gc41Quit', box).onclick = function () { GC41.play = null; GC41.st.view = 'list'; refreshCurrent(); };
  $('#gc41Spin', box).onclick = function () {
    var b = this; b.disabled = true; var k = Math.floor(P.rnd() * cats.length), c = cats[k], wh = $('#gc41Wh', box);
    var turn = 360 * 4 + (360 - (k + 0.5) * 360 / cats.length);
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    wh.style.transition = reduce ? 'none' : 'transform 2.2s cubic-bezier(.17,.67,.2,1)'; wh.style.transform = 'rotate(' + turn + 'deg)';
    $('#gc41Cat', box).textContent = 'กำลังสุ่ม…';
    gc41Bank(c.n).then(function (bank) {
      var pool = bank.q.filter(function (q) { return q.lvl === P.lvl && P.picked.indexOf(q.id) < 0; });
      var q = pool[Math.floor(P.rnd() * pool.length)]; q = gc41Prep(q, P.rnd); q.gn = c.n; P.picked.push(q.id);
      setTimeout(function () { $('#gc41Cat', box).textContent = 'หมวด: ' + c.th; setTimeout(function () { P.qs[P.i] = q; gc41Render(box); }, 700); }, reduce ? 200 : 2300);
    }, function (e) { b.disabled = false; toast('โหลดคำถามไม่สำเร็จ', e.message, 'error'); });
  };
}
function gc41Done(box) {
  var P = GC41.play, g = P.g, sec = Math.round((Date.now() - P.t0) / 1000), best = gc41Store('best', {}), hist = gc41Store('hist', []);
  var isBest = !best[g.n] || P.score > best[g.n].score; if (isBest) best[g.n] = { score: P.score, at: Date.now(), lvl: P.lvl, n: P.cnt }; gc41Save('best', best);
  hist.unshift({ n: g.n, lvl: P.lvl, cnt: P.cnt, ok: P.ok, score: P.score, sec: sec, at: Date.now() }); gc41Save('hist', hist.slice(0, 200));
  var wrong = P.ans.filter(function (a) { return !a.ok; });
  box.innerHTML = '<div class="gc41-play card pad"><h2>' + ic('trophy') + ' ผลคะแนน · ' + esc(g.th) + '</h2><div class="gc41-res"><div><b>' + fmtN(P.score) + '</b><span class="small muted">คะแนน' + (isBest ? ' (สถิติใหม่)' : '') + '</span></div><div><b>' + P.ok + '/' + P.cnt + '</b><span class="small muted">ตอบถูก</span></div><div><b>' + Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2) + '</b><span class="small muted">เวลา</span></div></div>' +
    (wrong.length ? '<h3>ทบทวนข้อที่ตอบผิด (' + wrong.length + ')</h3>' + wrong.map(function (a) { return '<details class="gc41-rev"><summary class="small">' + esc(String(a.q).split('\n')[0]) + '</summary><div class="small">' + esc(String(a.q).split('\n').slice(1).join(' ')) + '</div><div class="small"><b>คำตอบที่ถูก:</b> ' + esc(a.right || '').replace(/\n/g, '<br>') + '</div><div class="tiny muted">' + esc((a.src || {}).title || '') + ((a.src || {}).no ? ' มาตรา ' + esc(a.src.no) : '') + '</div></details>'; }).join('') : '<p>ตอบถูกทุกข้อ</p>') +
    '<div class="row gap"><button class="btn" id="gc41Again">' + ic('refresh') + ' เล่นอีกครั้ง</button><button class="btn k" id="gc41Back">' + ic('list') + ' กลับหน้ารวมเกม</button></div></div>';
  $('#gc41Back', box).onclick = function () { GC41.play = null; GC41.st.view = 'list'; refreshCurrent(); };
  $('#gc41Again', box).onclick = function () { GC41.play = null; GC41.st.view = 'list'; refreshCurrent(); gc41Setup(g.n); };
}
/* เมนูหลัก: ปุ่ม "เกม" ต่อจาก Mind Map */
(function () {
  var baseMenu = openMainMenu;
  openMainMenu = function () {
    var r = baseMenu.apply(this, arguments);
    var list = document.querySelector('.drawer .menu-list'), mm = list && list.querySelector('[data-v="mindmap"]');
    if (mm && !list.querySelector('[data-v="games"]')) mm.insertAdjacentHTML('afterend', '<button class="menu-item" data-v="games"><span class="mi">' + ic('trophy') + '</span><span class="grow"><span class="mt">เกม</span><br><span class="ms">Thai Law Game Center: 20 เกม 4 ระดับ คำถามจากตัวบทจริง พร้อมแหล่งที่มาและคำอธิบาย</span></span></button>');
    return r;
  };
})();
</script>
<style>
.gc41-sum{margin:0 0 10px}
.gc41-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
.gc41-card{position:relative;display:flex;flex-direction:column;gap:6px;text-align:left;background:var(--surface);border:1px solid var(--card-border,var(--line));border-radius:16px;padding:14px;color:var(--ink);cursor:pointer;min-width:0}
.gc41-card:disabled{opacity:.55;cursor:default}
.gc41-card:not(:disabled):hover{border-color:var(--sky-600)}
.gc41-no{position:absolute;top:10px;right:12px;font-weight:700;color:var(--muted)}
.gc41-ic svg{width:26px;height:26px;color:var(--sky-600)}
.gc41-name{font-size:1.05rem;padding-right:26px}
.gc41-desc{color:var(--ink-2)}
.gc41-meta{display:flex;flex-wrap:wrap;gap:4px 10px;color:var(--muted)}
.gc41-meta svg{width:14px;height:14px;vertical-align:-2px}
.gc41-go{align-self:flex-start;margin-top:4px}
.gc41-lv{display:flex;flex-direction:column;gap:4px}
.gc41-play{max-width:820px;margin:0 auto}
.gc41-bar{display:flex;align-items:center;gap:10px;margin-bottom:12px}
.gc41-time{min-width:34px;text-align:center;border:1px solid var(--line-strong);border-radius:999px;padding:2px 8px}
.gc41-q{font-size:1.05rem;line-height:1.7;margin:4px 0 14px;white-space:normal}
.gc41-opts{display:flex;flex-direction:column;gap:8px}
.gc41-opt{display:flex;gap:10px;align-items:flex-start;text-align:left;background:var(--surface);border:1px solid var(--line-strong);border-radius:12px;padding:10px 12px;color:var(--ink);cursor:pointer;line-height:1.6}
.gc41-opt.sel{border-color:var(--sky-600);background:var(--sky-50)}
.gc41-opt.ok{border-color:#1f9d55;background:rgba(31,157,85,.10)}
.gc41-opt.bad{border-color:#d64545;background:rgba(214,69,69,.10)}
.gc41-k{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:var(--sky-100);font-weight:700}
.gc41-match{display:flex;flex-direction:column;gap:10px;margin-bottom:10px}
.gc41-mrow{display:flex;flex-direction:column;gap:4px}
.gc41-fb{margin-top:14px;border-radius:12px;padding:12px;border:1px solid var(--line-strong);display:flex;flex-direction:column;gap:8px}
.gc41-fb.ok{border-color:#1f9d55}.gc41-fb.bad{border-color:#d64545}
.gc41-ex{white-space:normal;line-height:1.7}
.gc41-res{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:10px 0 16px}
.gc41-res>div{display:flex;flex-direction:column;align-items:center;border:1px solid var(--line);border-radius:12px;padding:10px}
.gc41-res b{font-size:1.4rem}
.gc41-rev{border-top:1px solid var(--line);padding:6px 0}
.gc41-wheel{position:relative;width:min(300px,80vw);aspect-ratio:1;margin:16px auto}
.gc41-wh{position:absolute;inset:0;border-radius:50%;border:6px solid var(--sky-600);background:conic-gradient(var(--sky-100) 0 25%,var(--surface) 0 50%,var(--sky-100) 0 75%,var(--surface) 0);will-change:transform}
.gc41-wh span{position:absolute;left:50%;top:50%;font-weight:700;transform:rotate(calc(360deg / var(--n) * (var(--i) + .5))) translateY(-40%) translateY(calc(min(300px,80vw) / -2.6))}
.gc41-pin{position:absolute;left:50%;top:-14px;transform:translateX(-50%);color:var(--orange);font-size:1.4rem}
@media (prefers-reduced-motion: reduce){.gc41-wh{transition:none !important}}
</style>
