<script>
/* ==========================================================================
   v23 — ช่องกรอกข้อความทั้งเว็บไซต์
   1) แก้ข้อความเพิ่มขึ้นเอง/ซ้ำ/เด้งขณะพิมพ์ (โดยเฉพาะ iPhone/iPad/Android):
      สาเหตุ — ระบบวาดหน้าใหม่ทั้งหน้า (ค้นหาแบบทันที หรืออัปเดตข้อมูลเบื้องหลัง) แล้วสร้างช่องกรอกใหม่แทนช่องที่กำลังพิมพ์
      แป้นพิมพ์มือถือยังจำคำที่กำลังพิมพ์/คำแนะนำไว้ จึงใส่คำนั้นซ้ำลงในช่องใหม่
      แก้ — ระหว่างพิมพ์ ช่องที่กำลังพิมพ์จะไม่ถูกแทนที่ (วาดส่วนอื่นของหน้ารอบ ๆ ช่องเดิม) และรอให้แป้นพิมพ์ประกอบคำเสร็จก่อน
   2) ปุ่มกากบาท (×) ลบข้อความในทุกช่องกรอกข้อความ
   ========================================================================== */
var TYPE23 = { composing: false, pending: [] };
document.addEventListener('compositionstart', function () { TYPE23.composing = true; }, true);
document.addEventListener('compositionend', function () {
  TYPE23.composing = false;
  setTimeout(function () { var q = TYPE23.pending.splice(0); q.forEach(function (f) { try { f(); } catch (e) {} }); }, 60);
}, true);
TYPE23.lastKey = 0;
document.addEventListener('input', function (e) { if (e.isTrusted && e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) TYPE23.lastKey = Date.now(); }, true);
function type23Field(root) {
  var a = document.activeElement;
  if (!a || !root || !root.contains(a) || !a.id) return null;
  if (Date.now() - TYPE23.lastKey > 2000) return null;   // ใช้เฉพาะช่วงที่กำลังพิมพ์จริง
  if (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|reset|range|color|file|hidden|image)$/i.test(a.type))) return a;
  return null;
}
/* วาดเนื้อหาใหม่ลงกล่องชั่วคราว แล้วสลับเข้าแทนของเดิม โดยคงช่องที่กำลังพิมพ์ (และกล่องที่ครอบช่องนั้น) ไว้ตำแหน่งเดิม */
function morph23(live, field, renderInto) {
  var fid = field.id, rid = live.id;
  field.id = fid + '__live'; if (rid) live.id = rid + '__live';
  var tmp = live.cloneNode(false); if (rid) tmp.id = rid; tmp.style.display = 'none';
  live.parentNode.insertBefore(tmp, live.nextSibling);
  try { renderInto(tmp); } finally { field.id = fid; if (rid) live.id = rid; }
  tmp.style.display = '';
  var nf = tmp.querySelector('#' + (window.CSS && CSS.escape ? CSS.escape(fid) : fid));
  var chainOf = function (el, root) { var c = []; while (el && el !== root) { c.unshift(el); el = el.parentNode; } return el === root ? c : null; };
  var leaf = (field.parentNode && field.parentNode.classList.contains('xc23-w')) ? field.parentNode : field;   // ช่องที่มีกรอบปุ่ม × ครอบอยู่
  var oc = chainOf(leaf, live), nc = nf ? chainOf(nf, tmp) : null;
  var ok = oc && nc && oc.length === nc.length && oc.every(function (n, i) { return i === oc.length - 1 || n.tagName === nc[i].tagName; });
  if (!ok) {   // โครงสร้างหน้าเปลี่ยน (ไม่มีช่องเดิมแล้ว) → แทนที่ทั้งหมดตามปกติ
    while (live.firstChild) live.removeChild(live.firstChild);
    while (tmp.firstChild) live.appendChild(tmp.firstChild);
    tmp.remove(); return;
  }
  var ON = ['onclick', 'oninput', 'onchange', 'onkeydown', 'onkeyup', 'onsubmit', 'onfocus', 'onblur', 'onscroll'];
  var op = live, np = tmp;
  for (var i = 0; i < oc.length; i++) {
    var o = oc[i], n = nc[i];
    [].slice.call(op.childNodes).forEach(function (x) { if (x !== o && !(x.classList && x.classList.contains('xc23'))) op.removeChild(x); });
    var before = true;
    [].slice.call(np.childNodes).forEach(function (x) { if (x === n) { before = false; return; } if (before) op.insertBefore(x, o); else op.appendChild(x); });
    if (o !== leaf) {
      [].slice.call(o.attributes).forEach(function (at) { if (!n.hasAttribute(at.name)) o.removeAttribute(at.name); });
      [].slice.call(n.attributes).forEach(function (at) { if (at.name !== 'id' || true) o.setAttribute(at.name, at.value); });
    } else {
      ['placeholder', 'maxlength', 'class', 'inputmode', 'aria-label'].forEach(function (k) { if (n.hasAttribute(k)) o.setAttribute(k, n.getAttribute(k)); });
    }
    ON.forEach(function (k) { if (n[k]) o[k] = n[k]; });
    op = o; np = n;
  }
  ON.forEach(function (k) { if (tmp[k]) live[k] = tmp[k]; });
  tmp.remove();
}
(function () {
  var baseRefresh = refreshCurrent;
  refreshCurrent = function () {
    var box = document.getElementById('view'), f = type23Field(box);
    if (!f) return baseRefresh.apply(this, arguments);
    if (TYPE23.composing) { if (TYPE23.pending.indexOf(refreshCurrent) < 0) TYPE23.pending.push(refreshCurrent); return; }
    var self = this, args = arguments;
    try { morph23(box, f, function () { baseRefresh.apply(self, args); }); } catch (e) { baseRefresh.apply(self, args); }
  };
  if (typeof ex19Render === 'function') {
    var baseEx = ex19Render;
    ex19Render = function (box) {
      var ex = S.ui.content && S.ui.content.ex19;
      var f = ex && ex.sec ? null : type23Field(box);   // เปิดคำอธิบายรายมาตรา (โหลดเบื้องหลัง) → วาดตามปกติ
      if (!f) return baseEx.apply(this, arguments);
      if (TYPE23.composing) { TYPE23.pending.push(function () { ex19Render(box); }); return; }
      try { morph23(box, f, function (t) { baseEx(t); }); } catch (e) { baseEx(box); }
    };
  }
})();

