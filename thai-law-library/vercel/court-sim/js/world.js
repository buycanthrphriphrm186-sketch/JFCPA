/* ศาลจำลอง — อาคารศาล (สร้างด้วยโค้ดทั้งหมด)
 * แบบอ้างอิง: ภาพที่ผู้ใช้แนบ (ศาลจังหวัดนราธิวาส หน้า 9, 13, 14 · ห้องพิจารณาคดี หน้า 6, 8, 12 · อาคารศาลไทยหน้า 10–11)
 *  - มุขหน้าเสากลม 6 ต้น หน้าจั่วซ้อนชั้นมีตราสัญลักษณ์ หลังคากระเบื้องสีส้มแดงทรงไทย ผนังขาว ช่องลม ป้ายหินแกรนิตดำอักษรทอง
 *  - ผังตามแบบแปลน (หน้า 14): ชั้น 1 ห้องพิจารณาคดี 1–5 โถงกลาง ห้องรับรอง ธุรการ ประชาสัมพันธ์ บริการประชาชน
 *    ชั้น 2 ห้องพิจารณาคดี 6–10 ห้องผู้พิพากษา ห้องประชุม ห้องพักผู้พิพากษา · ลานจอดรถสองข้าง รั้ว ประตู ถนนหน้าศาล
 *  - ห้องพิจารณาคดีตามแผนผังหน้า 6: ประตู · ที่นั่งโจทก์ (ซ้าย) · ที่นั่งจำเลย (ขวา) · อัยการ (ซ้าย) · ทนายจำเลย (ขวา) · คอกพยาน (กลาง)
 *    · หน้าบัลลังก์ · บัลลังก์ · ประตูผู้พิพากษา (ภาพพระบรมฉายาลักษณ์ในแผนผังไม่ได้จำลอง — ใช้กรอบตราชูแทน)
 * ความถูกต้อง: เป็น "แบบจำลอง" ตามภาพอ้างอิง ไม่ใช่แบบก่อสร้างจริง สัดส่วนและขนาดเป็นการประมาณ
 * หน่วยเมตร · ด้านหน้าอาคาร = +z · ชั้น 1 สูง Y1 · ชั้น 2 สูง Y2
 */
import * as THREE from 'three';
import { Phys } from './phys.js';
import { mats, M, Batch, GEO, sign } from './gfx.js';

export const Y1 = 1.2, Y2 = 5.7, TOP = 10.0;
const PI = Math.PI, DOOR_H = 2.4;
const NUM = ['๐', '๑', '๒', '๓', '๔', '๕', '๖', '๗', '๘', '๙'], thn = n => String(n).replace(/\d/g, d => NUM[d]);

export class World {
  constructor(scene, q = 'high') {
    this.scene = scene; this.q = q; this.phys = new Phys();
    this.doors = []; this.seats = []; this.interact = []; this.docs = []; this.zones = []; this.updaters = []; this.lights = []; this.signs = [];
    this.group = new THREE.Group(); this.group.name = 'world'; scene.add(this.group); mats();
    this.B = { ext: new Batch('ext'), int1: new Batch('int1'), int2: new Batch('int2'), furn1: new Batch('furn1'), furn2: new Batch('furn2'), site: new Batch('site') };
  }
  /* ---------- ตัวช่วยเรขาคณิต ---------- */
  bb(b, mat, x0, y0, z0, x1, y1, z1, col, opt = {}) {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (z0 > z1) [z0, z1] = [z1, z0];
    b.add(GEO.box, mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, 0, 0, x1 - x0, y1 - y0, z1 - z0, { wuv: opt.wuv ?? 2, swap: opt.swap, noShadow: opt.noShadow });
    if (col) return this.phys.box(x0, z0, x1, z1, y0, y1, col === true ? {} : col);
  }
  /** ชิ้นส่วนเฟอร์นิเจอร์ในพิกัดเฉพาะที่ (หมุนรอบแกน y ตาม rot) */
  part(b, mat, geo, ox, oy, oz, rot, lx, ly, lz, sx, sy, sz, rx = 0, rz = 0) {
    const c = Math.cos(rot), s = Math.sin(rot);
    b.add(geo, mat, ox + lx * c + lz * s, oy + ly, oz - lx * s + lz * c, rot, rx, rz, sx, sy, sz, { wuv: geo === GEO.box ? 1 : undefined });
  }
  /** ผนังตามแนวแกน x ที่ z คงที่ · gaps = [[a,b,h]] ช่องประตู (h = ความสูงช่อง) */
  wallX(b, mat, z, x0, x1, y0, y1, t, gaps = [], opt = {}) {
    let x = x0; const g = gaps.slice().sort((p, q) => p[0] - q[0]);
    for (const [a, bb, h] of g) { if (a > x) this.bb(b, mat, x, y0, z - t / 2, a, y1, z + t / 2, opt.col ?? true); if (y0 + h < y1) this.bb(b, mat, a, y0 + h, z - t / 2, bb, y1, z + t / 2, { walk: false }); x = bb; }
    if (x < x1) this.bb(b, mat, x, y0, z - t / 2, x1, y1, z + t / 2, opt.col ?? true);
  }
  wallZ(b, mat, x, z0, z1, y0, y1, t, gaps = [], opt = {}) {
    let z = z0; const g = gaps.slice().sort((p, q) => p[0] - q[0]);
    for (const [a, bb, h] of g) { if (a > z) this.bb(b, mat, x - t / 2, y0, z, x + t / 2, y1, a, opt.col ?? true); if (y0 + h < y1) this.bb(b, mat, x - t / 2, y0 + h, a, x + t / 2, y1, bb, { walk: false }); z = bb; }
    if (z < z1) this.bb(b, mat, x - t / 2, y0, z, x + t / 2, y1, z1, opt.col ?? true);
  }
  /** พื้นที่เดินได้ = สี่เหลี่ยมหักช่องเปิด (ช่องบันได ช่องลิฟต์) */
  rectsMinus(x0, z0, x1, z1, holes) {
    const out = [], xs = [x0, x1], zs = [z0, z1];
    for (const h of holes) { xs.push(Math.max(x0, Math.min(x1, h[0])), Math.max(x0, Math.min(x1, h[2]))); zs.push(Math.max(z0, Math.min(z1, h[1])), Math.max(z0, Math.min(z1, h[3]))); }
    const X = [...new Set(xs)].sort((a, b) => a - b), Z = [...new Set(zs)].sort((a, b) => a - b);
    for (let j = 0; j < Z.length - 1; j++) { let run = null;
      for (let i = 0; i < X.length - 1; i++) { const cx = (X[i] + X[i + 1]) / 2, cz = (Z[j] + Z[j + 1]) / 2, inH = holes.some(h => cx > h[0] && cx < h[2] && cz > h[1] && cz < h[3]);
        if (inH) { if (run) out.push(run); run = null; } else if (run) run[2] = X[i + 1]; else run = [X[i], Z[j], X[i + 1], Z[j + 1]]; }
      if (run) out.push(run); }
    return out;
  }
  floorMinus(x0, z0, x1, z1, y, holes, b, mat) {
    const xs = [x0, x1], zs = [z0, z1];
    for (const h of holes) { xs.push(Math.max(x0, Math.min(x1, h[0])), Math.max(x0, Math.min(x1, h[2]))); zs.push(Math.max(z0, Math.min(z1, h[1])), Math.max(z0, Math.min(z1, h[3]))); }
    const X = [...new Set(xs)].sort((a, b) => a - b), Z = [...new Set(zs)].sort((a, b) => a - b);
    for (let j = 0; j < Z.length - 1; j++) {
      let run = null;
      const flush = () => { if (run) { this.phys.floor(run[0], Z[j], run[1], Z[j + 1], y); if (b) this.bb(b, mat, run[0], y - 0.3, Z[j], run[1], y, Z[j + 1], { walk: false }, { wuv: 4 }); run = null; } };
      for (let i = 0; i < X.length - 1; i++) {
        const cx = (X[i] + X[i + 1]) / 2, cz = (Z[j] + Z[j + 1]) / 2, inH = holes.some(h => cx > h[0] && cx < h[2] && cz > h[1] && cz < h[3]);
        if (inH) flush(); else if (run) run[1] = X[i + 1]; else run = [X[i], X[i + 1]];
      }
      flush();
    }
  }
  stairsVis(b, mat, x0, x1, za, zb, yA, yB, n, axis = 'z') {
    for (let k = 1; k <= n; k++) {
      const a = za + (zb - za) * (k - 1) / n, c = za + (zb - za) * k / n, y = yA + (yB - yA) * k / n;
      if (axis === 'z') this.bb(b, mat, x0, yA, Math.min(a, c), x1, y, Math.max(a, c), false, { wuv: 1 });
      else this.bb(b, mat, Math.min(a, c), yA, x0, Math.max(a, c), y, x1, false, { wuv: 1 });
    }
  }
  railX(b, z, x0, x1, y, h = 1.0, col = true) { // ราวกันตก: เสาลูกกรง + ราวจับ
    this.bb(b, M.woodDark, x0, y + h - 0.06, z - 0.05, x1, y + h, z + 0.05, false);
    for (let x = x0; x <= x1 + 1e-6; x += 0.18) b.add(GEO.cyl8, M.white, x, y + h / 2, z, 0, 0, 0, 0.04, h, 0.04);
    if (col) this.phys.box(x0, z - 0.08, x1, z + 0.08, y, y + h + 0.1);
  }
  railZ(b, x, z0, z1, y, h = 1.0, col = true) {
    this.bb(b, M.woodDark, x - 0.05, y + h - 0.06, z0, x + 0.05, y + h, z1, false);
    for (let z = z0; z <= z1 + 1e-6; z += 0.18) b.add(GEO.cyl8, M.white, x, y + h / 2, z, 0, 0, 0, 0.04, h, 0.04);
    if (col) this.phys.box(x - 0.08, z0, x + 0.08, z1, y, y + h + 0.1);
  }
  addSign(text, w, h, x, y, z, ry = 0, opt = {}) { const m = sign(text, w, h, opt); m.position.set(x, y, z); m.rotation.y = ry; m.userData.zone = opt.zone || 'all'; this.group.add(m); this.signs.push(m); return m; }
  zone(id, label, floor, x0, z0, x1, z1) { this.zones.push({ id, label, floor, x0, z0, x1, z1 }); }
  where(p) { const fl = p.y > Y2 - 0.5 ? 2 : p.y > Y1 - 0.5 ? 1 : 0; const z = this.zones.find(z => z.floor === fl && p.x >= z.x0 && p.x <= z.x1 && p.z >= z.z0 && p.z <= z.z1); return z || { id: 'out', label: 'บริเวณศาล', floor: 0 }; }
  inside(p) { return p.y > Y1 - 0.3 && p.x > -30 && p.x < 30 && p.z < 0.2 && p.z > -36.2; }

