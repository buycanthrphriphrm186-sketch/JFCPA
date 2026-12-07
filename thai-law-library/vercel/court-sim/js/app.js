/* ศาลจำลอง – THAI COURT SIMULATOR · ตัวควบคุมหลัก
 * ลำดับ: ตัวโหลด → ข้อความปฏิเสธความรับผิดชอบ → แผนที่ 77 จังหวัด → เลือกศาล → เลือกบทบาท → อาคารศาล → การพิจารณาคดี
 * โหลดแบบแยกส่วน: แผนที่โหลดก่อน ส่วนอาคาร/ตัวละคร/ลำดับคดี โหลดเมื่อผู้เล่นเลือกเข้าศาลเท่านั้น
 */
import * as THREE from 'three';
import { assetBase, getJSON, net, lawAudioManifest, lawAudioUrl } from './net.js';

const $ = id => document.getElementById(id), show = (el, on = true) => (typeof el === 'string' ? $(el) : el).classList.toggle('hide', !on);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const touch = matchMedia('(pointer:coarse)').matches;
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
function toast(msg, cls = '') { const d = document.createElement('div'); d.className = cls; d.textContent = msg; $('toast').appendChild(d); setTimeout(() => d.remove(), 4200); }
function loading(p, t) { $('ldBar').style.width = Math.round(p * 100) + '%'; if (t) $('ldTxt').textContent = t; }

/* ---------- ตั้งค่า ---------- */
const QUAL = {
  low: { pr: 0.75, shadow: 0, tex: 512, desc: 'ความละเอียดภาพ 75% ไม่มีเงา เท็กซ์เจอร์ตัวละคร 512 px — สำหรับมือถือรุ่นเก่า' },
  medium: { pr: 1, shadow: 0, tex: 1024, desc: 'ความละเอียดภาพ 100% ไม่มีเงา — สมดุลสำหรับมือถือ/แท็บเล็ต' },
  high: { pr: 1.5, shadow: 2048, tex: 1024, desc: 'ความละเอียดสูงสุด 1.5 เท่า เงาแบบนุ่ม 2048 px' },
  ultra: { pr: 2, shadow: 4096, tex: 1024, desc: 'ความละเอียดสูงสุด 2 เท่า เงาละเอียด 4096 px — สำหรับคอมพิวเตอร์ที่มีการ์ดจอ' }
};
const cfg = Object.assign({ q: touch ? 'medium' : 'high', npcVoice: true, vol: 0.9, sens: 1 }, store.get('cs_cfg', {}));
const saveCfg = () => store.set('cs_cfg', cfg);

/* ---------- ตัวเรนเดอร์ (ใช้ร่วมทุกฉาก) ---------- */
const canvas = $('cv');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: cfg.q !== 'low', powerPreference: 'high-performance' }); }
catch (e) { $('ldTxt').textContent = 'อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับ WebGL จึงเล่นเกม 3 มิติไม่ได้'; throw e; }
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
function applyQuality() {
  const q = QUAL[cfg.q]; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.pr)); renderer.setSize(innerWidth, innerHeight, false);
  renderer.shadowMap.enabled = !!q.shadow; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (G.sun) { G.sun.castShadow = !!q.shadow; if (q.shadow) { G.sun.shadow.mapSize.set(q.shadow, q.shadow); if (G.sun.shadow.map) { G.sun.shadow.map.dispose(); G.sun.shadow.map = null; } } G.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); }
}
const G = { mode: 'boot', scene: null, cam: new THREE.PerspectiveCamera(60, 1, 0.05, 500), npcs: {}, t: 0 };
function resize() { renderer.setSize(innerWidth, innerHeight, false); G.cam.aspect = innerWidth / innerHeight; G.cam.updateProjectionMatrix(); if (G.map) G.map.resize(innerWidth, innerHeight); }
addEventListener('resize', resize);

/* ---------- ข้อมูล ---------- */
const BASE = assetBase();
let MAP, COURTS, CASE, ME = { member: false };
const SAVE_KEY = 'cs_save_v1';
let S = null; // สถานะเกมปัจจุบัน

async function boot() {
  applyQuality(); resize();
  loading(0.1, 'กำลังตรวจสอบบัญชีผู้ใช้…');
  ME = await net.redeem().catch(() => ({ member: false }));
  await serverLoad();
  loading(0.3, 'กำลังโหลดแผนที่ประเทศไทย 77 จังหวัด…');
  try { [MAP, COURTS] = await Promise.all([getJSON(BASE + 'map.json'), getJSON(BASE + 'courts.json')]); }
  catch (e) { loading(0.3, 'โหลดข้อมูลแผนที่ไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วโหลดหน้าใหม่'); return; }
  loading(0.6, 'กำลังสร้างแผนที่ 3 มิติ…');
  const { ThaiMap } = await import('./map.js');
  G.map = new ThaiMap(renderer, onProvince).build(MAP, COURTS); G.map.resize(innerWidth, innerHeight);
  $('mapSrc').textContent = 'ขอบเขตจังหวัด: ' + MAP.meta.src + ' · ' + MAP.meta.license;
  loading(1, 'พร้อมแล้ว');
  lawAudioManifest();
  setTimeout(() => { show('loader', false); if (store.get('cs_disc', 0)) afterDisclaimer(); else show('disc'); }, 250);
  requestAnimationFrame(loop);
}
$('discOk').onchange = e => { $('discGo').disabled = !e.target.checked; };
$('discGo').onclick = () => { store.set('cs_disc', 1); show('disc', false); afterDisclaimer(); };

function afterDisclaimer() {
  show('logoBtn'); updateTopInfo();
  const sv = store.get(SAVE_KEY, null);
  if (sv && sv.v === 1) {
    openSheet('พบเกมที่บันทึกไว้', `<p>บทบาท: <b>${esc(roleTh(sv.role))}</b> · ขั้นตอน: <b>${esc(sv.stepTitle || '-')}</b><br><span class="muted small">บันทึกเมื่อ ${esc(new Date(sv.at).toLocaleString('th-TH'))}</span></p>
      <div class="row"><button class="btn gold" id="svResume">เล่นต่อจากที่บันทึกไว้</button><button class="btn ghost" id="svNew">เริ่มเกมใหม่</button></div>`);
    $('svResume').onclick = () => { closeSheet(); enterCourt(sv.role, sv); };
    $('svNew').onclick = () => { closeSheet(); goMap(); };
  } else goMap();
}
function roleTh(r) { return { judge: 'ผู้พิพากษา', prosecutor: 'พนักงานอัยการ (โจทก์)', lawyer: 'ทนายจำเลย' }[r] || r; }
function updateTopInfo() {
  const t = $('topInfo'); show(t);
  t.innerHTML = ME.member ? `เข้าสู่ระบบแล้ว${ME.name ? ': <b>' + esc(ME.name) + '</b>' : ''} · บันทึกเกมในบัญชีได้` : 'โหมดผู้เยี่ยมชม · บันทึกเกมในเครื่องนี้ · <a href="/" style="color:#ffd76a">เข้าสู่ระบบที่เว็บไซต์หลัก</a> เพื่อใช้ AI และบันทึกในบัญชี';
}

