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
  low: { pr: 0.75, shadow: 0, tex: 512, desc: 'ความละเอียด 75% ไม่มีเงา ไม่มีหญ้า 3 มิติ เมฆ/ต้นไม้/รถน้อย ไม่มีคนเดิน — สำหรับมือถือรุ่นเก่า' },
  medium: { pr: 1, shadow: 1024, tex: 1024, desc: 'ความละเอียด 100% เงา 1024 px หญ้า 7,000 ต้น คนเดิน 3 คน — สมดุลสำหรับมือถือ/แท็บเล็ต' },
  high: { pr: 1.5, shadow: 2048, tex: 1024, desc: 'ความละเอียด 1.5 เท่า เงานุ่ม 2048 px หญ้า 16,000 ต้น คนเดิน 6 คน' },
  ultra: { pr: 2, shadow: 4096, tex: 1024, desc: 'ความละเอียด 2 เท่า เงา 4096 px หญ้า 26,000 ต้น คนเดิน 10 คน — สำหรับคอมพิวเตอร์ที่มีการ์ดจอ' }
};
const cfg = Object.assign({ q: touch ? 'medium' : 'high', npcVoice: true, vol: 0.9, sens: 1, bright: 1, contrast: 1, exposure: 1, weather: 'auto', tod: 'real', perf: false, autoRes: true }, store.get('cs_cfg', {}));
const saveCfg = () => store.set('cs_cfg', cfg);

/* ---------- ตัวเรนเดอร์ (ใช้ร่วมทุกฉาก) ---------- */
const canvas = $('cv');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: cfg.q !== 'low', powerPreference: 'high-performance' }); }
catch (e) { $('ldTxt').textContent = 'อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับ WebGL จึงเล่นเกม 3 มิติไม่ได้'; throw e; }
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
function applyQuality() {
  const q = QUAL[cfg.q]; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.pr) * (typeof resScale === 'number' ? resScale : 1)); renderer.setSize(innerWidth, innerHeight, false);
  renderer.shadowMap.enabled = !!q.shadow; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (G.env) { G.env.setShadows(q.shadow); G.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); }
}
const G = { mode: 'boot', scene: null, cam: new THREE.PerspectiveCamera(60, 1, 0.05, 500), npcs: {}, t: 0 };
function resize() { renderer.setSize(innerWidth, innerHeight, false); if (G.input && G.input.applyTouch) G.input.applyTouch(); G.cam.aspect = innerWidth / innerHeight; G.cam.updateProjectionMatrix(); if (G.map) G.map.resize(innerWidth, innerHeight); }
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
    openSheet('พบเกมที่บันทึกไว้', `<p>${sv.court ? esc(sv.court) + ' · ' : ''}บทบาท: <b>${esc(roleTh(sv.role))}</b> · ขั้นตอน: <b>${esc(sv.stepTitle || '-')}</b><br><span class="muted small">บันทึกเมื่อ ${esc(new Date(sv.at).toLocaleString('th-TH'))}</span></p>
      <div class="row"><button class="btn gold" id="svResume">เล่นต่อจากที่บันทึกไว้</button><button class="btn ghost" id="svNew">เริ่มเกมใหม่</button></div>`);
    $('svResume').onclick = () => { closeSheet(); enterCourt(sv.role, sv); };
    $('svNew').onclick = () => { closeSheet(); goMap(); };
  } else goMap();
}
const ROLE_NAMES = { judge: 'ผู้พิพากษา', prosecutor: 'พนักงานอัยการ (โจทก์)', lawyer: 'ทนายจำเลย', defendant: 'จำเลย', witness: 'ผู้เสียหาย (พยานโจทก์)', clerk: 'เจ้าหน้าที่หน้าบัลลังก์', security: 'เจ้าหน้าที่รักษาความปลอดภัย', public: 'ประชาชนผู้เข้าฟังการพิจารณา' };
function roleTh(r) { return ROLE_NAMES[r] || r; }
function updateTopInfo() {
  const t = $('topInfo'); show(t);
  t.innerHTML = ME.member ? `เข้าสู่ระบบแล้ว${ME.name ? ': <b>' + esc(ME.name) + '</b>' : ''} · บันทึกเกมในบัญชีได้` : 'โหมดผู้เยี่ยมชม · บันทึกเกมในเครื่องนี้ · <a href="/" style="color:#ffd76a">เข้าสู่ระบบที่เว็บไซต์หลัก</a> เพื่อใช้ AI และบันทึกในบัญชี';
}

/* ---------- แผนที่ ---------- */
function goMap() {
  G.mode = 'map'; updateTopInfo(); show('mapHud'); show('hud', false); show('hearing', false); show('qa', false); G.map.activate(true);
}
let pickedCourt = null;
function onProvince(p, info) {
  const pop = $('provPop'); show(pop);
  const courts = (info && info.courts) || [], M = COURTS.meta;
  const SYS = ['ศาลยุติธรรม', 'ศาลปกครอง', 'ศาลรัฐธรรมนูญ', 'ศาลทหาร'];
  const card = (c, i) => `<div class="court"><b>${esc(c.name)}</b>
      <span class="tag">${esc(c.type || '')}</span>${c.verify ? '<span class="tag v">รอตรวจสอบข้อมูล</span>' : ''}${c.playable ? '<span class="tag p">เข้าเล่นได้</span>' : ''}
      ${c.note ? `<div class="small muted">${esc(c.note)}</div>` : ''}
      ${c.src ? `<div class="small">แหล่งอ้างอิง: ${c.src.u ? `<a href="${esc(c.src.u)}" target="_blank" rel="noopener">${esc(c.src.t)}</a>` : esc(c.src.t)}</div>` : ''}
      ${c.src2 ? `<div class="small">อ้างอิงเพิ่มเติม: ${esc(c.src2.t)}</div>` : ''}
      ${c.playable ? `<button class="btn gold" style="margin-top:8px;width:100%" data-go="${i}">เข้าสู่${esc(c.name)} (อาคารจำลองทั่วไป)</button>` : ''}</div>`;
  const groups = SYS.map(sy => { const L = courts.map((c, i) => [c, i]).filter(([c]) => (c.system || 'ศาลยุติธรรม') === sy); return L.length ? `<h4 class="sys">${esc(sy)} (${L.length})</h4>` + L.map(([c, i]) => card(c, i)).join('') : ''; }).join('');
  pop.innerHTML = `<div class="h-top"><b style="font-size:19px">จังหวัด${esc(p.th)}</b><button class="icon" id="ppX">✕</button></div>
    <p class="muted small">${esc(p.en)} · ${esc(info && info.appeal || '')}</p>
    ${courts.length ? groups : '<p class="muted">ยังไม่มีข้อมูลศาลของจังหวัดนี้ในระบบ</p>'}
    <h4 class="sys">ศาลทหาร</h4><p class="small muted">${esc(M.military || '')}${M.militarySrc ? ` · <a href="${esc(M.militarySrc.u)}" target="_blank" rel="noopener">${esc(M.militarySrc.t)}</a>` : ''}</p>
    <p class="small muted">${esc(M.simNote || '')}</p><p class="small muted">${esc(M.note)}</p>`;
  $('ppX').onclick = () => show(pop, false);
  pop.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { pickedCourt = Object.assign({ province: p.th, provinceEn: p.en }, courts[+b.dataset.go]); chooseRole(); });
}
async function chooseRole() {
  if (!CASE) { try { CASE = await getJSON(BASE + 'cases/deka-3121-2552.json'); } catch (e) { toast('โหลดข้อมูลคดีไม่สำเร็จ', 'bad'); return; } }
  $('roleCase').innerHTML = `คดีจำลอง: <b>${esc(CASE.caseNo)}</b> — ${esc(CASE.title)}<br><span class="small">${esc(CASE.realCourtNote)}</span>`;
  show('roleSel');
}
$('roleBack').onclick = () => show('roleSel', false);
document.querySelectorAll('.role').forEach(b => b.onclick = () => { show('roleSel', false); enterCourt(b.dataset.r, null); });