/* ---------- ปุ่มกากบาท (×) ลบข้อความ: ทุกช่องกรอกข้อความ ---------- */
var XC23_SKIP = /^(checkbox|radio|button|submit|reset|range|color|file|hidden|image|date|time|datetime-local|month|week)$/i;
function xc23Attach(inp) {
  if (!inp || inp.__xc || inp.readOnly || inp.disabled || inp.hasAttribute('data-noclear')) return;
  if (inp.tagName === 'INPUT' && XC23_SKIP.test(inp.type || 'text')) return;
  if (inp.tagName !== 'INPUT' && inp.tagName !== 'TEXTAREA') return;
  if (inp.closest('.pv22,.no-xc,#otpBoxes')) return;
  inp.__xc = 1;
  var host = inp.parentNode;
  if (!host.classList.contains('input')) {
    var w = document.createElement('span'); w.className = 'xc23-w' + (inp.tagName === 'TEXTAREA' ? ' ta' : '');
    var cs = getComputedStyle(inp); if (cs.display === 'block' || /100%/.test(inp.style.width) || inp.offsetWidth >= (host.clientWidth || 1) - 2) w.classList.add('blk');
    host.insertBefore(w, inp); w.appendChild(inp); host = w;
  }
  host.classList.add('xc23-h');
  var b = document.createElement('button'); b.type = 'button'; b.className = 'xc23'; b.setAttribute('aria-label', 'ลบข้อความ'); b.tabIndex = -1; b.innerHTML = '&times;';
  if (inp.nextSibling) host.insertBefore(b, inp.nextSibling); else host.appendChild(b);
  var sync = function () { b.classList.toggle('on', !!inp.value); };
  inp.addEventListener('input', sync); inp.addEventListener('change', sync); sync();
  /* กดแล้วไม่ทำให้แป้นพิมพ์หุบ (pointerdown + preventDefault) และลบเฉพาะช่องนี้ */
  b.addEventListener('pointerdown', function (e) { e.preventDefault(); });
  b.addEventListener('mousedown', function (e) { e.preventDefault(); });
  b.addEventListener('click', function (e) {
    e.preventDefault(); e.stopPropagation();
    inp.value = ''; sync();
    inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
    try { inp.focus({ preventScroll: true }); } catch (x) { inp.focus(); }
  });
}
function xc23Scan(root) { try { [].slice.call((root || document).querySelectorAll('input,textarea')).forEach(xc23Attach); } catch (e) {} }
(function () {
  var t = null;
  var run = function () { t = null; xc23Scan(document); [].slice.call(document.querySelectorAll('.xc23-h')).forEach(function (h) { var i = h.querySelector('input,textarea'), b = h.querySelector('.xc23'); if (i && b) b.classList.toggle('on', !!i.value); }); };
  try { new MutationObserver(function () { if (!t) t = setTimeout(run, 120); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
  document.addEventListener('focusin', function (e) { if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) xc23Attach(e.target); }, true);
  setTimeout(run, 800);
})();

/* ---------- คำพิพากษาศาลฎีกา: ปีที่มีคำพิพากษา (ตามต้นฉบับ) และวันที่นำเข้าฐานข้อมูล (วันที่ระบบนำเข้าจริง) แยกจากกัน ---------- */
var DKIMP = { iso: '2026-11-17' };   // ค่าตั้งต้น = วันที่นำเข้าชุดข้อมูลจริง (db/deka/manifest.json › imported)
try { fetch(DB_RAW + 'deka/manifest.json').then(function (r) { return r.json(); }).then(function (m) { if (m && /^\d{4}-\d{2}-\d{2}$/.test(m.imported || '')) DKIMP.iso = m.imported; }).catch(function () {}); } catch (e) {}
function dkImpText() {
  var p = DKIMP.iso.split('-');
  return 'นำเข้าฐานข้อมูลวันที่ ' + thd(String(+p[2])) + ' ' + TH_MONTHS[+p[1] - 1] + ' พ.ศ. ' + thd(String(+p[0] + 543));
}
(function () {
  var baseInfo = dk20Info;
  dk20Info = function (r, rel) {
    var html = baseInfo.apply(this, arguments);
    var yr = r && (r.year || String(r.caseNo || r.label || '').split('/').pop());
    var row = '<div class="dk20-i"><span class="dk20-ic" aria-hidden="true">' + ic('calendar') + '</span><div class="grow"><div class="dk20-l">วันที่ของคำพิพากษาและการนำเข้าข้อมูล</div>' +
      '<p><b>ปีที่มีคำพิพากษา:</b> พ.ศ. ' + esc(yr || '–') + ' <span class="small muted">(ข้อมูลต้นฉบับระบุเฉพาะปี ไม่ได้ระบุวันที่มีคำพิพากษา)</span><br><b>' + esc(dkImpText()) + '</b></p></div></div>';
    return html.replace('</section>', row + '</section>');
  };
  var basePrint = dk20Print;
  dk20Print = function (r, rel) {
    var r2 = Object.assign({}, r);
    r2.remark = [r.remark, 'ปีที่มีคำพิพากษา พ.ศ. ' + (r.year || '–') + ' (ต้นฉบับไม่ได้ระบุวันที่) · ' + dkImpText()].filter(Boolean).join(' · ');
    return basePrint(r2, rel);
  };
})();
/* วันที่นำเข้าฐานข้อมูลในทุกรายการคำพิพากษา */
(function () {
  var t = null;
  var deco = function () { t = null; [].slice.call(document.querySelectorAll('.law-item[data-dk]:not([data-imp])')).forEach(function (b) { b.setAttribute('data-imp', '1'); var g = b.querySelector('.grow') || b; g.insertAdjacentHTML('beforeend', '<span class="dk-imp">' + esc(dkImpText()) + '</span>'); }); };
  try { new MutationObserver(function () { if (!t) t = setTimeout(deco, 150); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
})();

/* ---------- คงสถานะการเข้าสู่ระบบเมื่อเปิดผ่าน thailawlibrary.vercel.app (iPhone/iPad/Safari) ----------
   สาเหตุที่ต้องเข้าสู่ระบบใหม่: เว็บไซต์ทำงานในกรอบของโดเมน Google ภายในหน้า Vercel เบราว์เซอร์ (โดยเฉพาะ Safari)
   ถือว่าที่เก็บข้อมูลในกรอบนั้นเป็นของบุคคลที่สาม จึงแยกเก็บ/ล้างข้อมูลการเข้าสู่ระบบ
   แก้: เก็บโทเค็นการเข้าสู่ระบบไว้ที่หน้า Vercel ด้วย (เฉพาะเมื่อเลือก “จดจำการเข้าสู่ระบบ”) และส่งกลับมาให้เมื่อเปิดเว็บไซต์ครั้งถัดไป
   - ส่งเฉพาะไปยัง https://thailawlibrary.vercel.app · ไม่เก็บรหัสผ่าน · กด “ออกจากระบบ” แล้วลบทันที */
var PSESS = { origin: 'https://thailawlibrary.vercel.app', inFrame: false };
try { PSESS.inFrame = window.top !== window; } catch (e) { PSESS.inFrame = true; }
function psessPost(msg) { if (!PSESS.inFrame) return; try { window.top.postMessage(msg, PSESS.origin); } catch (e) {} }
window.PSESS_WAIT = (!S.token && PSESS.inFrame) ? new Promise(function (res) {
  var done = false, fin = function () { if (done) return; done = true; window.removeEventListener('message', on); res(); };
  var on = function (e) {
    if (e.origin !== PSESS.origin || !e.data || e.data.tll !== 'sess') return;
    var d = e.data;
    if (d.token && d.member && typeof d.token === 'string' && d.token.length < 400) { S.token = d.token; S.member = d.member; store.set('token', d.token); store.set('member', d.member); store.del('tempSession'); }
    fin();
  };
  window.addEventListener('message', on);
  psessPost({ tll: 'sess-get' });
  setTimeout(fin, 900);
}) : null;
(function () {
  var baseSet = store.set, baseDel = store.del;
  var sync = function () {
    setTimeout(function () {
      var tok = store.get('token', ''), mem = store.get('member', null), temp = store.get('tempSession', false);
      if (tok && mem && !temp) psessPost({ tll: 'sess-set', token: tok, member: mem });
      else psessPost({ tll: 'sess-del' });
    }, 0);
  };
  store.set = function (k, v) { var r = baseSet.apply(this, arguments); if (k === 'token' || k === 'tempSession') sync(); return r; };
  store.del = function (k) { var r = baseDel.apply(this, arguments); if (k === 'token' || k === 'tempSession') sync(); return r; };
})();
</script>