/* ---------- แผนที่ ---------- */
function goMap() {
  G.mode = 'map'; show('mapHud'); show('hud', false); show('hearing', false); show('qa', false); G.map.activate(true);
}
let pickedCourt = null;
function onProvince(p, info) {
  const pop = $('provPop'); show(pop);
  const courts = (info && info.courts) || [];
  pop.innerHTML = `<div class="h-top"><b style="font-size:19px">จังหวัด${esc(p.th)}</b><button class="icon" id="ppX">✕</button></div>
    <p class="muted small">${esc(p.en)} · ${esc(info && info.appeal || '')}</p>
    ${courts.length ? courts.map((c, i) => `<div class="court"><b>${esc(c.name)}</b>
      <span class="tag">${esc(c.type || '')}</span>${c.verify ? '<span class="tag v">รอตรวจสอบข้อมูล</span>' : ''}${c.playable ? '<span class="tag p">เปิดให้เล่นในเฟสนี้</span>' : ''}
      ${c.note ? `<div class="small muted">${esc(c.note)}</div>` : ''}
      ${c.src ? `<div class="small">แหล่งอ้างอิง: ${c.src.u ? `<a href="${esc(c.src.u)}" target="_blank" rel="noopener">${esc(c.src.t)}</a>` : esc(c.src.t)}</div>` : ''}
      ${c.src2 ? `<div class="small">อ้างอิงเพิ่มเติม: ${esc(c.src2.t)}</div>` : ''}
      ${c.playable ? `<button class="btn gold" style="margin-top:8px;width:100%" data-go="${i}">เข้าสู่${esc(c.name)}</button>` : ''}</div>`).join('') : '<p class="muted">ยังไม่มีข้อมูลศาลของจังหวัดนี้ในระบบ</p>'}
    ${courts.length && !courts.some(c => c.playable) ? '<p class="small muted">ศาลในจังหวัดนี้ยังไม่เปิดให้เล่นในเฟส 1 (เปิดเฉพาะศาลจังหวัดนครราชสีมา)</p>' : ''}
    <p class="small muted">${esc(COURTS.meta.note)}</p>`;
  $('ppX').onclick = () => show(pop, false);
  pop.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { pickedCourt = Object.assign({ province: p.th }, courts[+b.dataset.go]); chooseRole(); });
}
async function chooseRole() {
  if (!CASE) { try { CASE = await getJSON(BASE + 'cases/deka-3121-2552.json'); } catch (e) { toast('โหลดข้อมูลคดีไม่สำเร็จ', 'bad'); return; } }
  $('roleCase').innerHTML = `คดีจำลอง: <b>${esc(CASE.caseNo)}</b> — ${esc(CASE.title)}<br><span class="small">${esc(CASE.realCourtNote)}</span>`;
  show('roleSel');
}
$('roleBack').onclick = () => show('roleSel', false);
document.querySelectorAll('.role').forEach(b => b.onclick = () => { show('roleSel', false); enterCourt(b.dataset.r, null); });

