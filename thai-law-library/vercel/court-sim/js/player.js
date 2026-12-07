/* ศาลจำลอง — การควบคุมผู้เล่น: เดิน (คีย์บอร์ด/จอยสติ๊กบนจอสัมผัส) กล้องบุคคลที่สาม หมุนกล้องด้วยการลาก ชนกำแพง นั่ง */
import * as THREE from 'three';

const V = new THREE.Vector3(), V2 = new THREE.Vector3();
export class Player {
  constructor(cam, dom, world, ch) {
    this.cam = cam; this.dom = dom; this.world = world; this.ch = ch;
    this.pos = new THREE.Vector3(); this.yaw = 0; this.camYaw = 0; this.camPitch = 0.28; this.dist = 3.4; this.sens = 1;
    this.keys = {}; this.joy = { x: 0, y: 0 }; this.enabled = true; this.seat = null; this.r = 0.3;
    this._kd = e => { if (e.target.closest && e.target.closest('textarea,input')) return; this.keys[e.code] = true; if (e.code === 'KeyE' && this.onAct) this.onAct(); };
    this._ku = e => { this.keys[e.code] = false; };
    addEventListener('keydown', this._kd); addEventListener('keyup', this._ku); addEventListener('blur', () => { this.keys = {}; });
    // ลากเพื่อหมุนกล้อง (เมาส์ หรือนิ้วที่ไม่ได้อยู่บนจอยสติ๊ก)
    this.drag = null;
    this._pd = e => { if (e.target !== dom) return; this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; };
    this._pm = e => { const d = this.drag; if (!d || d.id !== e.pointerId) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; this.camYaw -= dx * 0.005 * this.sens; this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004 * this.sens, -0.5, 1.1); };
    this._pu = e => { if (this.drag && this.drag.id === e.pointerId) this.drag = null; };
    this._wh = e => { if (e.target !== dom) return; this.dist = THREE.MathUtils.clamp(this.dist + Math.sign(e.deltaY) * 0.3, 1.6, 7); };
    dom.addEventListener('pointerdown', this._pd); addEventListener('pointermove', this._pm); addEventListener('pointerup', this._pu); addEventListener('pointercancel', this._pu); dom.addEventListener('wheel', this._wh, { passive: true });
  }
  bindJoystick(el) {
    const knob = el.firstElementChild; let id = null, cx = 0, cy = 0;
    el.addEventListener('pointerdown', e => { id = e.pointerId; const b = el.getBoundingClientRect(); cx = b.left + b.width / 2; cy = b.top + b.height / 2; el.setPointerCapture(id); move(e); });
    const move = e => { if (e.pointerId !== id) return; let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy), m = 45; if (l > m) { dx *= m / l; dy *= m / l; } this.joy.x = dx / m; this.joy.y = dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`; };
    const up = e => { if (e.pointerId !== id) return; id = null; this.joy.x = this.joy.y = 0; knob.style.transform = ''; };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  place(x, z, yaw) { this.pos.set(x, this.world.floorY(x, z), z); this.yaw = yaw; this.camYaw = yaw; this.ch.root.position.copy(this.pos); this.ch.root.rotation.y = yaw; }
  sitAt(seat) {
    this.seat = seat; this.pos.set(seat.x, seat.y, seat.z); this.ch.root.position.set(seat.x, seat.y, seat.z); this.ch.root.rotation.y = seat.rot; this.ch.sit(0.46);
    this.yaw = seat.rot - Math.PI; const fz = seat.z < -30 ? -22 : -28.5; this.camYaw = Math.atan2(-(0 - seat.x), -(fz - seat.z)); this.camPitch = seat.y > 1.6 ? 0.42 : 0.22; this.dist = 1.2;
  }
  standUp() { if (!this.seat) return; const s = this.seat; this.seat = null; this.ch.stand(); const fx = Math.sin(s.rot) * 0.7, fz = Math.cos(s.rot) * 0.7; this.place(s.x + fx, s.z + fz, s.rot - Math.PI); this.dist = 3.4; this.camPitch = 0.28; }
  update(dt) {
    const k = this.keys, ch = this.ch;
    if (!this.seat && this.enabled) {
      let f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) - this.joy.y, s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + this.joy.x;
      const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; }
      const run = k.ShiftLeft || k.ShiftRight || Math.hypot(this.joy.x, this.joy.y) > 0.95, sp = (run ? 3.2 : 1.6) * Math.min(1, Math.hypot(f, s));
      if (sp > 0.05) {
        // ทิศทางอิงกล้อง
        const a = this.camYaw, dx = -Math.sin(a) * f + Math.cos(a) * s, dz = -Math.cos(a) * f - Math.sin(a) * s, dl = Math.hypot(dx, dz) || 1;
        const tgt = Math.atan2(-dx / dl, -dz / dl); let d = tgt - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 10);
        const nx = this.pos.x + dx / dl * sp * dt, nz = this.pos.z + dz / dl * sp * dt, ny = this.world.floorY(nx, nz);
        if (ny - this.pos.y < 0.45) { const p = { x: nx, z: nz }; this.world.collide(p, this.r); this.world.collide(p, this.r); this.pos.x = p.x; this.pos.z = p.z; }
        ch.state = 'walk'; ch.speed = sp;
      } else { ch.state = 'stand'; ch.speed = 0; }
      const fy = this.world.floorY(this.pos.x, this.pos.z); this.pos.y += (fy - this.pos.y) * Math.min(1, dt * 12);
      ch.root.position.copy(this.pos); ch.root.rotation.y = this.yaw + Math.PI;
    }
    // กล้อง
    const head = V.set(this.pos.x, this.pos.y + (this.seat ? 1.15 : 1.55), this.pos.z);
    if (this.seat) {
      // นั่ง: กล้องอยู่ที่ศีรษะ มองไปทางด้านหน้าของที่นั่ง (หันได้)
      const a = this.camYaw + Math.PI, p = this.camPitch - 0.1;
      this.cam.position.set(head.x - Math.sin(a) * 0.35, head.y + 0.12, head.z - Math.cos(a) * 0.35);
      this.cam.lookAt(head.x + Math.sin(a) * Math.cos(p) * 5, head.y - Math.sin(p) * 5 + 0.1, head.z + Math.cos(a) * Math.cos(p) * 5);
      ch.root.visible = false;
    } else {
      ch.root.visible = true;
      let d = this.dist; const dir = V2.set(Math.sin(this.camYaw) * Math.cos(this.camPitch), Math.sin(this.camPitch), Math.cos(this.camYaw) * Math.cos(this.camPitch));
      // ไม่ให้กล้องทะลุกำแพง: เดินตามแนวจากศีรษะ หยุดก่อนชนกล่อง
      for (let t = 0.3; t <= d; t += 0.15) { const x = head.x + dir.x * t, y = head.y + dir.y * t, z = head.z + dir.z * t; if (this.world.hit(x, y, z)) { d = Math.max(0.6, t - 0.2); break; } }
      this.cam.position.set(head.x + dir.x * d, head.y + dir.y * d, head.z + dir.z * d); this.cam.lookAt(head);
    }
  }
  dispose() { removeEventListener('keydown', this._kd); removeEventListener('keyup', this._ku); this.dom.removeEventListener('pointerdown', this._pd); removeEventListener('pointermove', this._pm); removeEventListener('pointerup', this._pu); removeEventListener('pointercancel', this._pu); this.dom.removeEventListener('wheel', this._wh); }
}
