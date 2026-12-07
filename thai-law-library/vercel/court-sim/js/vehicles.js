/* ศาลจำลอง — ยานพาหนะ (สร้างด้วยโค้ด ไม่มียี่ห้อ/โลโก้): เก๋ง กระบะ SUV รถตู้ รถราชการ จักรยานยนต์
 * ตัวถังขึ้นรูปจากโปรไฟล์ด้านข้างจริงของรถแต่ละประเภท (extrude + ขอบมน) · ล้อหมุนตามระยะทาง ล้อหน้าเลี้ยวตามพวงมาลัย
 * การจราจร: ขับชิดซ้าย (ประเทศไทย) · เลี้ยวด้วยแบบจำลองจักรยาน (bicycle model) · เบรกเมื่อมีรถ/คน/ผู้เล่นขวางหน้า · เข้าจอดและออกจากลานจอด
 * ตัวชนแบบกล่องเอียง (OBB) ทั้งรถจอดและรถวิ่ง — ผู้เล่นเดินทะลุรถไม่ได้
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, sign } from './gfx.js';

const rnd = (() => { let s = 4242; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
// โปรไฟล์ด้านข้าง [x (ตามความยาว, หน้า = +), y] · ห้องโดยสาร (กระจก) · ตำแหน่งล้อ · ขนาด
const TYPES = {
  sedan: { L: 4.6, W: 1.78, wheel: [1.38, -1.32], r: 0.31, body: [[-2.3, 0.32], [2.3, 0.32], [2.32, 0.62], [2.2, 0.78], [1.05, 0.88], [0.55, 1.36], [-0.75, 1.42], [-1.55, 1.0], [-2.25, 0.95], [-2.32, 0.6]], cabin: [[1.0, 0.86], [0.52, 1.37], [-0.74, 1.43], [-1.5, 0.98]] },
  gov: null,
  pickup: { L: 5.25, W: 1.85, wheel: [1.6, -1.5], r: 0.36, body: [[-2.62, 0.42], [2.62, 0.42], [2.64, 0.78], [2.5, 0.98], [1.35, 1.06], [0.85, 1.72], [-0.45, 1.76], [-0.65, 1.12], [-2.6, 1.12], [-2.64, 0.6]], cabin: [[1.3, 1.04], [0.82, 1.73], [-0.44, 1.77], [-0.6, 1.1]], bed: true },
  suv: { L: 4.85, W: 1.9, wheel: [1.45, -1.42], r: 0.37, body: [[-2.42, 0.42], [2.42, 0.42], [2.45, 0.82], [2.3, 1.02], [1.2, 1.12], [0.65, 1.78], [-1.9, 1.82], [-2.38, 1.5], [-2.45, 0.7]], cabin: [[1.15, 1.1], [0.62, 1.79], [-1.88, 1.83], [-2.3, 1.48], [-2.33, 1.12]] },
  van: { L: 5.1, W: 1.92, wheel: [1.62, -1.55], r: 0.33, body: [[-2.55, 0.36], [2.55, 0.36], [2.58, 0.8], [2.45, 1.08], [1.75, 1.32], [1.05, 2.05], [-2.48, 2.08], [-2.56, 1.9], [-2.58, 0.6]], cabin: [[1.72, 1.3], [1.02, 2.06], [-2.4, 2.09], [-2.48, 1.32]] }
};
TYPES.gov = TYPES.sedan;
const COLORS = [0xf2f2f0, 0x1c1c1e, 0x8a9198, 0xb9bec4, 0x6b1e1e, 0x1f3550, 0x3d4b3a, 0xd8d2c4, 0x2b2b2b, 0xe9e9e9];
const geoCache = {};
function bodyGeo(t) {
  const T = TYPES[t]; if (geoCache[t]) return geoCache[t];
  const sh = new THREE.Shape(T.body.map(([x, y]) => new THREE.Vector2(x, y)));
  const bev = 0.06, body = new THREE.ExtrudeGeometry(sh, { depth: T.W - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 4 }); body.translate(0, 0, -(T.W - bev * 2) / 2);
  // ช่องล้อ: ไม่เจาะจริง ใช้ซุ้มล้อสีดำทับ
  const cab = new THREE.Shape(T.cabin.map(([x, y]) => new THREE.Vector2(x, y))); const cw = T.W - 0.1;
  const glass = new THREE.ExtrudeGeometry(cab, { depth: cw, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 2 }); glass.translate(0, 0, -cw / 2);
  // ตัวรถด้านบน "ห้องโดยสาร" ใช้กระจกครอบ → หลังคาสีตัวรถทับอีกชั้น
  const top = T.cabin.slice(1, T.cabin.length - (t === 'suv' ? 2 : 1)); let roof = null;
  if (top.length >= 2) { const x0 = Math.min(...top.map(p => p[0])), x1 = Math.max(...top.map(p => p[0])), y = Math.max(...top.map(p => p[1])); roof = new THREE.BoxGeometry(x1 - x0 + 0.05, 0.05, cw - 0.04); roof.translate((x0 + x1) / 2, y + 0.04, 0); }
  return (geoCache[t] = { body, glass, roof });
}
const wheelGeo = (() => { const tire = new THREE.TorusGeometry(0.24, 0.1, 10, 22), rim = new THREE.CylinderGeometry(0.19, 0.19, 0.2, 14); rim.rotateX(Math.PI / 2); return { tire, rim }; })();
const tireMat = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.85 }), rimMat = new THREE.MeshStandardMaterial({ color: 0xb8bec6, metalness: 0.9, roughness: 0.3 });
const headM0 = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d0, emissiveIntensity: 0.2 }), tailM0 = new THREE.MeshStandardMaterial({ color: 0x8a0d0d, emissive: 0xff1a1a, emissiveIntensity: 0.15 });

export function makeCar(type, color) {
  const headM = headM0.clone(), tailM = tailM0.clone();
  const T = TYPES[type], G = bodyGeo(type), g = new THREE.Group(), paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
  const add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  add(G.body, paint); add(G.glass, M.glass); if (G.roof) add(G.roof, paint);
  if (T.bed) { const bed = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, T.W - 0.2), M.black); bed.position.set(-1.62, 1.0, 0); g.add(bed); }
  // ซุ้มล้อ กันชน ไฟหน้า-ท้าย กระจกมองข้าง ป้ายทะเบียน (เว้นว่าง)
  const W2 = T.W / 2;
  for (const s of [-1, 1]) {
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.2), paint); mir.position.set(T.cabin[0][0] - 0.1, T.cabin[0][1] + 0.08, s * (W2 + 0.08)); g.add(mir);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.34), headM); hl.position.set(T.L / 2 + 0.02, T.body[2][1] - 0.02, s * (W2 - 0.3)); g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.3), tailM); tl.position.set(-T.L / 2 - 0.02, T.body[T.body.length - 1][1] + 0.18, s * (W2 - 0.25)); g.add(tl);
  }
  for (const x of [T.L / 2 + 0.03, -T.L / 2 - 0.03]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, T.W - 0.1), M.plastic); b.position.set(x, T.body[0][1] + 0.08, 0); g.add(b); const p = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.42), M.white); p.position.set(x + Math.sign(x) * 0.06, T.body[0][1] + 0.12, 0); g.add(p); }
  if (type === 'gov') { const s = sign('รถราชการ', 0.9, 0.18, { bg: null, color: '#1f3a5f', px: 512 }); for (const sd of [-1, 1]) { const m = s.clone(); m.position.set(0, 0.72, sd * (W2 + 0.002)); m.rotation.y = sd > 0 ? 0 : Math.PI; g.add(m); } }
  // ล้อ (หมุน + เลี้ยว)
  const wheels = [];
  for (const wx of T.wheel) for (const s of [-1, 1]) {
    const steer = new THREE.Group(); steer.position.set(wx, T.r, s * (W2 - 0.12)); g.add(steer);
    const spin = new THREE.Group(); steer.add(spin);
    const tire = new THREE.Mesh(wheelGeo.tire, tireMat); tire.scale.setScalar(T.r / 0.34); tire.castShadow = true; spin.add(tire);
    const rim = new THREE.Mesh(wheelGeo.rim, rimMat); rim.scale.set(T.r / 0.34, T.r / 0.34, 1); spin.add(rim);
    for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.04, T.r * 0.9, 0.04), rimMat); sp.rotation.z = k / 5 * Math.PI * 2; sp.position.z = s * 0.1; spin.add(sp); }
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(T.r + 0.06, T.r + 0.06, 0.05, 16, 1, false, 0, Math.PI), M.black); arch.rotation.x = Math.PI / 2; arch.rotation.y = Math.PI / 2; arch.position.set(wx, T.r, s * (W2 + 0.005)); g.add(arch);
    wheels.push({ steer, spin, front: wx > 0 });
  }
  return { g, wheels, T, type, headM, tailM: tailM };
}
export function makeMoto(color) {
  const headM = headM0;
  const g = new THREE.Group(), paint = new THREE.MeshStandardMaterial({ color, metalness: 0.5, roughness: 0.35 });
  for (const x of [0.62, -0.62]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.06, 8, 18), tireMat); t.position.set(x, 0.32, 0); g.add(t); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 12), rimMat); r.rotation.x = Math.PI / 2; r.position.set(x, 0.32, 0); g.add(r); }
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.8, 4, 8), paint); body.rotation.z = Math.PI / 2 - 0.1; body.position.set(0, 0.62, 0); g.add(body);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.26), M.black); seat.position.set(-0.2, 0.8, 0); g.add(seat);
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6), M.chrome); fork.position.set(0.55, 0.62, 0); fork.rotation.z = 0.35; g.add(fork);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 6), M.black); bar.rotation.x = Math.PI / 2; bar.position.set(0.45, 0.98, 0); g.add(bar);
  const hl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), headM); hl.position.set(0.66, 0.86, 0); g.add(hl);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export class Traffic {
  constructor(scene, world, q) {
    this.scene = scene; this.W = world; this.P = world.phys; this.cars = []; this.parked = []; this.group = new THREE.Group(); scene.add(this.group);
    const types = ['sedan', 'pickup', 'suv', 'van', 'sedan', 'pickup', 'gov', 'sedan', 'suv'];
    // รถจอดในลานจอด (ช่อง 2.6 ม.)
    const spots = []; for (const sx of [-1, 1]) for (let i = 0; i < 12; i++) for (const [z, rot] of [[11.5, Math.PI / 2], [24.5, -Math.PI / 2]]) spots.push([sx * (23.3 + i * 2.6), z, rot]);
    for (let i = 0; i < 14; i++) spots.push([-18.7 + i * 2.6, -43.5, -Math.PI / 2]);
    this.spots = spots.map(s => ({ x: s[0], z: s[1], rot: s[2], used: false }));
    const nPark = q === 'low' ? 10 : q === 'medium' ? 18 : 28;
    for (let i = 0; i < nPark; i++) { const s = this.spots[Math.floor(rnd() * this.spots.length)]; if (s.used) continue; this.park(types[i % types.length], COLORS[i % COLORS.length], s); }
    // ช่องจอดผู้พิพากษาด้านหลัง: รถราชการ 2 คัน
    // จักรยานยนต์จอดเรียง
    for (let i = 0; i < 8; i++) { const m = makeMoto(COLORS[(i * 3) % COLORS.length]); m.position.set(-54 + i * 0.9, 0, 28.6 + (i % 2) * 0.1); m.rotation.y = Math.PI / 2; this.group.add(m); this.P.obb(m.position.x, m.position.z, 0.2, 0.9, Math.PI / 2, 0, 1.1); }
    // รถวิ่งบนถนน
    const nRoad = q === 'low' ? 3 : q === 'medium' ? 5 : 8;
    for (let i = 0; i < nRoad; i++) this.spawnRoad(types[(i + 2) % types.length], COLORS[(i * 7 + 3) % COLORS.length], -180 + i * (360 / nRoad), i % 2);
    this.visitT = 12;
  }
  park(type, color, s) {
    const c = makeCar(type, color); c.g.position.set(s.x, 0, s.z); c.g.rotation.y = s.rot; this.group.add(c.g); s.used = true;
    c.col = this.P.obb(s.x, s.z, c.T.L / 2 + 0.05, c.T.W / 2 + 0.05, s.rot, 0, 1.9); c.spot = s; this.parked.push(c); return c;
  }
  spawnRoad(type, color, x, dir) {
    const c = makeCar(type, color); this.group.add(c.g);
    c.lane = dir; c.speed = 9 + rnd() * 4; c.v = c.speed; c.x = x; c.z = dir ? 40 : 34; c.h = dir ? Math.PI : 0; c.steer = 0; c.path = null;
    c.dyn = { k: 'obb', cx: c.x, cz: c.z, hx: c.T.L / 2, hz: c.T.W / 2, rot: 0, y0: 0, y1: 1.9 }; this.P.dyn.push(c.dyn);
    this.cars.push(c); return c;
  }
  /** สร้างเส้นทางเลี้ยวเข้าลานจอด (ผู้มาติดต่อราชการ) */
  visit(c) {
    const free = this.spots.filter(s => !s.used && s.z > 0 && Math.abs(s.x) < 45); if (!free.length) return;
    const s = free[Math.floor(rnd() * free.length)]; s.used = true; c.spot = s;
    const gx = s.x < 0 ? -16 : 16, ax = s.x < 0 ? -1 : 1;
    c.path = [{ x: gx - ax * 8 * (c.lane ? -1 : 1), z: c.z }, { x: gx, z: 33 }, { x: gx, z: 29 }, { x: gx, z: 18 }, { x: s.x - ax * 1.0, z: 18 }, { x: s.x, z: s.z + (s.z < 18 ? 2.2 : -2.2) }, { x: s.x, z: s.z }];
  }
  /** สิ่งกีดขวางด้านหน้ารถ (ผู้เล่น ตัวละคร รถคันอื่น) ในระยะ d */
  blockedAhead(c, d) {
    const fx = Math.cos(c.h), fz = -Math.sin(c.h);
    const test = (x, z, r) => { const dx = x - c.x, dz = z - c.z, along = dx * fx + dz * fz, side = Math.abs(-dx * fz + dz * fx); return along > 0 && along < d + c.T.L / 2 && side < c.T.W / 2 + r + 0.3; };
    for (const o of this.P.dyn) { if (o === c.dyn || o.disabled) continue; if (o.k === 'circle' && test(o.x, o.z, o.r)) return true; if (o.k === 'obb' && test(o.cx, o.cz, 1)) return true; }
    return false;
  }
  update(dt, night) {
    this.visitT -= dt;
    for (const c of this.cars) {
      let target = c.speed, tx, tz;
      if (c.path && c.path.length) {
        const p = c.path[0]; tx = p.x; tz = p.z; const d = Math.hypot(tx - c.x, tz - c.z);
        target = c.path.length <= 2 ? Math.min(2.2, d * 1.2 + 0.3) : 4.5;
        if (d < 0.6) { c.path.shift(); if (!c.path.length) { // จอดเสร็จ: กลายเป็นรถจอด ตัวชนนิ่ง แล้วสุ่มเวลาออก
          c.parkedT = 25 + rnd() * 40; c.v = 0; } }
      } else if (c.parkedT != null) {
        target = 0; c.parkedT -= dt; if (c.parkedT < 0) { c.parkedT = null; const s = c.spot, gx = s.x < 0 ? -16 : 16; c.path = [{ x: s.x, z: s.z + (s.z < 18 ? 3 : -3) }, { x: gx, z: 18 }, { x: gx, z: 29 }, { x: gx, z: c.lane ? 40 : 34 }, { x: gx + (c.lane ? -10 : 10), z: c.lane ? 40 : 34 }]; c.leaving = true; s.used = false; }
      } else { tx = c.x + (c.lane ? -10 : 10); tz = c.lane ? 40 : 34; if (this.visitT < 0 && rnd() < 0.5 && Math.abs(c.x) > 40 && Math.abs(c.x) < 70 && ((c.lane === 0 && c.x < 0) || (c.lane === 1 && c.x > 0))) { this.visitT = 40 + rnd() * 40; this.visit(c); } }
      if (c.leaving && (!c.path || !c.path.length)) { c.leaving = false; c.path = null; }
      if (tx != null) { // เลี้ยวแบบจักรยาน: มุมพวงมาลัยจำกัด ±0.6 rad
        let want = Math.atan2(-(tz - c.z), tx - c.x) - c.h; want = Math.atan2(Math.sin(want), Math.cos(want));
        const st = THREE.MathUtils.clamp(want * 1.6, -0.6, 0.6); c.steer += (st - c.steer) * Math.min(1, dt * 4);
      } else c.steer *= 0.9;
      if (this.blockedAhead(c, Math.max(3, c.v * 1.2))) target = 0; // เบรก
      const acc = target < c.v ? 7 : 2.2; c.v += THREE.MathUtils.clamp(target - c.v, -acc * dt, acc * dt);
      const wb = c.T.wheel[0] - c.T.wheel[1]; c.h += c.v / wb * Math.tan(c.steer) * dt;
      c.x += Math.cos(c.h) * c.v * dt; c.z -= Math.sin(c.h) * c.v * dt;
      if (!c.path && c.parkedT == null) { if (c.x > 200) c.x = -200; if (c.x < -200) c.x = 200; }
      c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.h;
      for (const w of c.wheels) { w.spin.rotation.z -= c.v * dt / c.T.r; if (w.front) w.steer.rotation.y = c.steer; }
      c.tailM.emissiveIntensity = (target < c.v - 0.1 ? 1.4 : 0.15) + (night ? 0.5 : 0); c.headM.emissiveIntensity = night ? 2 : 0.2;
      Object.assign(c.dyn, { cx: c.x, cz: c.z, rot: c.h });
    }
  }
}