/* ---------- อาคารศาล ---------- */
/* บทบาท 8 แบบ: คู่ความ/ศาลมีหน้าที่ในการพิจารณา · บทบาทอื่นเข้าร่วมหรือสังเกตการณ์ตามสถานะจริงในห้องพิจารณาคดี */
const ROLES = {
  judge: { char: 'judge_m1', seat: 'judge1', start: 'rear', obj: 'ท่านมาถึงลานจอดรถผู้พิพากษาด้านหลังอาคาร · เข้าทางประตูด้านหลัง ผ่านทางเดินหลังบัลลังก์ ไปนั่งที่บัลลังก์ห้องพิจารณาคดีที่ ๑' },
  prosecutor: { char: 'prosecutor_m', seat: 'pros', start: 'front', obj: 'เดินเข้าอาคารศาล ผ่านจุดตรวจ ไปที่ห้องพิจารณาคดีที่ ๑ แล้วนั่งที่โต๊ะพนักงานอัยการ' },
  lawyer: { char: 'lawyer_m', seat: 'def', start: 'front', obj: 'เดินเข้าอาคารศาล ผ่านจุดตรวจ ไปที่ห้องพิจารณาคดีที่ ๑ แล้วนั่งที่โต๊ะทนายจำเลย' },
  defendant: { char: 'defendant_m', seat: 'accused', wid: 'dw1', start: 'front', obj: 'ท่านได้รับหมายนัด · รับหมาย (เอกสารจำลอง) ที่ห้องบริการประชาชน แล้วไปนั่งที่ที่นั่งจำเลยในห้องพิจารณาคดีที่ ๑' },
  witness: { char: 'witness_m', seat: 'g0_3', wid: 'pw1', start: 'front', obj: 'ท่านได้รับหมายเรียกพยาน · รับหมาย (เอกสารจำลอง) ที่ห้องบริการประชาชน แล้วไปนั่งรอในห้องพิจารณาคดีที่ ๑' },
  clerk: { char: 'clerk_f', seat: 'clerk', npc: 'clerk', start: 'rear', obj: 'เข้าทางประตูด้านหลัง ไปที่ห้องพิจารณาคดีที่ ๑ แล้วนั่งที่โต๊ะเจ้าหน้าที่หน้าบัลลังก์ (อ่านรายงานกระบวนพิจารณาได้บนโต๊ะ)' },
  security: { char: 'security_m', seat: null, npc: 'security', start: 'lobby', obj: 'ประจำจุดตรวจความปลอดภัยที่โถงกลาง · เมื่อพร้อมให้เดินเข้าห้องพิจารณาคดีที่ ๑ เพื่อดูแลความเรียบร้อยระหว่างการพิจารณา' },
  public: { char: 'public_m1', seat: 'public', start: 'front', obj: 'เดินเข้าอาคารศาล ตรวจบอร์ดนัดความ แล้วเข้าฟังการพิจารณาในห้องพิจารณาคดีที่ ๑ (นั่งที่ที่นั่งประชาชน)' }
};
const CAST = { judge2: 'judge_m2', judgeNpc: 'judge_f1', prosecutor: 'prosecutor_m', lawyerNpc: 'lawyer_f', accused: 'defendant_m', pw1: 'witness_m', clerk: 'clerk_f', security: 'security_m', pub: ['public_f1', 'public_m1', 'public_f2', 'public_m2'] };
const VOICE = { judge: 'Charon', pros: 'Orus', def: 'Kore', pw1: 'Algenib', dw1: 'Puck', clerk: 'Aoede' };
const TINTS = [[0xffffff, 0xffffff], [0x9db7d8, 0x553322], [0xd8c69d, 0x222222], [0xb7d8a8, 0x3a2a1a], [0xd8a8a8, 0x111111], [0xc8c8c8, 0x6b4a2a]];
let mods = null;
async function enterCourt(role, saved) {
  G.map.activate(false); show('mapHud', false); show('provPop', false); show('loader'); loading(0, 'กำลังโหลดอาคารศาล…');
  try {
    if (!pickedCourt) { const p = COURTS.provinces.find(x => x.courts.some(c => c.playable)); pickedCourt = Object.assign({ province: p.th, provinceEn: p.en }, p.courts.find(c => c.playable)); }
    if (saved && saved.court && saved.court !== pickedCourt.name) { for (const p of COURTS.provinces) { const c = p.courts.find(x => x.name === saved.court); if (c) { pickedCourt = Object.assign({ province: p.th, provinceEn: p.en }, c); break; } } }
    if (!CASE) CASE = await getJSON(BASE + 'cases/deka-3121-2552.json');
    if (!mods) { const ms = await Promise.all(['./world.js', './chars.js', './player.js', './hearing.js', './gfx.js', './input.js', './docs.js', './env.js', './vehicles.js', './crowd.js'].map(m => import(m))); mods = Object.assign({}, ...ms); }
    await mods.loadFonts();
    mods.setAssetBase(BASE, QUAL[cfg.q].tex);
    loading(0.1, 'กำลังสร้างอาคาร ลานจอดรถ โถง ห้องพิจารณาคดี และชั้น ๒…');
    buildScene();
    loading(0.25, 'กำลังโหลดตัวละคร…');
    await loadCast(role, (n, k) => loading(0.25 + 0.65 * n / k, `กำลังโหลดตัวละคร ${n}/${k}`));
    loading(0.92, 'กำลังวางเอกสารในฉาก…');
  } catch (e) { console.error(e); loading(0, 'โหลดอาคารศาลไม่สำเร็จ: ' + (e.message || e) + ' — กรุณาโหลดหน้าใหม่'); return; }
  S = saved ? Object.assign({}, saved) : { v: 1, role, step: -1, qa: { pw1: [], dw1: [] }, draft: {}, at: Date.now() };
  S.role = role; G.steps = mods.buildSteps(CASE, role);
  G.docs.place(CASE, G.steps);
  setupPlayer(role);
  if (S.step >= 0) { const seat = mySeat(); if (seat) G.player.sitAt(seat); startHearing(S.step); }
  else if (saved && saved.pos) { G.player.place(saved.pos.x, saved.pos.z, saved.pos.yaw, saved.pos.y); setObjective(ROLES[role].obj); }
  else spawn(role);
  loading(1, 'พร้อม'); show('loader', false); show('hud'); show('topInfo', false); G.mode = 'court';
  $('ctlHelp').textContent = touch ? 'จอยสติ๊ก = เดิน · ลากจอ = หมุนกล้อง · ✋ = หยิบเอกสาร' : keyHelp();
  setTimeout(() => $('ctlHelp').classList.add('fade'), 9000);
  show('joy', touch); show('touchUi', touch); show('perf', cfg.perf);
  G.env.audioStart(cfg.vol * 0.6);
  if (touch) tryLock(); checkOrient();
}
function keyHelp() { const k = a => (G.input.map[a] || []).map(mods.keyName).join('/'); return `${k('fwd')}${k('left')}${k('back')}${k('right')} เดิน · ${k('run')} วิ่ง · ${k('jump')} กระโดด · ${k('act')} โต้ตอบ · ${k('pick')} หยิบเอกสาร · ${k('menu')} เมนู · ลากเมาส์ = กล้อง`; }
function buildScene() {
  if (G.scene) return;
  const sc = G.scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  import('three/addons/RoomEnvironment.js').then(({ RoomEnvironment }) => { sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = 0.35; });
  const en = pickedCourt.name === 'ศาลจังหวัด' + pickedCourt.province && pickedCourt.provinceEn ? pickedCourt.provinceEn + ' Provincial Court' : '';
  G.world = new mods.World(sc, cfg.q).build({ courtName: pickedCourt.name, courtNameEn: en || 'Court of Justice (simulation)', boardText: `นัดพิจารณาคดีประจำวัน\nห้องพิจารณาคดีที่ ๑\nคดีอาญา (คดีจำลองเพื่อการศึกษา)\nจาก${CASE.caseNo}\nสืบพยานโจทก์และพยานจำเลย` });
  G.env = new mods.Env(sc, renderer, G.world, cfg.q);
  G.traffic = new mods.Traffic(sc, G.world, cfg.q);
  G.nav = new mods.NavGrid(G.world.phys); G.crowd = new mods.Crowd(G.world, G.nav);
  G.docs = new mods.Docs(sc, G.world, G.cam);
  G.input = new mods.Input(); G.input.enabled = true;
  G.input.buildTouch($('touchUi'), $('joy'), $('actBtn'));
  G.input.on('menu', () => { if (G.mode !== 'court') return; if (!$('pause').classList.contains('hide')) show('pause', false); else if (!isModal()) openPause(); });
  G.input.on('act', () => { if (!touch) doAct(); });
  G.input.on('pick', () => doPick());
  applyEnv(); applyQuality(); applyLook();
}
async function loadCast(role, prog) {
  const R = ROLES[role], list = [['me', R.char]];
  if (role !== 'judge') list.push(['judge', CAST.judgeNpc]);
  list.push(['judge2', CAST.judge2]);
  if (role !== 'prosecutor') list.push(['pros', CAST.prosecutor]);
  if (role !== 'lawyer') list.push(['def', CAST.lawyerNpc]);
  if (R.wid !== 'dw1') list.push(['dw1', CAST.accused]);
  if (R.wid !== 'pw1') list.push(['pw1', CAST.pw1]);
  if (R.npc !== 'clerk') list.push(['clerk', CAST.clerk]);
  if (R.npc !== 'security') list.push(['security', CAST.security]);
  const pubN = { low: 1, medium: 2, high: 4, ultra: 4 }[cfg.q]; CAST.pub.slice(0, pubN).forEach((n, i) => list.push(['pub' + i, n]));
  const walkN = { low: 0, medium: 3, high: 6, ultra: 10 }[cfg.q]; for (let i = 0; i < walkN; i++) list.push(['walk' + i, CAST.pub[i % 4]]);
  let n = 0; const sh = !!QUAL[cfg.q].shadow;
  await Promise.all(list.map(([k, name]) => mods.loadCharacter(name, { shadows: sh }).then(ch => { G.npcs[k] = ch; G.scene.add(ch.root); prog(++n, list.length); })));
  G.me = G.npcs.me; delete G.npcs.me;
  // คนเดินในบริเวณศาล (สีเสื้อผ้า/ผมแตกต่างกัน) — เดินตามเส้นทางจริง หลบผู้เล่นและกัน เปิดประตู กางร่มเมื่อฝนตก
  const P = G.crowd.poi();
  for (let i = 0; i < walkN; i++) { const ch = G.npcs['walk' + i]; delete G.npcs['walk' + i]; const t = TINTS[(i + 1) % TINTS.length]; G.crowd.add(ch, { tint: t[0], hair: t[1], at: P[(i * 5) % P.length] }); }
  const W = G.world, seat = id => W.seats.find(s => s.id === id), sitNpc = (k, id) => { const c = G.npcs[k], s = seat(id); if (!c || !s) return; c.root.position.set(s.x, s.y, s.z); c.root.rotation.y = s.rot; c.sit(0.46); c.seat = s; c.home = s; };
  sitNpc('judge', 'judge1'); sitNpc('judge2', 'judge2'); sitNpc('pros', 'pros'); sitNpc('def', 'def'); sitNpc('dw1', 'accused'); sitNpc('clerk', 'clerk'); sitNpc('pw1', 'g0_3');
  ['pub0', 'pub1', 'pub2', 'pub3'].forEach((k, i) => sitNpc(k, ['g1_1', 'g2_2', 'g1_4', 'g3_1'][i]));
  const sec = G.npcs.security; if (sec) { sec.root.position.set(1.6, W.phys.groundAt(1.6, -2.0, Y1 + 0.3), -2.0); sec.root.rotation.y = Math.PI + 0.3; }
}
const Y1 = 1.2;
/** ที่นั่งของบทบาท (ประชาชน: ที่นั่งประชาชนที่ว่างที่ใกล้ที่สุด) */
function mySeat() {
  const R = ROLES[S.role]; if (!R.seat) return null;
  if (R.seat !== 'public') return G.world.seats.find(s => s.id === R.seat);
  if (G.player && G.player.seat && G.player.seat.role === 'public') return G.player.seat;
  return G.world.seats.find(s => s.role === 'public' && !Object.values(G.npcs).some(c => c.seat === s));
}
const isMySeat = s => { const R = ROLES[S.role]; return R.seat === 'public' ? s.role === 'public' : s.id === R.seat; };
function setupPlayer(role) {
  if (G.player) G.player.dispose();
  G.player = new mods.Player(G.cam, canvas, G.world, G.me, G.input); G.player.sens = cfg.sens; G.player.ctl.self.player = true;
}
function spawn(role) {
  const st = ROLES[role].start;
  if (st === 'rear') G.player.place(role === 'judge' ? -4 : 6, -46.5, Math.PI);
  else if (st === 'lobby') G.player.place(2.2, -1.2, Math.PI * 0.85, Y1);
  else G.player.place(0, 27, 0);
  setObjective(ROLES[role].obj);
  if (role === 'witness' || role === 'defendant') placeSummons();
}
/** หมายเรียก/หมายนัด (เอกสารจำลองในเกม) วางที่เคาน์เตอร์ห้องบริการประชาชน */
function placeSummons() {
  if (G.world.docs.some(d => d.id === 'summons')) return;
  G.world.docs.push({ id: 'summons', x: 25.2, y: Y1 + 1.105, z: -6.6, ry: 0, label: S.role === 'witness' ? 'หมายเรียกพยาน (เอกสารจำลองในเกม)' : 'หมายนัดจำเลย (เอกสารจำลองในเกม)' });
  G.docs.place(CASE, G.steps, { only: 'summons', role: S.role, court: pickedCourt.name });
}
function setObjective(t) { $('objective').textContent = t; }

