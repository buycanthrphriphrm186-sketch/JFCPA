/* ศาลจำลอง — ฉากอาคารศาล (สร้างด้วยโค้ดทั้งหมด ไม่มีโมเดลภายนอก)
 * หมายเหตุความถูกต้อง: อาคารนี้ออกแบบตามลักษณะทั่วไปของอาคารศาลยุติธรรมไทย (อาคารคอนกรีตหลังคาทรงไทยซ้อนชั้น เสาหน้ามุข บันไดทางขึ้น)
 * ไม่ใช่การจำลองแบบอาคารจริงของศาลใดศาลหนึ่ง · ผังห้องพิจารณาคดีตามองค์ประกอบที่ระบุในโจทย์
 * หน่วย: เมตร · แกน x ตะวันออก, z ใต้ (ด้านหน้าอาคาร = +z), y ขึ้น
 */
import * as THREE from 'three';

const M = {}; // materials cache
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function noise(g, w, h, a, col) { for (let i = 0; i < w * h / 40; i++) { g.fillStyle = col.replace('A', (Math.random() * a).toFixed(3)); g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }
function mats() {
  if (M.ready) return M;
  const std = (o) => new THREE.MeshStandardMaterial(o);
  M.grass = std({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#5d7d3a'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.35, 'rgba(30,60,10,A)'); noise(g, w, h, 0.25, 'rgba(160,190,90,A)'); }, [60, 60]), roughness: 1 });
  M.asphalt = std({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#3b3d40'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.4, 'rgba(0,0,0,A)'); noise(g, w, h, 0.2, 'rgba(200,200,200,A)'); }, [12, 6]), roughness: 0.95 });
  M.paving = std({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b9b2a4'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(80,70,60,.45)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } noise(g, w, h, 0.12, 'rgba(0,0,0,A)'); }, [20, 10]), roughness: 0.9 });
  M.wall = std({ color: 0xeee6d6, roughness: 0.85 });
  M.wallIn = std({ color: 0xf1ece2, roughness: 0.9 });
  M.trim = std({ color: 0xffffff, roughness: 0.6 });
  M.gold = std({ color: 0xc9a227, metalness: 0.85, roughness: 0.3 });
  M.roof = std({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#7a2e22'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 3); for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 2, h); }, [20, 6]), roughness: 0.8, side: THREE.DoubleSide });
  M.roofEdge = std({ color: 0x24508c, roughness: 0.6 });
  M.glass = std({ color: 0x223344, metalness: 0.6, roughness: 0.15, transparent: true, opacity: 0.55 });
  M.marble = std({ map: canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#e8e3da'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,110,100,.18)'; for (let i = 0; i < 40; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - .5) * 120; y += (Math.random() - .5) * 120; g.lineTo(x, y); } g.stroke(); } g.strokeStyle = 'rgba(90,80,70,.35)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); }, [10, 10]), roughness: 0.35 });
  M.carpet = std({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#6e1f24'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.3, 'rgba(0,0,0,A)'); }, [8, 8]), roughness: 1 });
  M.wood = std({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#6b4226'; g.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${40 + Math.random() * 30},${20 + Math.random() * 15},8,${0.25 + Math.random() * 0.3})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + (Math.random() - .5) * 20, w * .7, y + (Math.random() - .5) * 20, w, y); g.stroke(); } }, [1, 1]), roughness: 0.55 });
  M.woodDark = std({ color: 0x3d2414, roughness: 0.5 });
  M.leather = std({ color: 0x5a1a14, roughness: 0.6 });
  M.metal = std({ color: 0xb4b9bf, metalness: 0.5, roughness: 0.35 });
  M.black = std({ color: 0x151515, roughness: 0.6 });
  M.white = std({ color: 0xf4f4f4, roughness: 0.7 });
  M.line = std({ color: 0xf2f2f2, roughness: 0.8 });
  M.yellow = std({ color: 0xe8c22a, roughness: 0.8 });
  M.ceiling = std({ color: 0xfaf8f2, roughness: 1 });
  M.ready = true; return M;
}

/** แผ่นป้ายข้อความ (ภาษาไทย) */
function sign(text, w, h, opt = {}) {
  const pxW = 1024, pxH = Math.round(1024 * h / w);
  const t = canvasTex(pxW, pxH, (g, W, H) => {
    g.fillStyle = opt.bg || '#1f3a5f'; g.fillRect(0, 0, W, H);
    if (opt.border !== false) { g.strokeStyle = opt.borderColor || '#c9a227'; g.lineWidth = Math.max(6, H * 0.05); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, W - g.lineWidth, H - g.lineWidth); }
    g.fillStyle = opt.color || '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = String(text).split('\n'), fs = Math.min(H / (lines.length + 0.6) * 0.8, opt.fs || 999);
    g.font = `${opt.weight || 700} ${fs}px "Sarabun","Noto Sans Thai","Leelawadee UI",sans-serif`;
    lines.forEach((l, i) => { let f = fs; while (g.measureText(l).width > W * 0.92 && f > 10) { f -= 2; g.font = `${opt.weight || 700} ${f}px "Sarabun","Noto Sans Thai","Leelawadee UI",sans-serif`; } g.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * fs * 1.25); });
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: opt.glow ? 0xffffff : 0x000000, emissiveMap: opt.glow ? t : null, emissiveIntensity: opt.glow ? 0.35 : 0 }));
  return m;
}

export class World {
  constructor(scene, quality) {
    this.scene = scene; this.q = quality; this.colliders = []; this.doors = []; this.seats = []; this.zones = []; this.interact = []; this.updaters = [];
    this.group = new THREE.Group(); scene.add(this.group); mats();
  }
  box(w, h, d, mat, x, y, z, opt = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z);
    m.castShadow = !!opt.cast; m.receiveShadow = opt.receive !== false; (opt.parent || this.group).add(m);
    if (opt.solid) this.colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: y, y1: y + h, name: opt.name || '' });
    return m;
  }
  solid(x0, z0, x1, z1, name) { const c = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0: 0, y1: 3, name }; this.colliders.push(c); return c; }
  add(o) { this.group.add(o); return o; }

  build(info) {
    const B = this;
    this.info = info;
    this.ground(); this.parking(); this.building(info); this.lobby(info); this.courtroom(info);
    return this;
  }

  ground() {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), M.grass); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; this.add(g);
    // ถนนหน้าศาล + ลานจอดรถ + ทางเดิน
    const road = new THREE.Mesh(new THREE.PlaneGeometry(240, 12), M.asphalt); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, 46); road.receiveShadow = true; this.add(road);
    for (let x = -110; x < 110; x += 8) this.box(4, 0.005, 0.18, M.yellow, x, 0.012, 46);
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(10, 16), M.paving); walk.rotation.x = -Math.PI / 2; walk.position.set(0, 0.015, 8); this.add(walk);
    // รั้วรอบ (ขอบเขตเดินได้)
    this.solid(-60, 39.5, 60, 40.2, 'fence'); this.solid(-60, -60, -59, 40, 'fence'); this.solid(59, -60, 60, 40, 'fence'); this.solid(-60, -60, 60, -59, 'fence');
    for (let x = -60; x <= 60; x += 2.5) { if (Math.abs(x - 22) < 4) continue; this.box(0.12, 1.4, 0.12, M.white, x, 0, 39.8); }
    this.box(120, 0.08, 0.08, M.white, 0, 1.35, 39.8); this.box(120, 0.08, 0.08, M.white, 0, 0.7, 39.8);
    // เสาธงชาติไทย (แถบแดง-ขาว-น้ำเงิน-ขาว-แดง สัดส่วน 1:1:2:1:1)
    this.box(0.18, 12, 0.18, M.metal, -9, 0, 14, { solid: true, name: 'flagpole' });
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.8, 12, 4), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, map: canvasTex(270, 180, (g) => { const c = ['#a51931', '#f4f5f8', '#2d2a4a', '#f4f5f8', '#a51931'], hs = [30, 30, 60, 30, 30]; let y = 0; c.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, y, 270, hs[i]); y += hs[i]; }); }) }));
    flag.position.set(-7.6, 10.9, 14); this.add(flag); this.flag = flag;
    this.updaters.push((dt, t) => { const p = flag.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 1.35; p.setZ(i, Math.sin(t * 3 + x * 2.2) * 0.12 * x / 2.7); } p.needsUpdate = true; });
    // ต้นไม้ (ทรงพุ่มอย่างง่าย)
    const trunk = new THREE.MeshStandardMaterial({ color: 0x5b4030 }), leaf = new THREE.MeshStandardMaterial({ color: 0x3f6b2a, roughness: 1 });
    const trees = [[-30, 30], [-40, 18], [30, 30], [42, 16], [-48, -10], [48, -12], [-30, -40], [30, -40], [-52, 30], [52, 30]];
    for (const [x, z] of trees) { this.box(0.4, 2.4, 0.4, trunk, x, 0, z, { solid: true }); const s = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 1), leaf); s.position.set(x, 3.8, z); s.castShadow = true; this.add(s); }
  }

  parking() {
    // ลานจอดรถด้านหน้าซ้าย: ช่องจอด 2.5 × 5 ม. · ช่องสงวนสำหรับผู้พิพากษาติดอาคาร
    const lot = new THREE.Mesh(new THREE.PlaneGeometry(34, 22), M.asphalt); lot.rotation.x = -Math.PI / 2; lot.position.set(-26, 0.012, 22); lot.receiveShadow = true; this.add(lot);
    for (let i = 0; i <= 12; i++) { this.box(0.1, 0.005, 5, M.line, -41.5 + i * 2.5, 0.014, 14); this.box(0.1, 0.005, 5, M.line, -41.5 + i * 2.5, 0.014, 30); }
    const res = sign('ที่จอดรถ\nผู้พิพากษา', 1.4, 0.9, { bg: '#7a1d1d' }); res.position.set(-40.25, 1.6, 11.3); this.add(res);
    this.box(0.08, 1.2, 0.08, M.metal, -40.25, 0, 11.35);
    const res2 = sign('ที่จอดรถ\nผู้มาติดต่อราชการ', 1.6, 0.9, { bg: '#1f3a5f' }); res2.position.set(-25, 1.6, 33.0); res2.rotation.y = Math.PI; this.add(res2); this.box(0.08, 1.2, 0.08, M.metal, -25, 0, 33.05);
    this.zones.push({ id: 'judgeParking', x: -40.25, z: 14, r: 2, label: 'ช่องจอดรถผู้พิพากษา' });
    // รถยนต์ (รูปทรงทั่วไป ไม่มียี่ห้อ)
    const carCols = [0x1c1c1c, 0xdcdcdc, 0x7d8a96, 0x5a1414, 0x1d2f4f, 0xb8b8b0];
    const spots = [[-40.25, 14, 0], [-35.25, 14, 1], [-30.25, 14, 2], [-22.75, 30, 3], [-15.25, 30, 4], [-37.75, 30, 5]];
    for (const [x, z, k] of spots) this.car(x, z, carCols[k]);
  }
  car(x, z, color) {
    const g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.35 });
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 4.4), body); lower.position.y = 0.6; g.add(lower);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 2.3), M.glass); cab.position.set(0, 1.25, -0.2); g.add(cab);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.06, 2.0), body); roof.position.set(0, 1.56, -0.25); g.add(roof);
    const wheel = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 18); wheel.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[-0.85, 1.4], [0.85, 1.4], [-0.85, -1.4], [0.85, -1.4]]) { const w = new THREE.Mesh(wheel, M.black); w.position.set(wx, 0.34, wz); g.add(w); }
    const lamp = new THREE.MeshStandardMaterial({ color: 0xfff6d0, emissive: 0x332a10 }); for (const lx of [-0.6, 0.6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.05), lamp); l.position.set(lx, 0.75, 2.21); g.add(l); }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.position.set(x, 0, z); this.add(g); this.solid(x - 0.95, z - 2.25, x + 0.95, z + 2.25, 'car');
  }

  building(info) {
    // ตัวอาคาร 2 ชั้นบนฐานยก 1.2 ม. · ด้านหน้า z = 0 · ภายในเปิดโล่งสำหรับโถงชั้นล่างและห้องพิจารณาคดี
    const W = 40, D = 34, H = 9.5, base = 1.2, z0 = 0, z1 = -D;
    this.box(W + 2, base, D + 2, M.wall, 0, 0, z1 / 2); // ฐาน
    // บันไดหน้าอาคาร (เดินขึ้นได้: ใช้ทางลาดซ่อน)
    for (let i = 0; i < 6; i++) this.box(10 - i * 0.3, 0.2, 0.35, M.trim, 0, i * 0.2, 2.9 - i * 0.35);
    this.ramp = { x0: -5, x1: 5, z0: 0.95, z1: 3.1, y0: 0, y1: base };
    // ผนังภายนอก (หนา 0.3) — ด้านหน้ามีช่องประตูกลาง 3 ม.
    const wallH = H, y = base;
    this.box(W / 2 - 1.5, wallH, 0.3, M.wall, -(W / 4 + 0.75), y, z0, { solid: true, name: 'front' });
    this.box(W / 2 - 1.5, wallH, 0.3, M.wall, (W / 4 + 0.75), y, z0, { solid: true, name: 'front' });
    this.box(3, wallH - 3, 0.3, M.wall, 0, y + 3, z0);
    this.box(0.3, wallH, D, M.wall, -W / 2, y, z1 / 2, { solid: true }); this.box(0.3, wallH, D, M.wall, W / 2, y, z1 / 2, { solid: true });
    this.box(W, wallH, 0.3, M.wall, 0, y, z1, { solid: true });
    // หน้าต่างแนวตั้ง (กระจกสีเข้ม + กรอบขาว)
    for (let fl = 0; fl < 2; fl++) for (let i = -8; i <= 8; i++) { if (Math.abs(i) < 2) continue; const wx = i * 2.2; const w = this.box(1.2, 2.2, 0.06, M.glass, wx, y + 1.1 + fl * 4.4, z0 + 0.17); this.box(1.4, 0.12, 0.12, M.trim, wx, y + 1.0 + fl * 4.4, z0 + 0.2); }
    // มุขหน้า: เสา 6 ต้น + หน้าจั่วซ้อน 2 ชั้นแบบไทย
    for (const cx of [-5, -3, -1.2, 1.2, 3, 5]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 7.6, 20), M.trim); c.position.set(cx, base + 3.8, 2.4); c.castShadow = true; this.add(c); this.colliders.push({ x0: cx - 0.35, x1: cx + 0.35, z0: 2.05, z1: 2.75, y0: 0, y1: 9, name: 'col' }); const cap = this.box(0.9, 0.3, 0.9, M.gold, cx, base + 7.6, 2.4); }
    this.box(12, 0.6, 4, M.trim, 0, base + 7.6, 1.6); // คานรับหน้าจั่ว
    this.gable(0, base + 8.2, 3.6, 12, 4.2, 0.6); this.gable(0, base + 9.6, 2.9, 8.5, 3.2, 0.5);
    // หลังคาจั่วหลักซ้อนชั้น (ทรงไทยประยุกต์)
    this.roofBlock(0, y + wallH, z1 / 2, W + 2, D + 2, 4.5);
    this.roofBlock(0, y + wallH + 2.8, z1 / 2, W * 0.55, D * 0.75, 3.2);
    // ป้ายชื่อศาลเหนือประตู
    const nm = sign(info.courtName, 9, 1.1, { bg: '#1b2b44' }); nm.position.set(0, base + 7.0, 2.62); this.add(nm);
    // ตราชู (สัญลักษณ์ความยุติธรรม) ที่หน้าจั่ว
    const em = this.scales(0.9); em.position.set(0, base + 10.0, 3.85); this.add(em);
    // ประตูกระจกเลื่อนอัตโนมัติ
    this.slideDoor(0, base, z0, 3);
    // ป้ายหน้าศาลระดับพื้นดิน
    const st = sign(info.courtName + '\n' + info.courtNameEn, 6, 1.6, { bg: '#2c2c2c' }); st.position.set(9, 1.4, 12); st.rotation.y = -0.25; this.add(st); this.box(6.2, 0.5, 0.5, M.trim, 9, 0, 11.9, { solid: true });
  }
  gable(x, y, z, w, h, d) {
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(0, h); s.lineTo(w / 2, 0); s.lineTo(-w / 2, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); const m = new THREE.Mesh(g, M.roofEdge); m.position.set(x, y, z - d); m.castShadow = true; this.add(m);
    // ช่อฟ้า-ใบระกาอย่างง่าย: ขอบสีทอง
    const edge = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.3 });
    for (const sgn of [-1, 1]) { const len = Math.hypot(w / 2, h); const b = new THREE.Mesh(new THREE.BoxGeometry(len + 0.6, 0.18, 0.12), edge); b.position.set(x + sgn * w / 4, y + h / 2, z + 0.06); b.rotation.z = -sgn * Math.atan2(h, w / 2); this.add(b); }
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 1.1, 8), edge); tip.position.set(x, y + h + 0.45, z + 0.06); tip.rotation.z = 0.35; this.add(tip);
  }
  roofBlock(x, y, z, w, d, h) {
    const geo = new THREE.BufferGeometry(), hw = w / 2, hd = d / 2, r = Math.min(hw, hd) * 0.55;
    const v = [-hw, 0, hd, hw, 0, hd, hw, 0, -hd, -hw, 0, -hd, -hw + r, h, 0, hw - r, h, 0];
    const idx = [0, 1, 5, 0, 5, 4, 2, 3, 4, 2, 4, 5, 1, 2, 5, 3, 0, 4];
    geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex(idx);
    const uv = [0, 0, 1, 0, 0, 0, 1, 0, 0.3, 1, 0.7, 1]; geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, M.roof); m.position.set(x, y, z); m.castShadow = true; this.add(m);
    this.box(w + 0.3, 0.25, 0.25, M.roofEdge, x, y - 0.1, z + hd); this.box(w + 0.3, 0.25, 0.25, M.roofEdge, x, y - 0.1, z - hd);
  }
  scales(s) {
    // ตราชู: เสากลาง คาน และจานสองข้าง (สัญลักษณ์ทั่วไปของความยุติธรรม)
    const g = new THREE.Group(), m = M.gold;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04 * s, 0.06 * s, 1.2 * s, 12), m); post.position.y = 0.6 * s; g.add(post);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.25 * s, 0.32 * s, 0.12 * s, 20), m); g.add(base);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.3 * s, 0.05 * s, 0.05 * s), m); beam.position.y = 1.15 * s; g.add(beam);
    for (const sx of [-0.6, 0.6]) {
      for (const k of [-0.12, 0.12]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.006 * s, 0.006 * s, 0.5 * s, 4), m); c.position.set((sx + k * 0.6) * s, 0.92 * s, 0); c.rotation.z = -k * 0.5; g.add(c); }
      const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.12 * s, 0.06 * s, 20, 1, true), m); pan.material = m; pan.position.set(sx * s, 0.68 * s, 0); g.add(pan);
    }
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.07 * s, 12, 8), m); top.position.y = 1.25 * s; g.add(top);
    return g;
  }
  slideDoor(x, y, z, w) {
    const l = this.box(w / 2, 2.6, 0.06, M.glass, x - w / 4, y, z), r = this.box(w / 2, 2.6, 0.06, M.glass, x + w / 4, y, z);
    this.box(w + 0.2, 0.15, 0.2, M.metal, x, y + 2.6, z);
    const col = this.solid(x - w / 2, z - 0.15, x + w / 2, z + 0.15, 'doorFront');
    const d = { id: 'front', label: 'ประตูทางเข้าอาคารศาล', x, z, open: 0, target: 0, auto: true, col, update: (o) => { l.position.x = x - w / 4 - o * w / 2; r.position.x = x + w / 4 + o * w / 2; col.disabled = o > 0.7; } };
    this.doors.push(d); return d;
  }
  swingDoor(id, label, x, y, z, w, sign) {
    const g1 = new THREE.Group(), g2 = new THREE.Group(); g1.position.set(x - w / 2, y, z); g2.position.set(x + w / 2, y, z);
    const leafG = new THREE.BoxGeometry(w / 2 - 0.02, 2.4, 0.07);
    const a = new THREE.Mesh(leafG, M.wood); a.position.set(w / 4, 1.2, 0); g1.add(a);
    const b = new THREE.Mesh(leafG, M.wood); b.position.set(-w / 4, 1.2, 0); g2.add(b);
    for (const [gg, sx] of [[g1, w / 2 - 0.12], [g2, -w / 2 + 0.12]]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), M.gold); h.position.set(sx, 1.1, 0.06); gg.add(h); }
    this.add(g1); this.add(g2); [a, b].forEach(m => { m.castShadow = true; });
    const col = this.solid(x - w / 2, z - 0.12, x + w / 2, z + 0.12, id);
    const d = { id, label, x, z, open: 0, target: 0, col, update: (o) => { g1.rotation.y = -o * 1.45; g2.rotation.y = o * 1.45; col.disabled = o > 0.6; } };
    if (sign) { const s0 = sign; s0.position.set(x, y + 2.75, z + 0.1); this.add(s0); }
    this.doors.push(d); return d;
  }

  lobby(info) {
    const y = 1.2, f = new THREE.Mesh(new THREE.PlaneGeometry(39.4, 33.4), M.marble); f.rotation.x = -Math.PI / 2; f.position.set(0, y + 0.01, -17); f.receiveShadow = true; this.add(f);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(39.4, 33.4), M.ceiling); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, y + 4.5, -17); this.add(ceil);
    // โคมไฟเพดาน
    for (let ix = -3; ix <= 3; ix++) for (let iz = 0; iz < 3; iz++) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.3), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff7e0, emissiveIntensity: 1.2 })); p.position.set(ix * 5, y + 4.47, -3 - iz * 4.5); this.add(p); }
    // ผนังกั้นโถงกับห้องพิจารณาคดี (z = -15) เว้นช่องประตูกลาง 2.4 ม.
    this.box(18.3, 4.5, 0.25, M.wallIn, -10.35, y, -15, { solid: true }); this.box(18.3, 4.5, 0.25, M.wallIn, 10.35, y, -15, { solid: true }); this.box(2.4, 2.1, 0.25, M.wallIn, 0, y + 2.4, -15);
    // จุดตรวจความปลอดภัย (ซุ้มเครื่องตรวจโลหะ) + โต๊ะเจ้าหน้าที่
    this.box(0.15, 2.3, 0.6, M.metal, -0.75, y, -2.5, { solid: true }); this.box(0.15, 2.3, 0.6, M.metal, 0.75, y, -2.5, { solid: true }); this.box(1.65, 0.2, 0.6, M.metal, 0, y + 2.3, -2.5);
    this.box(2.2, 0.95, 0.7, M.woodDark, 2.6, y, -3.2, { solid: true });
    const sec = sign('จุดตรวจความปลอดภัย', 2.2, 0.45, { bg: '#24364f' }); sec.position.set(0, y + 2.85, -2.2); this.add(sec);
    // เคาน์เตอร์ประชาสัมพันธ์
    this.box(4.5, 1.05, 0.9, M.wood, -9, y, -6, { solid: true }); this.box(4.6, 0.06, 1.0, M.marble, -9, y + 1.05, -6);
    const pr = sign('ประชาสัมพันธ์', 2.6, 0.5, { bg: '#24364f' }); pr.position.set(-9, y + 2.6, -6.6); this.add(pr);
    // ม้านั่งรอ
    for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) this.bench(sx * 11, y, -8 - i * 2, Math.PI, 3.2);
    // บอร์ดนัดความประจำวัน (แสดงคดีจำลองนี้เท่านั้น)
    const brd = sign(info.boardText, 4.6, 2.8, { bg: '#f7f4ea', color: '#1b1b1b', borderColor: '#5b3a1e', weight: 600 }); brd.position.set(9.5, y + 1.9, -14.85); this.add(brd);
    this.interact.push({ id: 'board', x: 9.5, z: -14.2, r: 1.8, label: 'อ่านบอร์ดนัดพิจารณาคดีประจำวัน' });
    // ป้ายชี้ทาง + ประตูห้องพิจารณาคดี
    this.swingDoor('court1', 'ประตูห้องพิจารณาคดีที่ ๑', 0, y, -15, 2.4, sign('ห้องพิจารณาคดีที่ ๑', 2.6, 0.45, { bg: '#5b1a1a' }));
    // พื้นที่ระดับฐานอาคาร (ใช้คำนวณความสูงพื้น)
    this.floorRect = { x0: -20, x1: 20, z0: -34, z1: 0.95, y };
    this.zones.push({ id: 'lobby', x0: -20, x1: 20, z0: -15, z1: 0, label: 'โถงชั้นล่าง' });
  }
  bench(x, y, z, rot, len) {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.45), M.wood); seat.position.y = 0.45; g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(len, 0.5, 0.06), M.wood); back.position.set(0, 0.75, 0.21); g.add(back);
    for (const lx of [-len / 2 + 0.1, len / 2 - 0.1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.4), M.woodDark); l.position.set(lx, 0.225, 0); g.add(l); }
    g.position.set(x, y, z); g.rotation.y = rot; g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); this.add(g);
    const c = Math.abs(Math.sin(rot)) > 0.5; this.solid(x - (c ? 0.25 : len / 2), z - (c ? len / 2 : 0.25), x + (c ? 0.25 : len / 2), z + (c ? len / 2 : 0.25), 'bench');
    return g;
  }
  chair(x, y, z, rot, opt = {}) {
    const g = new THREE.Group(), mat = opt.mat || M.leather, h = opt.high ? 1.25 : 0.85;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.5), mat); seat.position.y = 0.46; g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.55, h - 0.5, 0.08), mat); back.position.set(0, 0.5 + (h - 0.5) / 2, 0.23); g.add(back);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), M.metal); leg.position.y = 0.21; g.add(leg);
    g.position.set(x, y, z); g.rotation.y = rot; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); this.add(g); return g;
  }
  table(x, y, z, w, d, label) {
    this.box(w, 0.06, d, M.wood, x, y + 0.74, z); this.box(w - 0.1, 0.72, 0.05, M.woodDark, x, y, z - d / 2 + 0.04);
    for (const sx of [-1, 1]) this.box(0.06, 0.74, d - 0.1, M.woodDark, x + sx * (w / 2 - 0.05), y, z);
    this.solid(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 'table');
    if (label) { const s = sign(label, 0.9, 0.22, { bg: '#ffffff', color: '#111', borderColor: '#333' }); s.position.set(x, y + 0.92, z - d / 2 + 0.08); s.rotation.x = -0.25; this.add(s); }
    // ไมโครโฟนตั้งโต๊ะ
    const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.35, 6), M.black); mic.position.set(x + 0.2, y + 0.95, z); mic.rotation.x = 0.4; this.add(mic);
  }

  courtroom(info) {
    const y = 1.2, z0 = -15.13, z1 = -33.8;
    this.zones.push({ id: 'courtroom', x0: -20, x1: 20, z0: z1, z1: z0, label: 'ห้องพิจารณาคดีที่ ๑' });
    // พื้นพรม + ผนังไม้บุผนังส่วนล่าง
    const cp = new THREE.Mesh(new THREE.PlaneGeometry(39.4, 18.5), M.carpet); cp.rotation.x = -Math.PI / 2; cp.position.set(0, y + 0.02, (z0 + z1) / 2); cp.receiveShadow = true; this.add(cp);
    // ผนังข้างห้องพิจารณา (ห้องกว้าง 21 ม.) + ไม้บุผนังส่วนล่าง
    for (const sx of [-1, 1]) { this.box(0.25, 4.5, 18.7, M.wallIn, sx * 10.6, y, (z0 + z1) / 2, { solid: true }); this.box(0.06, 1.2, 18.4, M.wood, sx * 10.45, y, (z0 + z1) / 2); }
    this.box(21, 1.2, 0.08, M.wood, 0, y, z1 + 0.18);
    // ไฟในห้อง
    for (let ix = -2; ix <= 2; ix++) for (let iz = 0; iz < 3; iz++) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.3), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dc, emissiveIntensity: 1.2 })); p.position.set(ix * 4.5, y + 4.47, -18 - iz * 5); this.add(p); }
    // ที่นั่งประชาชน (ด้านหลัง)
    this.galleryRows = [];
    for (let r = 0; r < 4; r++) for (const sx of [-1, 1]) { const z = -17.2 - r * 1.25; this.bench(sx * 4.2, y, z, 0, 5.5); this.galleryRows.push({ x: sx * 4.2, z, len: 5.5 }); }
    // คอกกั้น + ประตูเล็ก
    this.box(8.6, 0.95, 0.1, M.wood, -5.6, y, -22.6, { solid: true }); this.box(8.6, 0.95, 0.1, M.wood, 5.6, y, -22.6, { solid: true });
    this.box(8.8, 0.06, 0.16, M.woodDark, -5.6, y + 0.95, -22.6); this.box(8.8, 0.06, 0.16, M.woodDark, 5.6, y + 0.95, -22.6);
    // โต๊ะคู่ความ: การจัดวางฝั่งโจทก์/ฝั่งจำเลยในเกมนี้เป็นการจัดเพื่อการเล่น ไม่ได้อ้างว่าตรงกับผังของทุกศาล
    this.table(5.2, y, -24.8, 3.2, 0.9, 'โจทก์'); this.table(-5.2, y, -24.8, 3.2, 0.9, 'ทนายจำเลย');
    this.chair(4.5, y, -24.0, 0, { mat: M.leather }); this.chair(5.9, y, -24.0, 0, { mat: M.leather });
    this.chair(-4.5, y, -24.0, 0, { mat: M.leather }); this.chair(-5.9, y, -24.0, 0, { mat: M.leather });
    // ที่นั่งจำเลย (ม้านั่งด้านหลังโต๊ะทนายจำเลย)
    this.bench(-5.2, y, -23.2, 0, 2.2);
    // คอกพยาน (กลางห้อง หันหน้าเข้าบัลลังก์)
    const wy = y; this.box(1.6, 1.05, 0.08, M.wood, 0, wy, -27.6, { solid: true }); this.box(0.08, 1.05, 1.1, M.wood, -0.8, wy, -27.1, { solid: true }); this.box(0.08, 1.05, 1.1, M.wood, 0.8, wy, -27.1, { solid: true });
    this.box(1.7, 0.05, 0.25, M.woodDark, 0, wy + 1.05, -27.6); this.chair(0, wy, -26.9, 0, { mat: M.leather });
    const wm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.4, 6), M.black); wm.position.set(0.2, wy + 1.25, -27.55); wm.rotation.x = 0.5; this.add(wm);
    const wlab = sign('คอกพยาน', 0.9, 0.2, { bg: '#fff', color: '#111', borderColor: '#333' }); wlab.position.set(0, wy + 0.85, -27.55); this.add(wlab);
    // โต๊ะเจ้าหน้าที่หน้าบัลลังก์ (ต่ำกว่าบัลลังก์)
    this.box(3.6, 0.9, 0.8, M.wood, 0, y, -29.4, { solid: true }); this.chair(-0.8, y, -29.95, Math.PI, { mat: M.leather }); this.chair(0.8, y, -29.95, Math.PI, { mat: M.leather });
    const cm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.04), M.black); cm.position.set(0.8, y + 1.1, -29.6); this.add(cm); // จอบันทึกคำเบิกความ
    // บัลลังก์: แท่นยก 0.9 ม. + โต๊ะยาว + เก้าอี้พนักสูง 3 ตัว (องค์คณะ)
    const bh = 0.9; this.benchY = y + bh;
    this.box(12, bh, 3.2, M.woodDark, 0, y, -32.1, { solid: true, name: 'dais' });
    this.box(10, 0.78, 0.12, M.wood, 0, y + bh, -31.0, { solid: true }); this.box(10.2, 0.06, 0.8, M.wood, 0, y + bh + 0.78, -31.3);
    for (const sx of [-2.2, 0, 2.2]) this.chair(sx, y + bh, -32.4, Math.PI, { high: true, mat: M.leather });
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) this.box(1.2, 0.18, 0.35, M.woodDark, sx * 6.8, y + i * 0.22, -30.9 - i * 0.3); // บันไดขึ้นบัลลังก์ด้านข้าง
    // ผนังหลังบัลลังก์: แผงไม้ + ตราชู
    this.box(12, 3.4, 0.1, M.wood, 0, y + 1, z1 + 0.25);
    const em = this.scales(1.2); em.position.set(0, y + 2.4, z1 + 0.4); this.add(em);
    // นาฬิกาแขวน (แสดงเวลาในเกม)
    const clk = sign('--:--', 0.9, 0.9, { bg: '#ffffff', color: '#111', borderColor: '#5b3a1e' }); clk.position.set(-8, y + 3.3, z1 + 0.3); this.add(clk); this.clock = clk;
    // ที่นั่ง (จุดนั่งที่ใช้ได้จริง)
    const S = (id, x, yy, z, rot, role, label) => this.seats.push({ id, x, y: yy, z, rot, role, label });
    S('judge1', 0, y + bh, -32.4, 0, 'judge', 'บัลลังก์ (ผู้พิพากษาเจ้าของสำนวน)'); S('judge2', -2.2, y + bh, -32.4, 0, 'judge2', 'บัลลังก์ (องค์คณะ)');
    S('pros', 5.9, y, -24.0, Math.PI, 'prosecutor', 'โต๊ะพนักงานอัยการ (โจทก์)'); S('def', -5.9, y, -24.0, Math.PI, 'lawyer', 'โต๊ะทนายจำเลย');
    S('pros2', 4.5, y, -24.0, Math.PI, 'any', 'ที่นั่งข้างโต๊ะโจทก์'); S('def2', -4.5, y, -24.0, Math.PI, 'any', 'ที่นั่งข้างโต๊ะทนายจำเลย');
    S('accused', -5.2, y, -23.2, Math.PI, 'accused', 'ที่นั่งจำเลย'); S('witness', 0, y, -26.9, Math.PI, 'witness', 'คอกพยาน');
    S('clerk', 0.8, y, -29.95, 0, 'clerk', 'โต๊ะเจ้าหน้าที่หน้าบัลลังก์');
    this.galleryRows.forEach((r, i) => { for (let k = 0; k < 4; k++) S('g' + i + '_' + k, r.x - r.len / 2 + 0.7 + k * 1.35, y, r.z, Math.PI, 'public', 'ที่นั่งประชาชน'); });
  }

  floorY(x, z) {
    const r = this.ramp; if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return r.y0 + (r.y1 - r.y0) * (r.z1 - z) / (r.z1 - r.z0);
    const f = this.floorRect; if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1) { if (this.benchY && x > -6 && x < 6 && z < -30.5 && z > -33.7) return this.benchY; return f.y; }
    return 0;
  }
  /** ชนกำแพง: เลื่อนตำแหน่งออกจากกล่องชน (วงกลมรัศมี r) */
  collide(p, r) {
    for (const c of this.colliders) {
      if (c.disabled) continue;
      const cx = Math.max(c.x0, Math.min(p.x, c.x1)), cz = Math.max(c.z0, Math.min(p.z, c.z1)), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 < r * r) { if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; } else { // อยู่ในกล่อง: ดันออกด้านที่ใกล้สุด
        const o = [[p.x - c.x0, -1, 0], [c.x1 - p.x, 1, 0], [p.z - c.z0, 0, -1], [c.z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; p.x += o[1] * (o[0] + r); p.z += o[2] * (o[0] + r); } }
    }
  }
  /** จุด (x,y,z) อยู่ในกล่องชนหรือไม่ (ใช้กันกล้องทะลุผนัง) */
  hit(x, y, z) {
    for (const c of this.colliders) { if (c.disabled || c.cam === false) continue; if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && y > (c.y0 || 0) && y < (c.y1 || 3)) return true; }
    if (this.floorRect) { const f = this.floorRect; if (x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1 && y > f.y + 4.4) return true; }
    return false;
  }
  update(dt, t, playerPos, clockText) {
    for (const d of this.doors) {
      if (d.auto && playerPos) d.target = Math.hypot(playerPos.x - d.x, playerPos.z - d.z) < 3.2 ? 1 : 0;
      d.open += Math.sign(d.target - d.open) * Math.min(Math.abs(d.target - d.open), dt * 1.6); d.update(d.open);
    }
    for (const f of this.updaters) f(dt, t);
    if (this.clock && clockText !== this._clk) { this._clk = clockText; const s = sign(clockText, 0.9, 0.9, { bg: '#ffffff', color: '#111', borderColor: '#5b3a1e' }); this.clock.material.map.dispose(); this.clock.material.dispose(); this.clock.material = s.material; }
  }
}
