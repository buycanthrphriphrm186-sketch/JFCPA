/* ศาลจำลอง — ผู้คนและการนำทาง
 * - กริดนำทาง (NavGrid) 0.5 ม. สร้างจากพื้นผิวและตัวชนจริงของฉาก (2.5 มิติ: รู้ความสูงพื้น ขึ้นบันได/ฐานอาคารได้) · ค้นเส้นทาง A*
 * - เครื่องสถานะของคนเดิน: เลือกจุดหมาย → เดินตามเส้นทาง → หลบ/หยุดให้ผู้เล่น/คนอื่น → ถึงที่หมาย ยืนรอ มองรอบ → ไปต่อ
 * - เปิดประตูเองเมื่อเดินผ่าน · กางร่มเมื่อฝนตก · หันมองผู้เล่นเมื่อเข้าใกล้
 */
import * as THREE from 'three';
import { Y1 } from './world.js';

const rnd = (() => { let s = 777; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
export class NavGrid {
  constructor(phys, x0 = -70, z0 = -60, x1 = 70, z1 = 31.4, cs = 0.5) {
    this.P = phys; this.x0 = x0; this.z0 = z0; this.cs = cs; this.nx = Math.ceil((x1 - x0) / cs); this.nz = Math.ceil((z1 - z0) / cs);
    const N = this.nx * this.nz; this.h = new Float32Array(N); this.ok = new Uint8Array(N);
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) { const x = x0 + (i + 0.5) * cs, z = z0 + (j + 0.5) * cs; this.h[j * this.nx + i] = phys.groundAt(x, z, Y1 + 0.05); this.ok[j * this.nx + i] = 1; }
    const r = 0.32;
    for (const c of phys.cols) {
      if (c.walk === false || c.door) continue;
      let bx0, bx1, bz0, bz1; if (c.k === 'obb') { const e = Math.hypot(c.hx, c.hz); bx0 = c.cx - e; bx1 = c.cx + e; bz0 = c.cz - e; bz1 = c.cz + e; } else { bx0 = c.x0; bx1 = c.x1; bz0 = c.z0; bz1 = c.z1; }
      const i0 = Math.max(0, Math.floor((bx0 - r - x0) / cs)), i1 = Math.min(this.nx - 1, Math.floor((bx1 + r - x0) / cs)), j0 = Math.max(0, Math.floor((bz0 - r - z0) / cs)), j1 = Math.min(this.nz - 1, Math.floor((bz1 + r - z0) / cs));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * this.nx + i, g = this.h[k]; if (c.y1 <= g + 0.2 || c.y0 >= g + 1.7) continue;
        const x = x0 + (i + 0.5) * cs, z = z0 + (j + 0.5) * cs; let lx = x, lz = z, ax0 = c.x0, ax1 = c.x1, az0 = c.z0, az1 = c.z1;
        if (c.k === 'obb') { const dx = x - c.cx, dz = z - c.cz, cs2 = Math.cos(c.rot), sn = Math.sin(c.rot); lx = dx * cs2 - dz * sn; lz = dx * sn + dz * cs2; ax0 = -c.hx; ax1 = c.hx; az0 = -c.hz; az1 = c.hz; }
        const qx = Math.max(ax0, Math.min(lx, ax1)), qz = Math.max(az0, Math.min(lz, az1)); if ((lx - qx) ** 2 + (lz - qz) ** 2 < r * r) this.ok[k] = 0;
      }
    }
  }
  idx(x, z) { const i = Math.floor((x - this.x0) / this.cs), j = Math.floor((z - this.z0) / this.cs); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i; }
  pos(k) { return { x: this.x0 + (k % this.nx + 0.5) * this.cs, z: this.z0 + (Math.floor(k / this.nx) + 0.5) * this.cs, y: this.h[k] }; }
  nearestOk(k) { if (k >= 0 && this.ok[k]) return k; const i0 = k % this.nx, j0 = Math.floor(k / this.nx); for (let r = 1; r < 8; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) continue; const q = j * this.nx + i; if (this.ok[q]) return q; } return -1; }
  /** A* (8 ทิศ ไม่ตัดมุมผ่านสิ่งกีดขวาง ไม่ข้ามความต่างระดับเกิน 0.4 ม.) แล้วลดจุดด้วย line-of-sight */
  path(ax, az, bx, bz) {
    let s = this.nearestOk(this.idx(ax, az)), g = this.nearestOk(this.idx(bx, bz)); if (s < 0 || g < 0) return null;
    const N = this.nx * this.nz, G = this.gS || (this.gS = new Float32Array(N)), from = this.fr || (this.fr = new Int32Array(N)), seen = this.sn || (this.sn = new Uint32Array(N)); this.stamp = (this.stamp || 0) + 1; const st = this.stamp;
    const heap = [], push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    const gx = g % this.nx, gz = Math.floor(g / this.nx), H = k => { const dx = Math.abs(k % this.nx - gx), dz = Math.abs(Math.floor(k / this.nx) - gz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    G[s] = 0; seen[s] = st; from[s] = -1; push(s, H(s)); let it = 0;
    while (heap.length && it++ < 60000) {
      const [, k] = pop(); if (k === g) break; const i = k % this.nx, j = Math.floor(k / this.nx);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= this.nx || nj >= this.nz) continue;
        const q = nj * this.nx + ni; if (!this.ok[q] || Math.abs(this.h[q] - this.h[k]) > 0.4) continue;
        if (di && dj && (!this.ok[j * this.nx + ni] || !this.ok[nj * this.nx + i])) continue;
        const ng = G[k] + (di && dj ? 1.414 : 1); if (seen[q] === st && ng >= G[q]) continue; seen[q] = st; G[q] = ng; from[q] = k; push(q, ng + H(q));
      }
    }
    if (seen[g] !== st) return null;
    const raw = []; for (let k = g; k !== -1; k = from[k]) raw.push(k); raw.reverse();
    const out = [this.pos(raw[0])]; let a = 0;
    for (let b = 2; b < raw.length; b++) if (!this.los(raw[a], raw[b])) { out.push(this.pos(raw[b - 1])); a = b - 1; }
    out.push(this.pos(raw[raw.length - 1])); return out;
  }
  los(a, b) { const A = this.pos(a), B = this.pos(b), n = Math.ceil(Math.hypot(B.x - A.x, B.z - A.z) / (this.cs * 0.5)); let ph = A.y; for (let t = 1; t <= n; t++) { const k = this.idx(A.x + (B.x - A.x) * t / n, A.z + (B.z - A.z) * t / n); if (k < 0 || !this.ok[k] || Math.abs(this.h[k] - ph) > 0.4) return false; ph = this.h[k]; } return true; }
}

