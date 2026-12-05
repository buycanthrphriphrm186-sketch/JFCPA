<script>
/* ==========================================================================
   v29 — เสียงกฎหมาย (เสียงที่อัดเก็บไว้ทีละมาตรา)
   - ขอเสียง “ทั้งมาตรา” ครั้งเดียว (tts29) → มาตราที่อัดไว้แล้วเล่นได้ทันที
   - ปุ่ม “เสียงภาษาไทย” / “เสียงภาษาอังกฤษ” แยกกัน (จำค่าที่เลือก)
   - ป๊อปอัพแสดงข้อความของมาตราที่กำลังอ่าน · ส่วนที่อ่านแล้วเป็นสีเขียวอ่อน · ปุ่ม × มุมบนขวา
   - ปุ่มย้อนกลับ/ถัดไปกดได้เสมอ (กดเสียงมาตราเดียว → คิวเป็นทั้งฉบับ เริ่มที่มาตรานั้น)
   - เตรียมเสียงมาตราถัดไปล่วงหน้า 2 มาตรา · ถ้ายังไม่ได้อัดและบริการเสียงไม่ว่าง ลองใหม่ให้อัตโนมัติ
   ========================================================================== */
var V29C = { lang: (function () { try { return localStorage.getItem('tll.v29.lang') === 'en' ? 'en' : 'th'; } catch (e) { return 'th'; } })(), cache: {}, order: [], loading: {}, meta: null, retry: 0 };
(function () {
  var st = document.createElement('style');
  st.textContent = [
    '.v18-bar.v29{left:50%;right:auto;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom));width:min(760px,calc(100vw - 24px));max-height:min(72vh,640px);display:flex;flex-direction:column;flex-wrap:nowrap;align-items:stretch;justify-content:flex-start;gap:10px;padding:14px 16px 12px;border-radius:18px;background:var(--card,#fff);box-shadow:0 18px 48px rgba(15,23,42,.22);border:1px solid var(--line,#dbe3ee);z-index:9000}',
    '.v29 .v29-h{display:flex;align-items:flex-start;gap:10px}.v29 .v29-h .grow{min-width:0}.v29 .v29-h b{display:block;font-size:17px;line-height:1.35;overflow-wrap:anywhere}.v29 .v29-h .small{display:block;overflow-wrap:anywhere}',
    '.v29 .v29-x{flex:none;width:38px;height:38px;border-radius:50%;border:1px solid var(--line,#dbe3ee);background:#fff;display:grid;place-items:center;cursor:pointer}',
    '.v29 .v29-lang{display:flex;gap:8px;flex-wrap:wrap}.v29 .v29-lang button{flex:1 1 150px;min-height:40px;border-radius:12px;border:1px solid var(--line,#dbe3ee);background:#fff;font:inherit;font-weight:600;cursor:pointer;padding:6px 10px;white-space:nowrap}',
    '.v29 .v29-lang button.on{background:#0f172a;color:#fff;border-color:#0f172a}',
    '.v29 .v29-txt{flex:1 1 auto;overflow:auto;min-height:60px;max-height:34vh;padding:10px 12px;border-radius:12px;background:var(--bg2,#f6f8fb);line-height:1.85;font-size:16px;overscroll-behavior:contain}',
    '.v29 .v29-ln{display:block;margin:0 0 6px;padding:2px 6px;border-radius:8px;overflow-wrap:anywhere;--p:0%;background:linear-gradient(90deg,#d6f5dc var(--p),transparent var(--p))}',
    '.v29 .v29-ln.done{background:#d6f5dc}.v29 .v29-ln.cur{outline:1px solid #9ad8a6}',
    '.v29 .v18-c{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap}.v29 .v18-c .icon-btn{width:44px;height:44px}.v29 .v18-c .icon-btn[disabled]{opacity:.35}',
    '.v29 .v29-st{text-align:center;font-size:13px;color:var(--muted,#64748b);min-height:18px;overflow-wrap:anywhere}',
    'body.v18-on .main,body.v18-on main{padding-bottom:min(74vh,660px)}',
    '@media (max-width:560px){.v18-bar.v29{max-height:78vh;padding:12px}.v29 .v29-txt{max-height:30vh;font-size:15px}}'
  ].join('');
  document.head.appendChild(st);
})();