/* ---------- อาคารศาล ---------- */
const CAST = { judge: 'judge_m1', judge2: 'judge_m2', judgeNpc: 'judge_f1', prosecutor: 'prosecutor_m', lawyerNpc: 'lawyer_f', lawyer: 'lawyer_m', accused: 'defendant_m', pw1: 'witness_m', clerk: 'clerk_f', security: 'security_m', pub: ['public_f1', 'public_m1', 'public_f2', 'public_m2'] };
const VOICE = { judge: 'Charon', pros: 'Orus', def: 'Kore', pw1: 'Algenib', dw1: 'Puck', clerk: 'Aoede' };
let mods = null;
async function enterCourt(role, saved) {
  G.map.activate(false); show('mapHud', false); show('provPop', false); show('loader'); loading(0, 'กำลังโหลดอาคารศาล…');
  try {
    if (!pickedCourt) { const p = COURTS.provinces.find(x => x.courts.some(c => c.playable)); pickedCourt = Object.assign({ province: p.th }, p.courts.find(c => c.playable)); }
    if (!CASE) CASE = await getJSON(BASE + 'cases/deka-3121-2552.json');
    if (!mods) { const [w, c, p, h] = await Promise.all([import('./world.js'), import('./chars.js'), import('./player.js'), import('./hearing.js')]); mods = { ...w, ...c, ...p, ...h }; }
    mods.setAssetBase(BASE, QUAL[cfg.q].tex);
    loading(0.1, 'กำลังสร้างอาคาร ลานจอดรถ โถง และห้องพิจารณาคดี…');
    buildScene();
    loading(0.25, 'กำลังโหลดตัวละคร…');
    await loadCast(role, (n, k) => loading(0.25 + 0.7 * n / k, `กำลังโหลดตัวละคร ${n}/${k}`));
  } catch (e) { console.error(e); loading(0, 'โหลดอาคารศาลไม่สำเร็จ: ' + (e.message || e) + ' — กรุณาโหลดหน้าใหม่'); return; }
  S = saved ? Object.assign({}, saved) : { v: 1, role, step: -1, qa: { pw1: [], dw1: [] }, draft: {}, at: Date.now() };
  S.role = role; G.steps = mods.buildSteps(CASE, role);
  setupPlayer(role);
  if (S.step >= 0) { const seat = G.world.seats.find(s => s.id === mySeatId()); G.player.sitAt(seat); startHearing(S.step); }
  else spawn(role);
  loading(1, 'พร้อม'); show('loader', false); show('hud'); G.mode = 'court';
  $('ctlHelp').textContent = touch ? 'จอยสติ๊กซ้าย = เดิน · ลากบนจอ = หมุนกล้อง · ปุ่มขวา = โต้ตอบ' : 'W A S D = เดิน · Shift = วิ่ง · ลากเมาส์ = หมุนกล้อง · ล้อเมาส์ = ซูม · E = โต้ตอบ · Esc = เมนู';
  show('joy', touch);
}
function buildScene() {
  if (G.scene) return;
  const sc = G.scene = new THREE.Scene(); sc.background = new THREE.Color(0x9cc4e8); sc.fog = new THREE.Fog(0x9cc4e8, 80, 230);
  const pm = new THREE.PMREMGenerator(renderer);
  import('three/addons/RoomEnvironment.js').then(({ RoomEnvironment }) => { sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = 0.5; });
  sc.add(new THREE.HemisphereLight(0xeaf4ff, 0x6b5a45, 1.1));
  const sun = G.sun = new THREE.DirectionalLight(0xfff3dc, 2.2); sun.position.set(30, 50, 25); sun.target.position.set(0, 0, -10);
  const sh = sun.shadow.camera; sh.left = -50; sh.right = 50; sh.top = 50; sh.bottom = -50; sh.near = 1; sh.far = 140; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  sc.add(sun, sun.target);
  const inner = new THREE.PointLight(0xfff2dc, 40, 30, 1.6); inner.position.set(0, 5.2, -25); sc.add(inner);
  const lob = new THREE.PointLight(0xfff2dc, 30, 26, 1.6); lob.position.set(0, 5.2, -7); sc.add(lob);
  G.world = new mods.World(sc, cfg.q).build({ courtName: pickedCourt.name, courtNameEn: 'Nakhon Ratchasima Provincial Court', boardText: `นัดพิจารณาคดีประจำวัน\nห้องพิจารณาคดีที่ ๑\nคดีอาญา (คดีจำลองเพื่อการศึกษา)\nจาก${CASE.caseNo}\nสืบพยานโจทก์และพยานจำเลย` });
  applyQuality();
}
async function loadCast(role, prog) {
  const list = [['me', role === 'judge' ? CAST.judge : role === 'prosecutor' ? CAST.prosecutor : CAST.lawyer]];
  if (role !== 'judge') list.push(['judge', CAST.judgeNpc]);
  list.push(['judge2', CAST.judge2]);
  if (role !== 'prosecutor') list.push(['pros', CAST.prosecutor]);
  if (role !== 'lawyer') list.push(['def', CAST.lawyerNpc]);
  list.push(['dw1', CAST.accused], ['pw1', CAST.pw1], ['clerk', CAST.clerk], ['security', CAST.security]);
  const pubN = cfg.q === 'low' ? 1 : cfg.q === 'medium' ? 2 : 4; CAST.pub.slice(0, pubN).forEach((n, i) => list.push(['pub' + i, n]));
  let n = 0; const sh = !!QUAL[cfg.q].shadow;
  await Promise.all(list.map(([k, name]) => mods.loadCharacter(name, { shadows: sh }).then(ch => { G.npcs[k] = ch; G.scene.add(ch.root); prog(++n, list.length); })));
  G.me = G.npcs.me; delete G.npcs.me;
  // ตำแหน่งเริ่มต้นของตัวละครอื่น
  const W = G.world, seat = id => W.seats.find(s => s.id === id), sitNpc = (k, id) => { const c = G.npcs[k], s = seat(id); if (!c || !s) return; c.root.position.set(s.x, s.y, s.z); c.root.rotation.y = s.rot; c.sit(0.46); c.seat = s; };
  sitNpc('judge', 'judge1'); sitNpc('judge2', 'judge2'); sitNpc('pros', 'pros'); sitNpc('def', 'def'); sitNpc('dw1', 'accused'); sitNpc('clerk', 'clerk'); sitNpc('pw1', 'g0_3');
  ['pub0', 'pub1', 'pub2', 'pub3'].forEach((k, i) => sitNpc(k, ['g1_1', 'g2_2', 'g1_6', 'g3_0'][i] || 'g3_3'));
  const sec = G.npcs.security; if (sec) { sec.root.position.set(1.6, W.floorY(1.6, -2.0), -2.0); sec.root.rotation.y = 0.4; }
}
function mySeatId() { return S.role === 'judge' ? 'judge1' : S.role === 'prosecutor' ? 'pros' : 'def'; }
function setupPlayer(role) {
  if (G.player) G.player.dispose();
  G.player = new mods.Player(G.cam, canvas, G.world, G.me); G.player.sens = cfg.sens; G.player.onAct = doAct;
  if (touch) G.player.bindJoystick($('joy'));
}
function spawn(role) {
  if (role === 'judge') { G.player.place(-40.25, 17.6, Math.atan2(-35, 14.5)); setObjective('ท่านจอดรถที่ช่องจอดรถผู้พิพากษาแล้ว · เดินเข้าอาคารศาล ไปที่ห้องพิจารณาคดีที่ ๑ แล้วนั่งที่บัลลังก์'); }
  else { G.player.place(0, 20, 0); setObjective(`เดินเข้าอาคารศาล ผ่านจุดตรวจความปลอดภัย ไปที่ห้องพิจารณาคดีที่ ๑ แล้วนั่งที่${role === 'prosecutor' ? 'โต๊ะพนักงานอัยการ' : 'โต๊ะทนายจำเลย'}`); }
}
function setObjective(t) { $('objective').textContent = t; }

