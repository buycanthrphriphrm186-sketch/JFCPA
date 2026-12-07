/* ศาลจำลอง — เอกสารจริงในฉาก (ไม่ใช่หน้าต่างป๊อปอัป)
 * กระดาษ A4 วางบนโต๊ะ (มองเห็นข้อความหน้าแรก) → เดินเข้าใกล้ กด F/ปุ่มหยิบ → ตัวละครเอื้อมมือหยิบ → กระดาษลอยขึ้นมาอยู่หน้ากล้องให้อ่าน
 * พลิกหน้า: ←/→ หรือแตะครึ่งซ้าย/ขวาของกระดาษ (มีแอนิเมชันพลิก) · กด F อีกครั้ง = วางคืนที่เดิม
 * เนื้อหา: มาจากคำพิพากษาศาลฎีกาจริงของคดี (ชุดข้อมูล korakot/deka-bulk) เท่านั้น · เอกสารที่เป็นแบบร่างในเกมมีคำว่า "จำลอง" กำกับชัดเจน
 */
import * as THREE from 'three';
import { FONT } from './gfx.js';

const AX_Z = new THREE.Vector3(0, 0, 1);
const PW = 1240, PH = 1754, MARGIN = 120;
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
/** ตัดบรรทัดภาษาไทยตามคำ (Intl.Segmenter) */
function wrap(g, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    const words = seg ? [...seg.segment(para)].map(s => s.segment) : [...para]; let line = '';
    for (const w of words) { const t = line + w; if (g.measureText(t).width > maxW && line) { out.push(line); line = w.trimStart(); } else line = t; }
    out.push(line);
  }
  return out;
}
/** จัดหน้าเอกสาร: คืนรายการหน้า (canvas) */
function paginate(doc) {
  const pages = [], fs = 44, lh = 66;
  let c, g, y;
  const newPage = () => {
    c = document.createElement('canvas'); c.width = PW; c.height = PH; g = c.getContext('2d');
    g.fillStyle = '#fbfaf4'; g.fillRect(0, 0, PW, PH); g.fillStyle = '#16140f'; g.textBaseline = 'alphabetic';
    y = MARGIN + 20; pages.push(c);
    g.font = `400 24px ${FONT}`; g.fillStyle = '#6b6252'; g.textAlign = 'right'; g.fillText(`หน้า ${pages.length}`, PW - MARGIN, 70); g.textAlign = 'left'; g.fillStyle = '#16140f';
    if (doc.stamp) { g.save(); g.font = `700 30px ${FONT}`; g.fillStyle = 'rgba(150,20,20,.75)'; g.textAlign = 'left'; g.fillText(doc.stamp, MARGIN, 70); g.restore(); }
  };
  newPage();
  for (const b of doc.blocks) {
    if (b.t === 'title') { g.font = `700 46px ${FONT}`; g.textAlign = 'center'; for (const l of wrap(g, b.text, PW - MARGIN * 2)) { if (y > PH - MARGIN) newPage(); g.font = `700 46px ${FONT}`; g.textAlign = 'center'; g.fillText(l, PW / 2, y); y += 64; } g.textAlign = 'left'; y += 10; continue; }
    if (b.t === 'sub') { g.font = `700 ${fs}px ${FONT}`; for (const l of wrap(g, b.text, PW - MARGIN * 2)) { if (y > PH - MARGIN) newPage(); g.font = `700 ${fs}px ${FONT}`; g.fillText(l, MARGIN, y); y += lh; } y += 6; continue; }
    if (b.t === 'rule') { g.strokeStyle = '#8a7f6a'; g.lineWidth = 2; g.beginPath(); g.moveTo(MARGIN, y - 20); g.lineTo(PW - MARGIN, y - 20); g.stroke(); y += 18; continue; }
    if (b.t === 'note') { g.font = `400 26px ${FONT}`; g.fillStyle = '#5c5346'; for (const l of wrap(g, b.text, PW - MARGIN * 2)) { if (y > PH - MARGIN) newPage(); g.font = `400 26px ${FONT}`; g.fillStyle = '#5c5346'; g.fillText(l, MARGIN, y); y += 38; } g.fillStyle = '#16140f'; y += 8; continue; }
    // ย่อหน้าปกติ: ย่อหน้าแรกเยื้อง 2.5 ซม. ตามแบบหนังสือราชการ
    g.font = `400 ${fs}px ${FONT}`;
    for (const para of String(b.text).split('\n')) {
      const ls = wrap(g, '   ' + para, PW - MARGIN * 2);
      for (const l of ls) { if (y > PH - MARGIN) newPage(); g.font = `400 ${fs}px ${FONT}`; g.fillText(l, MARGIN, y); y += lh; }
      y += 10;
    }
  }
  return pages;
}

