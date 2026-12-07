/* ศาลจำลอง — สภาพแวดล้อม: ท้องฟ้า ดวงอาทิตย์ตามเวลา (กลางวัน-กลางคืน) เงาตามดวงอาทิตย์ เมฆ 3 มิติลอยตามลม + เงาเมฆบนพื้น
 * นก 3 มิติ (กระพือปีก บิน เกาะหลังคา/รั้ว) ต้นไม้ หญ้าไหวตามลม สภาพอากาศ (แดด มีเมฆ ฝนตก) พื้นเปียก เสียงบรรยากาศ (สังเคราะห์ด้วย WebAudio)
 */
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M } from './gfx.js';

const rnd = (() => { let s = 98765; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
const windU = { value: 0 }, timeU = { value: 0 };
/** ใส่การไหวตามลมใน vertex shader (ต้นไม้/หญ้า) — สูงยิ่งไหวมาก */
function windify(mat, amp, ref = 1) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uWind = windU; sh.uniforms.uTime = timeU;
    sh.vertexShader = 'uniform float uWind; uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wp0 = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wp0 = instanceMatrix * wp0;
      #endif
      float hk = clamp(transformed.y / ${ref.toFixed(2)}, 0.0, 1.0); hk *= hk;
      float ph = wp0.x * 0.35 + wp0.z * 0.27;
      transformed.x += (sin(uTime * 1.7 + ph) * 0.6 + sin(uTime * 3.1 + ph * 1.7) * 0.25 + uWind * 0.8) * ${amp.toFixed(3)} * (0.4 + uWind) * hk;
      transformed.z += cos(uTime * 1.3 + ph) * ${amp.toFixed(3)} * 0.5 * (0.4 + uWind) * hk;`);
  };
  return mat;
}

export class Env {
  constructor(scene, renderer, world, q) {
    this.scene = scene; this.r = renderer; this.world = world; this.q = q;
    this.state = { mode: 'auto', kind: 'clear', wind: 0.35, rain: 0, cloud: 0.35, hour: null };
    this.group = new THREE.Group(); scene.add(this.group);
    this.sky(); this.lights(); this.clouds(); this.trees(); if (q !== 'low') this.grass(); this.birds(); this.rainFx();
    this.nextWeather = 120 + rnd() * 120; this.t = 0;
  }
  /* ---------- ท้องฟ้าและแสง ---------- */
  sky() {
    const s = this.skyM = new Sky(); s.scale.setScalar(4000); this.scene.add(s);
    const u = s.material.uniforms; u.turbidity.value = 6; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.8;
    this.scene.fog = new THREE.Fog(0xb9c8d6, 120, 420);
  }
  lights() {
    this.hemi = new THREE.HemisphereLight(0xdfe9f5, 0x5a4b3a, 0.9); this.scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xfff1dc, 2.4); sun.castShadow = false;
    const c = sun.shadow.camera; c.left = -45; c.right = 45; c.top = 45; c.bottom = -45; c.near = 1; c.far = 260; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
    this.scene.add(sun, sun.target);
    // ไฟภายในอาคาร (ไม่สร้างเงา): โถง ห้องพิจารณาคดีที่ ๑ ทางเดิน ห้องผู้พิพากษา ห้องพิจารณาคดีที่ ๖
    this.inner = [];
    for (const [x, y, z, i, d] of [[0, 4.9, -4.5, 26, 16], [0, 5.0, -21, 40, 22], [-18, 5.0, -11, 16, 18], [18, 5.0, -11, 16, 18], [-22.5, 9.4, -4.5, 22, 14], [0, 9.5, -21, 34, 22], [0, 9.4, -11, 16, 22], [0, 9.4, -4.5, 14, 12]]) {
      const p = new THREE.PointLight(0xfff0d8, i, d, 1.5); p.position.set(x, y, z); this.scene.add(p); this.inner.push(p);
    }
  }
  setShadows(size) { const s = this.sun; s.castShadow = !!size; if (size) { s.shadow.mapSize.set(size, size); if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; } } }
  /** ชั่วโมง (ทศนิยม) ตามเวลาเครื่องผู้เล่น หรือค่าที่กำหนดในตั้งค่า */
  hour() { if (this.state.hour != null) return this.state.hour; const d = new Date(); return d.getHours() + d.getMinutes() / 60; }
  applySun(center) {
    const h = this.hour(), a = (h - 6) / 12 * Math.PI, el = Math.sin(a) * 1.15, az = Math.cos(a);
    const dir = new THREE.Vector3(az * 0.8, Math.max(-0.3, el), 0.45).normalize();
    this.skyM.material.uniforms.sunPosition.value.copy(dir);
    const day = THREE.MathUtils.clamp(el * 2.2 + 0.15, 0, 1), cl = this.state.cloud, rain = this.state.rain;
    this.day = day;
    const sunI = day * (2.6 - cl * 1.5 - rain * 0.7) * (this.sunOcc ?? 1);
    this.sun.intensity = Math.max(0, sunI); this.sun.color.setHSL(0.09, 0.55, 0.62 + 0.3 * Math.min(1, el * 2));
    this.hemi.intensity = 0.12 + day * (0.8 - rain * 0.2); this.hemi.color.setHSL(0.6, 0.35, 0.45 + 0.4 * day);
    const c = center || { x: 0, y: 0, z: -10 };
    this.sun.position.set(c.x + dir.x * 120, c.y + dir.y * 120, c.z + dir.z * 120); this.sun.target.position.set(c.x, c.y, c.z); this.sun.target.updateMatrixWorld();
    this.skyM.material.uniforms.turbidity.value = 5 + cl * 5 + rain * 2; this.skyM.material.uniforms.rayleigh.value = Math.max(0.15, 1.2 + day * 0.8 - cl * 0.6 - rain * 1.2);
    const fogC = new THREE.Color().setHSL(0.58, 0.18 - rain * 0.1, 0.12 + day * (0.62 - rain * 0.3)); this.scene.fog.color.copy(fogC); this.scene.fog.near = 120 - rain * 70; this.scene.fog.far = 420 - rain * 220;
    for (const p of this.inner) p.intensity = p.userData.base ?? (p.userData.base = p.intensity);
    this.cloudMat.color.setHSL(0.6, 0.06, 0.25 + day * (0.7 - cl * 0.25 - rain * 0.35));
    // ท้องฟ้าครึ้ม/ฝนตก: ภายนอกมืดลงจริง (ภายในอาคารใช้แสงไฟห้อง จึงไม่ลดเพิ่ม)
    const overcast = this.inside ? 0 : rain * 0.38 + cl * 0.1;
    this.r.toneMappingExposure = (this.exposure || 1) * (0.55 + day * 0.45) * (1 - overcast);
  }
  /* ---------- เมฆ 3 มิติ + เงาเมฆ ---------- */
  clouds() {
    this.cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, fog: true });
    const shTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
    const shMat = new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, opacity: 0.5 });
    this.cl = [];
    const n = this.q === 'low' ? 10 : this.q === 'medium' ? 18 : 28;
    for (let i = 0; i < n; i++) {
      const parts = [], k = 6 + Math.floor(rnd() * 7), w = 14 + rnd() * 26;
      for (let j = 0; j < k; j++) { const g = new THREE.IcosahedronGeometry(1, 2), r = 4 + rnd() * 7; g.scale(r, r * (0.6 + rnd() * 0.25), r); g.translate((rnd() - 0.5) * w, (rnd() - 0.2) * 4, (rnd() - 0.5) * w * 0.5); parts.push(g); }
      const m = new THREE.Mesh(mergeGeometries(parts), this.cloudMat); m.position.set((rnd() - 0.5) * 700, 70 + rnd() * 50, (rnd() - 0.5) * 700); this.group.add(m);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.5, w * 0.9), shMat); s.rotation.x = -Math.PI / 2; s.position.set(m.position.x, 0.06, m.position.z); s.renderOrder = 1; this.group.add(s);
      this.cl.push({ m, s, w });
    }
    this.shMat = shMat;
  }
  /* ---------- ต้นไม้ (ก้ามปู/จามจุรี ทรงพุ่มกว้าง · ปาล์ม) ---------- */
  trees() {
    const W = this.world, P = W.phys;
    const spots = [];
    const add = (x, z, t) => { spots.push([x, z, t]); };
    for (let x = -66; x <= 66; x += 11) { add(x + (rnd() - 0.5) * 3, -56 + rnd() * 3, 0); }
    for (let z = -50; z <= 24; z += 12) { add(-64 + rnd() * 3, z, 0); add(64 - rnd() * 3, z, z > 0 ? 1 : 0); }
    for (const x of [-48, -36, -26, 26, 48]) add(x, 4 + rnd() * 2, 1);
    for (const z of [-24, -12]) { add(-44, z, 0); add(50, z, 0); }
    for (let x = -60; x <= 60; x += 16) if (Math.abs(x) > 24) add(x, 46 + rnd() * 3, 0);
    // ต้นก้ามปู: ลำต้น + พุ่มใบหลายก้อน (เรขาคณิตเดียว ใช้ instancing)
    const trunkG = new THREE.CylinderGeometry(0.22, 0.38, 4.2, 8); trunkG.translate(0, 2.1, 0);
    const br = []; for (let i = 0; i < 4; i++) { const g = new THREE.CylinderGeometry(0.08, 0.16, 2.4, 6); g.translate(0, 1.2, 0); g.rotateZ(0.7); g.rotateY(i * Math.PI / 2 + 0.4); g.translate(0, 3.6, 0); br.push(g); }
    const trunkAll = mergeGeometries([trunkG, ...br]);
    const can = []; for (let i = 0; i < 9; i++) { const g = new THREE.IcosahedronGeometry(1, 1), r = 1.6 + rnd() * 1.4; g.scale(r * 1.2, r * 0.7, r * 1.2); const a = rnd() * Math.PI * 2, d = rnd() * 3.2; g.translate(Math.cos(a) * d, 5.4 + rnd() * 1.6, Math.sin(a) * d); can.push(g); }
    const canG = mergeGeometries(can); const pos = canG.attributes.position; for (let i = 0; i < pos.count; i++) { const n = 0.82 + rnd() * 0.3; pos.setXYZ(i, pos.getX(i) * n, pos.getY(i) * (0.95 + rnd() * 0.1), pos.getZ(i) * n); } canG.computeVertexNormals();
    // ปาล์ม: ลำต้นโค้ง + ทางใบ
    const palmT = new THREE.CylinderGeometry(0.16, 0.24, 7, 8, 6); palmT.translate(0, 3.5, 0); { const p = palmT.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.pow(p.getY(i) / 7, 2) * 0.6); }
    const fr = []; for (let i = 0; i < 9; i++) { const g = new THREE.PlaneGeometry(0.7, 3.4, 1, 4); g.translate(0, 1.7, 0); const p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, -Math.pow(p.getY(k) / 3.4, 2) * 1.4); g.rotateX(-1.0); g.rotateY(i / 9 * Math.PI * 2); g.translate(0.6, 7, 0); fr.push(g); }
    const palmF = mergeGeometries(fr);
    const barkM = new THREE.MeshStandardMaterial({ color: 0x5a4433, roughness: 1 }), leafM = windify(new THREE.MeshStandardMaterial({ color: 0x3c6a2c, roughness: 0.95, flatShading: true }), 0.35, 8), frondM = windify(new THREE.MeshStandardMaterial({ color: 0x4d7a2e, roughness: 0.9, side: THREE.DoubleSide }), 0.5, 9);
    const t0 = spots.filter(s => s[2] === 0), t1 = spots.filter(s => s[2] === 1);
    const mk = list => list.map(() => [rnd(), rnd()]);
    const r0 = mk(t0), r1 = mk(t1);
    const instR = (geo, mat, list, rr, sh) => { const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach(([x, z], i) => { o.position.set(x, 0, z); o.rotation.set(0, rr[i][0] * 6.28, 0); o.scale.setScalar(0.85 + rr[i][1] * 0.4); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = sh; m.receiveShadow = true; this.group.add(m); return m; };
    instR(trunkAll, barkM, t0, r0, true); instR(canG, leafM, t0, r0, true); instR(palmT, barkM, t1, r1, true); instR(palmF, frondM, t1, r1, true);
    for (const [x, z] of spots) P.box(x - 0.35, z - 0.35, x + 0.35, z + 0.35, 0, 6);
    this.treeSpots = spots;
  }
  /* ---------- หญ้า (ใบหญ้า 3 มิติ ไหวตามลม) ---------- */
  grass() {
    const n = this.q === 'ultra' ? 26000 : this.q === 'high' ? 16000 : 7000;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.025, 0, 0, 0.025, 0, 0, -0.018, 0.18, 0, 0.018, 0.18, 0, 0, 0.34, 0.02], 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]); g.computeVertexNormals();
    const mat = windify(new THREE.MeshStandardMaterial({ color: 0x5f8a3a, roughness: 1, side: THREE.DoubleSide }), 0.12, 0.34);
    const m = new THREE.InstancedMesh(g, mat, n), o = new THREE.Object3D(), col = new THREE.Color();
    const zones = [[-70, -60, -31, 8, 1], [41, -60, 70, 8, 1], [-30, 1.3, -12, 7.6, 2], [12, 1.3, 30, 7.6, 2], [-70, 8, -56, 29, 1], [56, 8, 70, 29, 1], [-30, -60, 30, -53, 1]];
    const area = zones.map(z => (z[2] - z[0]) * (z[3] - z[1]) * z[4]), tot = area.reduce((a, b) => a + b, 0);
    let i = 0;
    zones.forEach((z, zi) => { const k = Math.round(n * area[zi] / tot); for (let j = 0; j < k && i < n; j++, i++) { o.position.set(z[0] + rnd() * (z[2] - z[0]), 0, z[1] + rnd() * (z[3] - z[1])); o.rotation.set(0, rnd() * 6.28, (rnd() - 0.5) * 0.3); o.scale.set(1, 0.7 + rnd() * 0.8, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.setHSL(0.24 + rnd() * 0.05, 0.45, 0.25 + rnd() * 0.15)); } });
    m.count = i; m.receiveShadow = true; this.group.add(m); this.grassM = m;
  }
  /* ---------- นก ---------- */
  birds() {
    const body = new THREE.ConeGeometry(0.06, 0.32, 6); body.rotateX(Math.PI / 2);
    const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.08, 0, 0, -0.08, 0.36, 0, -0.04], 3)); wing.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0x2f2a26, roughness: 0.9, side: THREE.DoubleSide });
    const perches = []; // สันหลังคา รั้วหน้า หลังคาจั่ว
    for (let x = -26; x <= 26; x += 4) perches.push([x, 16.55, -16]);
    for (let x = -60; x <= 60; x += 9) perches.push([x + 1.5, 1.62, 30]);
    this.bd = [];
    const n = this.q === 'low' ? 6 : 14;
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group(), b = new THREE.Mesh(body, mat), l = new THREE.Mesh(wing, mat), r = new THREE.Mesh(wing, mat); r.scale.x = -1; g.add(b, l, r); g.scale.setScalar(1.3);
      g.position.set((rnd() - 0.5) * 120, 18 + rnd() * 20, -20 + (rnd() - 0.5) * 100); this.group.add(g);
      this.bd.push({ g, l, r, st: 'fly', c: new THREE.Vector3((rnd() - 0.5) * 60, 22 + rnd() * 12, -15 + (rnd() - 0.5) * 50), rad: 18 + rnd() * 25, a: rnd() * 6.28, sp: 0.25 + rnd() * 0.15, ph: rnd() * 6, timer: 8 + rnd() * 25, perches });
    }
  }
  updateBirds(dt, t) {
    for (const B of this.bd) {
      B.timer -= dt; const p = B.g.position;
      if (B.st === 'fly') {
        B.a += B.sp * dt; const tx = B.c.x + Math.cos(B.a) * B.rad, tz = B.c.z + Math.sin(B.a) * B.rad, ty = B.c.y + Math.sin(B.a * 2) * 3;
        const dx = tx - p.x, dz = tz - p.z; p.x += dx * Math.min(1, dt * 2); p.z += dz * Math.min(1, dt * 2); p.y += (ty - p.y) * Math.min(1, dt);
        B.g.rotation.y = Math.atan2(dx, dz); const f = Math.sin(t * 14 + B.ph); B.l.rotation.z = f * 0.9; B.r.rotation.z = -f * 0.9;
        if (B.timer < 0 && this.state.rain < 0.3) { B.st = 'land'; B.tgt = new THREE.Vector3(...B.perches[Math.floor(rnd() * B.perches.length)]); }
      } else if (B.st === 'land') {
        const d = B.tgt.clone().sub(p), L = d.length(); if (L < 0.05) { B.st = 'perch'; B.timer = 6 + rnd() * 18; p.copy(B.tgt); B.l.rotation.z = 1.35; B.r.rotation.z = -1.35; continue; }
        d.multiplyScalar(Math.min(1, dt * 5 / L)); p.add(d); B.g.rotation.y = Math.atan2(d.x, d.z); const f = Math.sin(t * 18 + B.ph); B.l.rotation.z = f * 0.7; B.r.rotation.z = -f * 0.7;
      } else { // เกาะ: หันหัว จิกขน กระโดดเล็กน้อย
        if (Math.sin(t * 3 + B.ph) > 0.97) B.g.rotation.y += (rnd() - 0.5) * 0.8;
        if (B.timer < 0 || this.state.rain > 0.5 || (this.player && this.player.distanceTo(p) < 2.5)) { B.st = 'fly'; B.timer = 10 + rnd() * 30; B.c.set(p.x + (rnd() - 0.5) * 40, 20 + rnd() * 14, p.z + (rnd() - 0.5) * 40); B.a = Math.atan2(p.z - B.c.z, p.x - B.c.x); }
      }
    }
  }
  /* ---------- ฝน ---------- */
  rainFx() {
    const n = this.q === 'low' ? 1500 : this.q === 'medium' ? 3500 : 7000, a = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) { const x = (rnd() - 0.5) * 60, y = rnd() * 30, z = (rnd() - 0.5) * 60; a.set([x, y, z, x + 0.02, y - 0.45, z], i * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xaabbcc, transparent: true, opacity: 0.45 })); this.rain.frustumCulled = false; this.rain.visible = false; this.scene.add(this.rain);
    this.rainN = n;
    this.wetMats = [M.asphalt, M.paving, M.concrete, M.grass, M.marble].filter(Boolean).map(m => ({ m, r: m.roughness, c: m.color.clone() }));
  }
  setWeather(kind) {
    this.state.kind = kind; this.state.mode = kind === 'auto' ? 'auto' : 'fixed';
    if (kind === 'auto') return;
    this.target = { clear: { cloud: 0.25, rain: 0, wind: 0.3 }, cloudy: { cloud: 0.8, rain: 0, wind: 0.55 }, rain: { cloud: 1, rain: 1, wind: 0.8 } }[kind];
  }
  /* ---------- เสียงบรรยากาศ (สังเคราะห์) ---------- */
  audioStart(vol = 0.5) {
    if (this.ac) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = this.ac = new AC(), out = this.aOut = ac.createGain(); out.gain.value = vol; out.connect(ac.destination);
    const noise = (sec = 2) => { const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = (l + 0.02 * w) / 1.02; d[i] = w * 0.6 + l * 3; } const s = ac.createBufferSource(); s.buffer = b; s.loop = true; return s; };
    const chain = (src, type, f, q, g0) => { const f1 = ac.createBiquadFilter(); f1.type = type; f1.frequency.value = f; f1.Q.value = q; const g = ac.createGain(); g.gain.value = g0; src.connect(f1); f1.connect(g); g.connect(out); src.start(); return g; };
    this.aWind = chain(noise(3), 'lowpass', 420, 0.6, 0); this.aRain = chain(noise(2), 'bandpass', 2600, 0.4, 0);
    this.aTraffic = chain(noise(4), 'lowpass', 160, 0.8, 0); this.aRoom = chain(noise(3), 'lowpass', 120, 1.2, 0);
    // เบราว์เซอร์อาจระงับเสียงจนกว่าผู้ใช้จะแตะ/กดปุ่ม
    const wake = () => { if (ac.state === 'suspended') ac.resume().catch(() => {}); };
    wake(); addEventListener('pointerdown', wake); addEventListener('keydown', wake);
  }
  audioStop() { if (this.ac) { try { this.ac.close(); } catch (e) {} this.ac = null; } }
  chirp() { const ac = this.ac; if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime, f = 2600 + Math.random() * 1600; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (0.6 + Math.random() * 0.8), t + 0.09); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); o.connect(g); g.connect(this.aOut); o.start(t); o.stop(t + 0.14); }
  setVolume(v) { if (this.aOut) this.aOut.gain.value = v; }

  /* ---------- อัปเดต ---------- */
  update(dt, t, cam, pp, inside, zoneId) {
    this.inside = !!inside;
    this.t += dt; timeU.value = t; const S = this.state;
    if (S.mode === 'auto') { this.nextWeather -= dt; if (this.nextWeather < 0) { this.nextWeather = 150 + rnd() * 200; const r = rnd(); this.target = r < 0.5 ? { cloud: 0.2 + rnd() * 0.2, rain: 0, wind: 0.25 + rnd() * 0.2 } : r < 0.8 ? { cloud: 0.75, rain: 0, wind: 0.5 } : { cloud: 1, rain: 1, wind: 0.8 }; } }
    if (this.target) for (const k of ['cloud', 'rain', 'wind']) S[k] += (this.target[k] - S[k]) * Math.min(1, dt * 0.08);
    S.kind = S.rain > 0.5 ? 'rain' : S.cloud > 0.6 ? 'cloudy' : 'clear';
    windU.value = S.wind;
    // เมฆลอยตามลม (+x) · เงาเมฆตามตำแหน่ง · ดวงอาทิตย์ถูกบังเมื่อเมฆผ่านแนว
    const sp = 1.5 + S.wind * 6, sunDir = this.skyM.material.uniforms.sunPosition.value; let occ = 1;
    const vis = Math.round(this.cl.length * (0.35 + S.cloud * 0.65));
    this.cl.forEach((c, i) => {
      c.m.position.x += sp * dt; if (c.m.position.x > 380) c.m.position.x = -380; c.m.visible = i < vis; c.s.visible = c.m.visible && sunDir.y > 0.05;
      const k = c.m.position.y / Math.max(0.15, sunDir.y); c.s.position.set(c.m.position.x - sunDir.x * k, 0.06, c.m.position.z - sunDir.z * k);
      if (c.m.visible && pp) { const sx = pp.x + sunDir.x * k, sz = pp.z + sunDir.z * k; if (Math.abs(sx - c.m.position.x) < c.w * 0.6 && Math.abs(sz - c.m.position.z) < c.w * 0.35) occ = 0.45; }
    });
    this.sunOcc = THREE.MathUtils.lerp(this.sunOcc ?? 1, occ, Math.min(1, dt * 1.5));
    this.cloudMat.opacity = 0.75 + S.cloud * 0.25; this.shMat.opacity = 0.25 + S.cloud * 0.35;
    this.applySun(pp);
    if (this.bd) { this.player = pp ? new THREE.Vector3(pp.x, pp.y, pp.z) : null; this.updateBirds(dt, t); }
    // ฝน: ตามกล้อง · ไม่แสดงภายในอาคาร · พื้นภายนอกเปียก (ผิวมันสะท้อนแสง สีเข้มขึ้น)
    const rv = S.rain > 0.05 && !inside; this.rain.visible = rv;
    if (rv) { const P = this.rain.geometry.attributes.position, a = P.array, fall = 22 * dt, n = Math.floor(this.rainN * S.rain);
      for (let i = 0; i < this.rainN; i++) { const o = i * 6; if (i >= n) { a[o + 1] = a[o + 4] = -100; continue; } a[o + 1] -= fall; a[o + 4] -= fall; a[o] += S.wind * dt * 3; a[o + 3] = a[o] + 0.02 + S.wind * 0.15;
        if (a[o + 1] < 0) { const x = (Math.random() - 0.5) * 60, y = 25 + Math.random() * 6, z = (Math.random() - 0.5) * 60; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = x + 0.02; a[o + 4] = y - 0.45; a[o + 5] = z; } }
      P.needsUpdate = true; this.rain.position.set(cam.position.x, 0, cam.position.z); }
    const wet = S.rain; for (const w of this.wetMats) { w.m.roughness = THREE.MathUtils.lerp(w.r, 0.12, wet * 0.85); w.m.color.copy(w.c).multiplyScalar(1 - wet * 0.35); }
    // เสียง
    if (this.ac) {
      const g = (node, v) => node.gain.setTargetAtTime(v, this.ac.currentTime, 0.5), court = zoneId && zoneId.startsWith('court');
      g(this.aWind, (inside ? 0.02 : 0.05 + S.wind * 0.18)); g(this.aRain, S.rain * (inside ? 0.06 : 0.35)); g(this.aTraffic, inside ? 0.01 : 0.06); g(this.aRoom, inside ? (court ? 0.05 : 0.09) : 0);
      if (!inside && S.rain < 0.3 && this.day > 0.3 && Math.random() < dt * 0.35) { this.chirp(); if (Math.random() < 0.5) setTimeout(() => this.chirp(), 140); }
    }
  }
}