/** ร่ม (กางเมื่อฝนตก) */
function umbrella(color) {
  const g = new THREE.Group(), can = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.28, 10, 1, true), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.6 }));
  can.position.y = 2.15; g.add(can); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.95, 6), new THREE.MeshStandardMaterial({ color: 0x222222 })); st.position.y = 1.65; g.add(st);
  g.position.set(0.12, 0, 0.12); g.visible = false; return g;
}

export class Crowd {
  constructor(world, nav) { this.W = world; this.P = world.phys; this.nav = nav; this.list = []; }
  /** เพิ่มคนเดิน (ตัวละครที่โหลดแล้ว) · tint = ปรับสีเสื้อผ้า/ผม ให้หลากหลาย */
  add(ch, opt = {}) {
    if (opt.tint) ch.scene.traverse(o => { if (!o.isMesh) return; const n = o.name; if (/suit|shirt|casual/.test(n)) o.material.color.multiply(new THREE.Color(opt.tint)); if (opt.hair && /short|long|bob|pony|braid|afro/.test(n)) o.material.color.multiply(new THREE.Color(opt.hair)); });
    const n = { ch, dyn: { k: 'circle', x: 0, z: 0, r: 0.28, y0: 0, npc: true }, path: null, wait: 1 + rnd() * 4, st: 'idle', umb: umbrella([0x1f3a5f, 0x7a1d1d, 0x2b2b2b, 0x3d5a3a][this.list.length % 4]), doors: new Set(), stuck: 0 };
    ch.root.add(n.umb); this.P.dyn.push(n.dyn);
    const p = opt.at || this.poi()[0]; ch.root.position.set(p.x, this.P.groundAt(p.x, p.z, 2), p.z); this.list.push(n); return n;
  }
  /** จุดหมายที่คนทั่วไปไปได้ (ภายนอก + โถงชั้น 1 + ห้องบริการประชาชน) */
  poi() {
    return [{ x: -60, z: 30.6 }, { x: 60, z: 30.6 }, { x: 0, z: 30.6 }, { x: -2, z: 22 }, { x: 3, z: 14 }, { x: -30, z: 18 }, { x: 34, z: 18 }, { x: -44, z: 18 }, { x: 46, z: 18 },
      { x: 0, z: 4.5 }, { x: -4.5, z: -5.2 }, { x: 4.5, z: -6.5 }, { x: 26, z: -4.6 }, { x: 18.5, z: -4.2 }, { x: -6, z: -11 }, { x: 6, z: -11 }];
  }
  goto(n, g) { const p = n.ch.root.position, path = this.nav.path(p.x, p.z, g.x, g.z); if (!path || path.length < 2) return false; n.path = path.slice(1); n.st = 'walk'; n.goal = g; n.stuck = 0; return true; }
  update(dt, t, player, env) {
    const pp = player ? player.pos : null, rain = env ? env.state.rain : 0;
    for (const n of this.list) {
      const ch = n.ch, p = ch.root.position;
      n.dyn.x = p.x; n.dyn.z = p.z; n.dyn.y0 = p.y;
      n.umb.visible = rain > 0.35 && !this.W.inside(p);
      if (n.umb.visible) ch.holdUp = true; else ch.holdUp = false;
      // หันมองผู้เล่นเมื่ออยู่ใกล้ (ไม่เกิน 3.5 ม. และอยู่ด้านหน้า)
      if (pp) { const d = Math.hypot(pp.x - p.x, pp.z - p.z); ch.lookTarget = d < 3.5 && Math.abs(pp.y - p.y) < 1.5 ? new THREE.Vector3(pp.x, pp.y + 1.55, pp.z) : null; }
      if (n.st === 'idle') {
        ch.state = 'stand'; ch.speed = 0; n.wait -= dt;
        if (n.wait < 0) { const L = this.poi(); for (let k = 0; k < 4; k++) if (this.goto(n, L[Math.floor(rnd() * L.length)])) break; n.wait = 3 + rnd() * 6; }
        continue;
      }
      if (!n.path || !n.path.length) { n.st = 'idle'; n.wait = 3 + rnd() * 8; for (const d of n.doors) d.target = 0; n.doors.clear(); continue; }
      const w = n.path[0], dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz);
      if (d < 0.25) { n.path.shift(); continue; }
      // เปิดประตูที่อยู่บนเส้นทาง (ภายในระยะ 1.6 ม.)
      for (const door of this.W.doors) { if (Math.abs(door.y - p.y) < 1.2 && Math.hypot(door.x - p.x, door.z - p.z) < 1.8) { if (door.auto) door.npcT = 1.5; else if (!door.locked) { door.target = 1; n.doors.add(door); } } }
      for (const door of [...n.doors]) if (Math.hypot(door.x - p.x, door.z - p.z) > 3) { door.target = 0; n.doors.delete(door); }
      // หยุด/หลบเมื่อมีคนหรือผู้เล่นขวางหน้า
      const fx = dx / d, fz = dz / d; let block = null;
      for (const o of this.P.dyn) { if (o === n.dyn || o.disabled || o.k !== 'circle') continue; const ox = o.x - p.x, oz = o.z - p.z, along = ox * fx + oz * fz, side = Math.abs(-ox * fz + oz * fx); if (along > 0 && along < 1.1 && side < 0.6 && Math.abs((o.y0 ?? p.y) - p.y) < 1) { block = o; break; } }
      let sp = 1.15;
      if (block) {
        n.stuck += dt; sp = 0;
        if (n.stuck > 0.7) { // ก้าวหลบไปทางซ้าย (ตามธรรมเนียมชิดซ้าย) แล้วไปต่อ
          const sx = p.x + fz * 0.7, sz = p.z - fx * 0.7, k = this.nav.idx(sx, sz);
          if (k >= 0 && this.nav.ok[k]) n.path.unshift({ x: sx, z: sz }); else { const ax = p.x - fz * 0.7, az = p.z + fx * 0.7, k2 = this.nav.idx(ax, az); if (k2 >= 0 && this.nav.ok[k2]) n.path.unshift({ x: ax, z: az }); }
          n.stuck = -0.5;
        }
        if (block.player) ch.lookTarget = new THREE.Vector3(block.x, (block.y0 || p.y) + 1.55, block.z);
      } else n.stuck = Math.max(0, n.stuck - dt);
      const m = Math.min(d, sp * dt); p.x += fx * m; p.z += fz * m; p.y = this.P.groundAt(p.x, p.z, p.y + 0.05);
      let yaw = Math.atan2(fx, fz), cur = ch.root.rotation.y, dy = Math.atan2(Math.sin(yaw - cur), Math.cos(yaw - cur)); ch.root.rotation.y = cur + dy * Math.min(1, dt * 6);
      ch.state = sp > 0 ? 'walk' : 'stand'; ch.speed = sp;
    }
    for (const door of this.W.doors) if (door.npcT > 0) { door.npcT -= dt; door.npcNear = true; } else door.npcNear = false;
  }
}