/* ---------- การโต้ตอบในฉาก ---------- */
let near = null;
function findNear() {
  const p = G.player.pos; let best = null, bd = 9;
  if (G.player.seat) return S.step >= 0 && S.step < G.steps.length - 1 ? null : { kind: 'stand', label: 'ลุกจากที่นั่ง' };
  for (const d of G.world.doors) { if (d.auto) continue; const dd = Math.hypot(p.x - d.x, p.z - d.z); if (dd < 2.2 && dd < bd) { bd = dd; best = { kind: 'door', d, label: (d.target ? 'ปิด' : 'เปิด') + d.label }; } }
  for (const s of G.world.seats) {
    const dd = Math.hypot(p.x - s.x, p.z - s.z); if (dd > 1.3 || dd >= bd) continue;
    const mine = s.id === mySeatId(), free = !Object.values(G.npcs).some(c => c.seat === s);
    if (!free) continue;
    if (mine || s.role === 'public' || s.role === 'any') { bd = dd; best = { kind: 'seat', s, label: 'นั่ง: ' + s.label + (mine ? ' (ที่นั่งของท่าน — เริ่มการพิจารณา)' : '') }; }
    else if (s.role !== 'public') { bd = dd; best = { kind: 'info', label: s.label + ' — ไม่ใช่ที่นั่งของบทบาทท่าน' }; }
  }
  for (const it of G.world.interact) { const dd = Math.hypot(p.x - it.x, p.z - it.z); if (dd < it.r && dd < bd) { bd = dd; best = { kind: 'board', label: it.label }; } }
  return best;
}
function doAct() {
  if (G.mode !== 'court' || !near || isModal()) return;
  if (near.kind === 'door') { near.d.target = near.d.target ? 0 : 1; }
  else if (near.kind === 'seat') {
    G.player.sitAt(near.s);
    if (near.s.id === mySeatId() && S.step < 0) startHearing(0);
  } else if (near.kind === 'stand') { if (S.step >= 0 && S.step < G.steps.length - 1) { toast('ระหว่างการพิจารณา ท่านต้องอยู่ที่ที่นั่งของบทบาท (ใช้เมนู “เริ่มใหม่” หากต้องการเริ่มต้นใหม่)'); return; } G.player.standUp(); }
  else if (near.kind === 'board') openSheet('บอร์ดนัดพิจารณาคดีประจำวัน', `<pre>${esc(CASE.caseNo)}\n${esc(CASE.title)}\n\nห้องพิจารณาคดีที่ ๑ · สืบพยานโจทก์และพยานจำเลย</pre><p class="small muted">${esc(CASE.realCourtNote)}</p>`);
}
$('actBtn').onclick = doAct;
const isModal = () => ['pause', 'settings', 'draft', 'sheet', 'disc', 'roleSel'].some(id => !$(id).classList.contains('hide'));

/* ---------- การพิจารณาคดี ---------- */
function startHearing(i) {
  S.step = i; show('hearing'); renderStep(); setObjective('การพิจารณาคดี: ' + G.steps[i].title); autosave();
}
function renderStep() {
  const st = G.steps[S.step], last = S.step === G.steps.length - 1;
  $('hStepNo').textContent = `ขั้นที่ ${S.step + 1}/${G.steps.length}`; $('hTitle').textContent = st.title;
  const B = [];
  for (const b of st.body) {
    if (b.t === 'say') B.push(`<div class="say"><b>${esc(b.who)}</b><span class="lab ${b.lab}">${b.lab === 'real' ? 'จากคำพิพากษาจริง' : b.lab === 'ai' ? 'AI จำลอง' : 'ฉากจำลอง'}</span><div>${esc(b.text).replace(/\n/g, '<br>')}</div></div>`);
    else if (b.t === 'note') B.push(`<p class="small muted">${esc(b.text)}</p>`);
    else if (b.t === 'law') { const s = CASE.sections.find(x => x.law === b.law && x.no === b.no); if (!s) continue; const a = lawAudioUrl(b.law, b.no);
      B.push(`<div class="law fold"><div class="lh"><span>${mods.LAW_SHORT[b.law]} มาตรา ${esc(b.no)}${b.note ? ' · <small>' + esc(b.note) + '</small>' : ''}</span>${a ? `<button data-aud="${b.law}|${b.no}">▶ ฟังตัวบท</button>` : ''}<button data-fold>ขยาย</button></div><div class="lt">${esc(s.text)}</div></div>`); }
    else if (b.t === 'facts') { const w = CASE.witnesses.find(x => x.id === b.wid); B.push(`<div class="say"><b>${esc(w.label)}</b><span class="lab real">ตามที่คำพิพากษาสรุปไว้</span><div class="small">${esc(w.grounded)}</div></div>`); }
    else if (b.t === 'exhibit') { const x = CASE.exhibits.find(e => e.id === b.id); B.push(`<div class="say"><b>เอกสารหมาย ${esc(x.id)} — ${esc(x.title)}</b><span class="lab real">ตามที่คำพิพากษาสรุปไว้</span><div class="small">${esc(x.text)}</div></div>`); }
  }
  B.push(`<p class="small muted">ที่มา: ${esc(CASE.caseNo)} · ${esc(CASE.source.dataset)} (${esc(CASE.source.license)}) · ${esc(CASE.anonymised)}</p>`);
  $('hBody').innerHTML = B.join(''); $('hBody').scrollTop = 0;
  const A = [];
  if (S.step > 0) A.push(['ย้อนกลับ', () => go(S.step - 1), 'ghost']);
  if (st.witness) A.push([`ถามพยาน (${mods.askMode(st.witness, S.role).label})`, () => openQA(st.witness), 'gold']);
  if (st.draft) A.push([st.draft === 'judgment' ? 'ร่างคำพิพากษา' : 'ร่างคำแถลงปิดคดี', () => openDraft(st.draft), 'gold']);
  if (st.id === 'judgment' && S.role !== 'judge') A.push(['ฟังศาลอ่านคำพิพากษา', () => speak('judge', CASE.realOutcome.trial), '']);
  if (st.id === 'charge') A.push(['ฟังศาลอ่านฟ้อง', () => speak('judge', CASE.indictment), '']);
  if (!last) A.push(['ขั้นตอนถัดไป', () => go(S.step + 1), st.draft || st.witness ? '' : 'gold']);
  else A.push(['เปรียบเทียบกับผลคดีจริง', showResult, 'gold']);
  const box = $('hAct'); box.innerHTML = ''; A.forEach(([t, f, c]) => { const b = document.createElement('button'); b.className = 'btn ' + c; b.textContent = t; b.onclick = f; box.appendChild(b); });
  $('hBody').querySelectorAll('[data-fold]').forEach(b => b.onclick = () => { const l = b.closest('.law'); l.classList.toggle('fold'); b.textContent = l.classList.contains('fold') ? 'ขยาย' : 'ย่อ'; });
  $('hBody').querySelectorAll('[data-aud]').forEach(b => b.onclick = () => playLaw(b));
  stage(st);
}
function go(i) {
  if (G.steps[S.step].witness) returnWitness(G.steps[S.step].witness);
  S.step = Math.max(0, Math.min(G.steps.length - 1, i)); show('qa', false); renderStep(); setObjective('การพิจารณาคดี: ' + G.steps[S.step].title); autosave();
}
$('hMin').onclick = () => { $('hearing').classList.toggle('min'); $('hMin').textContent = $('hearing').classList.contains('min') ? '▴' : '▾'; };