function v29Key(id, lang) { return (lang || V29C.lang) + '|' + id; }
function v29Url(r) { return v18Url(r); }
/* ขอเสียงทั้งมาตรา (ลองใหม่อัตโนมัติเมื่อยังไม่ได้อัดและบริการไม่ว่าง) */
function v29Get(id, lang) {
  lang = lang || V29C.lang;
  var k = v29Key(id, lang);
  if (V29C.cache[k]) return Promise.resolve(V29C.cache[k]);
  if (V29C.loading[k]) return V29C.loading[k];
  var s = SECS[id]; if (!s) return Promise.reject({ msg: 'ไม่พบมาตรา' });
  var p = new Promise(function (res, rej) {
    var go = function (n) {
      api('tts29', { law: s.law, id: id, lang: lang }, { timeout: 120000, noRetry: true }).then(function (r) {
        var o = { url: v29Url(r), lines: r.lines || [], marks: r.marks || [], dur: r.dur || 0, cached: !!r.cached, lang: lang, id: id };
        V29C.cache[k] = o; V29C.order.push(k);
        while (V29C.order.length > 30) { var old = V29C.order.shift(); if (old === k) continue; try { URL.revokeObjectURL(V29C.cache[old].url); } catch (e) {} delete V29C.cache[old]; }
        res(o);
      }, function (e) {
        var again = e && /TTS_QUOTA|TTS_FAIL|NETWORK|TIMEOUT|RATE_LIMIT/.test(e.code || '') && n < 8;
        if (again) { if (V18.queue[V18.idx] === id) v18Paint('กำลังอัดเสียงมาตรานี้ · ' + ((e && e.msg) || '') ); setTimeout(function () { go(n + 1); }, Math.min(4000 * (n + 1), 15000)); }
        else rej(e);
      });
    };
    go(0);
  });
  V29C.loading[k] = p;
  p.then(function () { delete V29C.loading[k]; }, function () { delete V29C.loading[k]; });
  return p;
}
v18Fetch = function (id) { return v29Get(id); };
v18Prefetch = function () { for (var k = 1; k <= 2; k++) { var id = V18.queue[V18.idx + k]; if (id) v29Get(id).catch(function () {}); } };

v18Audio = function () {
  if (V18.audio) return V18.audio;
  var a = V18.audio = new Audio(); a.preload = 'auto';
  try { a.preservesPitch = true; a.webkitPreservesPitch = true; } catch (e) {}
  ['play', 'loadedmetadata', 'playing'].forEach(function (ev) { a.addEventListener(ev, v25ApplyRate); });
  a.addEventListener('timeupdate', v29Mark);
  a.addEventListener('ended', function () {
    v29Mark(true);
    if (!V18.playing) return;
    var tok = V18.on;
    if (V18.idx < V18.queue.length - 1) { clearTimeout(V18.gapT); V18.gapT = setTimeout(function () { if (V18.playing && V18.on === tok) v18PlayAt(V18.idx + 1); }, Math.round(1300 / (V25V.rate || 1))); }
    else { V18.playing = false; v18Paint('ฟังจบแล้ว'); }
  });
  a.addEventListener('error', function () { if (V18.playing && a.getAttribute('src')) { V18.playing = false; v18Paint('เล่นเสียงไม่สำเร็จ · กดปุ่มเล่นเพื่อลองใหม่'); } });
  v25ApplyRate();
  return a;
};
v18PlayAt = function (i) {
  clearTimeout(V18.gapT);
  var a = v18Audio(), id = V18.queue[i]; if (!id) return;
  try { HTMLMediaElement.prototype.pause.call(a); a.removeAttribute('src'); a.load(); } catch (e) {}
  V18.idx = i; V18.chunk = 0; V18.playing = true; V29C.meta = null;
  var tok = V18.on = {};
  v29Lines(null); v18Paint('กำลังเตรียมเสียง…');
  v29Get(id).then(function (o) {
    if (V18.on !== tok || !V18.playing) return;
    V29C.meta = o; v29Lines(o);
    a.src = o.url; v25ApplyRate();
    var pr = a.play(); if (pr && pr.catch) pr.catch(function () { if (V18.on === tok) { V18.playing = false; v18Paint('แตะปุ่มเล่นเพื่อฟัง'); } });
    v18Paint(); v18Prefetch();
  }).catch(function (e) {
    if (V18.on !== tok) return; V18.playing = false;
    v18Paint(((e && e.msg) || 'ยังเล่นเสียงไม่ได้') + ' · กดปุ่มเล่นเพื่อลองใหม่');
  });
};
/* กดเสียงมาตราเดียว → คิวเป็นทั้งฉบับ (ปุ่มย้อนกลับ/ถัดไปใช้ได้) */
v18Play = (function (base) {
  return function (ids, start) {
    ids = (ids || []).filter(Boolean);
    if (ids.length === 1) { var s = SECS[ids[0]]; if (s && SECS_BY_LAW[s.law] && SECS_BY_LAW[s.law].length > 1) { ids = v18LawIds(s.law); start = s.id; } }
    if (V18.voice !== 'm') { V18.voice = 'm'; try { localStorage.setItem('tll.v18.voice', 'm'); } catch (e) {} }
    return base(ids, start);
  };
})(v18Play);

