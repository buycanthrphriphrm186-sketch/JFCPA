/* ศาลจำลอง — ระบบฟิสิกส์ของตัวละคร (Character Controller)
 * - พื้นที่เดินได้หลายชั้น: พื้นเรียบ (rect) · บันไดเป็นขั้นจริง (stairs: สูงตามขั้น ไม่ใช่ทางลาดซ่อน) · พื้นยกที่เปลี่ยนความสูงได้ (ลิฟต์)
 * - ตัวชนมีช่วงความสูง (y0–y1) จึงไม่ชนผนังของชั้นอื่น · กล่องเอียงตามมุม (OBB) สำหรับรถยนต์ · วงกลมสำหรับตัวละครอื่น
 * - แรงโน้มถ่วง กระโดด ก้าวขึ้นขั้นได้ไม่เกิน STEP (ม.) ลงบันได/ตกจากขอบตามแรงโน้มถ่วง · ไม่ทะลุพื้น ผนัง ประตูที่ปิด โต๊ะ เก้าอี้ รถ
 * หน่วย: เมตร · แกน y ขึ้น
 */
export const STEP = 0.36, GRAV = 18, BODY_H = 1.75;

export class Phys {
  constructor() { this.surf = []; this.cols = []; this.dyn = []; }
  /** พื้นเรียบ */
  floor(x0, z0, x1, z1, y, opt = {}) { const s = { k: 'rect', x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y, ...opt }; this.surf.push(s); return s; }
  /** บันได: ขั้นตามแกน (axis 'z' หรือ 'x') จาก (a → b) สูงจาก yA → yB จำนวน n ขั้น */
  stairs(x0, z0, x1, z1, axis, a, b, yA, yB, n, opt = {}) { const s = { k: 'stairs', x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), axis, a, b, yA, yB, n, ...opt }; this.surf.push(s); return s; }
  /** กล่องชน (AABB) มีช่วงความสูง */
  box(x0, z0, x1, z1, y0 = 0, y1 = 3, opt = {}) { const c = { k: 'aabb', x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0, y1, ...opt }; this.cols.push(c); return c; }
  /** กล่องเอียง (OBB) ศูนย์กลาง cx,cz ครึ่งกว้าง hx,hz หมุน rot (เรเดียน รอบแกน y) */
  obb(cx, cz, hx, hz, rot, y0 = 0, y1 = 2, opt = {}) { const c = { k: 'obb', cx, cz, hx, hz, rot, y0, y1, ...opt }; this.cols.push(c); return c; }
  remove(c) { const i = this.cols.indexOf(c); if (i >= 0) this.cols.splice(i, 1); }

  surfY(s, x, z) {
    if (s.disabled || x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) return null;
    if (s.k === 'rect') return typeof s.y === 'function' ? s.y() : s.y;
    const v = s.axis === 'z' ? z : x, t = (v - s.a) / (s.b - s.a); if (t < 0 || t > 1) return null;
    const k = Math.min(s.n, Math.floor(t * s.n) + 1); // ลูกนอนขั้นที่ k (1..n) — ความสูงเป็นขั้น ๆ ตามจริง
    return s.yA + (s.yB - s.yA) * k / s.n;
  }
  /** ความสูงพื้นใต้ตำแหน่ง (เลือกพื้นที่สูงสุดที่ไม่เกินระดับเท้า + STEP) */
  groundAt(x, z, feetY, step = STEP) {
    let best = 0, any = false;
    for (const s of this.surf) { const y = this.surfY(s, x, z); if (y == null) continue; if (y <= feetY + step + 1e-4 && (!any || y > best)) { best = y; any = true; } }
    return any ? Math.max(best, 0) : 0;
  }
  /** ดันวงกลม (x,z,r) ออกจากตัวชนที่อยู่ในช่วงความสูงลำตัว */
  collide(p, r, feetY, h = BODY_H, self = null) {
    const lo = feetY + 0.2, hi = feetY + h;
    for (let it = 0; it < 2; it++) {
      for (const c of this.cols) { if (c.disabled || c.walk === false || c.y1 <= lo || c.y0 >= hi) continue; this._push(c, p, r); }
      for (const d of this.dyn) { if (d === self || d.disabled) continue; if (d.k === 'circle') { if (d.y0 != null && (d.y0 + 1.6 <= lo || d.y0 >= hi)) continue; const dx = p.x - d.x, dz = p.z - d.z, rr = r + d.r, d2 = dx * dx + dz * dz; if (d2 < rr * rr && d2 > 1e-8) { const l = Math.sqrt(d2), k = (rr - l) / l; p.x += dx * k; p.z += dz * k; p.hit = d; } } else this._push(d, p, r); }
    }
  }
  _push(c, p, r) {
    let lx = p.x, lz = p.z, cs = 1, sn = 0, x0 = c.x0, x1 = c.x1, z0 = c.z0, z1 = c.z1;
    if (c.k === 'obb') { cs = Math.cos(c.rot); sn = Math.sin(c.rot); const dx = p.x - c.cx, dz = p.z - c.cz; lx = dx * cs - dz * sn; lz = dx * sn + dz * cs; x0 = -c.hx; x1 = c.hx; z0 = -c.hz; z1 = c.hz; }
    const qx = Math.max(x0, Math.min(lx, x1)), qz = Math.max(z0, Math.min(lz, z1)); let dx = lx - qx, dz = lz - qz; const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return;
    let nx, nz;
    if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; nx = dx * k; nz = dz * k; }
    else { const o = [[lx - x0, -1, 0], [x1 - lx, 1, 0], [lz - z0, 0, -1], [z1 - lz, 0, 1]].sort((a, b) => a[0] - b[0])[0]; nx = o[1] * (o[0] + r); nz = o[2] * (o[0] + r); }
    if (c.k === 'obb') { const wx = nx * cs + nz * sn, wz = -nx * sn + nz * cs; nx = wx; nz = wz; }
    p.x += nx; p.z += nz; p.hit = c;
  }
  /** จุดอยู่ในตัวชนหรือไม่ (ใช้กันกล้องทะลุผนัง/พื้น) */
  solidAt(x, y, z) {
    for (const c of this.cols) {
      if (c.disabled || c.cam === false || y <= c.y0 || y >= c.y1) continue;
      if (c.k === 'obb') { const dx = x - c.cx, dz = z - c.cz, cs = Math.cos(c.rot), sn = Math.sin(c.rot), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; if (Math.abs(lx) < c.hx && Math.abs(lz) < c.hz) return true; }
      else if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) return true;
    }
    return false;
  }
  /** ทดสอบเส้นตรงบนระนาบ (ใช้ตรวจเส้นทางเดินของตัวละครอื่น) */
  blockedAt(x, z, r, y = 0.1) { const p = { x, z }; this.collide(p, r, y, BODY_H); return Math.hypot(p.x - x, p.z - z) > 1e-3; }
}