/* ---------- การโต้ตอบในฉาก ---------- */
let near = null, nearDoc = null;
const lab = l => typeof l === 'function' ? l() : l;
function findNear() {
  const p = G.player.pos; let best = null, bd = 9;
  if (G.player.seat) return S.step >= 0 && S.step < G.steps.length - 1 ? null : { kind: 'stand', label: 'ลุกจากที่นั่ง' };
  for (const d of G.world.doors) { if (d.auto || Math.abs(p.y - d.y) > 1.5) continue; const dd = Math.hypot(p.x - d.x, p.z - d.z); if (dd < 2.2 && dd < bd) { bd = dd; best = { kind: 'door', d, label: d.locked ? d.label + ' (ล็อก)' : (d.target ? 'ปิด' : 'เปิด') + d.label }; } }
  for (const s of G.world.seats) {
    const dd = Math.hypot(p.x - s.x, p.z - s.z); if (dd > 1.3 || dd >= bd || Math.abs(p.y - s.y) > 0.8) continue;
    const mine = isMySeat(s), free = !Object.values(G.npcs).some(c => c.seat === s);
    if (!free) continue;
    if (mine || s.role === 'public' || s.role === 'any') { bd = dd; best = { kind: 'seat', s, label: 'นั่ง: ' + s.label + (mine && S.step < 0 ? ' (ที่นั่งของท่าน — เริ่มการพิจารณา)' : '') }; }
    else { bd = dd; best = { kind: 'info', label: s.label + ' — ไม่ใช่ที่นั่งของบทบาทท่าน' }; }
  }
  for (const it of G.world.interact) {
    if (it.y != null && Math.abs(p.y - it.y) > 1.5) continue;
    const dd = Math.hypot(p.x - it.x, p.z - it.z); if (dd < it.r && dd < bd) { bd = dd; best = { kind: it.kind, it, label: lab(it.label) }; }
  }
  for (const [k, c] of Object.entries(G.npcs)) { if (c.seat || c.path) continue; const q = c.root.position, dd = Math.hypot(p.x - q.x, p.z - q.z); if (dd < 1.6 && dd < bd && Math.abs(p.y - q.y) < 1) { bd = dd; best = { kind: 'talk', k, c, label: 'พูดคุยกับ' + NPC_TH[k] }; } }
  return best;
}
const NPC_TH = { security: 'เจ้าหน้าที่รักษาความปลอดภัย', clerk: 'เจ้าหน้าที่หน้าบัลลังก์', judge: 'ผู้พิพากษา', judge2: 'ผู้พิพากษา', pros: 'พนักงานอัยการ', def: 'ทนายจำเลย', pw1: 'ผู้เสียหาย', dw1: 'จำเลย' };
/** บทพูดของเจ้าหน้าที่ (ข้อความแนะนำทางในเกม — ฉากจำลอง ไม่ใช่ระเบียบจริงของศาล) */
function talkTo(k, c) {
  c.lookTarget = new THREE.Vector3(G.player.pos.x, G.player.pos.y + 1.55, G.player.pos.z); c.setExpression('smile', 0.6); setTimeout(() => c.setExpression('listen', 0.4), 2500);
  const where = G.world.where(G.player.pos).label;
  const line = k === 'security' ? `สวัสดีครับ ท่านอยู่ที่${where} · ห้องพิจารณาคดีที่ ๑ อยู่ตรงไปด้านหลังโถงกลาง เลยประตูกระจกไปทางซ้ายมือของทางเดิน · บันไดขึ้นชั้น ๒ อยู่สองข้างโถง ลิฟต์อยู่ฝั่งขวา`
    : k === 'clerk' ? `ห้องนี้คือห้องพิจารณาคดีที่ ๑ ค่ะ วันนี้นัดสืบพยานคดีตาม${CASE.caseNo} (คดีจำลองในเกม) · กรุณาปิดเสียงโทรศัพท์และนั่งในที่ที่จัดไว้`
    : `(${NPC_TH[k]}) ขณะนี้ยังไม่ถึงเวลาพิจารณาคดี`;
  toast(line); speak(k, line);
}
function doAct() {
  if (G.mode !== 'court' || isModal() || G.docs.held) return;
  near = findNear(); if (!near) return;
  if (near.kind === 'door') { if (near.d.locked) { toast(near.d.label + ' ล็อกอยู่'); return; } near.d.target = near.d.target ? 0 : 1; }
  else if (near.kind === 'seat') {
    G.player.sitAt(near.s);
    if (isMySeat(near.s) && S.step < 0) startHearing(0);
  } else if (near.kind === 'stand') { if (S.step >= 0 && S.step < G.steps.length - 1) { toast('ระหว่างการพิจารณา ท่านต้องอยู่ที่ที่นั่งของบทบาท (ใช้เมนู “เริ่มใหม่” หากต้องการเริ่มต้นใหม่)'); return; } G.player.standUp(); }
  else if (near.kind === 'lift') near.it.act();
  else if (near.kind === 'library') openLibrary();
  else if (near.kind === 'talk') talkTo(near.k, near.c);
  else if (near.kind === 'board') openSheet('บอร์ดนัดพิจารณาคดีประจำวัน', `<pre>${esc(new Date().toLocaleDateString('th-TH', { dateStyle: 'full' }))}\n\n${esc(CASE.caseNo)}\n${esc(CASE.title)}\n\nห้องพิจารณาคดีที่ ๑ · สืบพยานโจทก์และพยานจำเลย</pre><p class="small muted">วันนัดในเกมใช้วันที่ของอุปกรณ์ (ฉากจำลอง) · ${esc(CASE.realCourtNote)}</p>`);
  else if (near.kind === 'info' && near.it) toast(lab(near.it.label));
}
$('actBtn').onclick = () => { if (!G.input || !G.input.editing) doAct(); };
/** หยิบ/วาง/พลิกเอกสาร (F) */
function doPick() {
  if (G.mode !== 'court' || isModal()) return;
  const D = G.docs;
  if (D.held) { D.putBack(G.me); G.player.enabled = true; return; }
  const it = D.near(G.player.pos); if (!it) return;
  if (D.pick(it, G.me) === 'tablet') { openLibrary(); return; }
  G.player.enabled = false;
}
const isModal = () => ['pause', 'settings', 'draft', 'sheet', 'disc', 'roleSel', 'rotate'].some(id => !$(id).classList.contains('hide'));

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
  if (st.witness && st.witness === ROLES[S.role].wid) B.push('<p class="small"><b>ท่านอยู่ที่คอกพยานในขั้นนี้</b> — ตามลำดับการพิจารณา คู่ความและศาลเป็นผู้ถาม (ป.วิ.พ. ม.117) ข้อเท็จจริงที่ท่านยืนยันได้แสดงด้านบนตามที่คำพิพากษาสรุปไว้</p>');
  B.push(`<p class="small muted">ที่มา: ${esc(CASE.caseNo)} · ${esc(CASE.source.dataset)} (${esc(CASE.source.license)}) · ${esc(CASE.anonymised)}</p>`);
  $('hBody').innerHTML = B.join(''); $('hBody').scrollTop = 0;
  const A = [];
  if (S.step > 0) A.push(['ย้อนกลับ', () => go(S.step - 1), 'ghost']);
  const am = st.witness && mods.askMode(st.witness, S.role); if (am) A.push([`ถามพยาน (${am.label})`, () => openQA(st.witness), 'gold']);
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
  const meSpeak = st.speaker === 'self' || (st.speaker === 'judge' && S.role === 'judge') || (st.speaker === ROLES[S.role].wid);
  const spk = meSpeak ? null : G.npcs[st.speaker];
  G.focus = spk ? spk.root : G.me.root;
  for (const [k, c] of Object.entries(G.npcs)) c.setExpression(c.root === G.focus ? 'serious' : k === 'dw1' && st.id === 'judgment' ? 'worried' : 'listen', 0.5);
}
/** ทางเดินจากที่นั่งไปคอกพยาน: ออกจากแถว → ช่องประตูราวกั้น → คอกพยาน (ตำแหน่งจากผังห้องจริงในฉาก) */
function boxPath(from) {
  const C = G.world.court1, pts = [];
  if (from.z > C.gateZ) pts.push({ x: from.x, z: C.gateZ + 0.9 }, { x: C.cx, z: C.gateZ + 0.9 });
  pts.push({ x: C.cx, z: C.gateZ - 0.6 }, { x: C.cx, z: C.boxZ + 0.8 }, { x: C.cx, z: C.boxZ });
  return pts;
}
function walkTo(ch, pts, done) { ch.path = pts.slice(); ch.pathDone = done; ch.seat = null; ch.stand(); }
function sendToBox(wid) {
  const s = G.world.seats.find(x => x.id === 'witness');
  if (wid === ROLES[S.role].wid) { G.player.sitAt(s); toast('ท่านขึ้นเบิกความที่คอกพยาน (ตามขั้นตอนการพิจารณา)'); return; }
  const ch = G.npcs[wid]; if (!ch || ch.seat === s) return;
  walkTo(ch, boxPath(ch.root.position), () => { ch.root.position.set(s.x, s.y, s.z); ch.root.rotation.y = s.rot; ch.sit(0.46); ch.seat = s; });
}
function returnWitness(wid) {
  if (wid === ROLES[S.role].wid) { const h = mySeat(); if (h) G.player.sitAt(h); return; }
  const ch = G.npcs[wid]; if (!ch || !ch.home || ch.seat === ch.home) return; const home = ch.home;
  walkTo(ch, boxPath(home).reverse().slice(1).concat([{ x: home.x, z: home.z }]), () => { ch.root.position.set(home.x, home.y, home.z); ch.root.rotation.y = home.rot; ch.sit(0.46); ch.seat = home; });
}
function stepNpc(ch, dt) {
  if (!ch.path || !ch.path.length) return;
  const p = ch.root.position, t = ch.path[0], dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz), sp = 1.2;
  if (d < 0.05) { ch.path.shift(); if (!ch.path.length) { ch.path = null; ch.state = 'stand'; ch.speed = 0; const f = ch.pathDone; ch.pathDone = null; f && f(); } return; }
  const m = Math.min(d, sp * dt); p.x += dx / d * m; p.z += dz / d * m; p.y = G.world.phys.groundAt(p.x, p.z, p.y + 0.3);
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
function snapshot() { const st = G.steps && G.steps[S.step], P = G.player; return Object.assign({}, S, { at: Date.now(), stepTitle: st ? st.title : 'ยังไม่เริ่มการพิจารณา', court: pickedCourt && pickedCourt.name, pos: P && !P.seat ? { x: +P.pos.x.toFixed(2), y: +P.pos.y.toFixed(2), z: +P.pos.z.toFixed(2), yaw: +P.yaw.toFixed(3) } : null, weather: G.env ? G.env.state.kind : null }); }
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
// Esc ในหน้าแผนที่ (ในอาคารใช้ระบบปุ่มที่เปลี่ยนได้)
addEventListener('keydown', e => { if (e.code !== 'Escape' || G.mode === 'court') return; if (!$('pause').classList.contains('hide')) show('pause', false); else if (!isModal()) openPause(); });
$('pResume').onclick = () => show('pause', false);
$('pRestart').onclick = () => { if (confirm('เริ่มเกมใหม่? ความคืบหน้าที่ยังไม่บันทึกจะหายไป')) { show('pause', false); restart(false); } };
/** ออก: เมื่อเปิดอยู่ในหน้าเว็บไซต์หลัก (แท็บเดิม) ให้ปิดเกมกลับไปหน้าเดิม · เปิดตรงให้ไปหน้าแรก */
function exitGame() {
  if (S && G.mode === 'court') autosave();
  stopSpeech(); if (G.env) G.env.audioStop && G.env.audioStop();
  if (window.parent !== window) { try { window.parent.postMessage({ tll: 'game-exit' }, location.origin); return; } catch (e) {} }
  location.href = '/';
}
$('pExit').onclick = () => { if (confirm('ออกจากเกมและกลับไปหน้าเว็บไซต์? (บันทึกเกมอัตโนมัติแล้ว)')) exitGame(); };
document.querySelectorAll('a[href="/"]').forEach(a => a.addEventListener('click', e => { if (window.parent !== window) { e.preventDefault(); exitGame(); } }));
$('pSave').onclick = () => autosave(true);
$('pSettings').onclick = () => openSettings();
$('pCase').onclick = () => openSheet('ข้อมูลคดีและแหล่งที่มา', `<p><b>${esc(CASE.caseNo)}</b> — ${esc(CASE.title)}</p><p class="small">${esc(CASE.realCourtNote)}</p><p class="small">${esc(CASE.lawNote)}</p>
  <p class="small">ที่มา: <a href="${esc(CASE.source.url)}" target="_blank" rel="noopener" style="color:#9cc7ff">${esc(CASE.source.dataset)}</a> แถว ${CASE.source.row} (${esc(CASE.source.license)}) · ${esc(CASE.anonymised)}</p>
  <h3>คำพิพากษาฉบับเต็ม</h3><pre>${esc(CASE.fullText)}</pre>`);