/* การจัดฉากตามขั้นตอน: พยานเดินไปคอกพยาน · ทุกคนหันมองผู้พูด */
function stage(st) {
  if (st.witness) sendToBox(st.witness);
  const spk = st.speaker === 'self' ? null : (st.speaker === 'judge' && S.role === 'judge' ? null : G.npcs[st.speaker]);
  G.focus = spk ? spk.root : G.me.root;
}
const BOX = { x: 0, z: -26.9 };
function walkTo(ch, pts, done) { ch.path = pts.slice(); ch.pathDone = done; ch.seat = null; ch.stand(); }
function sendToBox(wid) {
  const ch = G.npcs[wid], s = G.world.seats.find(x => x.id === 'witness'); if (!ch || ch.seat === s) return;
  const from = ch.root.position, pts = [];
  if (from.z > -22.6) pts.push({ x: 0, z: -21.6 }); else pts.push({ x: from.x * 0.3, z: -25.6 });
  pts.push({ x: 0, z: -25.9 }, { x: 0, z: -26.9 });
  ch.home = ch.home || ch.seatHome || null; walkTo(ch, pts, () => { ch.root.position.set(s.x, s.y, s.z); ch.root.rotation.y = s.rot; ch.sit(0.46); ch.seat = s; });
}
function returnWitness(wid) {
  const ch = G.npcs[wid]; if (!ch) return; const home = G.world.seats.find(x => x.id === (wid === 'pw1' ? 'g0_3' : 'accused'));
  if (ch.seat === home) return;
  walkTo(ch, [{ x: 0, z: -25.6 }, { x: 0, z: -21.6 }, { x: home.x, z: home.z + (wid === 'pw1' ? 0.6 : -0.6) }, { x: home.x, z: home.z }], () => { ch.root.position.set(home.x, home.y, home.z); ch.root.rotation.y = home.rot; ch.sit(0.46); ch.seat = home; });
}
function stepNpc(ch, dt) {
  if (!ch.path || !ch.path.length) return;
  const p = ch.root.position, t = ch.path[0], dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz), sp = 1.2;
  if (d < 0.05) { ch.path.shift(); if (!ch.path.length) { ch.state = 'stand'; ch.speed = 0; const f = ch.pathDone; ch.pathDone = null; f && f(); } return; }
  const m = Math.min(d, sp * dt); p.x += dx / d * m; p.z += dz / d * m; p.y = G.world.floorY(p.x, p.z);
  ch.root.rotation.y = Math.atan2(dx, dz); ch.state = 'walk'; ch.speed = sp;
}

/* ---------- เสียงตัวบท (ไฟล์อัดล่วงหน้า เสียงหลักของเว็บไซต์) ---------- */
let lawAudio = null;
function playLaw(btn) {
  const [law, no] = btn.dataset.aud.split('|'), a = lawAudioUrl(law, no); if (!a) return;
  if (lawAudio && lawAudio.btn === btn && !lawAudio.paused) { lawAudio.pause(); btn.textContent = '▶ ฟังตัวบท'; return; }
  if (lawAudio) { lawAudio.pause(); if (lawAudio.btn) lawAudio.btn.textContent = '▶ ฟังตัวบท'; }
  stopSpeech();
  const au = lawAudio = new Audio(a.url); au.btn = btn; au.volume = cfg.vol; btn.textContent = '⏸ หยุด';
  au.onerror = () => { if (au.src !== a.alt) { au.src = a.alt; au.play().catch(() => {}); } else { btn.textContent = '▶ ฟังตัวบท'; toast('เล่นไฟล์เสียงตัวบทไม่ได้', 'bad'); } };
  au.onended = () => { btn.textContent = '▶ ฟังตัวบท'; };
  au.play().catch(() => { btn.textContent = '▶ ฟังตัวบท'; });
}

/* ---------- เสียงพูดของตัวละคร ---------- */
let speech = null, actx = null;
function stopSpeech() { if (speech) { try { speech.stop(); } catch (e) {} speech = null; } try { speechSynthesis.cancel(); } catch (e) {} for (const c of Object.values(G.npcs)) c.talkTarget = 0; }
async function speak(who, text) {
  stopSpeech(); if (!cfg.npcVoice) return;
  const ch = who === 'judge' && S.role === 'judge' ? null : G.npcs[who];
  text = String(text).slice(0, 1500);
  if (net.member) {
    try {
      const r = await net.call('tts', { text, voice: VOICE[who] || 'Charon' }, 60000);
      actx = actx || new (window.AudioContext || window.webkitAudioContext)(); await actx.resume();
      const buf = await actx.decodeAudioData(Uint8Array.from(atob(r.wav), c => c.charCodeAt(0)).buffer);
      const src = actx.createBufferSource(), an = actx.createAnalyser(), gn = actx.createGain(); gn.gain.value = cfg.vol; an.fftSize = 512;
      src.buffer = buf; src.connect(an); an.connect(gn); gn.connect(actx.destination); src.start();
      const data = new Uint8Array(an.fftSize), tick = () => { if (speech !== h) return; an.getByteTimeDomainData(data); let s = 0; for (const v of data) s += Math.abs(v - 128); if (ch) ch.talkTarget = Math.min(1, s / data.length / 14); requestAnimationFrame(tick); };
      const h = speech = { stop: () => { src.stop(); if (ch) ch.talkTarget = 0; } }; src.onended = () => { if (speech === h) { speech = null; if (ch) ch.talkTarget = 0; } }; tick();
      return;
    } catch (e) { toast('เสียงตัวละครจากระบบหลังบ้านใช้ไม่ได้ (' + (e.msg || e.code || 'error') + ') — ใช้เสียงของเบราว์เซอร์แทน'); }
  }
  // เสียงสังเคราะห์ของเบราว์เซอร์ (ถ้ามีเสียงภาษาไทย)
  const vs = (speechSynthesis && speechSynthesis.getVoices()) || [], th = vs.find(v => /^th/i.test(v.lang));
  if (!th) { toast('อุปกรณ์นี้ไม่มีเสียงอ่านภาษาไทย แสดงเป็นข้อความเท่านั้น'); return; }
  const u = new SpeechSynthesisUtterance(text); u.voice = th; u.lang = th.lang; u.volume = cfg.vol; u.rate = 1;
  let on = true; const tick = () => { if (!on || !ch) return; ch.talkTarget = 0.25 + Math.random() * 0.6; setTimeout(tick, 90); };
  u.onend = u.onerror = () => { on = false; if (ch) ch.talkTarget = 0; }; speechSynthesis.speak(u); tick();
  speech = { stop: () => { on = false; speechSynthesis.cancel(); } };
}