/** ตัวควบคุมตัวละครผู้เล่น: เดิน วิ่ง กระโดด ก้าวขึ้นขั้นบันได แรงโน้มถ่วง */
export class Controller {
  constructor(phys, r = 0.3) { this.phys = phys; this.r = r; this.pos = { x: 0, y: 0, z: 0 }; this.vy = 0; this.ground = true; this.self = { k: 'circle', x: 0, z: 0, r, player: true }; phys.dyn.push(this.self); }
  place(x, z, y) { this.pos.x = x; this.pos.z = z; this.pos.y = y != null ? y : this.phys.groundAt(x, z, 50); this.vy = 0; this.ground = true; this.sync(); }
  sync() { this.self.x = this.pos.x; this.self.z = this.pos.z; this.self.y0 = this.pos.y; }
  jump(v = 4.6) { if (!this.ground) return false; this.vy = v; this.ground = false; return true; }
  /** dx,dz = ระยะที่ต้องการเคลื่อนในแนวนอน (เมตร) */
  move(dx, dz, dt) {
    const P = this.phys, p = this.pos, steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12));
    let hit = null;
    for (let i = 0; i < steps; i++) {
      const q = { x: p.x + dx / steps, z: p.z + dz / steps };
      const gy = P.groundAt(q.x, q.z, p.y);
      if (gy - p.y > STEP + 1e-3) break; // ผนังของพื้นที่สูงกว่า (เช่น ขอบแท่น) — ก้าวขึ้นไม่ได้
      P.collide(q, this.r, Math.max(p.y, gy), BODY_H, this.self); if (q.hit) hit = q.hit;
      p.x = q.x; p.z = q.z;
      if (this.ground) { const ny = P.groundAt(p.x, p.z, p.y); if (ny >= p.y - STEP) p.y = ny; else this.ground = false; } // ก้าวขึ้น/ลงขั้นบันไดตามจริง
    }
    // แนวตั้ง
    if (!this.ground) {
      this.vy -= GRAV * dt; p.y += this.vy * dt;
      const gy = P.groundAt(p.x, p.z, p.y + Math.max(0, -this.vy * dt) + 0.05);
      if (p.y <= gy) { p.y = gy; this.vy = 0; this.ground = true; }
    }
    this.sync(); return hit;
  }
}
