<script>
/* ==========================================================================
   v32 — แก้ไขตามภาพหน้าจอ (รูปภาพ_4.pdf)
   1) ป้ายพลิกด้านหน้า: ลบปุ่ม “เสียง” · หน้าเนื้อหา: ลบปุ่ม “ฟังทั้งฉบับ”
   2) ป้ายพลิกด้านหลัง: ปุ่ม “พลิก” ขนาดเท่าปุ่มอื่น · กลุ่มปุ่มขวาล่างไม่ล้นกรอบ (ทุกความกว้างจอ)
   3) ความเร็วเสียง “พอประมาณ” 0.94 (ไฟล์ใหม่ปรับที่ต้นทางแล้ว ไฟล์เดิมชดเชยด้วย playbackRate)
   4) ภาพประกอบคำอธิบาย: ไม่แสดงกล่องว่าง — แสดงภาพการ์ตูน 2 มิติแบบเวกเตอร์ (ฉากไทย เครื่องแบบไทย)
      ทันที แล้วแทนด้วยภาพที่สร้างจากระบบเมื่อพร้อม · ลองโหลดใหม่อัตโนมัติ
   5) ประกาศลิขสิทธิ์ ข้อห้าม และหมายเหตุ ท้ายคำอธิบายทุกมาตรา
   ========================================================================== */