$('pHelp').onclick = () => openSheet('วิธีเล่น', `<ol><li>เลือกจังหวัดบนแผนที่ แล้วกดเข้าสู่ศาลที่เปิดให้เล่น (ศาลที่พิจารณาคดีอาญาชั้นต้น)</li><li>เลือกบทบาท 1 ใน 8 บทบาท</li>
  <li>เดินเข้าอาคารศาลไปยังห้องพิจารณาคดีที่ ๑ (ประตูเปิดด้วย E หรือปุ่มโต้ตอบ) แล้วนั่งที่ที่นั่งของบทบาท</li><li>เอกสารบนโต๊ะเป็นกระดาษจริงในฉาก: เดินเข้าใกล้แล้วกด F (✋) เพื่อหยิบ · A/D หรือ ←/→ หรือแตะ/ปัดกระดาษเพื่อพลิกหน้า · กด F อีกครั้งเพื่อวางคืน</li>
  <li>บันไดสองข้างโถงและลิฟต์ฝั่งขวาขึ้นชั้น ๒ (ห้องผู้พิพากษา ห้องสมุดคำพิพากษา ห้องประชุม)</li><li>ในขั้นสืบพยาน คู่ความและศาลกด “ถามพยาน” แล้วพิมพ์หรือพูดคำถาม (ต้องเข้าสู่ระบบ)</li><li>ร่างคำพิพากษาหรือคำแถลงปิดคดี แล้วเปรียบเทียบกับผลคดีจริง</li></ol>
  <h3>ที่มาของข้อมูลและเครื่องมือ</h3><p class="small">ตัวละคร: MakeHuman (CC0) · เครื่องมือ 3 มิติ: three.js (MIT) · ฟอนต์: TH Sarabun New · ขอบเขตจังหวัด: OpenGISData-Thailand (CC BY 4.0) · คดีและคลังคำพิพากษา: ชุดข้อมูล korakot/deka-bulk (CC0) · ตัวบทและรายชื่อศาล: ฐานข้อมูลกฎหมายของเว็บไซต์ · อาคาร ยานพาหนะ ต้นไม้ ท้องฟ้า สร้างด้วยโค้ดของโครงการ (แบบจำลองทั่วไป ไม่ใช่อาคารจริงของศาลใด)</p>
  <p class="small muted">${esc(touch ? 'จอสัมผัส: จอยสติ๊กใช้เดิน ลากบนจอเพื่อหมุนกล้อง สองนิ้วเพื่อซูม · ย้าย/ปรับขนาดปุ่มได้ในตั้งค่า' : keyHelp())}</p>`);
