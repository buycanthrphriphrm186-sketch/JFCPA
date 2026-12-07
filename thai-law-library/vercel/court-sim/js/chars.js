/* ศาลจำลอง — ตัวละคร 3 มิติ
 * โมเดลสร้างจากข้อมูล MakeHuman (CC0) ผ่านเครื่องมือ bake ของโครงการ: GLB (โครงกระดูก game_engine 53 ข้อ)
 * + ไฟล์สีหน้าแบบ sparse (.morph.bin) + เท็กซ์เจอร์ที่ใช้ร่วมกัน (tex/)
 * แอนิเมชันเป็นแบบ procedural บนโครงกระดูกจริง: ยืน หายใจ เดิน นั่ง หันศีรษะ กะพริบตา ขยับปากตามเสียงพูด
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const texCache = new Map(), glbCache = new Map();
let BASE = '', MAXTEX = 1024;
export function setAssetBase(b, maxTex) { BASE = b; if (maxTex) MAXTEX = maxTex; }

function loadTex(name) {
  if (!texCache.has(name)) texCache.set(name, new Promise((res) => {
    new THREE.TextureLoader().load(BASE + 'chars/tex/' + name, t => {
      t.colorSpace = THREE.SRGBColorSpace; t.flipY = true; t.anisotropy = 4;
      if (MAXTEX < 1024 && t.image && t.image.width > MAXTEX) { const c = document.createElement('canvas'); c.width = c.height = MAXTEX; c.getContext('2d').drawImage(t.image, 0, 0, MAXTEX, MAXTEX); t.image = c; t.needsUpdate = true; }
      res(t);
    }, undefined, () => res(null));
  }));
  return texCache.get(name);
}

async function loadMorph(name) {
  const r = await fetch(BASE + 'chars/' + name + '.morph.bin'); if (!r.ok) return null;
  const ab = await r.arrayBuffer(), dv = new DataView(ab), hl = dv.getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, hl)).trim()), base = 4 + hl;
  return { head, ab, base };
}

function applyMorph(scene, m) {
  if (!m) return;
  for (const mm of m.head.meshes) {
    const mesh = scene.getObjectByName(mm.mesh); if (!mesh || !mesh.geometry) continue;
    const g = mesh.geometry, nv = g.attributes.position.count, idx = new Uint32Array(m.ab, m.base + mm.idx, mm.n);
    g.morphAttributes.position = mm.targets.map(([nm, off]) => {
      const q = new Int16Array(m.ab, m.base + off, mm.n * 3), a = new Float32Array(nv * 3);
      for (let j = 0; j < mm.n; j++) { const v = idx[j] * 3; a[v] = q[j * 3] * m.head.unit; a[v + 1] = q[j * 3 + 1] * m.head.unit; a[v + 2] = q[j * 3 + 2] * m.head.unit; }
      const at = new THREE.BufferAttribute(a, 3); at.name = nm; return at;
    });
    g.morphTargetsRelative = true;
    mesh.updateMorphTargets();
  }
}

/** โหลดตัวละคร คืน Character (มี .root ใส่ฉาก) */
export async function loadCharacter(name, opts = {}) {
  if (!glbCache.has(name)) glbCache.set(name, new GLTFLoader().loadAsync(BASE + 'chars/' + name + '.glb'));
  const gltf = await glbCache.get(name);
  const { clone } = await import('three/addons/utils/SkeletonUtils.js');
  const scene = clone(gltf.scene);
  const jobs = [];
  scene.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false; o.castShadow = !!opts.shadows; o.receiveShadow = false;
    const mat = o.material = o.material.clone(), t = mat.userData && mat.userData.tex;
    if (t) jobs.push(loadTex(t).then(tx => { if (tx) { mat.map = tx; mat.needsUpdate = true; } }));
    if (mat.userData && mat.userData.alpha) { mat.alphaTest = 0.35; mat.side = THREE.DoubleSide; }
    if (o.name === 'robe') { mat.roughness = 0.95; }
  });
  if (opts.morphs !== false) jobs.push(loadMorph(name).then(m => applyMorph(scene, m)).catch(() => {}));
  await Promise.all(jobs);
  return new Character(name, scene);
}

const Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), V2 = new THREE.Vector3();
const qFrom = (x, y, z) => new THREE.Quaternion().setFromEuler(E.set(x, y, z, 'XYZ'));

const ARM_FWD = -1; // ทิศหมุนแกน x ของต้นแขนที่ทำให้แขนยกไปข้างหน้า (ตรวจจากภาพทดสอบ)
export class Character {
  constructor(name, scene) {
    this.name = name; this.root = new THREE.Group(); this.root.add(scene); this.scene = scene;
    this.b = {}; scene.traverse(o => { if (o.isBone) this.b[o.name] = o; });
    this.rest = {}; for (const k in this.b) this.rest[k] = this.b[k].quaternion.clone();
    this.morph = []; scene.traverse(o => { if (o.isMesh && o.morphTargetDictionary) this.morph.push(o); });
    // มุมแขนท่า A-pose → คำนวณมุมที่ต้องลดแขนลงข้างลำตัว
    const ang = s => { const a = this.b['upperarm_' + s], c = this.b['lowerarm_' + s]; if (!a || !c) return 0; const p = c.position; return Math.atan2(-p.y, Math.abs(p.x)); };
    this.armDrop = { l: Math.PI / 2 - ang('l') + 0.3, r: Math.PI / 2 - ang('r') + 0.3 };
    this.state = 'stand'; this.t = Math.random() * 10; this.speed = 0; this.blinkT = 2 + Math.random() * 3; this.blink = 0;
    this.talk = 0; this.talkTarget = 0; this.expr = {}; this.exprTarget = {};
    this.lookTarget = null; this.sitH = 0.46;
    const pel = this.b.pelvis; this.hipY = pel ? pel.getWorldPosition(new THREE.Vector3()).y : 0.92;
    const th = this.b.thigh_l, ca = this.b.calf_l, fo = this.b.foot_l;
    this.legLen = th && ca && fo ? ca.position.length() + fo.position.length() : 0.85;
  }
  setExpression(name, w = 1) { this.exprTarget = { [name]: w }; }
  setMorph(name, w) { for (const m of this.morph) { const i = m.morphTargetDictionary[name]; if (i !== undefined) m.morphTargetInfluences[i] = w; } }
  sit(seatY) { this.state = 'sit'; this.sitH = seatY ?? 0.46; }
  stand() { this.state = 'stand'; }
  update(dt) {
    this.t += dt; const t = this.t, b = this.b, R = this.rest;
    const set = (n, q) => { const bone = b[n]; if (bone) bone.quaternion.copy(R[n]).multiply(q); };
    const walk = this.state === 'walk' ? Math.min(1, this.speed / 1.2) : 0, ph = t * (5.2 + this.speed * 1.5);
    const sw = Math.sin(ph) * 0.42 * walk, breathe = Math.sin(t * 1.6) * 0.015;
    // แขน: ลดลงข้างลำตัว + แกว่งขณะเดิน
    const armL = qFrom(-sw * 0.8, 0, 0).multiply(qFrom(0, 0, -this.armDrop.l)), armR = qFrom(sw * 0.8, 0, 0).multiply(qFrom(0, 0, this.armDrop.r));
    // เอื้อมมือหยิบของ (reach 1→0) / ถือร่ม (holdUp) — แขนขวายกไปข้างหน้า
    this.reach = Math.max(0, (this.reach || 0) - dt * 1.4); const rw = Math.sin(this.reach * Math.PI);
    const up = this.holdUp ? 1 : 0; this._up = THREE.MathUtils.lerp(this._up || 0, up, Math.min(1, dt * 5));
    const fwdR = Math.max(rw * 1.15, this._up * 0.95);
    if (fwdR > 0.001) armR.premultiply(qFrom(ARM_FWD * fwdR, 0, 0));
    set('upperarm_l', armL); set('upperarm_r', armR);
    const sitBend = this.state === 'sit' ? 0.9 : 0;
    set('lowerarm_l', qFrom(-0.08 - walk * 0.15 - sitBend, 0, 0)); set('lowerarm_r', qFrom(-0.08 - walk * 0.15 * (1 - this._up) - sitBend * (1 - rw) - this._up * 1.0 - rw * 0.25, 0, 0));
    set('spine_01', qFrom(breathe, Math.sin(ph) * 0.05 * walk, 0)); set('spine_03', qFrom(breathe * 0.6, 0, 0));
    if (this.state === 'sit') {
      set('thigh_l', qFrom(-Math.PI / 2 + 0.05, 0, 0.04)); set('thigh_r', qFrom(-Math.PI / 2 + 0.05, 0, -0.04));
      set('calf_l', qFrom(Math.PI / 2 - 0.05, 0, 0)); set('calf_r', qFrom(Math.PI / 2 - 0.05, 0, 0));
      set('foot_l', qFrom(0, 0, 0)); set('foot_r', qFrom(0, 0, 0));
      this.scene.position.y = (this.sitH + 0.09) - this.hipY;
    } else if (this.state === 'air') {
      set('thigh_l', qFrom(-0.55, 0, 0.03)); set('thigh_r', qFrom(-0.25, 0, -0.03));
      set('calf_l', qFrom(0.9, 0, 0)); set('calf_r', qFrom(0.5, 0, 0)); set('foot_l', qFrom(0, 0, 0)); set('foot_r', qFrom(0, 0, 0));
      this.scene.position.y = 0;
    } else {
      set('thigh_l', qFrom(-sw, 0, 0)); set('thigh_r', qFrom(sw, 0, 0));
      set('calf_l', qFrom(Math.max(0, Math.sin(ph - 1.2)) * 0.7 * walk, 0, 0)); set('calf_r', qFrom(Math.max(0, Math.sin(ph + Math.PI - 1.2)) * 0.7 * walk, 0, 0));
      set('foot_l', qFrom(0, 0, 0)); set('foot_r', qFrom(0, 0, 0));
      this.scene.position.y = Math.abs(Math.sin(ph)) * 0.025 * walk;
    }
    // ศีรษะหันไปยังเป้าหมาย (จำกัดมุม)
    let yaw = Math.sin(t * 0.3) * 0.08, pitch = 0;
    if (this.lookTarget && b.head) {
      b.neck_01.updateWorldMatrix(true, false); const hp = b.neck_01.getWorldPosition(V); V2.copy(this.lookTarget).sub(hp);
      const inv = this.root.getWorldQuaternion(Q).invert(); V2.applyQuaternion(inv);
      yaw = THREE.MathUtils.clamp(Math.atan2(V2.x, V2.z), -1.0, 1.0); pitch = THREE.MathUtils.clamp(-Math.atan2(V2.y, Math.hypot(V2.x, V2.z)), -0.4, 0.4);
    }
    this._yaw = THREE.MathUtils.lerp(this._yaw || 0, yaw, Math.min(1, dt * 4)); this._pitch = THREE.MathUtils.lerp(this._pitch || 0, pitch, Math.min(1, dt * 4));
    set('neck_01', qFrom(this._pitch * 0.4, this._yaw * 0.4, 0)); set('head', qFrom(this._pitch * 0.6, this._yaw * 0.6, 0));
    // หน้า: กะพริบตา + ปากตามเสียง + สีหน้า
    this.blinkT -= dt; if (this.blinkT < 0) { this.blink = 1; this.blinkT = 2.5 + Math.random() * 4; }
    this.blink = Math.max(0, this.blink - dt * 7);
    if (this.morph.length) {
      this.setMorph('blink', Math.sin(Math.min(1, this.blink) * Math.PI));
      this.talk += (this.talkTarget - this.talk) * Math.min(1, dt * 18);
      this.setMorph('v_aa', this.talk * 0.75); this.setMorph('v_o', this.talk * 0.25 * (0.5 + 0.5 * Math.sin(t * 9)));
      for (const k of ['smile', 'angry', 'sad', 'surprise', 'worried', 'think', 'serious', 'doubt', 'listen']) {
        const cur = this.expr[k] || 0, tg = this.exprTarget[k] || 0; this.expr[k] = cur + (tg - cur) * Math.min(1, dt * 3); this.setMorph(k, this.expr[k]);
      }
    }
  }
}