(function () {
  var css = document.createElement('style'); css.id = 'v32css';
  css.textContent = [
    '.flip .bar .v18b{display:none !important}',
    '.focus .face .bar{flex-wrap:nowrap;gap:clamp(4px,1.6vw,8px);justify-content:flex-start}',
    '.focus .face .bar .cbtn{flex:0 1 auto;min-width:0;height:40px;min-height:40px;padding:0 clamp(7px,2.6vw,12px);font-size:.86rem;line-height:1;box-sizing:border-box}',
    '.focus .face .bar .cbtn svg{width:18px;height:18px;flex:0 0 auto}',
    '.focus .face.back .bar .cbtn:not(.flipb){width:40px;padding:0;justify-content:center}',
    '.focus .face .bar .cbtn.flipb{margin-left:auto;padding:0 12px;font-size:.86rem;font-weight:600;flex:0 0 auto}',
    '@media (max-width:359px){.focus .face .bar{gap:3px}.focus .face.back .bar .cbtn:not(.flipb){width:34px;height:36px;min-height:36px}.focus .face .bar .cbtn.flipb{height:36px;min-height:36px;padding:0 9px}.focus .face.front .bar .cbtn span{font-size:.8rem}}',
    '.ex30-svg{position:absolute;inset:0;width:100%;height:100%;display:block}',
    '.ex30 figure .ex30-img .ex30-svg+svg{z-index:1}',
    '.v32-notice{margin:16px 0 0;padding:12px 14px;border:1px solid var(--line,#d9dee5);border-radius:12px;background:var(--surface-2,#f7f9fb)}',
    '.v32-notice p{margin:0 0 6px;font-size:.82rem;line-height:1.7;text-align:justify;text-justify:inter-character;text-align-last:left}.v32-notice p:last-child{margin:0}',
    '.v32-notice b{font-weight:700}'
  ].join('\n');
  document.head.appendChild(css);

  /* ---------- 1) ลบปุ่มเสียงบนป้ายพลิก และปุ่ม “ฟังทั้งฉบับ” ---------- */
  v18Inject = function () {
    $$('.flip .bar .v18b').forEach(function (b) { b.remove(); });
    var a = document.getElementById('v18All'); if (a) a.remove();
  };

  /* ---------- 3) ความเร็ว 0.94 ---------- */
  window.V32 = { pace: 0.94, p: {} };
  var baseApi = api;
  api = function (action, payload) {
    var pr = baseApi.apply(this, arguments);
    if (action === 'tts29' && pr && pr.then) pr.then(function (r) { try { if (r && payload) V32.p[payload.id + '|' + (payload.lang || 'th')] = Number(r.pace) || 1; v25ApplyRate(); } catch (e) {} }, function () {});
    return pr;
  };
  function factor() {
    var id = V18.queue && V18.queue[V18.idx], lang = (typeof V29C !== 'undefined' && V29C.lang) || 'th';
    var p = V32.p[id + '|' + lang] || 1;
    return Math.max(0.5, Math.min(1.2, V32.pace / p));
  }
  v25ApplyRate = function () {
    var a = V18.audio, r = (V25V.rate || 1) * factor();
    if (a) { try { a.preservesPitch = true; a.webkitPreservesPitch = true; a.mozPreservesPitch = true; } catch (e) {} a.defaultPlaybackRate = r; a.playbackRate = r; hook(a); }
    var b = V18.bar; if (b) { var l = b.querySelector('.v25-rate b'); if (l) l.textContent = (V25V.rate || 1).toFixed(2).replace(/0$/, '') + '×'; }
  };
  function hook(a) { if (!a || a.__v32) return; a.__v32 = 1; ['loadedmetadata', 'play'].forEach(function (ev) { a.addEventListener(ev, function () { var r = (V25V.rate || 1) * factor(); if (Math.abs(a.playbackRate - r) > 0.001) { a.defaultPlaybackRate = r; a.playbackRate = r; } }); }); }
  var baseAudio = v18Audio;
  v18Audio = function () { var a = baseAudio.apply(this, arguments); try { hook(a || V18.audio); v25ApplyRate(); } catch (e) {} return a; };

  /* ---------- 4) ภาพประกอบ: ภาพการ์ตูนเวกเตอร์ทันที ไม่มีกล่องว่าง ---------- */
  var has = function (t, re) { return re.test(t); };
  function role(t, k) {
    if (has(t, /ผู้พิพากษา|ตุลาการ|ศาล(?!า)|judge/i) && k === 0) return 'judge';
    if (has(t, /ตำรวจ|พนักงานสอบสวน|จับกุม|police/i)) return 'police';
    if (has(t, /ทนาย|อัยการ|พนักงานอัยการ|lawyer|prosecutor|attorney/i) && k === 0) return 'lawyer';
    if (has(t, /เจ้าพนักงาน|เจ้าหน้าที่|ข้าราชการ|นายอำเภอ|ปลัด|official|officer|civil servant/i)) return 'officer';
    if (has(t, /นักเรียน|นักศึกษา|เด็ก|ผู้เยาว์|student|child|minor/i)) return 'student';
    if (has(t, /แพทย์|พยาบาล|โรงพยาบาล|doctor|nurse/i)) return 'doctor';
    if (has(t, /ทหาร|soldier/i)) return 'soldier';
    return 'civil';
  }
  var DRESS = { judge: ['#111827', '#111827'], police: ['#7a5230', '#3f2a17'], lawyer: ['#1f2937', '#111827'], officer: ['#b59a5b', '#5b4a26'], student: ['#ffffff', '#1e3a8a'], doctor: ['#f8fafc', '#94a3b8'], soldier: ['#4d5d3a', '#2f3a24'] };
  var SHIRTS = ['#3b82f6', '#ec4899', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444'];
  var HAIRS = ['#1f2937', '#3b2414', '#111827', '#4a2c17'];
  function person(x, y, s, who, seed, flip, mood) {
    var d = DRESS[who] || [SHIRTS[seed % SHIRTS.length], '#334155'], hair = HAIRS[seed % HAIRS.length], skin = ['#f6d3b3', '#eec39a', '#e7b48c'][seed % 3];
    var long = seed % 2 === 1, sx = flip ? -1 : 1;
    var g = '<g transform="translate(' + x + ',' + y + ') scale(' + (s * sx) + ',' + s + ')">';
    g += '<ellipse cx="0" cy="118" rx="46" ry="8" fill="#000" opacity=".12"/>';
    g += '<path d="M-34,112 L-30,40 Q0,22 30,40 L34,112 Z" fill="' + d[0] + '" stroke="#1f2937" stroke-width="2.5" stroke-linejoin="round"/>';
    if (who === 'judge') g += '<path d="M-10,34 L0,60 L10,34" fill="#fff" stroke="#1f2937" stroke-width="2"/><rect x="-18" y="70" width="36" height="5" fill="#d4af37"/>';
    else if (who === 'police' || who === 'officer' || who === 'soldier') g += '<rect x="-30" y="58" width="60" height="6" fill="' + d[1] + '"/><circle cx="-14" cy="48" r="3.5" fill="#d4af37"/><rect x="10" y="44" width="12" height="9" rx="1.5" fill="' + d[1] + '"/>';
    else if (who === 'lawyer') g += '<path d="M-8,36 L0,72 L8,36" fill="#fff"/><path d="M-3,40 L0,66 L3,40" fill="#b91c1c"/>';
    else if (who === 'student') g += '<path d="M-6,38 L0,50 L6,38" fill="#1e3a8a"/><rect x="-34" y="86" width="68" height="26" fill="#1e3a8a"/>';
    else if (who === 'doctor') g += '<rect x="-4" y="40" width="8" height="70" fill="#cbd5e1"/><path d="M-14,44 q0,22 14,22" fill="none" stroke="#475569" stroke-width="2.5"/>';
    g += '<rect x="-8" y="22" width="16" height="16" fill="' + skin + '"/>';
    g += '<ellipse cx="0" cy="0" rx="27" ry="29" fill="' + skin + '" stroke="#1f2937" stroke-width="2.5"/>';
    g += long ? '<path d="M-29,4 Q-32,-34 0,-33 Q32,-34 29,4 L29,34 Q24,20 20,-6 Q0,-18 -20,-6 Q-24,20 -29,34 Z" fill="' + hair + '"/>' : '<path d="M-28,2 Q-30,-34 0,-33 Q30,-34 28,2 Q22,-14 10,-16 Q0,-8 -14,-14 Q-24,-10 -28,2 Z" fill="' + hair + '"/>';
    if (who === 'police') g += '<path d="M-30,-18 Q0,-44 30,-18 L34,-12 L-34,-12 Z" fill="#3f2a17"/><circle cx="0" cy="-26" r="4" fill="#d4af37"/>';
    if (who === 'soldier') g += '<path d="M-30,-14 Q0,-46 30,-14 Z" fill="#2f3a24"/>';
    g += '<ellipse cx="-10" cy="4" rx="5" ry="7" fill="#1f2937"/><ellipse cx="10" cy="4" rx="5" ry="7" fill="#1f2937"/><circle cx="-8" cy="1" r="2" fill="#fff"/><circle cx="12" cy="1" r="2" fill="#fff"/>';
    g += mood === 'sad' ? '<path d="M-7,18 Q0,13 7,18" fill="none" stroke="#7f1d1d" stroke-width="2.5" stroke-linecap="round"/>' : '<path d="M-7,15 Q0,21 7,15" fill="none" stroke="#7f1d1d" stroke-width="2.5" stroke-linecap="round"/>';
    g += '<ellipse cx="-17" cy="12" rx="5" ry="3" fill="#fb7185" opacity=".35"/><ellipse cx="17" cy="12" rx="5" ry="3" fill="#fb7185" opacity=".35"/>';
    g += '<path d="M28,50 Q48,62 50,82" fill="none" stroke="' + d[0] + '" stroke-width="12" stroke-linecap="round"/><circle cx="50" cy="84" r="6" fill="' + skin + '"/>';
    return g + '</g>';
  }
  function scene(t) {
    var sky = '<rect width="600" height="400" fill="#dbeafe"/>', floor = '<rect y="300" width="600" height="100" fill="#e5e7eb"/>';
    if (/ศาล|พิจารณาคดี|พิพากษา|คำฟ้อง|จำเลย|โจทก์|court|judge|trial/i.test(t)) return '<rect width="600" height="400" fill="#f3e8d2"/><rect y="290" width="600" height="110" fill="#8b5a2b"/><rect x="120" y="110" width="360" height="90" fill="#6b3f1d" stroke="#3b2414" stroke-width="3"/><circle cx="300" cy="70" r="30" fill="#d4af37" stroke="#8a6d1d" stroke-width="3"/><path d="M285,72 L300,52 L315,72 L300,88 Z" fill="#8a6d1d"/><rect x="40" y="40" width="8" height="250" fill="#a16207"/><rect x="552" y="40" width="8" height="250" fill="#a16207"/>';
    if (/สถานีตำรวจ|ตำรวจ|แจ้งความ|จับกุม|สอบสวน|police|arrest|investigat/i.test(t)) return '<rect width="600" height="400" fill="#e0e7ef"/><rect y="290" width="600" height="110" fill="#cbd5e1"/><rect x="60" y="190" width="480" height="100" fill="#7a5230"/><rect x="60" y="186" width="480" height="10" fill="#3f2a17"/><rect x="230" y="40" width="140" height="44" rx="6" fill="#1e3a8a"/><rect x="246" y="56" width="108" height="12" rx="6" fill="#fde68a"/><circle cx="110" cy="80" r="26" fill="#fff" stroke="#334155" stroke-width="3"/><path d="M110,80 L110,62 M110,80 L124,86" stroke="#334155" stroke-width="3"/>';
    if (/บ้าน|ที่อยู่อาศัย|ครอบครัว|บิดา|มารดา|บุตร|สามี|ภริยา|มรดก|house|home|family|living room/i.test(t)) return '<rect width="600" height="400" fill="#fef3c7"/><rect y="300" width="600" height="100" fill="#d6b88a"/><rect x="70" y="90" width="150" height="110" fill="#bfdbfe" stroke="#92400e" stroke-width="6"/><path d="M70,145 L220,145 M145,90 L145,200" stroke="#92400e" stroke-width="4"/><rect x="420" y="120" width="120" height="180" fill="#b45309"/><circle cx="520" cy="210" r="5" fill="#fde68a"/><rect x="250" y="60" width="120" height="70" fill="#fff7ed" stroke="#92400e" stroke-width="4"/>';
    if (/ถนน|รถ|ขับ|จราจร|street|road|car|traffic|motorcycle/i.test(t)) return sky + '<rect y="260" width="600" height="140" fill="#4b5563"/><path d="M0,330 L600,330" stroke="#f8fafc" stroke-width="6" stroke-dasharray="40 30"/><rect x="40" y="150" width="90" height="110" fill="#94a3b8"/><rect x="470" y="120" width="100" height="140" fill="#a5b4fc"/><path d="M200,90 L230,60 L260,90 Z" fill="#dc2626"/><rect x="214" y="90" width="32" height="40" fill="#fbbf24"/>';
    if (/ตลาด|ร้าน|ซื้อ|ขาย|สินค้า|ราคา|market|shop|store|buy|sell/i.test(t)) return sky + floor + '<rect x="60" y="120" width="480" height="20" fill="#dc2626"/><path d="M60,140 l40,30 40,-30 40,30 40,-30 40,30 40,-30 40,30 40,-30 40,30 40,-30 40,30 40,-30" fill="#fff" stroke="#dc2626" stroke-width="3"/><rect x="80" y="230" width="440" height="70" fill="#a16207"/><circle cx="130" cy="222" r="14" fill="#f97316"/><circle cx="165" cy="222" r="14" fill="#22c55e"/><circle cx="440" cy="222" r="14" fill="#facc15"/>';
    if (/โรงเรียน|มหาวิทยาลัย|นักเรียน|นักศึกษา|ครู|school|universit|student|teacher|classroom/i.test(t)) return '<rect width="600" height="400" fill="#ecfccb"/><rect y="300" width="600" height="100" fill="#d9d9c3"/><rect x="150" y="50" width="300" height="140" fill="#14532d" stroke="#a16207" stroke-width="8"/><path d="M180,90 L300,90 M180,120 L360,120 M180,150 L260,150" stroke="#e5e7eb" stroke-width="5" stroke-linecap="round"/>';
    if (/โรงพยาบาล|แพทย์|รักษา|ป่วย|hospital|doctor|clinic/i.test(t)) return '<rect width="600" height="400" fill="#f0fdfa"/><rect y="300" width="600" height="100" fill="#ccfbf1"/><rect x="260" y="50" width="80" height="80" rx="10" fill="#fff" stroke="#0f766e" stroke-width="4"/><path d="M300,66 L300,114 M276,90 L324,90" stroke="#dc2626" stroke-width="12"/>';
    if (/สำนักงาน|บริษัท|สัญญา|ลูกจ้าง|นายจ้าง|เอกสาร|ทะเบียน|อำเภอ|เขต|office|company|contract|document|employ|registr/i.test(t)) return '<rect width="600" height="400" fill="#f1f5f9"/><rect y="300" width="600" height="100" fill="#cbd5e1"/><rect x="70" y="60" width="180" height="120" fill="#bae6fd" stroke="#475569" stroke-width="5"/><path d="M160,60 L160,180 M70,120 L250,120" stroke="#475569" stroke-width="4"/><rect x="120" y="230" width="360" height="22" fill="#64748b"/><rect x="390" y="190" width="70" height="44" fill="#1f2937"/><rect x="250" y="206" width="50" height="26" fill="#fff" stroke="#94a3b8" stroke-width="2"/>';
    return '<rect width="600" height="400" fill="#e0f2fe"/><rect y="300" width="600" height="100" fill="#d1fae5"/><path d="M40,300 L40,190 L90,150 L140,190 L140,300 Z" fill="#fde68a" stroke="#b45309" stroke-width="4"/><path d="M30,195 L90,135 L150,195" fill="none" stroke="#dc2626" stroke-width="10" stroke-linejoin="round"/><circle cx="520" cy="70" r="34" fill="#fde047"/><path d="M470,300 l0,-60 q30,-40 60,0 l0,60" fill="#16a34a"/>';
  }
  function badge(kind) {
    if (kind === 'yes') return '<g transform="translate(560,360)"><circle r="26" fill="#16a34a" stroke="#fff" stroke-width="4"/><path d="M-12,0 L-3,10 L13,-9" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g>';
    if (kind === 'no') return '<g transform="translate(560,360)"><circle r="26" fill="#dc2626" stroke="#fff" stroke-width="4"/><path d="M-10,-10 L10,10 M10,-10 L-10,10" stroke="#fff" stroke-width="6" stroke-linecap="round"/></g>';
    return '';
  }
  window.ex32Svg = function (it, i) {
    it = it || {}; var t = [it.scene, it.label, it.caption].concat((it.bubbles || []).map(function (b) { return (b.who || '') + ' ' + (b.text || ''); })).join(' ');
    var w1 = (it.bubbles && it.bubbles[0] && it.bubbles[0].who) || '', w2 = (it.bubbles && it.bubbles[1] && it.bubbles[1].who) || '';
    var r1 = role(w1 || t, 0), r2 = role(w2 || t.replace(/ผู้พิพากษา|ตุลาการ|ทนาย|อัยการ/g, ''), 1);
    if (r1 === r2 && r1 !== 'civil' && !w2) r2 = 'civil';
    var sad = it.kind === 'no' ? 'sad' : '';
    return '<svg class="ex30-svg" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice" role="img" aria-label="' + esc(it.label || 'ภาพประกอบ') + '">' + scene(t) +
      person(185, 240, 1.15, r1, i * 3 + 1, false, '') + person(420, 240, 1.15, r2, i * 3 + 2, true, sad) + badge(it.kind) + '</svg>';
  };
  ex30Figs = function (id, c) {
    var il = (c && c.illus) || []; if (!il.length) return '';
    var fig = function (it, i) {
      var tag = it.kind === 'yes' ? '<span class="tag-yes">กรณีเข้าข่ายตามมาตรานี้</span> · ' : it.kind === 'no' ? '<span class="tag-no">กรณีที่มีข้อแตกต่างและไม่เข้าข่าย</span> · ' : '';
      return '<figure data-ex30img="' + i + '"><div class="ex30-img">' + ex32Svg(it, i) + ex30Bubbles(it.bubbles) + '</div>' +
        '<figcaption><b>' + tag + esc(it.label || '') + '</b>' + esc(it.caption || '') + '</figcaption></figure>';
    };
    var pair = il.map(function (it, i) { return [it, i]; }).filter(function (x) { return x[0].kind === 'yes' || x[0].kind === 'no'; });
    var rest = il.map(function (it, i) { return [it, i]; }).filter(function (x) { return x[0].kind !== 'yes' && x[0].kind !== 'no'; });
    return '<section class="ex30-ill"><h3>' + ic('image') + '<span>ภาพประกอบ</span></h3><div class="ex30-figs">' + rest.map(function (x) { return fig(x[0], x[1]); }).join('') +
      (pair.length ? '<div class="ex30-pair">' + pair.map(function (x) { return fig(x[0], x[1]); }).join('') + '</div>' : '') + '</div></section>';
  };
  /* ภาพจากระบบ: แคชในหน่วยความจำ (LRU 24 ภาพ) · ไม่สำเร็จ = คงภาพเวกเตอร์ไว้ แล้วลองใหม่อัตโนมัติ */
  var IMG = { m: {}, order: [] };
  function put(k, v) { IMG.m[k] = v; IMG.order.push(k); while (IMG.order.length > 24) { var o = IMG.order.shift(); if (o !== k) delete IMG.m[o]; } }
  ex30LoadImgs = function (box, id, c) {
    var figs = $$('[data-ex30img]', box); if (!figs.length) return;
    var go = function (f, n) {
      if (f.__ld && !n) return; f.__ld = 1;
      var i = Number(f.getAttribute('data-ex30img')), it = c.illus[i] || {}, holder = f.querySelector('.ex30-img'), k = id + '.' + i;
      var show = function (src) { if (!holder.isConnected) return; var img = new Image(); img.alt = it.label || 'ภาพประกอบ'; img.decoding = 'async'; img.onload = function () { if (!holder.isConnected) return; holder.innerHTML = ''; holder.appendChild(img); holder.insertAdjacentHTML('beforeend', ex30Bubbles(it.bubbles)); }; img.src = src; };
      if (IMG.m[k]) return show(IMG.m[k]);
      api('ex30img', { secId: id, i: i }, { timeout: 180000, noRetry: true }).then(function (r) { var src = 'data:' + (r.mime || 'image/png') + ';base64,' + r.b64; put(k, src); show(src); })
        .catch(function () { if ((n || 0) < 2 && holder.isConnected) setTimeout(function () { if (holder.isConnected) go(f, (n || 0) + 1); }, 30000 * ((n || 0) + 1)); });
    };
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (ents) { ents.forEach(function (en) { if (en.isIntersecting) { io.unobserve(en.target); go(en.target); } }); }, { rootMargin: '300px' });
      figs.forEach(function (f) { io.observe(f); });
    } else figs.forEach(function (f) { go(f); });
  };

  /* ---------- 5) ประกาศท้ายคำอธิบาย ---------- */
  window.V32_NOTICE = '<div class="v32-notice" role="note">' +
    '<p><b>ลิขสิทธิ์และคำอธิบายกฎหมาย:</b> คำอธิบายและภาพประกอบบนเว็บไซต์นี้จัดทำ เรียบเรียง และเผยแพร่โดยผู้ดูแลเว็บไซต์ สงวนลิขสิทธิ์ตามพระราชบัญญัติลิขสิทธิ์</p>' +
    '<p><b>ข้อห้ามสำคัญ:</b> ห้ามผู้ใดคัดลอก ทำซ้ำ ดัดแปลง แก้ไข ตัดทอน หรือเพิ่มเติมเนื้อหาส่วนใดส่วนหนึ่งของคำอธิบายและภาพประกอบบนเว็บไซต์นี้โดยเด็ดขาด</p>' +
    '<p><b>หมายเหตุ:</b> ข้อมูลและคำอธิบายอาจมีข้อผิดพลาดคลาดเคลื่อนได้ ผู้ใช้งานโปรดตรวจสอบความถูกต้องกับตัวบทกฎหมายฉบับทางการในราชกิจจานุเบกษาอีกครั้ง</p></div>';
  function notices() {
    $$('article.ex19,article.ex30').forEach(function (a) { if (!a.querySelector('.v32-notice')) a.insertAdjacentHTML('beforeend', V32_NOTICE); });
    $$('.pub-foot .wrap').forEach(function (w) { if (!w.querySelector('.v32-notice')) w.insertAdjacentHTML('beforeend', V32_NOTICE); });
  }
  var pend = 0;
  new MutationObserver(function () { if (pend) return; pend = 1; requestAnimationFrame(function () { pend = 0; try { v18Inject(); notices(); } catch (e) {} }); }).observe(document.documentElement, { childList: true, subtree: true });
})();