export function buildDocContent(id, CASE, steps, opt = {}) {
  const src = `ที่มา: ${CASE.caseNo} · ชุดข้อมูล ${CASE.source.dataset} แถว ${CASE.source.row} (${CASE.source.license}) · ${CASE.anonymised}`;
  if (id === 'indict') return { title: 'สำเนาคำฟ้อง', stamp: 'สำเนา', blocks: [{ t: 'title', text: 'คำฟ้อง (ตามที่ปรากฏในคำพิพากษา)' }, { t: 'sub', text: CASE.caseNo }, { t: 'rule' }, { t: 'p', text: CASE.indictment }, { t: 'sub', text: 'คำให้การ' }, { t: 'p', text: CASE.plea }, { t: 'rule' }, { t: 'note', text: src + ' · เอกสารนี้เป็นข้อความคำฟ้องตามที่คำพิพากษาศาลฎีกาบันทึกไว้ ไม่ใช่สำเนาคำฟ้องฉบับยื่นต่อศาลจริง' }] };
  if (id === 'exhibits') return { title: 'บัญชีพยานและเอกสาร', blocks: [{ t: 'title', text: 'พยานบุคคลและพยานเอกสารในคดี' }, { t: 'sub', text: CASE.caseNo }, { t: 'rule' },
    ...CASE.witnesses.map(w => ({ t: 'p', text: `${w.label} (ฝ่าย${w.side}) — ${w.grounded}` })), { t: 'sub', text: 'พยานเอกสาร' }, ...CASE.exhibits.map(x => ({ t: 'p', text: `เอกสารหมาย ${x.id} ${x.title}: ${x.text}` })), { t: 'rule' }, { t: 'note', text: src + ' · สรุปตามที่คำพิพากษาบันทึกไว้' }] };
  if (id === 'file') return { title: 'สำนวนคดี', blocks: [{ t: 'title', text: 'สำนวนคดี' }, { t: 'sub', text: CASE.caseNo }, { t: 'sub', text: 'เรื่อง ' + CASE.title }, { t: 'rule' }, { t: 'sub', text: 'ข้อเท็จจริงโดยสรุป' }, ...CASE.facts.map(f => ({ t: 'p', text: '• ' + f })), { t: 'sub', text: 'คำฟ้อง' }, { t: 'p', text: CASE.indictment }, { t: 'sub', text: 'คำให้การ' }, { t: 'p', text: CASE.plea }, { t: 'rule' }, { t: 'note', text: CASE.realCourtNote }, { t: 'note', text: src }] };
  if (id === 'record') return { title: 'รายงานกระบวนพิจารณา (จำลอง)', stamp: 'แบบร่างจำลองในเกม', blocks: [{ t: 'title', text: 'รายงานกระบวนพิจารณา' }, { t: 'note', text: 'เอกสารนี้สร้างขึ้นในเกมจากลำดับขั้นตอนการพิจารณาของฉากจำลอง ไม่ใช่รายงานกระบวนพิจารณาจริงของศาล' }, { t: 'sub', text: CASE.caseNo }, { t: 'rule' }, ...(steps || []).map((s, i) => ({ t: 'p', text: `ขั้นที่ ${i + 1}: ${s.title}` }))] };
  if (id === 'summons') { const w = opt.role === 'witness', d = new Date().toLocaleDateString('th-TH', { dateStyle: 'long' });
    return { title: w ? 'หมายเรียกพยาน (จำลอง)' : 'หมายนัดจำเลย (จำลอง)', stamp: 'เอกสารจำลองในเกม — ไม่ใช่แบบพิมพ์ของศาล', blocks: [{ t: 'title', text: w ? 'หมายเรียกพยาน' : 'หมายนัด' }, { t: 'note', text: 'เอกสารนี้สร้างขึ้นในเกมเพื่อการศึกษา ไม่ใช่หมายของศาลจริง และไม่ใช้แบบพิมพ์ของศาล' }, { t: 'sub', text: (opt.court || '') + ' (อาคารจำลอง)' }, { t: 'sub', text: 'คดีจำลองจาก ' + CASE.caseNo }, { t: 'rule' },
      { t: 'p', text: w ? `ด้วยคดีนี้ ฝ่ายโจทก์อ้างท่าน (ผู้เสียหาย) เป็นพยาน ให้ท่านมาศาลเพื่อเบิกความในวันที่ ${d} (วันที่ของอุปกรณ์) ณ ห้องพิจารณาคดีที่ ๑ ในเกม` : `ให้จำเลยมาศาลตามวันนัดสืบพยาน วันที่ ${d} (วันที่ของอุปกรณ์) ณ ห้องพิจารณาคดีที่ ๑ ในเกม` },
      { t: 'sub', text: 'ข้อหาตามฟ้อง (ตามที่ปรากฏในคำพิพากษา)' }, { t: 'p', text: CASE.indictment }, { t: 'rule' }, { t: 'note', text: src }] }; }
  if (id === 'judgment') return { title: 'คำพิพากษาฉบับเต็ม', blocks: [{ t: 'title', text: CASE.caseNo }, { t: 'sub', text: CASE.title }, { t: 'rule' }, { t: 'p', text: CASE.fullText }, { t: 'rule' }, { t: 'note', text: src }] };
  return null;
}