function v29SetLang(l) {
  l = l === 'en' ? 'en' : 'th'; if (l === V29C.lang) return;
  V29C.lang = l; try { localStorage.setItem('tll.v29.lang', l); } catch (e) {}
  $$('[data-v29lang]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v29lang') === l); });
  if (V18.bar && V18.queue.length) v18PlayAt(V18.idx);
}
v18Bar = function () {
  if (V18.bar && V18.bar.isConnected) return V18.bar;
  V18.bar = h('<div class="v18-bar v29" role="dialog" aria-label="เสียงอ่านกฎหมาย">' +
    '<div class="v29-h"><div class="grow"><b id="v18T"></b><span id="v29Sub" class="small muted"></span></div><button class="v29-x" data-v18c="stop" aria-label="ปิด">' + ic('x') + '</button></div>' +
    '<div class="v29-lang" role="group" aria-label="ภาษาเสียงอ่าน"><button data-v29lang="th">เสียงภาษาไทย</button><button data-v29lang="en">เสียงภาษาอังกฤษ</button></div>' +
    '<div class="v29-txt" id="v29Txt" aria-live="off"></div>' +
    '<div class="v18-c"><button class="icon-btn" data-v18c="prev" aria-label="มาตราก่อนหน้า">' + ic('skipB') + '</button><button class="icon-btn v18-pp" data-v18c="pp" aria-label="หยุดชั่วคราว">' + ic('pause') + '</button><button class="icon-btn" data-v18c="next" aria-label="มาตราถัดไป">' + ic('skipF') + '</button>' +
    '<div class="v25-rate" role="group" aria-label="ความเร็วเสียงอ่าน"><button class="icon-btn" data-v25r="-1" aria-label="อ่านช้าลง">−</button><b aria-live="polite"></b><button class="icon-btn" data-v25r="1" aria-label="อ่านเร็วขึ้น">+</button></div></div>' +
    '<div class="v29-st" id="v18S"></div></div>');
  document.body.appendChild(V18.bar);
  $$('[data-v29lang]', V18.bar).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v29lang') === V29C.lang); });
  V18.bar.addEventListener('click', function (e) {
    var L = e.target.closest('[data-v29lang]'); if (L) { e.stopPropagation(); v29SetLang(L.getAttribute('data-v29lang')); return; }
    var r = e.target.closest('[data-v25r]');
    if (r) { e.stopPropagation(); var steps = [0.5, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2], cur = steps.indexOf(V25V.rate); if (cur < 0) cur = 3; v25SetRate(steps[Math.max(0, Math.min(steps.length - 1, cur + Number(r.getAttribute('data-v25r'))))]); return; }
    var b = e.target.closest('[data-v18c]'); if (!b) return;
    var c = b.getAttribute('data-v18c');
    if (c === 'pp') { if (V18.playing) { V18.audio.pause(); V18.playing = false; } else { V18.playing = true; if (V18.audio && V18.audio.getAttribute('src') && V29C.meta) V18.audio.play().catch(function () {}); else v18PlayAt(V18.idx); } v18Paint(); }
    else if (c === 'next') { if (V18.idx < V18.queue.length - 1) v18PlayAt(V18.idx + 1); }
    else if (c === 'prev') { if (V18.idx > 0) v18PlayAt(V18.idx - 1); else v18PlayAt(0); }
    else if (c === 'stop') v18Stop();
  });
  v25ApplyRate();
  return V18.bar;
};
v18Paint = function (status) {
  var b = v18Bar(), s = SECS[V18.queue[V18.idx]] || {}, l = LAWS[s.law] || {};
  $('#v18T', b).textContent = lawShort(l) + (s.no ? ' · มาตรา ' + s.no : '');
  var sub = $('#v29Sub', b); if (sub) sub.textContent = (s.name && !/^มาตรา/.test(s.name) ? s.name + ' · ' : '') + (V18.queue.length > 1 ? 'มาตราที่ ' + (V18.idx + 1) + ' จาก ' + fmtN(V18.queue.length) : '') ;
  $('#v18S', b).textContent = status || (V29C.lang === 'en' ? 'เสียงภาษาอังกฤษ · เสียงผู้ชาย' : 'เสียงภาษาไทย · เสียงผู้ชาย') + (V29C.meta && V29C.meta.cached ? ' · เสียงที่อัดไว้' : '');
  $('.v18-pp', b).innerHTML = ic(V18.playing ? 'pause' : 'play'); $('.v18-pp', b).setAttribute('aria-label', V18.playing ? 'หยุดชั่วคราว' : 'เล่นต่อ');
  var pv = $('[data-v18c="prev"]', b), nx = $('[data-v18c="next"]', b);
  if (pv) pv.disabled = V18.idx <= 0; if (nx) nx.disabled = V18.idx >= V18.queue.length - 1;
  $$('.v18b').forEach(function (x) { x.classList.toggle('on', V18.playing && x.getAttribute('data-v18') === V18.queue[V18.idx]); });
  document.body.classList.add('v18-on');
};
/* ข้อความของมาตราที่กำลังอ่าน */
function v29Lines(o) {
  var box = V18.bar && V18.bar.querySelector('#v29Txt'); if (!box) { v18Bar(); box = V18.bar.querySelector('#v29Txt'); }
  if (!o) {
    var s = SECS[V18.queue[V18.idx]] || {};
    box.innerHTML = '<span class="v29-ln muted">' + esc(String(s.text || '').slice(0, 600)) + '</span>';
    return;
  }
  box.innerHTML = o.lines.map(function (t, i) { return '<span class="v29-ln" data-i="' + i + '">' + esc(t) + '</span>'; }).join('');
  box.scrollTop = 0;
}
function v29Mark(end) {
  var o = V29C.meta, a = V18.audio, box = V18.bar && V18.bar.querySelector('#v29Txt'); if (!o || !a || !box) return;
  var t = end === true ? 1e9 : a.currentTime, m = o.marks || [], dur = o.dur || a.duration || 0, cur = -1;
  for (var i = 0; i < m.length; i++) if (t >= m[i]) cur = i;
  $$('.v29-ln', box).forEach(function (el, i) {
    var done = i < cur || end === true, isCur = i === cur && end !== true;
    el.classList.toggle('done', done); el.classList.toggle('cur', isCur);
    if (isCur) { var st = m[i], en = (m[i + 1] || dur || st + 1) - 0.4, p = Math.max(0, Math.min(1, (t - st) / Math.max(0.5, en - st))); el.style.setProperty('--p', Math.round(p * 100) + '%'); }
    else el.style.setProperty('--p', done ? '100%' : '0%');
  });
  var ce = box.querySelector('.v29-ln.cur');
  if (ce && ce.dataset.sc !== '1') { $$('.v29-ln', box).forEach(function (x) { x.dataset.sc = ''; }); ce.dataset.sc = '1'; var top = ce.offsetTop - box.offsetTop - 10; box.scrollTo({ top: top, behavior: 'smooth' }); }
}
v18Stop = (function (base) { return function () { V29C.meta = null; return base.apply(this, arguments); }; })(v18Stop);
</script>