/* ---------- ถามพยาน (พิมพ์หรือพูด) ---------- */
let qaW = null;
function openQA(wid) {
  qaW = wid; const w = CASE.witnesses.find(x => x.id === wid), m = mods.askMode(wid, S.role);
  $('qaTitle').textContent = w.label; show('qa');
  $('qaFacts').innerHTML = `<b>ข้อเท็จจริงที่พยานยืนยันได้ (จากคำพิพากษา):</b> ${esc(w.grounded)}`;
  $('qaNote').innerHTML = net.member ? `${esc(m.label)} · คำตอบสร้างด้วย AI โดยยึดข้อเท็จจริงในคำพิพากษา หากคำพิพากษาไม่ได้ระบุ พยานจะตอบว่าไม่ปรากฏในสำนวน — <b>ไม่ใช่คำเบิกความจริง</b>`
    : `การถามพยานด้วย AI ใช้ได้เมื่อเปิดเกมจากเมนูของเว็บไซต์หลักหลังเข้าสู่ระบบ · <a href="/" style="color:#ffd76a">ไปที่เว็บไซต์หลัก</a>`;
  $('qaSend').disabled = !net.member; $('qaMic').disabled = !net.member || !SR; $('qaTxt').disabled = !net.member;
  renderQA();
}
function renderQA() {
  const log = S.qa[qaW] || [];
  $('qaLog').innerHTML = log.length ? log.map(x => `<div class="q">${esc(x.q)}</div><div class="a">${esc(x.a)}<span class="lab ai">AI จำลอง</span></div>`).join('') : '<p class="muted small">ยังไม่มีคำถาม</p>';
  $('qaLog').scrollTop = 1e6;
}
$('qaClose').onclick = () => { show('qa', false); stopMic(); };
$('qaSend').onclick = async () => {
  const q = $('qaTxt').value.trim(); if (!q || !qaW) return;
  if (q.length > 500) { toast('คำถามยาวเกิน 500 ตัวอักษร'); return; }
  $('qaSend').disabled = true; $('qaSend').textContent = '…';
  try {
    const m = mods.askMode(qaW, S.role), log = S.qa[qaW] = S.qa[qaW] || [];
    const r = await net.call('npc', { caseId: CASE.id, wid: qaW, role: S.role, mode: m.mode, q, hist: log.slice(-6) }, 60000);
    log.push({ q, a: r.a }); $('qaTxt').value = ''; renderQA(); autosave(); speak(qaW, r.a);
  } catch (e) { toast('ถามพยานไม่สำเร็จ: ' + (e.msg || e.code), 'bad'); }
  finally { $('qaSend').disabled = false; $('qaSend').textContent = 'ถาม'; }
};
const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let rec = null;
function stopMic() { if (rec) { try { rec.stop(); } catch (e) {} rec = null; $('qaMic').classList.remove('on'); } }
$('qaMic').onclick = () => {
  if (!SR) { toast('เบราว์เซอร์นี้ไม่รองรับการพูดเป็นข้อความ กรุณาพิมพ์คำถาม'); return; }
  if (rec) { stopMic(); return; }
  rec = new SR(); rec.lang = 'th-TH'; rec.interimResults = true; rec.continuous = false; const base = $('qaTxt').value;
  rec.onresult = e => { let t = ''; for (const r of e.results) t += r[0].transcript; $('qaTxt').value = (base ? base + ' ' : '') + t; };
  rec.onerror = e => { toast(e.error === 'not-allowed' ? 'ไม่ได้รับอนุญาตให้ใช้ไมโครโฟน' : 'ไมโครโฟนขัดข้อง: ' + e.error, 'bad'); stopMic(); };
  rec.onend = () => stopMic(); rec.start(); $('qaMic').classList.add('on');
};

/* ---------- ร่างเอกสาร ---------- */
let dKind = null;
function openDraft(kind) {
  dKind = kind; const d = mods.draftFields(kind, CASE, pickedCourt.name), saved = (S.draft[kind] || {});
  $('dTitle').textContent = d.title; $('dNote').textContent = d.note;
  $('dFields').innerHTML = d.fields.map(([k, l, v, h]) => `<label>${esc(l)}${h ? ` <span class="hint">— ${esc(h)}</span>` : ''}</label><textarea data-k="${k}">${esc(saved[k] != null ? saved[k] : v)}</textarea>`).join('');
  show('draft');
}
function readDraft() { const o = {}; $('dFields').querySelectorAll('textarea').forEach(t => { o[t.dataset.k] = t.value; }); return o; }
$('dClose').onclick = () => { S.draft[dKind] = readDraft(); autosave(); show('draft', false); };
$('dSave').onclick = () => { S.draft[dKind] = readDraft(); autosave(true); };
$('dRead').onclick = () => { const o = readDraft(), txt = Object.values(o).filter(Boolean).join('\n'); if (!txt.trim()) { toast('ยังไม่มีข้อความในร่าง'); return; } speak(S.role === 'judge' ? 'clerk' : 'judge', txt); };
$('dDone').onclick = () => { S.draft[dKind] = readDraft(); autosave(); show('draft', false); if (S.step < G.steps.length - 1) go(G.steps.length - 1); showResult(); };