function restart(toRoles) {
  stopSpeech(); show('qa', false); show('hearing', false); show('draft', false);
  if (G.docs && G.docs.held) { G.docs.putBack(G.me); G.player.enabled = true; }
  const role = S ? S.role : null; store.del(SAVE_KEY);
  if (G.mode !== 'court' || toRoles || !role) { S = null; show('hud', false); G.mode = 'map'; if (toRoles) chooseRole(); else goMap(); return; }
  S = { v: 1, role, step: -1, qa: { pw1: [], dw1: [] }, draft: {}, at: Date.now() };
  for (const w of ['pw1', 'dw1']) { const ch = G.npcs[w]; if (ch && ch.home) { ch.path = null; const h = ch.home; ch.root.position.set(h.x, h.y, h.z); ch.root.rotation.y = h.rot; ch.sit(0.46); ch.seat = h; } }
  if (G.player.seat) G.player.standUp(); spawn(role); toast('เริ่มเกมใหม่แล้ว');
}
// เปลี่ยนบทบาทเมื่ออยู่ในอาคารแล้ว: โหลดหน้าใหม่ (ล้างฉากทั้งหมด) แล้วเข้าอาคารด้วยบทบาทใหม่
document.querySelectorAll('.role').forEach(b => b.addEventListener('click', e => { if (G.scene && S && S.role !== b.dataset.r) { e.stopImmediatePropagation(); store.set(SAVE_KEY, { v: 1, role: b.dataset.r, step: -1, qa: { pw1: [], dw1: [] }, draft: {}, at: Date.now(), stepTitle: 'ยังไม่เริ่มการพิจารณา', court: pickedCourt && pickedCourt.name }); location.reload(); } }, true));