  /* ---------- สร้างทั้งหมด ---------- */
  build(info) {
    this.info = info;
    this.site(info); this.shell(); this.portico(info); this.roofs(); this.floor1(info); this.floor2(info);
    this.G = {}; for (const [k, b] of Object.entries(this.B)) { const g = b.build(); g.userData.zone = k; this.group.add(g); this.G[k] = g; }
    return this;
  }

  /* ---------- พื้นที่ภายนอก: ถนน รั้ว ลานจอด ป้ายศาล เสาธง ---------- */
  site(info) {
    const b = this.B.site;
    this.bb(b, M.grass, -160, -0.02, -120, 160, 0, 60, false, { wuv: 6, noShadow: true });
    this.bb(b, M.asphalt, -200, 0, 31, 200, 0.02, 43, false, { wuv: 6 }); // ถนนหน้าศาล 2 ช่องจราจร
    for (let x = -196; x < 200; x += 6) this.bb(b, M.lineY, x, 0.02, 36.92, x + 3, 0.025, 37.08, false); // เส้นแบ่งช่องจราจร
    this.bb(b, M.concrete, -200, 0, 29.6, 200, 0.15, 31, false, { wuv: 3 }); // ทางเท้า
    for (let x = -200; x < 200; x += 0.5) b.add(GEO.box, M.kerb, x + 0.25, 0.09, 31.05, 0, 0, 0, 0.5, 0.18, 0.12); // ขอบทางเท้าแดง-ขาว
    // ลานหน้าอาคาร + ทางรถเข้า
    this.bb(b, M.paving, -12, 0, 0, 12, 0.02, 29.6, false, { wuv: 4 });
    this.bb(b, M.asphalt, -20, 0, 8, -12, 0.02, 29.6, false, { wuv: 6 }); this.bb(b, M.asphalt, 12, 0, 8, 20, 0.02, 29.6, false, { wuv: 6 });
    // ลานจอดรถสองข้าง (แบบแปลนหน้า 14)
    for (const sx of [-1, 1]) {
      this.bb(b, M.asphalt, sx < 0 ? -55 : 20, 0, 8, sx < 0 ? -20 : 55, 0.02, 28, false, { wuv: 6 });
      for (let i = 0; i <= 12; i++) { const x = sx * (22 + i * 2.6); this.bb(b, M.lineW, x - 0.06, 0.02, 9, x + 0.06, 0.026, 14, false); this.bb(b, M.lineW, x - 0.06, 0.02, 22, x + 0.06, 0.026, 27, false); }
    }
    // ทางรถข้างอาคารไปลานจอดรถผู้พิพากษาด้านหลัง
    this.bb(b, M.asphalt, 33, 0, -55, 41, 0.02, 8, false, { wuv: 6 });
    this.bb(b, M.asphalt, -22, 0, -55, 33, 0.02, -40, false, { wuv: 6 });
    for (let i = 0; i <= 14; i++) { const x = -20 + i * 2.6; this.bb(b, M.lineW, x - 0.06, 0.02, -46, x + 0.06, 0.026, -41, false); }
    this.addSign('ที่จอดรถผู้พิพากษา', 2.4, 0.6, -2, 1.9, -40.4, 0, { bg: '#5b1a1a', border: '#d4a62a' }); this.bb(b, M.metal, -2.04, 0, -40.45, -1.96, 1.6, -40.37, true);
    this.addSign('ที่จอดรถผู้มาติดต่อราชการ', 2.6, 0.6, -37, 1.9, 28.4, 0, { bg: '#1f3a5f', border: '#d4a62a' }); this.bb(b, M.metal, -37.04, 0, 28.3, -36.96, 1.6, 28.38, true);
    this.addSign('ที่จอดรถผู้มาติดต่อราชการ', 2.6, 0.6, 37, 1.9, 28.4, 0, { bg: '#1f3a5f', border: '#d4a62a' }); this.bb(b, M.metal, 36.96, 0, 28.3, 37.04, 1.6, 28.38, true);
    // รั้วรอบ: เสาปูนขาว + ราวเหล็ก (เว้นทางเข้า: รถซ้าย รถขวา คนเดินกลาง)
    const gaps = [[-20, -12], [-3, 3], [12, 20]];
    for (let x = -70; x <= 70; x += 3) { if (gaps.some(g => x > g[0] - 0.1 && x < g[1] + 0.1)) continue; this.bb(b, M.white, x - 0.18, 0, 29.82, x + 0.18, 1.6, 30.18, false, { wuv: 1 }); }
    let x = -70; for (const [a, c] of gaps) { this.bb(b, M.black, x, 0.5, 29.97, a, 0.56, 30.03, false); this.bb(b, M.black, x, 1.3, 29.97, a, 1.36, 30.03, false); for (let xx = x; xx < a; xx += 0.15) this.bb(b, M.black, xx, 0.2, 29.98, xx + 0.03, 1.45, 30.02, false); this.phys.box(x, 29.8, a, 30.2, 0, 1.7); x = c; }
    this.bb(b, M.black, x, 0.5, 29.97, 70, 0.56, 30.03, false); this.bb(b, M.black, x, 1.3, 29.97, 70, 1.36, 30.03, false); this.phys.box(x, 29.8, 70, 30.2, 0, 1.7);
    for (let xx = x; xx < 70; xx += 0.15) this.bb(b, M.black, xx, 0.2, 29.98, xx + 0.03, 1.45, 30.02, false);
    for (const [x0, z0, x1, z1] of [[-70.2, -60, -69.8, 30], [69.8, -60, 70.2, 30], [-70, -60.2, 70, -59.8]]) { this.bb(b, M.white, x0, 0, z0, x1, 1.6, z1, true, { wuv: 2 }); }
    for (const [a, c] of gaps) for (const gx of [a, c]) this.bb(b, M.white, gx - 0.3, 0, 29.7, gx + 0.3, 2.2, 30.3, true, { wuv: 1 }); // เสาประตู
    // ป้ายหินแกรนิตดำอักษรทอง (ภาพอ้างอิงหน้า 9)
    this.bb(b, M.white, -13.6, 0, 19.2, -4.4, 0.5, 20.4, true, { wuv: 1 });
    this.bb(b, M.granite, -13.2, 0.5, 19.5, -4.8, 2.3, 20.1, true, { wuv: 1 });
    this.addSign(info.courtName + '\n' + info.courtNameEn, 8.0, 1.6, -9, 1.4, 20.11, 0, { bg: '#121214', color: '#e3bd5a', metal: 0.3, rough: 0.25, px: 1600 });
    // เสาธงชาติไทย (แดง-ขาว-น้ำเงิน-ขาว-แดง 1:1:2:1:1)
    this.bb(b, M.white, 7.4, 0, 19, 10.6, 0.5, 22.2, true, { wuv: 1 });
    b.add(GEO.cyl, M.metal, 9, 6.5, 20.6, 0, 0, 0, 0.16, 12, 0.16); this.phys.box(8.9, 20.5, 9.1, 20.7, 0, 13);
    const fc = document.createElement('canvas'); fc.width = 270; fc.height = 180; const fg = fc.getContext('2d'); let fy = 0;
    [['#a51931', 30], ['#f4f5f8', 30], ['#2d2a4a', 60], ['#f4f5f8', 30], ['#a51931', 30]].forEach(([c, h]) => { fg.fillStyle = c; fg.fillRect(0, fy, 270, h); fy += h; });
    const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace;
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.8, 16, 4), new THREE.MeshStandardMaterial({ map: ft, side: THREE.DoubleSide, roughness: 0.8 }));
    flag.position.set(10.45, 11.4, 20.6); flag.castShadow = true; this.group.add(flag); this.flag = flag;
    this.updaters.push((dt, t, env) => { const w = env && env.state ? env.state.wind : 0.5, P = flag.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) + 1.35; P.setZ(i, Math.sin(t * (2 + w * 3) - x * 2.4) * (0.05 + 0.12 * w) * x); } P.needsUpdate = true; flag.geometry.computeVertexNormals(); });
    // พุ่มไม้ตัดแต่งริมอาคาร
    for (const sx of [-1, 1]) for (let i = 0; i < 8; i++) { const xx = sx * (12.8 + i * 2.2); b.add(GEO.sph, M.hedge, xx, 0.55, 1.4, 0, 0, 0, 1.6, 1.1, 1.2); }
    this.phys.box(-30, 0.8, -11.9, 2.0, 0, 1.1); this.phys.box(11.9, 0.8, 30, 2.0, 0, 1.1);
  }

  /* ---------- เปลือกอาคาร: ฐานยก ผนังภายนอก หน้าต่าง ช่องลม ---------- */
  shell() {
    const b = this.B.ext, T = 0.35;
    // ฐานยก (podium) — เดินบนพื้นชั้น 1 ภายใน
    this.bb(b, M.plinth, -30.5, 0, -32.5, 30.5, Y1, 0.4, false, { wuv: 2 }); this.bb(b, M.plinth, -12.5, 0, -36.5, 12.5, Y1, -32, false, { wuv: 2 });
    // ผนังรอบนอก (ชนตั้งแต่พื้นดิน ถึงชายคา)
    this.wallX(b, M.wallExt, 0, -30, 30, 0, TOP, T, [[-1.6, 1.6, Y1 + 2.8]]);
    this.wallZ(b, M.wallExt, -30, -32, 0, 0, TOP, T); this.wallZ(b, M.wallExt, 30, -32, 0, 0, TOP, T);
    this.wallX(b, M.wallExt, -32, -30, -12, 0, TOP, T); this.wallX(b, M.wallExt, -32, 12, 30, 0, TOP, T);
    this.wallZ(b, M.wallExt, -12, -36, -32, 0, TOP, T); this.wallZ(b, M.wallExt, 12, -36, -32, 0, TOP, T);
    this.wallX(b, M.wallExt, -36, -12, 12, 0, TOP, T, [[3, 5, Y1 + 2.4]]);
    // คิ้วบัวขาวคาดระดับพื้นชั้น 2 และชายคา
    for (const [y, h] of [[Y2 - 0.25, 0.35], [TOP - 0.45, 0.45]]) {
      this.bb(b, M.trim, -30.5, y, 0.1, 30.5, y + h, 0.55, false); this.bb(b, M.trim, -30.5, y, -32.5, 30.5, y + h, -31.9, false);
      this.bb(b, M.trim, -30.5, y, -32.2, -29.9, y + h, 0.4, false); this.bb(b, M.trim, 29.9, y, -32.2, 30.5, y + h, 0.4, false);
    }
    // หน้าต่าง: กระจกเข้มด้านนอก แผงแสงด้านใน (ไม่บังทาง)
    const win = (x, z, y, w, h, nx, nz, b1, b2) => {
      const ry = nz !== 0 ? 0 : PI / 2, o = T / 2 + 0.02;
      b.add(GEO.box, M.glass, x + nx * o, y + h / 2, z + nz * o, ry, 0, 0, w, h, 0.03, {});
      b.add(GEO.box, M.frame, x + nx * (o + 0.04), y - 0.06, z + nz * (o + 0.04), ry, 0, 0, w + 0.3, 0.12, 0.2, {});
      b.add(GEO.box, M.frame, x + nx * (o + 0.03), y + h + 0.05, z + nz * (o + 0.03), ry, 0, 0, w + 0.2, 0.1, 0.1, {});
      for (const k of [-0.5, 0, 0.5]) b.add(GEO.box, M.frame, x + nx * (o + 0.03) + (nz !== 0 ? k * w : 0), y + h / 2, z + nz * (o + 0.03) + (nx !== 0 ? k * w : 0), ry, 0, 0, 0.07, h, 0.07, {});
      const bi = y > Y2 - 0.5 ? b2 : b1; bi.add(GEO.box, M.glassIn, x - nx * o, y + h / 2, z - nz * o, ry, 0, 0, w, h, 0.02, { noShadow: true });
    };
    const B1 = this.B.int1, B2 = this.B.int2;
    for (const y of [Y1 + 1.0, Y2 + 1.0]) {
      for (let x = -28; x <= 28; x += 3.2) { if (Math.abs(x) < (y > Y2 ? 13 : 10)) continue; win(x, 0, y, 1.6, 2.4, 0, 1, B1, B2); } // ด้านหน้า
      for (let x = -28; x <= 28; x += 3.2) { if (Math.abs(x) < 12.5) continue; win(x, -32, y, 1.6, 2.4, 0, -1, B1, B2); }
      for (let z = -29.5; z <= -2; z += 3.4) { win(-30, z, y, 1.6, 2.4, -1, 0, B1, B2); win(30, z, y, 1.6, 2.4, 1, 0, B1, B2); }
    }
    // ช่องลม (lattice) ที่ปีกอาคารชั้น 2 ด้านหน้า (ภาพอ้างอิงหน้า 10–11)
    for (const sx of [-1, 1]) this.lattice(b, sx * 11.2 - 1.3, sx * 11.2 + 1.3, Y2 + 0.4, TOP - 0.7, 0.24);
  }
  lattice(b, x0, x1, y0, y1, z) {
    this.bb(b, M.trim, x0 - 0.12, y0 - 0.12, z - 0.06, x1 + 0.12, y0, z + 0.12, false); this.bb(b, M.trim, x0 - 0.12, y1, z - 0.06, x1 + 0.12, y1 + 0.12, z + 0.12, false);
    this.bb(b, M.trim, x0 - 0.12, y0, z - 0.06, x0, y1, z + 0.12, false); this.bb(b, M.trim, x1, y0, z - 0.06, x1 + 0.12, y1, z + 0.12, false);
    for (let x = x0 + 0.22; x < x1; x += 0.22) b.add(GEO.box, M.lattice, x, (y0 + y1) / 2, z + 0.03, 0, 0, 0, 0.05, y1 - y0, 0.14);
    for (let y = y0 + 0.22; y < y1; y += 0.22) b.add(GEO.box, M.lattice, (x0 + x1) / 2, y, z + 0.03, 0, 0, 0, x1 - x0, 0.05, 0.14);
  }

  /* ---------- มุขหน้า: บันได เสา 6 ต้น ป้ายชื่อ ประตูอัตโนมัติ ---------- */
  portico(info) {
    const b = this.B.ext;
    this.bb(b, M.marble, -9.5, 0, 0, 9.5, Y1, 6, false, { wuv: 3 }); this.phys.floor(-9.5, 0, 9.5, 6, Y1);
    this.phys.floor(-30, -32, 30, 0.01, Y1); this.phys.floor(-12, -36, 12, -32, Y1);
    this.stairsVis(b, M.marble, -7, 7, 8.8, 6, 0, Y1, 7); this.phys.stairs(-7, 6, 7, 8.8, 'z', 8.8, 6, 0, Y1, 7);
    for (const sx of [-1, 1]) { this.bb(b, M.trim, sx * 7, 0, 5.9, sx * 7.4, Y1 + 0.9, 8.9, true, { wuv: 1 }); this.bb(b, M.trim, sx * 9.1, Y1, sx < 0 ? 0 : 4.6, sx * 9.5, Y1 + 0.9, 6, true, { wuv: 1 }); this.bb(b, M.trim, sx * 7.4, Y1, 5.6, sx * 9.5, Y1 + 0.9, 6, true, { wuv: 1 }); }
    // ทางลาดผู้พิการด้านขวา (ความชัน 1:12)
    for (let i = 0; i < 12; i++) { const z0 = 6 + i * 1.2; this.bb(b, M.concrete, 9.6, 0, z0, 11.2, Y1 * (12 - i) / 12, z0 + 1.2, false, { wuv: 2 }); }
    this.phys.stairs(9.6, 6, 11.2, 20.4, 'z', 20.4, 6, 0, Y1, 40);
    this.bb(b, M.concrete, 9.5, 0, 0.4, 11.2, Y1, 6, false, { wuv: 2 }); this.phys.floor(9.5, 0.4, 11.2, 6, Y1);
    this.addSign('ทางลาดสำหรับผู้พิการ', 1.6, 0.3, 10.4, 1.0, 20.5, 0, { bg: '#1f3a5f' });
    // เสากลม 6 ต้น + บัวหัวเสา
    for (const cx of [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5]) {
      b.add(GEO.cyl, M.column, cx, (Y1 + 10.2) / 2, 4.8, 0, 0, 0, 0.78, 10.2 - Y1, 0.78);
      b.add(GEO.box, M.trim, cx, Y1 + 0.18, 4.8, 0, 0, 0, 1.1, 0.36, 1.1); b.add(GEO.cyl, M.trim, cx, 10.0, 4.8, 0, 0, 0, 1.05, 0.4, 1.05);
      this.phys.box(cx - 0.42, 4.38, cx + 0.42, 5.22, 0, 11);
    }
    this.bb(b, M.trim, -9.5, 10.2, 3.9, 9.5, 11.0, 5.8, false); // คานรับหน้าจั่ว
    this.bb(b, M.ceiling, -9.5, 10.0, 0, 9.5, 10.2, 5.8, false);
    this.addSign(info.courtName, 12, 0.7, 0, 10.6, 5.82, 0, { bg: null, color: '#d9b040', px: 1600, metal: 0.6 });
    // ประตูกระจกเลื่อนอัตโนมัติ
    this.slideDoor('front', 'ประตูทางเข้าอาคารศาล', 0, Y1, 0, 3.2);
    this.addSign('ทางเข้า', 1.6, 0.4, 0, Y1 + 3.0, 0.2, 0, { bg: '#1f3a5f' });
    // ประตูหลัง (เจ้าหน้าที่/ผู้พิพากษา) + บันไดลง
    this.slideDoor('rear', 'ประตูด้านหลัง (ผู้พิพากษาและเจ้าหน้าที่)', 4, Y1, -36, 2, PI);
    this.stairsVis(b, M.concrete, 2.5, 5.5, -38.4, -36, 0, Y1, 7); this.phys.stairs(2.5, -38.4, 5.5, -36, 'z', -38.4, -36, 0, Y1, 7);
    this.bb(b, M.concrete, 2.5, 0, -36.2, 5.5, Y1, -36, false);
    this.addSign('เฉพาะผู้พิพากษาและเจ้าหน้าที่', 2.6, 0.4, 4, Y1 + 2.8, -36.2, PI, { bg: '#5b1a1a' });
  }

  /* ---------- หลังคาทรงไทย: จั่วซ้อนชั้น ช่อฟ้า ใบระกา หางหงส์ กระเบื้องสีส้มแดง ---------- */
  gableRoof(b, cx, cz, span, len, h, y, axis, mat, opt = {}) {
    const sl = Math.hypot(span / 2 + 0.6, h), a = Math.atan2(h, span / 2), ry = axis === 'z' ? PI / 2 : 0;
    for (const s of [-1, 1]) {
      const off = s * (span / 4 + 0.15), px = axis === 'z' ? cx + off : cx, pz = axis === 'z' ? cz : cz + off;
      b.add(GEO.box, mat, px, y + h / 2 - 0.1, pz, ry, s * a, 0, len, 0.18, sl, { wuv: 1.6, swap: axis === 'z' });
    }
    // หน้าจั่ว + ใบระกา + ช่อฟ้า + หางหงส์ (เฉพาะด้านที่กำหนด)
    for (const end of opt.ends || []) {
      const ex = axis === 'z' ? cx : cx + end * len / 2, ez = axis === 'z' ? cz + end * len / 2 : cz;
      const shp = new THREE.Shape(); shp.moveTo(-span / 2, 0); shp.lineTo(0, h); shp.lineTo(span / 2, 0); shp.lineTo(-span / 2, 0);
      const g = new THREE.ExtrudeGeometry(shp, { depth: 0.3, bevelEnabled: false }); g.translate(0, 0, -0.3);
      b.add(g, opt.field || M.gableField, ex, y, ez, axis === 'z' ? (end > 0 ? 0 : PI) : (end > 0 ? PI / 2 : -PI / 2), 0, 0, 1, 1, 1);
      const dir = axis === 'z' ? [1, 0] : [0, 1], fx = axis === 'z' ? end * 0.05 : end * 0.05; // ขอบหน้าจั่ว
      for (const s of [-1, 1]) {
        const sa = axis === 'z' ? -s : s;
        const mx = ex + dir[0] * s * span / 4 + (axis === 'x' ? fx : 0), mz = ez + dir[1] * s * span / 4 + (axis === 'z' ? fx : 0);
        const rlen = Math.hypot(span / 2, h) + 0.5, ang = Math.atan2(h, span / 2);
        b.add(GEO.box, M.gold, mx, y + h / 2, mz, axis === 'z' ? 0 : PI / 2, 0, sa * ang, rlen, 0.28, 0.16);
        // ใบระกา: ครีบเล็กเรียงตามขอบ
        const n = Math.floor(rlen / 0.45);
        for (let i = 1; i < n; i++) { const t = i / n, lx = s * (span / 2) * (1 - t), ly = h * t + 0.3; const wx = ex + dir[0] * lx + (axis === 'x' ? fx : 0), wz = ez + dir[1] * lx + (axis === 'z' ? fx : 0); b.add(GEO.box, M.gold, wx, y + ly, wz, axis === 'z' ? 0 : PI / 2, 0, sa * (ang - 0.7), 0.08, 0.38, 0.06); }
        // หางหงส์ ที่ปลายล่างของขอบจั่ว
        const hx = ex + dir[0] * s * (span / 2 + 0.2), hz = ez + dir[1] * s * (span / 2 + 0.2);
        b.add(new THREE.TorusGeometry(0.28, 0.07, 6, 12, PI * 1.4), M.gold, hx, y + 0.25, hz, axis === 'z' ? 0 : PI / 2, 0, s > 0 ? 0.6 : 2.5, 1, 1, 1);
      }
      // ช่อฟ้า: เส้นโค้งงอนที่ยอดจั่ว
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.9, 0.35), new THREE.Vector3(0, 1.1, 1.0));
      b.add(new THREE.TubeGeometry(curve, 10, 0.09, 6, false), M.gold, ex, y + h - 0.1, ez, axis === 'z' ? (end > 0 ? 0 : PI) : (end > 0 ? PI / 2 : -PI / 2), 0, 0, 1, 1, 1);
      if (opt.emblem && end > 0) this.emblem(b, ex + (axis === 'x' ? 0.1 : 0), y + h * 0.42, ez + (axis === 'z' ? 0.12 : 0), h * 0.32);
    }
    // สันหลังคา
    b.add(GEO.box, M.gold, cx, y + h + 0.02, cz, ry, 0, 0, len + 0.4, 0.16, 0.22);
  }
  /** ตราสัญลักษณ์ที่หน้าจั่ว: ตราชูในวงรัศมีสีทอง (สัญลักษณ์ความยุติธรรมทั่วไป ไม่ได้จำลองตราราชการใดโดยเฉพาะ) */
  emblem(b, x, y, z, s) {
    b.add(new THREE.CylinderGeometry(1, 1, 0.08, 32), M.gold, x, y, z, 0, PI / 2, 0, s, 1, s);
    for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; b.add(GEO.box, M.gold, x + Math.cos(a) * s * 1.25, y + Math.sin(a) * s * 1.25, z, 0, 0, a, s * 0.45, 0.06, 0.05); }
    b.add(GEO.box, M.gableField, x, y + s * 0.35, z + 0.06, 0, 0, 0, s * 1.3, s * 0.06, 0.03); b.add(GEO.box, M.gableField, x, y - s * 0.1, z + 0.06, 0, 0, 0, s * 0.07, s * 0.95, 0.03);
    for (const k of [-0.6, 0.6]) b.add(new THREE.CylinderGeometry(s * 0.22, s * 0.12, 0.04, 16, 1, true), M.gableField, x + k * s, y - s * 0.15, z + 0.07, 0, PI / 2, 0, 1, 1, 1);
  }
  roofs() {
    const b = this.B.ext;
    this.gableRoof(b, 0, -16, 33.5, 62, 6.5, TOP, 'x', M.roof, { ends: [-1, 1] }); // หลังคาหลัก
    this.gableRoof(b, 0, -34.2, 25.5, 5, 3.2, TOP, 'z', M.roofB, { ends: [-1] }); // ส่วนหลัง
    this.gableRoof(b, 0, -1.5, 20, 10, 7.2, TOP + 0.8, 'z', M.roof, { ends: [1] }); // มุขหน้าชั้นบน (จั่วซ้อนชั้นที่ 1)
    this.gableRoof(b, 0, 2.8, 19.6, 7.2, 5.2, 10.9, 'z', M.roofB, { ends: [1], emblem: true }); // มุขหน้าชั้นล่าง (จั่วซ้อน)
    for (const sx of [-1, 1]) this.gableRoof(b, sx * 22, -2, 12, 6, 4.4, TOP, 'z', M.roofB, { ends: [1] }); // จั่วปีก
    this.bb(b, M.ceiling, -30.5, TOP - 0.05, -32.5, 30.5, TOP + 0.05, 0.6, { walk: false }); // ฝ้าใต้หลังคา (กันกล้องทะลุ)
    this.bb(b, M.ceiling, -12.2, TOP - 0.05, -36.2, 12.2, TOP + 0.05, -32.5, { walk: false });
  }

  /* ---------- ประตู ---------- */
  slideDoor(id, label, x, y, z, w, ry = 0) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; this.group.add(g);
    const mk = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(w / 2, 2.7, 0.05), M.glassDoor); m.position.y = 1.35; g.add(m); const f = new THREE.Mesh(new THREE.BoxGeometry(w / 2, 0.08, 0.07), M.metal); f.position.y = 0.04; m.add(f); f.position.y = -1.31; return m; };
    const l = mk(), r = mk(); const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.2, 0.25), M.metal); top.position.y = 2.8; g.add(top);
    const col = this.phys.box(x - w / 2, z - 0.15, x + w / 2, z + 0.15, y, y + 2.7); col.door = true;
    const d = { id, label, x, y, z, open: 0, target: 0, auto: true, col, update: o => { l.position.x = -w / 4 - o * w / 2; r.position.x = w / 4 + o * w / 2; col.disabled = o > 0.75; } };
    d.update(0); this.doors.push(d); return d;
  }
  swingDoor(id, label, x, y, z, w, axis = 'x', opt = {}) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = axis === 'x' ? 0 : PI / 2; this.group.add(g); g.userData.zone = y > Y2 - 0.5 ? 'int2' : 'int1';
    const leafs = [], n = opt.single ? 1 : 2, lw = w / n;
    for (let i = 0; i < n; i++) {
      const hinge = new THREE.Group(), sgn = i === 0 ? -1 : 1; hinge.position.x = sgn * w / 2; g.add(hinge);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(lw - 0.02, DOOR_H - 0.02, 0.06), opt.mat || M.woodPanel); leaf.position.set(-sgn * lw / 2, DOOR_H / 2, 0); leaf.castShadow = true; hinge.add(leaf);
      if (opt.window !== false) { const wv = new THREE.Mesh(new THREE.BoxGeometry(lw * 0.36, 0.5, 0.07), M.glassIn); wv.position.set(0, 0.45, 0); leaf.add(wv); }
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.28, 0.05), M.gold); h.position.set(sgn * (lw / 2 - 0.12), -0.15, 0.06); leaf.add(h); const h2 = h.clone(); h2.position.z = -0.06; leaf.add(h2);
      leafs.push([hinge, sgn]);
    }
    const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.12, 0.3), M.woodDark); fr.position.y = DOOR_H + 0.06; g.add(fr);
    const col = axis === 'x' ? this.phys.box(x - w / 2, z - 0.1, x + w / 2, z + 0.1, y, y + DOOR_H) : this.phys.box(x - 0.1, z - w / 2, x + 0.1, z + w / 2, y, y + DOOR_H); col.door = true;
    const d = { id, label, x, y, z, open: 0, target: 0, col, locked: opt.locked, update: o => { for (const [hg, s] of leafs) hg.rotation.y = s * o * 1.5 * (opt.inward === false ? -1 : 1); col.disabled = o > 0.6; } };
    this.doors.push(d); return d;
  }

  /* ---------- ชั้น 1 ---------- */
  floor1(info) {
    const b = this.B.int1, f = this.B.furn1, y = Y1, y1 = Y2, T = 0.2;
    this.bb(b, M.marble, -29.8, y - 0.02, -31.8, 29.8, y + 0.005, -0.2, false, { wuv: 4, noShadow: true });
    this.bb(b, M.marble, -11.8, y - 0.02, -35.8, 11.8, y + 0.005, -32, false, { wuv: 4, noShadow: true });
    // ฝ้าชั้น 1 = พื้นชั้น 2 (หักช่องบันได/ลิฟต์) — สร้างใน floor2
    // แนวผนังภายใน
    this.wallX(b, M.wallInt, -9, -30, -15, y, y1, T, [[-27, -25, DOOR_H], [-19.5, -17.5, DOOR_H]]);
    this.wallX(b, M.wallInt, -9, 15, 30, y, y1, T, [[17.5, 19.5, DOOR_H], [25, 27, DOOR_H]]);
    for (const x of [-22, 22]) this.wallZ(b, M.wallInt, x, -9, -0.2, y, y1, T);
    for (const x of [-15, 15]) this.wallZ(b, M.wallInt, x, -9, -0.2, y, y1, T);
    for (const x of [-8, 8]) this.wallZ(b, M.wallInt, x, -9, -0.2, y, y1, T, [[-7, -1.6, 3.2]]);
    // ผนังด้านห้องพิจารณาคดี (z = -13) · ประตูห้อง 1–5 · ทางเดินเจ้าหน้าที่
    const rooms = [[2, -30, -21], [3, -21, -12], [1, -10, 10], [4, 12, 21], [5, 21, 30]];
    this.backBand(b, f, y, y1, rooms, 1);
    // บันไดหลักซ้าย-ขวา (ขั้นจริง 26 ขั้น สูงขั้นละ ~17 ซม.)
    for (const sx of [-1, 1]) {
      const x0 = sx < 0 ? -14.8 : 13, x1 = sx < 0 ? -13 : 14.8;
      this.stairsVis(b, M.marble, x0, x1, -8.6, -1.3, y, Y2, 26); this.phys.stairs(x0, -8.6, x1, -1.3, 'z', -8.6, -1.3, y, Y2, 26);
      const wx = sx < 0 ? -13 : 13; this.bb(b, M.wallInt, wx - 0.06, y, -7.6, wx + 0.06, Y2, -1.3, true);
      this.bb(b, M.woodDark, wx - 0.05, y + 0.9, -8.6, wx + 0.05, y + 0.97, -7.6, false);
      for (let i = 0; i <= 26; i++) { const zz = -8.6 + 7.3 * i / 26, yy = y + 4.5 * i / 26; b.add(GEO.cyl8, M.metal, (sx < 0 ? -14.85 : 14.85), yy + 0.45, zz, 0, 0, 0, 0.03, 0.9, 0.03); }
      this.addSign('บันไดขึ้นชั้น ๒', 1.6, 0.35, (x0 + x1) / 2, y + 2.6, -8.9, 0, { bg: '#1f3a5f' });
    }
    // ลิฟต์ (โถงบันไดขวา)
    this.elevator();
    // โถงกลาง: จุดตรวจ ป้ายผัง บอร์ดนัดความ ม้านั่ง
    this.bb(f, M.metal, -0.95, y, -2.3, -0.8, y + 2.25, -1.7, true); this.bb(f, M.metal, 0.8, y, -2.3, 0.95, y + 2.25, -1.7, true); this.bb(f, M.metal, -0.95, y + 2.25, -2.3, 0.95, y + 2.4, -1.7, false);
    this.bb(f, M.plastic, -2.8, y, -2.6, -1.6, y + 0.8, -1.0, true); this.bb(f, M.metal, -2.8, y + 0.8, -2.6, -1.6, y + 0.85, -1.0, false); // เครื่องเอกซเรย์สัมภาระ
    this.table(f, 2.6, y, -3.2, 2.0, 0.7, 0, true);
    this.addSign('จุดตรวจความปลอดภัย', 2.4, 0.42, 0, y + 2.85, -1.6, 0, { bg: '#24364f' });
    this.addSign('ผังอาคาร\nชั้น ๑  ห้องพิจารณาคดีที่ ๑–๕ · ธุรการ · ประชาสัมพันธ์ · บริการประชาชน · ห้องรับรอง\nชั้น ๒  ห้องพิจารณาคดีที่ ๖–๑๐ · ห้องผู้พิพากษา · ห้องประชุม · ห้องพักผู้พิพากษา', 4.6, 1.4, -7.85, y + 1.9, -4.5, PI / 2, { bg: '#f4efe3', color: '#1b1b1b', border: '#5b3a1e', weight: 600 });
    for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) this.pew(f, sx * 5.2, y, -3.8 - i * 1.6, 0, 2.6, true);
    this.board = this.addSign(info.boardText, 3.0, 2.0, 7.85, y + 1.7, -4.5, -PI / 2, { bg: '#f7f4ea', color: '#1b1b1b', border: '#5b3a1e', weight: 600 });
    this.interact.push({ id: 'board', kind: 'board', x: 7.2, y, z: -4.5, r: 1.8, label: 'อ่านบอร์ดนัดพิจารณาคดีประจำวัน' });
    this.zone('lobby', 'ชั้น ๑ · โถงกลาง', 1, -8, -9, 8, 0.5);
    // ห้องหน้า: รับรอง · ธุรการ · ประชาสัมพันธ์ · บริการประชาชน
    this.zone('guest', 'ชั้น ๑ · ห้องรับรอง', 1, -30, -9, -22, 0); this.addSign('ห้องรับรอง', 1.8, 0.36, -26, y + 2.65, -9.12, PI, { bg: '#1f3a5f' });
    this.sofa(f, -26, y, -1.2, PI, 2.4); this.sofa(f, -28.8, y, -4.5, -PI / 2, 2.0); this.table(f, -26, y, -4.2, 1.6, 0.8, 0, true, 0.45);
    this.zone('admin', 'ชั้น ๑ · ห้องธุรการ', 1, -22, -9, -15, 0); this.addSign('ห้องธุรการ', 1.8, 0.36, -18.5, y + 2.65, -9.12, PI, { bg: '#1f3a5f' });
    for (const [dx, dz] of [[-20.2, -3], [-16.8, -3], [-20.2, -6], [-16.8, -6]]) { this.desk(f, dx, y, dz, PI, true); }
    this.shelf(f, -21.7, y, -1.5, PI / 2, 3);
    this.zone('pr', 'ชั้น ๑ · ประชาสัมพันธ์', 1, 15, -9, 22, 0); this.addSign('ประชาสัมพันธ์', 1.8, 0.36, 18.5, y + 2.65, -9.12, PI, { bg: '#1f3a5f' });
    this.counter(f, 16, 21, y, -5.2);
    this.zone('service', 'ชั้น ๑ · ห้องบริการประชาชน', 1, 22, -9, 30, 0); this.addSign('ห้องบริการประชาชน', 2.2, 0.36, 26, y + 2.65, -9.12, PI, { bg: '#1f3a5f' });
    this.counter(f, 23, 29, y, -6.8); for (let i = 0; i < 3; i++) this.pew(f, 26, y, -1.6 - i * 1.3, PI, 4.4, true);
    this.interact.push({ id: 'service', kind: 'info', x: 26, y, z: -5.7, r: 1.6, label: 'ช่องบริการประชาชน: ยื่นคำร้อง/ตรวจสอบนัด (จำลอง)' });
    this.zone('corr1', 'ชั้น ๑ · ทางเดินหน้าห้องพิจารณาคดี', 1, -30, -13, 30, -9);
    for (const sx of [-1, 1]) this.zone('stair1' + sx, 'ชั้น ๑ · โถงบันได', 1, sx < 0 ? -15 : 8, -9, sx < 0 ? -8 : 15, 0);
    // ไฟเพดาน
    for (let x = -27; x <= 27; x += 4.5) for (const z of [-11, -4.5]) this.bb(b, M.lamp, x - 0.6, y1 - 0.33, z - 0.15, x + 0.6, y1 - 0.3, z + 0.15, false, { noShadow: true });
  }
  /** แถวห้องพิจารณาคดี (ชั้นเดียวกัน) */
  backBand(b, f, y, y1, rooms, floor) {
    const T = 0.2, gaps = [], fb = floor === 1 ? this.B.furn1 : this.B.furn2;
    for (const [n, a, c] of rooms) { const cx = (a + c) / 2; gaps.push([cx - 1, cx + 1, DOOR_H]); }
    gaps.push([-11.9, -10.1, DOOR_H], [10.1, 11.9, DOOR_H]);
    this.wallX(b, M.wallInt, -13, -30, 30, y, y1, T, gaps);
    for (const x of [-21, -12, -10, 10, 12, 21]) this.wallZ(b, M.wallInt, x, -32, -13, y, y1, T);
    // ผนังหลังห้อง 1/6 (กลาง) มีประตูผู้พิพากษา · ทางเดินหลัง (เฉพาะเจ้าหน้าที่)
    this.wallX(b, M.wallInt, -32, -12, 12, y, y1, T, [[-11.9, -10.1, DOOR_H], [-8.3, -6.7, DOOR_H], [6.7, 8.3, DOOR_H], [10.1, 11.9, DOOR_H]]);
    for (const sx of [-1, 1]) {
      this.swingDoor('staff' + floor + (sx < 0 ? 'L' : 'R'), 'ประตูทางเดินเจ้าหน้าที่', sx * 11, y, -13, 1.8, 'x', { single: true });
      this.addSign('เฉพาะเจ้าหน้าที่', 1.5, 0.3, sx * 11, y + 2.65, -12.88, 0, { bg: '#5b1a1a' });
      this.swingDoor('jd' + floor + (sx < 0 ? 'L' : 'R'), 'ประตูผู้พิพากษา (หลังบัลลังก์)', sx * 7.5, y, -32, 1.6, 'x', { single: true, window: false });
    }
    this.zone('rear' + floor, (floor === 1 ? 'ชั้น ๑' : 'ชั้น ๒') + ' · ทางเดินหลังบัลลังก์ (เฉพาะผู้พิพากษาและเจ้าหน้าที่)', floor, -12, -36, 12, -32);
    this.zone('staffL' + floor, 'ทางเดินเจ้าหน้าที่', floor, -12, -32, -10, -13); this.zone('staffR' + floor, 'ทางเดินเจ้าหน้าที่', floor, 10, -32, 12, -13);
    for (const [n, a, c] of rooms) {
      const cx = (a + c) / 2, full = (floor === 1 && n === 1);
      this.swingDoor('court' + n, 'ประตูห้องพิจารณาคดีที่ ' + thn(n), cx, y, -13, 2.0, 'x');
      this.addSign('ห้องพิจารณาคดีที่ ' + thn(n), 2.4, 0.42, cx, y + 2.72, -12.88, 0, { bg: '#5b1a1a', border: '#d4a62a' });
      this.zone('court' + n, (floor === 1 ? 'ชั้น ๑' : 'ชั้น ๒') + ' · ห้องพิจารณาคดีที่ ' + thn(n), floor, a, -32, c, -13);
      this.courtroom(fb, a + 0.1, c - 0.1, y, n, full);
    }
  }

  /* ---------- ห้องพิจารณาคดี (แผนผังหน้า 6 · ภาพหน้า 8 และ 12) ---------- */
  courtroom(f, x0, x1, y, n, full) {
    const cx = (x0 + x1) / 2, W = x1 - x0, half = W / 2, wide = W > 14;
    this.bb(f, M.carpet, x0, y, -31.9, x1, y + 0.012, -13.1, false, { wuv: 2, noShadow: true });
    // ไม้บุผนัง (ผนังข้าง ส่วนล่าง) และผนังหลังบัลลังก์ (ไม้ทั้งแผง)
    for (const sx of [x0 + 0.03, x1 - 0.03]) this.bb(f, M.woodPanel, sx - 0.03, y, -31.9, sx + 0.03, y + 1.2, -13.2, false, { wuv: 2 });
    this.bb(f, M.woodPanel, x0, y, -31.94, x1, Y2 - 0.35, -31.86, false, { wuv: 2 });
    for (let k = -3; k <= 3; k++) { const px = cx + k * W / 7; this.bb(f, M.woodDark, px - 0.05, y, -31.88, px + 0.05, Y2 - 0.35, -31.82, false); } // เส้นแบ่งแผงไม้
    // บัลลังก์: แท่นยก 0.75 ม. + โต๊ะบัลลังก์ + เก้าอี้พนักสูง
    const dW = Math.min(12, W - 2.4), dy = y + 0.75;
    this.bb(f, M.woodDark, cx - dW / 2, y, -31.9, cx + dW / 2, dy, -28.6, true, { wuv: 1 }); this.phys.floor(cx - dW / 2, -31.9, cx + dW / 2, -28.6, dy);
    this.bb(f, M.wood, cx - dW / 2 + 0.3, y, -28.9, cx + dW / 2 - 0.3, dy + 1.0, -28.6, true, { wuv: 1 }); // หน้าบัลลังก์
    this.bb(f, M.wood, cx - dW / 2 + 0.2, dy + 0.74, -29.7, cx + dW / 2 - 0.2, dy + 0.8, -28.55, false, { wuv: 1 }); // พื้นโต๊ะ
    for (let k = -2; k <= 2; k++) this.bb(f, M.woodDark, cx + k * (dW - 0.6) / 5 - 0.06, y + 0.1, -28.56, cx + k * (dW - 0.6) / 5 + 0.06, dy + 0.9, -28.5, false);
    const jx = wide ? [-2.2, 0, 2.2] : [-1.1, 1.1];
    for (const k of jx) this.chair(f, cx + k, dy, -30.6, 0, true);
    // บันไดขึ้นบัลลังก์ข้างขวา (3 ขั้น)
    for (const s of [-1, 1]) { const sx0 = cx + s * dW / 2, sx1 = s > 0 ? Math.min(x1 - 0.2, sx0 + 1.2) : Math.max(x0 + 0.2, sx0 - 1.2);
      this.stairsVis(f, M.woodDark, -31.5, -29.6, sx1, sx0, y, dy, 3, 'x'); this.phys.stairs(Math.min(sx0, sx1), -31.5, Math.max(sx0, sx1), -29.6, 'x', sx1, sx0, y, dy, 3); }
    // กรอบตราชู (แทนตำแหน่งภาพในแผนผัง)
    this.bb(f, M.gold, cx - 0.95, y + 2.6, -31.84, cx + 0.95, y + 4.0, -31.78, false); this.bb(f, M.gableField, cx - 0.85, y + 2.7, -31.8, cx + 0.85, y + 3.9, -31.74, false);
    this.emblem(f, cx, y + 3.3, -31.7, 0.42);
    if (full) {
      // หน้าบัลลังก์: โต๊ะเจ้าหน้าที่ (เสมียน/ผู้บันทึก) + จอ
      this.table(f, cx, y, -27, 3.2, 0.8, 0, true); this.chair(f, cx - 0.7, y, -27.8, 0, false); this.chair(f, cx + 0.7, y, -27.8, 0, false);
      this.monitor(f, cx + 0.7, y + 0.78, -27.2, PI);
    }
    // คอกพยาน (กลาง หันเข้าบัลลังก์)
    this.bb(f, M.wood, cx - 0.8, y, -24.86, cx + 0.8, y + 1.05, -24.76, true); this.bb(f, M.wood, cx - 0.86, y, -24.86, cx - 0.76, y + 1.05, -23.4, true); this.bb(f, M.wood, cx + 0.76, y, -24.86, cx + 0.86, y + 1.05, -23.4, true);
    this.bb(f, M.woodDark, cx - 0.9, y + 1.05, -24.95, cx + 0.9, y + 1.1, -24.65, false); this.chair(f, cx, y, -24.1, PI, false);
    f.add(GEO.cyl8, M.black, cx + 0.25, y + 1.3, -24.8, 0, -0.5, 0, 0.012, 0.42, 0.012);
    // โต๊ะอัยการ/โจทก์ (ซ้าย) · โต๊ะทนายจำเลย (ขวา)
    const tw = Math.min(3.6, half - 1.6), tx = 1.2 + tw / 2;
    for (const s of [-1, 1]) {
      this.table(f, cx + s * tx, y, -21.8, tw, 0.8, 0, true);
      for (const k of [-0.25, 0.25]) this.chair(f, cx + s * tx + k * tw, y, -20.8, PI, false);
      f.add(GEO.cyl8, M.black, cx + s * tx, y + 0.95, -22.0, 0, -0.4, 0, 0.012, 0.36, 0.012);
    }
    // ฉากกั้น (คอกกั้นลูกกรง) + ประตูเล็กกลาง
    for (const s of [-1, 1]) { const a = cx + s * 0.7, c = s < 0 ? x0 + 0.2 : x1 - 0.2; this.railX(f, -19.6, Math.min(a, c), Math.max(a, c), y, 0.95, true); }
    // ม้านั่งประชาชน 4 แถว ซ้าย-ขวา
    const rows = [-18.9, -17.5, -16.1, -14.7], pl = half - 1.6;
    rows.forEach((z, r) => { for (const s of [-1, 1]) this.pew(f, cx + s * (1.2 + pl / 2), y, z, PI, pl, true); });
    // ไฟเพดาน
    for (let iz = 0; iz < 4; iz++) for (const k of wide ? [-5, 0, 5] : [0]) this.bb(f, M.lamp, cx + k - 0.6, Y2 - 0.33 + (y - Y1), -15.5 - iz * 4.2 - 0.15, cx + k + 0.6, Y2 - 0.3 + (y - Y1), -15.5 - iz * 4.2 + 0.15, false, { noShadow: true });
    if (!full) return;
    // ที่นั่งที่ใช้งานได้ (ห้องพิจารณาคดีที่ ๑)
    const S = (id, x, yy, z, rot, role, label) => this.seats.push({ id, x, y: yy, z, rot, role, label });
    S('judge1', cx, dy, -30.6, 0, 'judge', 'บัลลังก์ (ผู้พิพากษาเจ้าของสำนวน)'); S('judge2', cx - 2.2, dy, -30.6, 0, 'judge2', 'บัลลังก์ (องค์คณะ)'); S('judge3', cx + 2.2, dy, -30.6, 0, 'judge2', 'บัลลังก์ (องค์คณะ)');
    S('clerk', cx + 0.7, y, -27.8, 0, 'clerk', 'โต๊ะเจ้าหน้าที่หน้าบัลลังก์'); S('clerk2', cx - 0.7, y, -27.8, 0, 'clerk', 'โต๊ะเจ้าหน้าที่หน้าบัลลังก์');
    S('witness', cx, y, -24.1, PI, 'witness', 'คอกพยาน');
    S('pros', cx - tx + 0.25 * tw, y, -20.8, PI, 'prosecutor', 'โต๊ะพนักงานอัยการ (ฝ่ายโจทก์)'); S('pros2', cx - tx - 0.25 * tw, y, -20.8, PI, 'any', 'ที่นั่งข้างโต๊ะฝ่ายโจทก์');
    S('def', cx + tx - 0.25 * tw, y, -20.8, PI, 'lawyer', 'โต๊ะทนายจำเลย'); S('def2', cx + tx + 0.25 * tw, y, -20.8, PI, 'any', 'ที่นั่งข้างโต๊ะทนายจำเลย');
    rows.forEach((z, r) => { for (const s of [-1, 1]) { for (let k = 0; k < 5; k++) { const x = cx + s * (1.8 + k * (pl - 1.2) / 4); if (r === 0 && k === 0) { S(s < 0 ? 'plaintiff' : 'accused', x, y, z, PI, s < 0 ? 'plaintiff' : 'accused', s < 0 ? 'ที่นั่งโจทก์/ผู้เสียหาย' : 'ที่นั่งจำเลย'); continue; } S('g' + (r * 2 + (s < 0 ? 0 : 1)) + '_' + k, x, y, z, PI, 'public', 'ที่นั่งประชาชน'); } } });
    this.court1 = { cx, gateZ: -19.6, boxZ: -24.1, aisleZ: -20.2 };
    // เอกสารบนโต๊ะ (หยิบอ่านได้จริง — เนื้อหามาจากคำพิพากษาจริงของคดี)
    this.docs.push({ id: 'file', x: cx + 0.45, y: dy + 0.81, z: -29.3, ry: PI, label: 'สำนวนคดีบนบัลลังก์' });
    this.docs.push({ id: 'indict', x: cx - tx, y: y + 0.765, z: -21.85, ry: PI, label: 'สำเนาคำฟ้อง (โต๊ะฝ่ายโจทก์)' });
    this.docs.push({ id: 'exhibits', x: cx + tx, y: y + 0.765, z: -21.85, ry: PI, label: 'บัญชีระบุพยาน/เอกสารหมาย (โต๊ะทนายจำเลย)' });
    this.docs.push({ id: 'record', x: cx - 0.6, y: y + 0.765, z: -27.1, ry: PI, label: 'รายงานกระบวนพิจารณา (แบบร่างจำลอง)' });
    // นาฬิกาแขวน (เวลาจริงของเครื่อง)
    this.clock = this.addSign('--:--', 0.8, 0.8, x0 + 0.12, y + 3.4, -22, PI / 2, { bg: '#ffffff', color: '#111', border: '#5b3a1e' });
  }

  /* ---------- ชั้น 2 ---------- */
  floor2(info) {
    const b = this.B.int2, f = this.B.furn2, y = Y2, y1 = TOP, T = 0.2;
    const holes = [[-15, -8.6, -13, -1.3], [13, -8.6, 15, -1.3], [9, -8.5, 11, -6], [-8, -36, -0.7, -34.5]];
    this.floorMinus(-29.8, -31.8, 29.8, -0.2, y, holes, b, M.marble); this.floorMinus(-11.8, -35.8, 11.8, -31.8, y, holes, b, M.marble);
    for (const [a, c, d, e] of [...this.rectsMinus(-29.8, -31.8, 29.8, -0.2, holes), ...this.rectsMinus(-11.8, -35.8, 11.8, -31.8, holes)]) this.bb(this.B.int1, M.ceiling, a, y - 0.36, c, d, y - 0.3, e, false, { noShadow: true }); // ฝ้าชั้น 1
    // ราวกันตกรอบช่องบันได
    for (const sx of [-1, 1]) { const wx = sx < 0 ? -13 : 13; this.railZ(b, wx, -8.6, -1.3, y, 1.0); this.railX(b, -8.6, sx < 0 ? -15 : 13, sx < 0 ? -13 : 15, y, 1.0); }
    this.railX(b, -34.5, -8, -0.7, y, 1.0); this.railZ(b, -8, -36, -34.5, y, 1.0);
    // ผนัง
    this.wallX(b, M.wallInt, -9, -30, -15, y, y1, T, [[-23.5, -21.5, DOOR_H]]);
    this.wallX(b, M.wallInt, -9, -8, 8, y, y1, T, [[-1, 1, DOOR_H]]);
    this.wallX(b, M.wallInt, -9, 15, 30, y, y1, T, [[21.5, 23.5, DOOR_H]]);
    for (const x of [-15, -8, 8, 15]) this.wallZ(b, M.wallInt, x, -9, -0.2, y, y1, T);
    this.swingDoor('chamber', 'ประตูห้องผู้พิพากษา', -22.5, y, -9, 2.0, 'x', { single: true, window: false });
    this.addSign('ห้องผู้พิพากษา', 1.9, 0.36, -22.5, y + 2.65, -9.12, PI, { bg: '#5b1a1a', border: '#d4a62a' });
    this.swingDoor('meeting', 'ประตูห้องประชุม', 0, y, -9, 2.0, 'x');
    this.addSign('ห้องประชุม', 1.6, 0.36, 0, y + 2.65, -9.12, PI, { bg: '#1f3a5f' });
    this.swingDoor('rest', 'ประตูห้องพักผู้พิพากษา', 22.5, y, -9, 2.0, 'x', { single: true, window: false });
    this.addSign('ห้องพักผู้พิพากษา', 2.0, 0.36, 22.5, y + 2.65, -9.12, PI, { bg: '#5b1a1a', border: '#d4a62a' });
    this.backBand(b, f, y, y1, [[7, -30, -21], [8, -21, -12], [6, -10, 10], [9, 12, 21], [10, 21, 30]], 2);
    // บันไดส่วนตัวผู้พิพากษา (ทางเดินหลัง) ขึ้นจาก x = -8 ไป x = -0.7
    this.stairsVis(this.B.int1, M.marble, -36, -34.5, -8, -0.7, Y1, Y2, 26, 'x'); this.phys.stairs(-8, -36, -0.7, -34.5, 'x', -8, -0.7, Y1, Y2, 26);
    this.bb(this.B.int1, M.wallInt, -7, Y1, -34.56, -0.7, Y2, -34.44, true);
    // ห้องผู้พิพากษา (หน้า 6 ข้อ 8–10 · ข้อกำหนดข้อ 7)
    this.zone('chamber', 'ชั้น ๒ · ห้องผู้พิพากษา', 2, -30, -9, -15, 0);
    this.bb(f, M.carpet, -29.8, y, -8.9, -15.1, y + 0.012, -0.2, false, { noShadow: true });
    this.desk(f, -26, y, -4.6, 0, true, 2.4, true);
    this.chair(f, -26.6, y, -6.2, 0, false); this.chair(f, -25.4, y, -6.2, 0, false);
    for (let i = 0; i < 4; i++) this.shelf(f, -29.6, y, -1.6 - i * 1.25, PI / 2, 3, true);
    this.shelf(f, -15.4, y, -2.0, -PI / 2, 3, true);
    this.sofa(f, -18.5, y, -1.2, PI, 2.4); this.table(f, -18.5, y, -3.2, 1.4, 0.7, 0, true, 0.45); this.sofa(f, -16.0, y, -3.4, -PI / 2, 1.8);
    // ราวแขวนครุย (เสื้อครุยดำ ขอบกำมะหยี่)
    this.bb(f, M.metal, -16.2, y, -7.8, -16.1, y + 1.8, -7.7, true); this.bb(f, M.metal, -16.6, y + 1.7, -7.78, -15.7, y + 1.74, -7.72, false);
    f.add(new THREE.CylinderGeometry(0.18, 0.42, 1.35, 12, 1, true), M.black, -16.15, y + 1.0, -7.75, 0, 0, 0, 1, 1, 0.45);
    this.bb(f, M.carpet, -16.24, y + 0.4, -7.58, -16.06, y + 1.6, -7.55, false);
    this.docs.push({ id: 'judgment', x: -26.35, y: y + 0.765, z: -4.5, ry: 0, label: 'คำพิพากษาฉบับเต็ม (ข้อมูลจริง)' });
    this.docs.push({ id: 'deka', x: -25.3, y: y + 0.765, z: -4.4, ry: 0, label: 'แท็บเล็ต: ค้นคำพิพากษาฎีกา' });
    this.interact.push({ id: 'library', kind: 'library', x: -28.9, y, z: -3.5, r: 1.6, label: 'ตู้หนังสือกฎหมาย: เปิดห้องสมุดคำพิพากษา' });
    // ห้องประชุม
    this.zone('meeting', 'ชั้น ๒ · ห้องประชุม', 2, -8, -9, 8, 0);
    this.table(f, 0, y, -4.5, 8, 2.0, 0, true); for (let i = -3; i <= 3; i++) { this.chair(f, i * 1.1, y, -3.1, PI, false); this.chair(f, i * 1.1, y, -5.9, 0, false); }
    this.addSign('ห้องประชุม', 3, 0.6, 0, y + 2.4, -8.88, 0, { bg: '#1f3a5f' });
    // ห้องพักผู้พิพากษา
    this.zone('rest', 'ชั้น ๒ · ห้องพักผู้พิพากษา', 2, 15, -9, 30, 0);
    this.sofa(f, 22, y, -1.2, PI, 3); this.sofa(f, 22, y, -6.0, 0, 3); this.table(f, 22, y, -3.6, 1.8, 0.8, 0, true, 0.45); this.shelf(f, 29.6, y, -4, -PI / 2, 3, true);
    this.zone('corr2', 'ชั้น ๒ · ทางเดินหน้าห้องพิจารณาคดี', 2, -30, -13, 30, -9);
    for (const sx of [-1, 1]) this.zone('stair2' + sx, 'ชั้น ๒ · โถงบันได', 2, sx < 0 ? -15 : 8, -9, sx < 0 ? -8 : 15, 0);
    for (let x = -27; x <= 27; x += 4.5) for (const z of [-11, -4.5]) this.bb(b, M.lamp, x - 0.6, y1 - 0.33, z - 0.15, x + 0.6, y1 - 0.3, z + 0.15, false, { noShadow: true });
  }

  /* ---------- ลิฟต์ ---------- */
  elevator() {
    const b = this.B.int1, x0 = 9, x1 = 11, z0 = -8.5, z1 = -6;
    this.bb(b, M.metal, x0 - 0.1, 0, z0 - 0.1, x0, TOP, z1, true); this.bb(b, M.metal, x1, 0, z0 - 0.1, x1 + 0.1, TOP, z1, true); this.bb(b, M.metal, x0, 0, z0 - 0.1, x1, TOP, z0, true);
    this.bb(b, M.metal, x0, Y1 + 2.4, z1 - 0.05, x1, Y2, z1 + 0.05, { walk: false }); this.bb(b, M.metal, x0, Y2 + 2.4, z1 - 0.05, x1, TOP, z1 + 0.05, { walk: false });
    const L = this.lift = { y: Y1, target: Y1, x: 10, z: -7.25, doors: {} };
    const cab = new THREE.Group(); this.group.add(cab); L.cab = cab;
    const fl = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 2.4), M.granite); fl.position.y = -0.04; cab.add(fl);
    const ce = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 2.4), M.lamp); ce.position.y = 2.55; cab.add(ce);
    cab.position.set(10, Y1, -7.25);
    this.phys.floor(x0 + 0.05, z0 + 0.05, x1 - 0.05, z1 - 0.05, () => L.y);
    for (const fy of [Y1, Y2]) {
      const dl = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.3, 0.05), M.chrome), dr = dl.clone(); dl.position.set(9.7, fy + 1.15, z1 + 0.06); dr.position.set(10.3, fy + 1.15, z1 + 0.06); this.group.add(dl, dr);
      const col = this.phys.box(x0, z1 - 0.08, x1, z1 + 0.08, fy, fy + 2.4);
      L.doors[fy] = { col, dl, dr, o: 0 };
      this.addSign(fy === Y1 ? 'ลิฟต์ · ชั้น ๑' : 'ลิฟต์ · ชั้น ๒', 1.2, 0.26, 10, fy + 2.65, z1 + 0.1, 0, { bg: '#24364f' });
      this.interact.push({ id: 'liftCall' + fy, kind: 'lift', x: 10, y: fy, z: -5.4, r: 1.3, label: () => (Math.abs(L.y - fy) < 0.02 ? 'ลิฟต์อยู่ชั้นนี้ — เดินเข้าไปได้' : 'กดเรียกลิฟต์'), act: () => { L.target = fy; } });
    }
    this.interact.push({ id: 'liftIn', kind: 'lift', x: 10, y: null, z: -7.3, r: 1.0, inLift: true, label: () => (L.y < Y2 - 0.1 ? 'กดปุ่มลิฟต์: ขึ้นชั้น ๒' : 'กดปุ่มลิฟต์: ลงชั้น ๑'), act: () => { L.target = L.y < (Y1 + Y2) / 2 ? Y2 : Y1; } });
    this.updaters.push((dt, t, env, pp) => {
      const d = L.target - L.y, moving = Math.abs(d) > 0.005;
      let doorsShut = true; for (const k in L.doors) if (L.doors[k].o > 0.02) doorsShut = false;
      if (moving && doorsShut) L.y += Math.sign(d) * Math.min(Math.abs(d), dt * 1.1); else if (!moving) L.y = L.target;
      cab.position.y = L.y;
      for (const k in L.doors) {
        const D = L.doors[k], fy = +k, here = !moving && Math.abs(L.y - fy) < 0.01, near = pp && Math.abs(pp.y - fy) < 1.2 && Math.abs(pp.x - 10) < 1.6 && pp.z > -9 && pp.z < -4.5;
        const want = here && near ? 1 : 0; D.o += Math.sign(want - D.o) * Math.min(Math.abs(want - D.o), dt * 1.5);
        D.dl.position.x = 9.7 - D.o * 0.55; D.dr.position.x = 10.3 + D.o * 0.55; D.col.disabled = D.o > 0.8;
      }
    });
    this.zone('lift', 'ลิฟต์', 1, 9, -8.5, 11, -6); this.zone('lift2', 'ลิฟต์', 2, 9, -8.5, 11, -6);
  }

  /* ---------- เฟอร์นิเจอร์ ---------- */
  chair(f, x, y, z, rot, high) {
    const P = (m, lx, ly, lz, sx, sy, sz, rx = 0) => this.part(f, m, GEO.box, x, y, z, rot, lx, ly, lz, sx, sy, sz, rx);
    P(M.leather, 0, 0.47, 0, 0.56, 0.1, 0.52); P(M.leather, 0, high ? 1.02 : 0.8, -0.25, 0.56, high ? 1.0 : 0.56, 0.1, -0.08);
    if (high) { P(M.woodDark, 0, 1.55, -0.27, 0.62, 0.1, 0.12); for (const s of [-1, 1]) P(M.woodDark, s * 0.3, 0.68, 0, 0.06, 0.06, 0.5); }
    this.part(f, M.metal, GEO.cyl8, x, y, z, rot, 0, 0.21, 0, 0.06, 0.42, 0.06);
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; this.part(f, M.metal, GEO.box, x, y, z, rot + a, 0, 0.04, 0.18, 0.04, 0.04, 0.36); }
  }
  pew(f, x, y, z, rot, len, col) {
    const P = (m, lx, ly, lz, sx, sy, sz) => this.part(f, m, GEO.box, x, y, z, rot, lx, ly, lz, sx, sy, sz);
    P(M.wood, 0, 0.45, 0, len, 0.07, 0.46); P(M.wood, 0, 0.78, -0.24, len, 0.55, 0.06);
    for (const k of [-0.5, 0, 0.5]) { P(M.woodDark, k * (len - 0.1), 0.42, -0.05, 0.07, 0.84, 0.5); }
    if (col) { const c = Math.abs(Math.sin(rot)) > 0.5; const hx = c ? 0.3 : len / 2, hz = c ? len / 2 : 0.3; this.phys.box(x - hx, z - hz, x + hx, z + hz, y, y + 0.95); }
  }
  table(f, x, y, z, w, d, rot, col, h = 0.76) {
    const P = (m, lx, ly, lz, sx, sy, sz) => this.part(f, m, GEO.box, x, y, z, rot, lx, ly, lz, sx, sy, sz);
    P(M.wood, 0, h - 0.03, 0, w, 0.06, d); P(M.woodDark, 0, (h - 0.06) / 2, -d / 2 + 0.05, w - 0.1, h - 0.06, 0.04);
    for (const s of [-1, 1]) P(M.woodDark, s * (w / 2 - 0.05), (h - 0.06) / 2, 0, 0.06, h - 0.06, d - 0.1);
    if (col) { const c = Math.abs(Math.sin(rot)) > 0.5; const hx = (c ? d : w) / 2, hz = (c ? w : d) / 2; this.phys.box(x - hx, z - hz, x + hx, z + hz, y, y + h); }
  }
  /** โต๊ะทำงาน: ผู้ใช้นั่งด้าน +z ของโต๊ะ (ในพิกัดเฉพาะที่) หันเข้าหาจอ */
  desk(f, x, y, z, rot, pc, w = 1.6, high = false) {
    this.table(f, x, y, z, w, 0.8, rot, true); this.chair(f, x + Math.sin(rot) * 0.7, y, z + Math.cos(rot) * 0.7, rot + PI, high);
    if (pc) this.monitor(f, x, y + 0.76, z, rot);
    const P = (m, lx, ly, lz, sx, sy, sz) => this.part(f, m, GEO.box, x, y, z, rot, lx, ly, lz, sx, sy, sz);
    P(M.folder, w * 0.3, 0.8, 0.1, 0.32, 0.05, 0.24); P(M.paper, w * 0.3, 0.83, 0.1, 0.3, 0.01, 0.22); P(M.folder, w * 0.3 + 0.04, 0.86, 0.08, 0.32, 0.04, 0.24);
  }
  monitor(f, x, y, z, rot) {
    const P = (m, lx, ly, lz, sx, sy, sz) => this.part(f, m, GEO.box, x, y, z, rot, lx, ly, lz, sx, sy, sz);
    P(M.plastic, 0, 0.32, -0.15, 0.56, 0.34, 0.03); P(M.screen, 0, 0.32, -0.134, 0.52, 0.3, 0.005); P(M.plastic, 0, 0.1, -0.17, 0.05, 0.2, 0.05); P(M.plastic, 0, 0.01, -0.17, 0.22, 0.02, 0.16);
    P(M.plastic, 0, 0.012, 0.1, 0.44, 0.02, 0.14);
  }
  shelf(f, x, y, z, rot, w, books = true) {
    const P = (m, lx, ly, lz, sx, sy, sz) => this.part(f, m, GEO.box, x, y, z, rot, lx, ly, lz, sx, sy, sz);
    P(M.woodDark, 0, 1.0, -0.17, w, 2.0, 0.04); for (const s of [-1, 1]) P(M.woodDark, s * w / 2, 1.0, 0, 0.04, 2.0, 0.38);
    const cols = [M.folder, M.carpet, M.leatherBrown, M.gableField, M.black];
    for (let r = 0; r < 5; r++) { P(M.woodDark, 0, 0.02 + r * 0.45, 0, w, 0.03, 0.36); if (!books) continue; let bx = -w / 2 + 0.06; let i = r * 7; while (bx < w / 2 - 0.08) { const bw = 0.04 + ((i * 37) % 5) * 0.01, bh = 0.26 + ((i * 13) % 4) * 0.03; P(cols[i % 5], bx + bw / 2, 0.04 + r * 0.45 + bh / 2, 0, bw, bh, 0.26); bx += bw + 0.005; i++; } }
    const c = Math.abs(Math.sin(rot)) > 0.5, hx = c ? 0.2 : w / 2, hz = c ? w / 2 : 0.2; this.phys.box(x - hx, z - hz, x + hx, z + hz, y, y + 2);
  }
  sofa(f, x, y, z, rot, w) {
    const P = (m, lx, ly, lz, sx, sy, sz) => this.part(f, m, GEO.box, x, y, z, rot, lx, ly, lz, sx, sy, sz);
    P(M.leatherBrown, 0, 0.22, 0, w, 0.44, 0.85); P(M.leatherBrown, 0, 0.62, -0.34, w, 0.5, 0.2); for (const s of [-1, 1]) P(M.leatherBrown, s * (w / 2 - 0.1), 0.48, 0, 0.2, 0.3, 0.85);
    const c = Math.abs(Math.sin(rot)) > 0.5, hx = c ? 0.45 : w / 2, hz = c ? w / 2 : 0.45; this.phys.box(x - hx, z - hz, x + hx, z + hz, y, y + 0.9);
  }
  counter(f, xa, xb, y, z) {
    this.bb(f, M.wood, xa, y, z - 0.35, xb, y + 1.05, z + 0.35, true, { wuv: 1 }); this.bb(f, M.marble, xa - 0.05, y + 1.05, z - 0.4, xb + 0.05, y + 1.1, z + 0.4, false, { wuv: 1 });
    for (let x = xa + 1; x < xb; x += 2) { this.monitor(f, x, y + 0.76, z - 0.6, PI); this.chair(f, x, y, z - 1.1, PI * 0, false); }
  }

  /* ---------- อัปเดตทุกเฟรม ---------- */
  setClock(text) { if (!this.clock || text === this._clk) return; this._clk = text; const s = sign(text, 0.8, 0.8, { bg: '#ffffff', color: '#111', border: '#5b3a1e' }); this.clock.material.map.dispose(); this.clock.material.dispose(); this.clock.material = s.material; s.geometry.dispose(); }
  update(dt, t, pp, clockText, env) {
    for (const d of this.doors) {
      if (d.auto && pp) d.target = Math.hypot(pp.x - d.x, pp.z - d.z) < 3.2 && Math.abs(pp.y - d.y) < 1.5 ? 1 : 0;
      if (d.auto && d.npcNear) d.target = 1;
      d.open += Math.sign(d.target - d.open) * Math.min(Math.abs(d.target - d.open), dt * 1.6); d.update(d.open);
    }
    for (const f of this.updaters) f(dt, t, env, pp);
    if (clockText) this.setClock(clockText);
    // แสดง/ซ่อนตามโซน (ลดภาระ GPU): ภายในอาคารโหลดเมื่ออยู่ใกล้หรืออยู่ภายใน
    if (pp) {
      const ins = this.inside(pp), nearB = pp.z > -45 && pp.z < 12 && Math.abs(pp.x) < 40;
      const fl = pp.y > Y2 - 0.6 ? 2 : 1;
      const G = this.G, hall = pp.x > -15 && pp.x < 15 && pp.z > -9;
      G.furn1.visible = nearB && ins && (fl === 1 || hall); G.furn2.visible = nearB && ins && (fl === 2 || hall);
      G.int1.visible = nearB; G.int2.visible = nearB;
    }
  }
}