function showResult() {
  const j = S.draft.judgment || {}, c = S.draft.closing || {}, mine = S.role === 'judge' ? (j.f8 || '') : (c.c4 || '');
  openSheet('เปรียบเทียบกับผลคดีจริง', `
    <p class="small muted">${esc(CASE.realCourtNote)}</p>
    <div class="cmp"><div><b>${S.role === 'judge' ? 'คำชี้ขาดในร่างของท่าน' : 'คำขอต่อศาลในร่างของท่าน'}</b><pre>${esc(mine || '(ยังไม่ได้เขียน)')}</pre></div>
    <div><b>ผลคดีจริง</b><span class="lab real">จากคำพิพากษาจริง</span><pre>ศาลชั้นต้น: ${esc(CASE.realOutcome.trial)}\n\n${esc(CASE.realOutcome.appeal)}\n\n${esc(CASE.realOutcome.supreme.split('\n').slice(-1)[0])}</pre></div></div>
    <h3>เหตุผลของศาลฎีกา</h3><pre>${esc(CASE.realOutcome.supreme)}</pre>
    <p class="small muted">${esc(CASE.lawNote)}</p>
    <div class="row wrap">${net.member ? '<button class="btn gold" id="rvAI">ให้ AI ช่วยวิจารณ์ร่างของท่าน</button>' : '<span class="small muted">การวิจารณ์ร่างด้วย AI ใช้ได้เมื่อเข้าสู่ระบบผ่านเว็บไซต์หลัก</span>'}
    <button class="btn ghost" id="rvFull">อ่านคำพิพากษาฉบับเต็ม</button><button class="btn ghost" id="rvAgain">เล่นคดีนี้อีกครั้งในบทบาทอื่น</button></div>
    <div id="rvOut"></div>`);
  $('rvFull').onclick = () => openSheet(CASE.caseNo, `<pre>${esc(CASE.fullText)}</pre><p class="small muted">ที่มา: ${esc(CASE.source.dataset)} แถว ${CASE.source.row} (${esc(CASE.source.license)}) · ${esc(CASE.anonymised)}</p>`);
  $('rvAgain').onclick = () => { closeSheet(); restart(true); };
  if ($('rvAI')) $('rvAI').onclick = async e => {
    const b = e.target; b.disabled = true; b.textContent = 'กำลังวิจารณ์…';
    try { const r = await net.call('review', { caseId: CASE.id, role: S.role, kind: S.role === 'judge' ? 'judgment' : 'closing', draft: S.role === 'judge' ? j : c }, 90000);
      $('rvOut').innerHTML = `<h3>ความเห็นของ AI <span class="lab ai">AI จำลอง — ไม่ใช่ความเห็นทางกฎหมาย</span></h3><pre>${esc(r.text)}</pre>`; }
    catch (er) { toast('AI วิจารณ์ไม่สำเร็จ: ' + (er.msg || er.code), 'bad'); } finally { b.disabled = false; b.textContent = 'ให้ AI ช่วยวิจารณ์ร่างของท่าน'; }
  };
}

/* ---------- บันทึก/โหลด ---------- */
function snapshot() { const st = G.steps && G.steps[S.step]; return Object.assign({}, S, { at: Date.now(), stepTitle: st ? st.title : 'ยังไม่เริ่มการพิจารณา', court: pickedCourt && pickedCourt.name }); }
let svT = 0;
function autosave(loud) {
  if (!S) return; const snap = snapshot(); const ok = store.set(SAVE_KEY, snap);
  if (loud) toast(ok ? 'บันทึกเกมในเครื่องนี้แล้ว' : 'บันทึกในเครื่องไม่ได้ (เบราว์เซอร์ปิดการจัดเก็บข้อมูล)', ok ? 'ok' : 'bad');
  if (net.member) { clearTimeout(svT); svT = setTimeout(() => net.call('save', { data: snap }, 30000).then(() => { if (loud) toast('บันทึกในบัญชีแล้ว', 'ok'); }).catch(e => { if (loud) toast('บันทึกในบัญชีไม่สำเร็จ: ' + (e.msg || e.code), 'bad'); }), loud ? 0 : 1500); }
}
async function serverLoad() {
  if (!net.member) return;
  try { const r = await net.call('load', {}, 30000); const loc = store.get(SAVE_KEY, null); if (r.data && r.data.v === 1 && (!loc || r.data.at > loc.at)) store.set(SAVE_KEY, r.data); } catch (e) {}
}

/* ---------- เมนูโลโก้: Resume / Restart / Exit ---------- */
function openPause() {
  if (G.mode === 'boot') return; show('pause'); stopMic();
  $('pauseInfo').textContent = G.mode === 'court' ? `${pickedCourt.name} · บทบาท: ${roleTh(S.role)}${S.step >= 0 ? ' · ' + G.steps[S.step].title : ''}` : 'แผนที่ประเทศไทย';
  const sv = store.get(SAVE_KEY, null); $('saveInfo').textContent = sv ? 'บันทึกล่าสุด: ' + new Date(sv.at).toLocaleString('th-TH') : 'ยังไม่มีเกมที่บันทึกไว้';
  $('pSave').disabled = G.mode !== 'court'; $('pCase').disabled = !CASE;
}
$('logoBtn').onclick = openPause;
addEventListener('keydown', e => { if (e.code !== 'Escape') return; if (!$('pause').classList.contains('hide')) show('pause', false); else if (!isModal()) openPause(); });
$('pResume').onclick = () => show('pause', false);
$('pRestart').onclick = () => { if (confirm('เริ่มเกมใหม่? ความคืบหน้าที่ยังไม่บันทึกจะหายไป')) { show('pause', false); restart(false); } };
$('pExit').onclick = () => { if (S) autosave(); if (confirm('ออกจากเกมและกลับไปหน้าเว็บไซต์? (บันทึกเกมอัตโนมัติแล้ว)')) location.href = '/'; };
$('pSave').onclick = () => autosave(true);
$('pSettings').onclick = () => openSettings();
$('pCase').onclick = () => openSheet('ข้อมูลคดีและแหล่งที่มา', `<p><b>${esc(CASE.caseNo)}</b> — ${esc(CASE.title)}</p><p class="small">${esc(CASE.realCourtNote)}</p><p class="small">${esc(CASE.lawNote)}</p>
  <p class="small">ที่มา: <a href="${esc(CASE.source.url)}" target="_blank" rel="noopener" style="color:#9cc7ff">${esc(CASE.source.dataset)}</a> แถว ${CASE.source.row} (${esc(CASE.source.license)}) · ${esc(CASE.anonymised)}</p>
  <h3>คำพิพากษาฉบับเต็ม</h3><pre>${esc(CASE.fullText)}</pre>`);