/* ---------- ตั้งค่า ---------- */
function applyLook() { canvas.style.filter = cfg.bright === 1 && cfg.contrast === 1 ? '' : `brightness(${cfg.bright}) contrast(${cfg.contrast})`; if (G.env) G.env.exposure = cfg.exposure; }
function applyEnv() { if (!G.env) return; G.env.setWeather(cfg.weather); G.env.state.hour = cfg.tod === 'real' ? null : +cfg.tod; }
function openSettings() {
  show('settings'); const seg = $('qSeg');
  const upd = () => { seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.q === cfg.q)); $('qDesc').textContent = QUAL[cfg.q].desc + (G.scene ? ' · จำนวนคนเดิน หญ้า รถ และความละเอียดเท็กซ์เจอร์ มีผลเมื่อเข้าอาคารครั้งถัดไป' : ''); };
  seg.querySelectorAll('button').forEach(b => b.onclick = () => { cfg.q = b.dataset.q; saveCfg(); applyQuality(); upd(); }); upd();
  const rng = (id, k, f) => { const el = $(id); el.value = cfg[k]; el.oninput = e => { cfg[k] = +e.target.value; saveCfg(); f && f(); }; };
  rng('sBright', 'bright', applyLook); rng('sContrast', 'contrast', applyLook); rng('sExpo', 'exposure', applyLook);
  rng('sVol', 'vol', () => { if (lawAudio) lawAudio.volume = cfg.vol; if (G.env) G.env.setVolume(cfg.vol * 0.6); });
  rng('sSens', 'sens', () => { if (G.player) G.player.sens = cfg.sens; });
  $('sNpcVoice').checked = cfg.npcVoice; $('sNpcVoice').onchange = e => { cfg.npcVoice = e.target.checked; saveCfg(); if (!cfg.npcVoice) stopSpeech(); };
  $('sWeather').value = cfg.weather; $('sWeather').onchange = e => { cfg.weather = e.target.value; saveCfg(); applyEnv(); };
  $('sTod').value = cfg.tod; $('sTod').onchange = e => { cfg.tod = e.target.value; saveCfg(); applyEnv(); };
  $('sPerf').checked = cfg.perf; $('sPerf').onchange = e => { cfg.perf = e.target.checked; saveCfg(); show('perf', cfg.perf); };
  $('sAutoRes').checked = cfg.autoRes; $('sAutoRes').onchange = e => { cfg.autoRes = e.target.checked; saveCfg(); if (!cfg.autoRes) { resScale = 1; applyQuality(); } };
  renderKeys(); renderTouchCfg();
}
/* เปลี่ยนปุ่มคีย์บอร์ด */
function renderKeys() {
  const box = $('keyList'); if (!G.input || touch) { box.innerHTML = '<p class="small muted">' + (touch ? 'อุปกรณ์จอสัมผัส: ใช้ปุ่มบนจอ (ปรับตำแหน่งได้ด้านล่าง)' : 'เปลี่ยนปุ่มได้เมื่อเข้าอาคารศาลแล้ว') + '</p>'; return; }
  const A = mods.ACTIONS; box.innerHTML = Object.keys(A).map(a => `<div class="krow"><span>${esc(A[a])}</span><button class="btn ghost kb" data-a="${a}">${esc((G.input.map[a] || []).map(mods.keyName).join(' / ') || '—')}</button></div>`).join('') + '<div class="row end"><button class="btn ghost" id="kReset">คืนค่าปุ่มเริ่มต้น</button></div>';
  box.querySelectorAll('.kb').forEach(b => b.onclick = () => { b.textContent = 'กดปุ่มที่ต้องการ… (Esc = ยกเลิก)'; G.input.listen(b.dataset.a, () => { renderKeys(); $('ctlHelp').textContent = keyHelp(); }); });
  $('kReset').onclick = () => { G.input.resetKeys(); renderKeys(); $('ctlHelp').textContent = keyHelp(); };
}
/* ปุ่มบนจอสัมผัส */
function renderTouchCfg() {
  const box = $('touchCfg'); show(box, touch && !!G.input); if (!touch || !G.input) return; const c = G.input.touchCfg;
  $('tScale').value = c.scale; $('tScale').oninput = e => { c.scale = +e.target.value; G.input.saveTouch(); };
  $('tOpacity').value = c.opacity; $('tOpacity').oninput = e => { c.opacity = +e.target.value; G.input.saveTouch(); };
  $('tSwap').checked = c.swap; $('tSwap').onchange = e => { c.swap = e.target.checked; G.input.saveTouch(); };
  $('tEdit').onclick = () => { show('settings', false); show('pause', false); G.input.setEditing(true); show('tDone'); show('touchUi'); show('joy'); show('actBtn'); toast('ลากปุ่มไปยังตำแหน่งที่ต้องการ แล้วกด “เสร็จสิ้น”'); };
  $('tReset').onclick = () => { c.pos = {}; c.scale = 1; c.opacity = 0.85; c.swap = false; G.input.saveTouch(); renderTouchCfg(); };
}
$('tDone').onclick = () => { G.input.setEditing(false); show('tDone', false); toast('บันทึกตำแหน่งปุ่มแล้ว'); };
$('sClose').onclick = () => show('settings', false);