/* ==========================================================================
   v32b — ป้ายพลิกตามหลักฟิสิกส์ (พลิกรอบแกนตั้ง rotateY)
   ด้านหน้า: ซ้าย = จับเวลา/บันทึก · ขวา = พลิก
   ด้านหลัง: ซ้าย = พลิก · ขวา = (คัดลอก/ดาวน์โหลดเดิม) บันทึก/จับเวลา
   ด้านที่ซ่อนอยู่กดไม่ได้ · พื้นที่สัมผัส 44×44 · touch-action: manipulation
   ========================================================================== */
(function () {
  var css = document.createElement('style'); css.id = 'v32bcss';
  css.textContent = [
    '.focus .flip-in{transform-style:preserve-3d;-webkit-transform-style:preserve-3d}',
    '.focus .flip .face{-webkit-backface-visibility:hidden;backface-visibility:hidden}',
    '.focus .flip:not(.flipped) .face.back,.focus .flip.flipped .face.front{pointer-events:none}',
    '.focus .flip:not(.flipped) .face.front,.focus .flip.flipped .face.back{pointer-events:auto}',
    '.focus .face .bar{display:flex !important;flex-wrap:nowrap !important;justify-content:space-between;align-items:center;gap:6px}',
    '.focus .face .bar .cbtn{min-width:44px;min-height:44px;height:44px;touch-action:manipulation}',
    '.focus .face.front .bar .cbtn.flipb{order:9;margin-left:auto;margin-right:0}',
    '.focus .face.back .bar .cbtn.flipb{order:9;margin-left:auto;margin-right:0}',
    'html{scrollbar-gutter:stable}',
    '.focus .face.back .bar .cbtn:not(.flipb){width:44px;padding:0;justify-content:center}',
    '.focus .face.back .bar [data-act="fav"] span{display:none}',
    '@media (max-width:359px){.focus .face .bar{gap:3px}.focus .face.back .bar .cbtn.flipb span{display:none}.focus .face.back .bar .cbtn.flipb{width:44px;padding:0;justify-content:center}.focus .face .bar .cbtn{height:44px;min-height:44px}}'
  ].join('\n');
  document.head.appendChild(css);
  /* ด้านหลัง: เพิ่มปุ่ม “บันทึก” ข้างปุ่ม “จับเวลา” (ใช้ตัวจัดการเดิม data-act="fav") */
  function backFav() {
    $$('.focus .face.back .bar').forEach(function (bar) {
      if (bar.querySelector('[data-act="fav"]')) return;
      var f = bar.closest('.flip'), id = f && f.getAttribute('data-id'), on_ = !!(S.ud && S.ud.favorites && S.ud.favorites[id]);
      var t = bar.querySelector('[data-f="timer"]'), html = '<button class="cbtn fav ' + (on_ ? 'on' : '') + '" data-act="fav" data-label="บันทึก" aria-label="บันทึกรายการโปรด">' + ic(on_ ? 'bookmarkOn' : 'bookmark') + '<span>บันทึก</span></button>';
      if (t) t.insertAdjacentHTML('beforebegin', html); else bar.insertAdjacentHTML('beforeend', html);
    });
  }
  new MutationObserver(function () { try { backFav(); } catch (e) {} }).observe(document.documentElement, { childList: true, subtree: true });

  /* เขียนกฎหมาย: ป๊อปอัปข้อกำหนดทุกครั้งที่เข้า · กด “ยกเลิก” กลับหน้าก่อนหน้า */
  var baseNav = nav;
  nav = function (view) {
    try { if (view === 'lawwrite' && S.ui.view !== 'lawwrite') { S.ui.lwFrom = S.ui.view; LW29.okView = false; } else if (view !== 'lawwrite') LW29.okView = false; } catch (e) {}
    return baseNav.apply(this, arguments);
  };
})();
</script>