$('pHelp').onclick = () => openSheet('วิธีเล่น', `<ol><li>เลือกจังหวัดบนแผนที่ แล้วกดเข้าสู่ศาลที่เปิดให้เล่น</li><li>เลือกบทบาท: ผู้พิพากษา พนักงานอัยการ หรือทนายจำเลย</li>
  <li>เดินเข้าอาคารศาลไปยังห้องพิจารณาคดีที่ ๑ เปิดประตูและนั่งที่ที่นั่งของบทบาทท่าน (กด E หรือปุ่มโต้ตอบ)</li><li>ดำเนินการพิจารณาตามขั้นตอนในแผงด้านล่างซ้าย อ่านหรือฟังตัวบทที่เกี่ยวข้อง</li>
  <li>ในขั้นสืบพยาน กด “ถามพยาน” แล้วพิมพ์หรือพูดคำถาม (ต้องเข้าสู่ระบบ)</li><li>ร่างคำพิพากษาหรือคำแถลงปิดคดี แล้วเปรียบเทียบกับผลคดีจริง</li></ol>
  <h3>ที่มาของข้อมูลและเครื่องมือ</h3><p class="small">ตัวละคร: สร้างจากข้อมูล MakeHuman (CC0) · เครื่องมือ 3 มิติ: three.js (MIT) · ขอบเขตจังหวัด: OpenGISData-Thailand (CC BY 4.0) · คดี: ชุดข้อมูล korakot/deka-bulk (CC0) · ตัวบท: ฐานข้อมูลกฎหมายของเว็บไซต์ · อาคารและฉากสร้างด้วยโค้ดของโครงการ</p>
  <p class="small muted">${esc(touch ? 'จอสัมผัส: จอยสติ๊กซ้ายล่างใช้เดิน ลากบนจอเพื่อหมุนกล้อง' : 'W A S D เดิน · Shift วิ่ง · ลากเมาส์หมุนกล้อง · E โต้ตอบ · Esc เมนู')}</p>`);
function restart(toRoles) {
  stopSpeech(); show('qa', false); show('hearing', false); show('draft', false);
  const role = S ? S.role : null; store.del(SAVE_KEY);
  if (G.mode !== 'court' || toRoles || !role) { S = null; show('hud', false); G.mode = 'map'; if (toRoles) chooseRole(); else goMap(); return; }
  S = { v: 1, role, step: -1, qa: { pw1: [], dw1: [] }, draft: {}, at: Date.now() };
  for (const w of ['pw1', 'dw1']) { const ch = G.npcs[w]; if (ch) { ch.path = null; const h = G.world.seats.find(x => x.id === (w === 'pw1' ? 'g0_3' : 'accused')); ch.root.position.set(h.x, h.y, h.z); ch.root.rotation.y = h.rot; ch.sit(0.46); ch.seat = h; } }
  if (G.player.seat) G.player.standUp(); spawn(role); toast('เริ่มเกมใหม่แล้ว');
}
// เปลี่ยนบทบาทเมื่ออยู่ในอาคารแล้ว: โหลดหน้าใหม่ (ล้างฉากทั้งหมด) แล้วเข้าอาคารด้วยบทบาทใหม่
document.querySelectorAll('.role').forEach(b => b.addEventListener('click', e => { if (G.scene && S && S.role !== b.dataset.r) { e.stopImmediatePropagation(); store.set(SAVE_KEY, { v: 1, role: b.dataset.r, step: -1, qa: { pw1: [], dw1: [] }, draft: {}, at: Date.now(), stepTitle: 'ยังไม่เริ่มการพิจารณา' }); location.reload(); } }, true));

/* ---------- ตั้งค่า ---------- */
function openSettings() {
  show('settings'); const seg = $('qSeg');
  const upd = () => { seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.q === cfg.q)); $('qDesc').textContent = QUAL[cfg.q].desc + (G.scene ? ' · ความละเอียดเท็กซ์เจอร์มีผลเมื่อโหลดตัวละครครั้งถัดไป' : ''); };
  seg.querySelectorAll('button').forEach(b => b.onclick = () => { cfg.q = b.dataset.q; saveCfg(); applyQuality(); upd(); }); upd();
  $('sNpcVoice').checked = cfg.npcVoice; $('sNpcVoice').onchange = e => { cfg.npcVoice = e.target.checked; saveCfg(); if (!cfg.npcVoice) stopSpeech(); };
  $('sVol').value = cfg.vol; $('sVol').oninput = e => { cfg.vol = +e.target.value; saveCfg(); if (lawAudio) lawAudio.volume = cfg.vol; };
  $('sSens').value = cfg.sens; $('sSens').oninput = e => { cfg.sens = +e.target.value; saveCfg(); if (G.player) G.player.sens = cfg.sens; };
}
$('sClose').onclick = () => show('settings', false);

/* ---------- หน้าต่างข้อความ ---------- */
function openSheet(t, html) { $('shTitle').textContent = t; $('shBody').innerHTML = html; show('sheet'); $('shBody').scrollTop = 0; }
function closeSheet() { show('sheet', false); }
$('shClose').onclick = closeSheet;

/* ---------- ลูปหลัก ---------- */
const clock = new THREE.Clock(), LOOK = new THREE.Vector3();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta()); G.t += dt;
  if (document.hidden) return;
  if (G.mode === 'map' || G.mode === 'boot') { if (G.map) G.map.render(dt, G.t); return; }
  if (G.mode !== 'court') return;
  const paused = !$('pause').classList.contains('hide') || !$('settings').classList.contains('hide');
  if (!paused) {
    G.player.enabled = !isModal(); G.player.update(dt);
    if (G.focus) { G.focus.getWorldPosition(LOOK); LOOK.y += 1.45; }
    for (const c of Object.values(G.npcs)) { stepNpc(c, dt); c.lookTarget = G.focus && c.root !== G.focus ? LOOK : null; c.update(dt); }
    G.me.update(dt);
    const now = new Date(); G.world.update(dt, G.t, G.player.pos, now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }));
    near = isModal() ? null : findNear();
    show('prompt', !!near && !touch); show('actBtn', !!near && touch && near.kind !== 'info');
    if (near) { $('prompt').textContent = (near.kind === 'info' ? '' : 'E — ') + near.label; $('actBtn').textContent = near.label.replace(/ \(.*/, ''); }
  }
  renderer.render(G.scene, G.cam);
}

boot();
/* ตัวช่วยทดสอบอัตโนมัติ (เปิดเฉพาะเมื่อมี ?test=1) */
if (new URLSearchParams(location.search).get('test') === '1') window.__cs = { G, get S() { return S; }, onProvince, enterCourt, go, openQA, openDraft, showResult, openPause, openSettings, doAct, COURTS: () => COURTS, MAP: () => MAP };