/* ---------- ห้องสมุดคำพิพากษา (ค้นในเกม) ---------- */
let DEKA = null, DKV = null;
const DB_RAW = 'https://raw.githubusercontent.com/buycanthrphriphrm186-sketch/JFCPA/claude/legal-ai-website-system-4h1org/thai-law-library/db/deka/';
const DEKA_IDX = DB_RAW + 'index.json.gz';
async function gzJson(url) { const r = await fetch(url, { cache: 'force-cache' }); if (!r.ok) throw new Error('HTTP ' + r.status); return JSON.parse(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text()); }
async function loadDeka() {
  if (DEKA) return DEKA;
  DEKA = await gzJson(DEKA_IDX); DEKA.byOff = new Map(DEKA.recs.map(r => [r[5], r])); return DEKA;
}
/* ค้นด้วยคำสำคัญในเนื้อหา: ใช้ดัชนีคำเดียวกับเว็บไซต์หลัก (db/deka/kw ตัดคำด้วย PyThaiNLP จากย่อสั้น + ส่วนต้นของคำพิพากษา) */
const DK_PREFIX = ['การ', 'กล', 'ความ', 'ผู้', 'ข้อ', 'โดย'], shardCache = {};
function dekaTerms(q, V) {
  const parts = q.toLowerCase().replace(/[“”"'(),.]/g, ' ').trim().split(/\s+/).filter(Boolean), terms = [];
  for (const w of parts) {
    const group = [];
    if (V[w]) { group.push(w); for (const pf of DK_PREFIX) if (V[pf + w]) group.push(pf + w); }
    else {
      for (const t in V) { if (group.length >= 12) break; if (t.includes(w)) group.push(t); }
      if (group.length) { terms.push(group.sort((x, y) => V[y][1] - V[x][1])); continue; }
      let i = 0; const found = [];
      while (i < w.length) { let best = ''; for (let j = Math.min(w.length, i + 30); j > i + 1; j--) if (V[w.slice(i, j)]) { best = w.slice(i, j); break; } if (best) { found.push(best); i += best.length; } else i++; }
      if (found.length && found.join('').length >= w.length * 0.6) { found.forEach(f => terms.push([f])); continue; }
    }
    if (group.length) terms.push(group);
  }
  return terms;
}
async function dekaKeyword(q) {
  if (!DKV) DKV = await gzJson(DB_RAW + 'kw/vocab.json.gz');
  const V = DKV.v, groups = dekaTerms(q, V); if (!groups.length) return { rows: [], terms: [] };
  const sets = [];
  for (const g of groups) {
    const s = new Set();
    for (const t of g) { const sh = V[t][0]; if (!shardCache[sh]) shardCache[sh] = await gzJson(DB_RAW + 'kw/p' + String(sh).padStart(2, '0') + '.json.gz'); let prev = -1; for (const d of (shardCache[sh][t] || '').split(',')) if (d) { prev += parseInt(d, 16); s.add(prev); } }
    sets.push(s);
  }
  const score = new Map(); for (const s of sets) for (const r of s) score.set(r, (score.get(r) || 0) + 1);
  const all = [...score.keys()], exact = all.filter(r => score.get(r) === sets.length);
  const list = (exact.length ? exact : all).sort((a, b) => (score.get(b) - score.get(a)) || (b - a));
  return { rows: list, exact: exact.length > 0, terms: groups.map(g => g.slice(0, 4)) };
}
function openLibrary() {
  openSheet('ห้องสมุดคำพิพากษาศาลฎีกา', `<p class="small"><span class="lab real">ข้อมูลจริง</span> คำพิพากษาและคำสั่งศาลฎีกาที่เผยแพร่ 133,254 รายการ จากชุดข้อมูล korakot/deka-bulk (CC0) ซึ่งรวบรวมจาก deka.supremecourt.or.th · ข้อความที่เปิดอ่านดึงจากชุดข้อมูลโดยตรง ไม่ผ่าน AI</p>
    <p class="small"><span class="lab sim">ฉากจำลอง</span> คดีที่ใช้เล่นในห้องพิจารณาคดีคือ ${esc(CASE.caseNo)} — การดำเนินกระบวนพิจารณาในเกมเป็นการจำลอง</p>
    <div class="row"><input id="libQ" class="inp" placeholder="คำสำคัญ เช่น ฉ้อโกง · เลขคดี เช่น 3121/2552 · ปี พ.ศ. · ชื่อกฎหมาย เช่น ป.อ. หรือ พ.ร.บ.จราจรทางบก" autocomplete="off"><button class="btn gold" id="libGo">ค้นหา</button></div>
    <div id="libOut" class="small muted">พิมพ์คำค้นแล้วกดค้นหา</div>`);
  const go = async () => {
    const q = $('libQ').value.trim(); if (!q) return; const out = $('libOut'); out.textContent = 'กำลังโหลดดัชนีคำพิพากษา…';
    try {
      const D = await loadDeka(), yr = /^\d{4}$/.test(q) ? +q : null, isNo = /\d+\/\d{4}/.test(q), lawLike = /^(ป\.|พ\.ร\.|ประมวล|พระราช|รัฐธรรมนูญ|ธรรมนูญ)/.test(q), li = lawLike ? D.laws.map((l, i) => (l[0].includes(q) || l[1].includes(q) ? i : -1)).filter(i => i >= 0) : [];
      let res = [], how = '';
      let total = 0; // ใหม่ไปเก่า · นับจำนวนที่พบทั้งหมดจริง แสดง 60 รายการแรก
      for (let k = D.recs.length - 1; k >= 0; k--) { const r = D.recs[k]; if ((yr ? r[2] === yr : r[1].includes(q)) || (li.length && r[6].some(x => li.includes(x[0])))) { total++; if (res.length < 60) res.push(r); } }
      if (res.length) how = yr ? 'ตามปี พ.ศ.' : li.length ? 'ตามกฎหมายที่อ้างถึง' : 'ตามเลขคดี';
      if (!res.length && !yr && !isNo) {
        out.textContent = 'กำลังค้นคำสำคัญในเนื้อหาคำพิพากษา…';
        const k = await dekaKeyword(q); total = k.rows.length;
        res = k.rows.slice(0, 60).map(o => D.byOff.get(o)).filter(Boolean);
        how = 'คำสำคัญในเนื้อหา: ' + k.terms.map(g => g.join(' / ')).join(' + ') + (k.exact ? '' : ' (ไม่มีฉบับที่มีครบทุกคำ แสดงฉบับที่มีบางคำ)');
      }
      out.innerHTML = res.length ? `<p>พบ ${total.toLocaleString('th-TH')} รายการ${total > 60 ? ' (แสดง 60 รายการแรก)' : ''} · ${esc(how)}</p>` + res.map(r => `<button class="libRow" data-o="${r[5]}"><b>${esc(D.types[r[3]] || '')} ที่ ${esc(r[1])}</b><span>${r[6].slice(0, 4).map(x => esc((D.laws[x[0]] || ['-'])[0] + (x[1] ? ' ม.' + x[1] : ''))).join(' · ')}</span></button>`).join('') : '<p>ไม่พบรายการที่ตรงกับคำค้น</p>';
      out.querySelectorAll('.libRow').forEach(b => b.onclick = () => openDeka(+b.dataset.o));
    } catch (e) { out.textContent = 'โหลดดัชนีไม่สำเร็จ: ' + (e.message || e) + ' — ตรวจสอบการเชื่อมต่ออินเทอร์เน็ต'; }
  };
  $('libGo').onclick = go; $('libQ').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') go(); };
}
async function openDeka(off) {
  const out = $('libOut'); out.textContent = 'กำลังเปิดคำพิพากษา…';
  try {
    const r = await fetch(`https://datasets-server.huggingface.co/rows?dataset=korakot/deka-bulk&config=default&split=train&offset=${off}&length=1`); if (!r.ok) throw new Error('HTTP ' + r.status);
    const row = (await r.json()).rows[0].row;
    openSheet(`${row.doc_type || 'คำพิพากษาศาลฎีกา'} ที่ ${row.case_no}`, `<p class="small"><span class="lab real">ข้อความจริงจากชุดข้อมูล</span> korakot/deka-bulk แถว ${off} (CC0) · ต้นทาง deka.supremecourt.or.th</p>
      ${row.short_text ? `<h3>ย่อสั้น</h3><pre>${esc(row.short_text)}</pre>` : ''}<h3>ฉบับเต็ม</h3><pre>${esc(row.long_text || '(ชุดข้อมูลไม่มีข้อความฉบับเต็ม)')}</pre>
      <div class="row"><button class="btn ghost" id="libBack">กลับไปค้นหา</button></div>`);
    $('libBack').onclick = openLibrary;
  } catch (e) { out.textContent = 'เปิดคำพิพากษาไม่สำเร็จ: ' + (e.message || e); }
}

/* ---------- หน้าต่างข้อความ ---------- */
function openSheet(t, html) { $('shTitle').textContent = t; $('shBody').innerHTML = html; show('sheet'); $('shBody').scrollTop = 0; }
function closeSheet() { show('sheet', false); }
$('shClose').onclick = closeSheet;

/* ---------- เอกสารในมือ: แตะ/ปัดกระดาษเพื่อพลิกหน้า ---------- */
let swipe = null;
canvas.addEventListener('pointerdown', e => { if (G.docs && G.docs.held) swipe = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener('pointerup', e => {
  if (!swipe || !G.docs || !G.docs.held) return; const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y, quick = performance.now() - swipe.t < 450; swipe = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) && quick) G.docs.flip(dx < 0 ? 1 : -1);
  else if (Math.hypot(dx, dy) < 8) G.docs.tap((e.clientX / innerWidth) * 2 - 1);
});

/* ---------- แนวนอน: ล็อกจอ (ถ้าเบราว์เซอร์อนุญาต) หรือแจ้งให้หมุนเครื่อง ---------- */
function checkOrient() {
  const need = touch && G.mode === 'court' && innerHeight > innerWidth * 1.05;
  show('rotate', need);
}
// ค่าขนาดจอบางเบราว์เซอร์อัปเดตหลังเหตุการณ์ resize/orientationchange — ตรวจซ้ำในเฟรมถัดไปและทุก 0.5 วิในลูปหลัก
addEventListener('resize', () => { checkOrient(); requestAnimationFrame(checkOrient); });
addEventListener('orientationchange', () => setTimeout(checkOrient, 250));
function tryLock() { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} }

/* ---------- ตัววัดประสิทธิภาพ (FPS / หน่วยความจำ / draw calls) + ปรับความละเอียดอัตโนมัติ ---------- */
let resScale = 1, fpsAcc = 0, fpsN = 0, fpsT = 0, lowT = 0, highT = 0;
function perfTick(dt) {
  fpsAcc += dt; fpsN++; fpsT += dt; if (fpsT < 0.5) return;
  const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; fpsT = 0;
  if (cfg.autoRes) {
    if (fps < 40) { lowT++; highT = 0; } else if (fps > 56) { highT++; lowT = 0; } else { lowT = highT = 0; }
    if (lowT >= 4 && resScale > 0.55) { resScale = Math.max(0.55, resScale - 0.1); applyQuality(); lowT = 0; }
    if (highT >= 10 && resScale < 1) { resScale = Math.min(1, resScale + 0.1); applyQuality(); highT = 0; }
  }
  if (!cfg.perf) return;
  const I = renderer.info, mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB' : 'ไม่รองรับ';
  $('perf').textContent = `FPS ${fps.toFixed(0)} · ความละเอียด ${Math.round(resScale * 100)}% · draw ${I.render.calls} · tri ${(I.render.triangles / 1000).toFixed(0)}k · geo ${I.memory.geometries} · tex ${I.memory.textures} · JS ${mem} · ${cfg.q}`;
}

/* ---------- ลูปหลัก ---------- */
const clock = new THREE.Clock(), LOOK = new THREE.Vector3();
let saveT = 0, locT = 0, orT = 0;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta()); G.t += dt;
  if (document.hidden) return;
  if (G.mode === 'map' || G.mode === 'boot') { if (G.map) G.map.render(dt, G.t); return; }
  if (G.mode !== 'court') return;
  const paused = !$('pause').classList.contains('hide') || !$('settings').classList.contains('hide') || !$('rotate').classList.contains('hide');
  const D = G.docs;
  if (!paused) {
    G.input.enabled = !isModal() && !G.input.editing;
    G.player.enabled = G.input.enabled && !D.held;
    if (D.held && G.input.enabled) { if (G.input.take('left')) D.flip(-1); if (G.input.take('right')) D.flip(1); }
    else { G.input.take('left'); G.input.take('right'); }
    G.player.update(dt); G.player.ctl.self.y0 = G.player.pos.y;
    if (G.focus) { G.focus.getWorldPosition(LOOK); LOOK.y += 1.45; }
    const pp = G.player.pos;
    for (const c of Object.values(G.npcs)) {
      stepNpc(c, dt);
      // มองผู้พูดระหว่างพิจารณา · นอกเวลาพิจารณาหันมองผู้เล่นที่เดินเข้าใกล้
      if (S.step >= 0 && G.focus && c.root !== G.focus) c.lookTarget = LOOK;
      else { const q = c.root.position, d = Math.hypot(pp.x - q.x, pp.z - q.z); c.lookTarget = d < 3.5 && Math.abs(pp.y - q.y) < 1.5 ? new THREE.Vector3(pp.x, pp.y + (G.player.seat ? 1.15 : 1.55), pp.z) : null; }
      c.update(dt);
    }
    G.crowd.update(dt, G.t, G.player, G.env); for (const n of G.crowd.list) n.ch.update(dt);
    G.me.update(dt);
    const now = new Date(), zone = G.world.where(pp), inside = G.world.inside(pp);
    G.world.update(dt, G.t, pp, now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }), G.env);
    G.env.update(dt, G.t, G.cam, pp, inside, zone.id);
    G.traffic.update(dt, G.env.day < 0.3);
    D.update(dt);
    // เจ้าหน้าที่รักษาความปลอดภัย: เริ่มการพิจารณาเมื่อเข้าห้องพิจารณาคดีที่ ๑
    if (S.role === 'security' && S.step < 0 && zone.id === 'court1') { toast('ท่านเข้าประจำห้องพิจารณาคดีที่ ๑ แล้ว — เริ่มการพิจารณา'); startHearing(0); }
    locT -= dt; if (locT < 0) { locT = 0.3; $('hudLoc').textContent = zone.label; }
    saveT += dt; if (saveT > 20) { saveT = 0; autosave(); }
    near = isModal() || D.held ? null : findNear(); nearDoc = isModal() || D.held || G.player.seat ? null : D.near(pp);
    const hold = D.info(), pk = (G.input.map.pick || ['KeyF']).map(mods.keyName)[0], ak = (G.input.map.act || ['KeyE']).map(mods.keyName)[0];
    const lines = [];
    if (hold) lines.push(`${hold.title} · หน้า ${hold.page}/${hold.pages} · ${touch ? 'แตะซ้าย/ขวาหรือปัดเพื่อพลิก · ✋ วางคืน' : 'A/D หรือ ←/→ พลิกหน้า · ' + pk + ' วางคืน'}`);
    else { if (near) lines.push((near.kind === 'info' || touch ? '' : ak + ' — ') + near.label); if (nearDoc) lines.push((touch ? '✋ ' : pk + ' — ') + (nearDoc.tablet ? 'เปิดแท็บเล็ตค้นคำพิพากษา' : 'หยิบ: ' + nearDoc.a.label)); }
    $('prompt').textContent = lines.join('\n'); show('prompt', lines.length > 0);
    show('actBtn', (!!near && touch && near.kind !== 'info') || (!!G.input.editing && touch));
    if (near) $('actBtn').textContent = near.label.replace(/ \(.*/, '').slice(0, 28);
    const tp = $('tPick'); if (tp) tp.classList.toggle('hide', !(nearDoc || hold || G.input.editing));
  }
  orT -= dt; if (orT < 0) { orT = 0.5; checkOrient(); }
  perfTick(dt);
  renderer.render(G.scene, G.cam);
}

boot();
/* ตัวช่วยทดสอบอัตโนมัติ (เปิดเฉพาะเมื่อมี ?test=1) */
if (new URLSearchParams(location.search).get('test') === '1') window.__cs = { G, get S() { return S; }, ROLES, onProvince, enterCourt, go, openQA, openDraft, showResult, openPause, openSettings, doAct, doPick, findNear, openLibrary, openDeka, exitGame, COURTS: () => COURTS, MAP: () => MAP, cfg };