export class Docs {
  constructor(scene, world, cam) {
    this.scene = scene; this.W = world; this.cam = cam; this.items = []; this.held = null; this.anim = null;
    this.paperGeo = new THREE.BoxGeometry(0.21, 0.002, 0.297);
  }
  /** วางเอกสารทุกจุดที่อาคารกำหนด (world.docs) */
  place(CASE, steps, opt = {}) {
    this.CASE = CASE; this.steps = steps;
    for (const a of this.W.docs) {
      if (opt.only ? a.id !== opt.only : a.id === 'summons') continue;
      if (this.items.some(it => it.a === a)) continue;
      if (a.id === 'deka') { this.items.push({ a, tablet: true }); this.tablet(a); continue; }
      const doc = buildDocContent(a.id, CASE, steps, opt); if (!doc) continue;
      const it = { a, doc, pages: null, page: 0 }; this.items.push(it);
      it.pages = paginate(doc); it.tex = it.pages.map(c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
      const g = new THREE.Group(); g.position.set(a.x, a.y, a.z); g.rotation.y = a.ry;
      // ปึกกระดาษ (ความหนาตามจำนวนหน้า) + หน้าแรกที่อ่านได้ขณะวางบนโต๊ะ
      const n = Math.min(12, it.pages.length), stack = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.0012 * n, 0.297), new THREE.MeshStandardMaterial({ color: 0xf3f1e8, roughness: 0.9 })); stack.position.y = 0.0006 * n; stack.castShadow = true; g.add(stack);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297), new THREE.MeshStandardMaterial({ map: it.tex[0], roughness: 0.85 })); top.rotation.x = -Math.PI / 2; top.position.y = 0.0012 * n + 0.0005; g.add(top);
      if (a.id === 'file') { const cover = new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.004, 0.32), new THREE.MeshStandardMaterial({ color: 0x2c4f7c, roughness: 0.7 })); cover.position.y = -0.001; g.add(cover); }
      this.scene.add(g); it.g = g; it.top = top; it.stack = stack; it.n = n;
    }
  }
  tablet(a) {
    const g = new THREE.Group(); g.position.set(a.x, a.y, a.z); g.rotation.y = a.ry;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.008, 0.25), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.3, metalness: 0.4 })); b.position.y = 0.004; g.add(b);
    const c = document.createElement('canvas'); c.width = 340; c.height = 500; const x = c.getContext('2d'); x.fillStyle = '#0e1a2b'; x.fillRect(0, 0, 340, 500); x.fillStyle = '#e3bd5a'; x.font = `700 40px ${FONT}`; x.textAlign = 'center'; x.fillText('ค้นคำพิพากษา', 170, 200); x.fillStyle = '#cfd8e3'; x.font = `400 28px ${FONT}`; x.fillText('133,254 ฉบับ', 170, 250); x.fillText('แตะเพื่อเปิด', 170, 300);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.22), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.6 })); s.rotation.x = -Math.PI / 2; s.position.y = 0.0085; g.add(s);
    this.scene.add(g);
  }
  near(p) { let best = null, bd = 1.35; for (const it of this.items) { const a = it.a, d = Math.hypot(p.x - a.x, p.z - a.z); if (d < bd && Math.abs(p.y + 0.9 - a.y) < 1.2) { bd = d; best = it; } } return best; }
  /** หยิบ: ตัวละครเอื้อมมือ 0.45 วิ → กระดาษเคลื่อนจากโต๊ะมาหน้ากล้อง */
  pick(it, ch) {
    if (this.held || this.anim) return; if (it.tablet) return 'tablet';
    ch.reach = 1; this.held = it; it.page = 0; it.top.material.map = it.tex[0];
    if (!it.readM) it.readM = new THREE.MeshBasicMaterial({ map: it.tex[0], toneMapped: false }); it.deskM = it.top.material; it.readM.map = it.tex[0]; it.top.material = it.readM;
    const from = it.g.position.clone(), fq = it.g.quaternion.clone(); this.scene.attach(it.g);
    this.anim = { t: 0, dur: 0.75, from, fq, to: 'cam', it };
  }
  putBack(ch) {
    const it = this.held; if (!it || this.anim) return; ch.reach = 1;
    this.anim = { t: 0, dur: 0.6, to: 'desk', it, from: it.g.position.clone(), fq: it.g.quaternion.clone() };
  }
  flip(dir) {
    const it = this.held; if (!it || this.anim || this.flipA) return false; const np = it.page + dir; if (np < 0 || np >= it.pages.length) return false;
    // แผ่นที่กำลังพลิก (หมุนรอบขอบซ้าย)
    const leaf = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297), new THREE.MeshBasicMaterial({ map: it.tex[dir > 0 ? it.page : np], side: THREE.DoubleSide, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.x = 0.105; leaf.add(m); leaf.position.set(-0.105, 0.0012 * it.n + 0.002, 0);
    if (dir < 0) leaf.quaternion.setFromAxisAngle(AX_Z, Math.PI);
    it.g.add(leaf); if (dir > 0) it.top.material.map = it.tex[np]; this.flipA = { leaf, t: 0, dir, np, it }; return true;
  }
  /** ตำแหน่งอ่าน: ห่างกล้อง 0.37 ม. หันหน้าเข้าหากล้อง */
  readPose(out, q) {
    const c = this.cam; c.updateMatrixWorld(); out.set(0, -0.01, -0.37).applyMatrix4(c.matrixWorld);
    q.copy(c.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
  }
  update(dt) {
    const A = this.anim, P = new THREE.Vector3(), Q = new THREE.Quaternion();
    if (A) {
      A.t += dt; const k = Math.min(1, A.t / A.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, it = A.it;
      if (A.to === 'cam') this.readPose(P, Q); else { P.set(it.a.x, it.a.y, it.a.z); Q.setFromEuler(new THREE.Euler(0, it.a.ry, 0)); }
      const lift = Math.sin(k * Math.PI) * (A.to === 'cam' ? 0.15 : 0.1);
      it.g.position.lerpVectors(A.from, P, e); it.g.position.y += lift; it.g.quaternion.slerpQuaternions(A.fq, Q, e);
      if (k >= 1) { if (A.to === 'desk') { this.held = null; it.page = 0; if (it.deskM) it.top.material = it.deskM; it.top.material.map = it.tex[0]; } this.anim = null; }
    } else if (this.held) { this.readPose(P, Q); this.held.g.position.copy(P); this.held.g.quaternion.copy(Q); }
    const F = this.flipA;
    if (F) { // แผ่นพลิกรอบขอบซ้ายของกระดาษ 180° ใน 0.45 วินาที
      F.t += dt; const k = Math.min(1, F.t / 0.45), e = k * k * (3 - 2 * k), ang = (F.dir > 0 ? e : 1 - e) * Math.PI;
      F.leaf.quaternion.setFromAxisAngle(AX_Z, ang); F.leaf.position.y = 0.0012 * F.it.n + 0.002 + Math.sin(ang) * 0.002;
      if (k >= 1) { F.it.g.remove(F.leaf); F.leaf.children[0].material.dispose(); F.it.page = F.np; F.it.top.material.map = F.it.tex[F.np]; this.flipA = null; }
    }
  }
  /** แตะที่กระดาษ: ครึ่งซ้าย = ย้อน ครึ่งขวา = ถัดไป */
  tap(ndcX) { if (!this.held) return false; return this.flip(ndcX < 0 ? -1 : 1); }
  info() { const it = this.held; return it ? { title: it.doc.title, page: it.page + 1, pages: it.pages.length } : null; }
}
