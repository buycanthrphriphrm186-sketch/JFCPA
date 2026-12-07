/* ศาลจำลอง — แผนที่ประเทศไทย 3 มิติ 77 จังหวัด
 * ขอบเขตจังหวัด: OpenGISData-Thailand (CC BY 4.0) ลดรายละเอียดด้วย Douglas-Peucker 1.2 กม.
 * รายชื่อศาล: courts.json (แต่ละรายการมีแหล่งอ้างอิงของตัวเอง; รายการ verify = ยังต้องยืนยัน)
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const REGION_COL = { 'North': 0x7fa56b, 'Northeast': 0xc9a45c, 'Central': 0x6f9fc2, 'East': 0x5fb3a3, 'West': 0xa98bc4, 'South': 0xd07f6a };
const S = 0.01; // 1 หน่วย = 100 กม.

export class ThaiMap {
  constructor(renderer, onPick) {
    this.r = renderer; this.onPick = onPick; this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x0e1a2b);
    this.cam = new THREE.PerspectiveCamera(45, 1, 0.05, 200); this.cam.position.set(0.6, 11, 9);
    this.scene.add(new THREE.HemisphereLight(0xdfefff, 0x203040, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(5, 10, 6); this.scene.add(d);
    this.ctrl = new OrbitControls(this.cam, renderer.domElement); this.ctrl.enableDamping = true; this.ctrl.maxPolarAngle = 1.25; this.ctrl.minDistance = 2; this.ctrl.maxDistance = 22; this.ctrl.target.set(0.6, 0, 1.4);
    this.ctrl.enabled = false;
    this.meshes = []; this.ray = new THREE.Raycaster(); this.ptr = new THREE.Vector2(); this.hover = null; this.sel = null;
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x15304d, roughness: 0.6 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -0.02; this.scene.add(sea);
  }
  build(map, courts) {
    this.data = map; const byCode = {}; for (const p of courts.provinces) byCode[p.code] = p; this.courts = byCode;
    const grp = new THREE.Group(); this.scene.add(grp);
    for (const p of map.provinces) {
      const shapes = p.rings.map(r => { const s = new THREE.Shape(); for (let i = 0; i < r.length; i += 2) { const x = r[i] * S, y = -r[i + 1] * S; i ? s.lineTo(x, y) : s.moveTo(x, y); } return s; });
      const geo = new THREE.ExtrudeGeometry(shapes, { depth: 0.06, bevelEnabled: false }); geo.rotateX(-Math.PI / 2);
      const base = REGION_COL[p.region6] || 0x999999, playable = (byCode[p.code]?.courts || []).some(c => c.playable);
      const mat = new THREE.MeshStandardMaterial({ color: base, roughness: 0.75, emissive: playable ? 0x3a2a00 : 0x000000 });
      const m = new THREE.Mesh(geo, mat); m.userData = { p, base, playable }; grp.add(m); this.meshes.push(m);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), new THREE.LineBasicMaterial({ color: 0x0b1626, transparent: true, opacity: 0.55 })); grp.add(edges);
    }
    // หมุดตำแหน่งศาลที่เล่นได้ในเฟสนี้
    for (const m of this.meshes) if (m.userData.playable) {
      const p = m.userData.p, x = (p.lon - map.meta.proj.lon0) * 111.32 * Math.cos(map.meta.proj.lat0 * Math.PI / 180) * S, z = -(p.lat - map.meta.proj.lat0) * 111.32 * S;
      const pin = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 16), new THREE.MeshStandardMaterial({ color: 0xffd34d, emissive: 0x7a5a00 })); pin.rotation.x = Math.PI; pin.position.set(x, 0.25, z); this.scene.add(pin); this.pin = pin;
    }
    const dom = this.r.domElement;
    this._mv = e => { const b = dom.getBoundingClientRect(); this.ptr.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); this.pick(false); };
    this._down = e => { this._dx = e.clientX; this._dy = e.clientY; };
    this._up = e => { if (Math.hypot(e.clientX - this._dx, e.clientY - this._dy) < 6) { this._mv(e); this.pick(true); } };
    return this;
  }
  pick(click) {
    this.ray.setFromCamera(this.ptr, this.cam); const h = this.ray.intersectObjects(this.meshes)[0], m = h ? h.object : null;
    if (m !== this.hover) { if (this.hover && this.hover !== this.sel) this.hover.material.color.setHex(this.hover.userData.base); this.hover = m; if (m && m !== this.sel) m.material.color.offsetHSL(0, 0, 0.12); this.r.domElement.style.cursor = m ? 'pointer' : 'grab'; }
    if (click && m) { if (this.sel) this.sel.material.color.setHex(this.sel.userData.base); this.sel = m; m.material.color.setHex(0xfff1b8); this.onPick(m.userData.p, this.courts[m.userData.p.code]); }
  }
  activate(on) {
    const d = this.r.domElement; this.ctrl.enabled = on; this.active = on;
    for (const [ev, f] of [['pointermove', this._mv], ['pointerdown', this._down], ['pointerup', this._up]]) on ? d.addEventListener(ev, f) : d.removeEventListener(ev, f);
  }
  resize(w, h) { this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  render(dt, t) { this.ctrl.update(); if (this.pin) { this.pin.position.y = 0.28 + Math.sin(t * 3) * 0.05; this.pin.rotation.y += dt; } this.r.render(this.scene, this.cam); }
  dispose() { this.activate(false); this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
}
