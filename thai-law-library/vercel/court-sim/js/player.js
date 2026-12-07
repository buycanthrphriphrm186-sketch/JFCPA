/* ศาลจำลอง — ผู้เล่น: ตัวควบคุมตามฟิสิกส์ (เดิน วิ่ง กระโดด ขึ้น-ลงบันไดเป็นขั้น ชนผนัง/เฟอร์นิเจอร์/รถ/ตัวละคร)
 * กล้องบุคคลที่สาม (เมาส์/นิ้วลากหมุน ล้อเมาส์/สองนิ้วซูม) ไม่ทะลุผนัง พื้น เพดาน · นั่ง/ลุกจากที่นั่ง
 */
import * as THREE from 'three';
import { Controller } from './phys.js';

const V = new THREE.Vector3(), V2 = new THREE.Vector3();
export class Player {
  constructor(cam, dom, world, ch, input) {
    this.cam = cam; this.dom = dom; this.world = world; this.ch = ch; this.input = input;
    this.ctl = new Controller(world.phys, 0.28); this.pos = new THREE.Vector3();
    this.yaw = 0; this.camYaw = 0; this.camPitch = 0.28; this.dist = 3.2; this.sens = 1; this.enabled = true; this.seat = null;
    this.drag = null; this.pinch = null; this.ptrs = new Map();
    this._pd = e => { if (e.target !== dom) return; this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (this.ptrs.size === 1) this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; else { this.drag = null; this.pinch = this._pdist(); } };
    this._pm = e => {
      if (this.ptrs.has(e.pointerId)) this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pinch && this.ptrs.size === 2) { const d = this._pdist(); this.dist = THREE.MathUtils.clamp(this.dist * this.pinch / d, 1.2, 7); this.pinch = d; return; }
      const d = this.drag; if (!d || d.id !== e.pointerId) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; this.look(dx, dy);
    };
    this._pu = e => { this.ptrs.delete(e.pointerId); if (this.drag && this.drag.id === e.pointerId) this.drag = null; if (this.ptrs.size < 2) this.pinch = null; };
    this._wh = e => { if (e.target !== dom) return; this.dist = THREE.MathUtils.clamp(this.dist + Math.sign(e.deltaY) * 0.3, 1.2, 7); };
    dom.addEventListener('pointerdown', this._pd); addEventListener('pointermove', this._pm); addEventListener('pointerup', this._pu); addEventListener('pointercancel', this._pu); dom.addEventListener('wheel', this._wh, { passive: true });
  }
  _pdist() { const a = [...this.ptrs.values()]; return a.length < 2 ? 1 : Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1; }
  look(dx, dy) { this.camYaw -= dx * 0.005 * this.sens; this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004 * this.sens, -0.6, 1.2); }
  place(x, z, yaw, y) { this.ctl.place(x, z, y); this.pos.set(this.ctl.pos.x, this.ctl.pos.y, this.ctl.pos.z); if (yaw != null) { this.yaw = yaw; this.camYaw = yaw; } this.ch.root.position.copy(this.pos); this.ch.root.rotation.y = this.yaw + Math.PI; }
  sitAt(seat) {
    this.seat = seat; this.ctl.self.disabled = true; this.pos.set(seat.x, seat.y, seat.z); this.ch.root.position.set(seat.x, seat.y, seat.z); this.ch.root.rotation.y = seat.rot; this.ch.sit(0.46);
    this.yaw = seat.rot - Math.PI; this.camYaw = this.yaw; this.camPitch = 0.12; this.dist = 1.2;
  }
  /** ลุกขึ้น: หาตำแหน่งว่างรอบที่นั่ง (หน้า หลัง ซ้าย ขวา) ที่ไม่ชนสิ่งของและระดับพื้นใกล้เคียง */
  standUp() {
    if (!this.seat) return; const s = this.seat, P = this.world.phys; this.seat = null; this.ch.stand(); this.ctl.self.disabled = false;
    const fx = Math.sin(s.rot), fz = Math.cos(s.rot); let best = null;
    outer: for (const [ax, az] of [[fx, fz], [-fx, -fz], [fz, -fx], [-fz, fx]]) for (const d of [0.75, 1.0, 1.3]) {
      const x = s.x + ax * d, z = s.z + az * d, gy = P.groundAt(x, z, s.y + 0.3); if (Math.abs(gy - s.y) > 0.4) continue;
      if (!P.blockedAt(x, z, 0.28, gy)) { best = { x, z, y: gy }; break outer; }
    }
    best = best || { x: s.x + fx, z: s.z + fz, y: s.y };
    this.place(best.x, best.z, s.rot - Math.PI, best.y); this.dist = 3.2; this.camPitch = 0.28;
  }
  update(dt) {
    const I = this.input, ch = this.ch;
    if (!this.seat) {
      let f = 0, s = 0, run = false;
      if (this.enabled) { const m = I.move(); f = m.f; s = m.s; run = m.run; if (I.take('jump') && this.ctl.jump()) ch.jumpT = 0.6; }
      const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; }
      const sp = (run ? 3.4 : 1.55) * Math.min(1, Math.hypot(f, s));
      let dx = 0, dz = 0;
      if (sp > 0.05) {
        const a = this.camYaw, mx = -Math.sin(a) * f + Math.cos(a) * s, mz = -Math.cos(a) * f - Math.sin(a) * s, ml = Math.hypot(mx, mz) || 1;
        const tgt = Math.atan2(-mx / ml, -mz / ml); let d = tgt - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 10);
        dx = mx / ml * sp * dt; dz = mz / ml * sp * dt;
      }
      const ox = this.ctl.pos.x, oz = this.ctl.pos.z;
      this.ctl.move(dx, dz, dt);
      const real = Math.hypot(this.ctl.pos.x - ox, this.ctl.pos.z - oz) / Math.max(dt, 1e-4); // ความเร็วจริงหลังชน (ไม่ย่ำอยู่กับที่เมื่อชนผนัง)
      this.pos.set(this.ctl.pos.x, this.ctl.pos.y, this.ctl.pos.z);
      ch.state = !this.ctl.ground ? 'air' : real > 0.15 ? 'walk' : 'stand'; ch.speed = Math.min(real, sp || real);
      ch.root.position.copy(this.pos); ch.root.rotation.y = this.yaw + Math.PI;
    }
    // กล้อง
    const head = V.set(this.pos.x, this.pos.y + (this.seat ? 1.15 : 1.55), this.pos.z), P = this.world.phys;
    if (this.seat) {
      const a = this.camYaw + Math.PI, p = this.camPitch;
      this.cam.position.set(head.x + Math.sin(a) * 0.22, head.y + 0.08, head.z + Math.cos(a) * 0.22);
      this.cam.lookAt(head.x + Math.sin(a) * Math.cos(p) * 5, head.y + 0.08 - Math.sin(p) * 5, head.z + Math.cos(a) * Math.cos(p) * 5);
      ch.root.visible = false;
    } else {
      let d = this.dist; const dir = V2.set(Math.sin(this.camYaw) * Math.cos(this.camPitch), Math.sin(this.camPitch), Math.cos(this.camYaw) * Math.cos(this.camPitch));
      for (let t = 0.2; t <= d; t += 0.1) { const x = head.x + dir.x * t, y = head.y + dir.y * t, z = head.z + dir.z * t; if (P.solidAt(x, y, z) || y < P.groundAt(x, z, head.y) + 0.15) { d = Math.max(0.35, t - 0.15); break; } }
      this.cam.position.set(head.x + dir.x * d, head.y + dir.y * d, head.z + dir.z * d); this.cam.lookAt(head);
      ch.root.visible = d > 0.6; // กล้องชิดตัวมาก: ซ่อนตัวละครเพื่อไม่ให้กล้องอยู่ "ในหัว"
    }
  }
  dispose() { this.dom.removeEventListener('pointerdown', this._pd); removeEventListener('pointermove', this._pm); removeEventListener('pointerup', this._pu); removeEventListener('pointercancel', this._pu); this.dom.removeEventListener('wheel', this._wh); const i = this.world.phys.dyn.indexOf(this.ctl.self); if (i >= 0) this.world.phys.dyn.splice(i, 1); }
}
