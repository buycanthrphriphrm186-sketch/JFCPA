/* ศาลจำลอง — วัสดุ (PBR) เท็กซ์เจอร์ที่สร้างด้วยโค้ด ฟอนต์ภาษาไทย และตัวรวมเรขาคณิต (ลด draw call)
 * ฟอนต์: TH Sarabun New (ฟอนต์แห่งชาติ — ไฟล์เดียวกับที่เว็บไซต์ใช้) โหลดก่อนวาดข้อความภาษาไทยบน canvas ทุกครั้ง
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const FONT = '"THSarabunNew","Sarabun","Noto Sans Thai","Leelawadee UI",Tahoma,sans-serif';
let fontP = null;
export function loadFonts() {
  if (fontP) return fontP;
  const f = [['THSarabunNew', '/court-sim/fonts/THSarabunNew.woff', 400], ['THSarabunNew', '/court-sim/fonts/THSarabunNew-Bold.woff', 700]];
  fontP = Promise.all(f.map(([n, u, w]) => new FontFace(n, `url(${u})`, { weight: String(w) }).load().then(ff => { document.fonts.add(ff); }).catch(() => {}))).then(() => true);
  return fontP;
}

const rnd = (() => { let s = 1234567; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
export function canvasTex(w, h, draw, repeat, opt = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); if (!opt.linear) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function speckle(g, w, h, n, a, col) { for (let i = 0; i < n; i++) { g.fillStyle = col.replace('A', (rnd() * a).toFixed(3)); const s = 1 + rnd() * 2; g.fillRect(rnd() * w, rnd() * h, s, s); } }

export const M = {};
export function mats() {
  if (M.ready) return M;
  const std = o => new THREE.MeshStandardMaterial(o);
  // ผนังปูนทาสีขาวนวล (ตามภาพอาคารศาล) + bump เล็กน้อย
  const plaster = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); speckle(g, w, h, 6000, 0.35, 'rgba(0,0,0,A)'); speckle(g, w, h, 6000, 0.35, 'rgba(255,255,255,A)'); }, [1, 1], { linear: true });
  M.wallExt = std({ color: 0xf3f0ea, roughness: 0.88, bumpMap: plaster, bumpScale: 0.6 });
  M.wallInt = std({ color: 0xf4efe4, roughness: 0.92 });
  M.trim = std({ color: 0xffffff, roughness: 0.55 });
  M.column = std({ color: 0xf7f5f0, roughness: 0.5 });
  M.plinth = std({ color: 0xd9d4ca, roughness: 0.8 });
  // หลังคากระเบื้องดินเผาสีส้มแดง (ภาพอ้างอิงหน้า 9 และ 12–13)
  const tile = (base) => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -16 : 0; x < w; x += 32) {
      const gr = g.createLinearGradient(x, 0, x + 32, 0); gr.addColorStop(0, 'rgba(0,0,0,.28)'); gr.addColorStop(0.45, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(0,0,0,.22)');
      g.fillStyle = gr; g.fillRect(x, y, 32, 30); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y + 28, 32, 4);
    }
    speckle(g, w, h, 1500, 0.15, 'rgba(0,0,0,A)');
  }, [1, 1]);
  M.roof = std({ map: tile('#c65a3a'), roughness: 0.72, side: THREE.DoubleSide });
  M.roofB = std({ map: tile('#b8442f'), roughness: 0.72, side: THREE.DoubleSide });
  M.gableField = std({ color: 0x5b3a26, roughness: 0.7 });
  M.gold = std({ color: 0xd4a62a, metalness: 0.9, roughness: 0.28 });
  M.glass = std({ color: 0x24405e, metalness: 0.4, roughness: 0.08, envMapIntensity: 1.4 });
  M.glassIn = std({ color: 0xbcd8ee, emissive: 0x9cc4e4, emissiveIntensity: 0.55, roughness: 0.3 });
  M.glassDoor = new THREE.MeshPhysicalMaterial({ color: 0x9fb8c8, metalness: 0.1, roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.5 });
  M.frame = std({ color: 0xffffff, roughness: 0.4 });
  M.lattice = std({ color: 0xf6f4ef, roughness: 0.6 });
  // พื้นหินอ่อน (ภาพอ้างอิงหน้า 8 และ 11)
  M.marble = std({ map: canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#e9e4da'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(130,120,108,.16)';
    for (let i = 0; i < 50; i++) { g.lineWidth = 0.5 + rnd() * 1.5; g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (rnd() - 0.5) * 110; y += (rnd() - 0.5) * 110; g.lineTo(x, y); } g.stroke(); }
    g.strokeStyle = 'rgba(80,70,60,.4)'; g.lineWidth = 2; for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * 256, 0); g.lineTo(i * 256, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 256); g.lineTo(w, i * 256); g.stroke(); }
  }, [1, 1]), roughness: 0.25, metalness: 0.0 });
  // ไม้วอลนัทบุผนังห้องพิจารณาคดี (ภาพอ้างอิงหน้า 6–8, 11)
  const woodTex = (base, dark) => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { const y = rnd() * h; g.strokeStyle = `rgba(${dark},${0.08 + rnd() * 0.22})`; g.lineWidth = 0.6 + rnd() * 2.4; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + (rnd() - 0.5) * 26, w * 0.7, y + (rnd() - 0.5) * 26, w, y + (rnd() - 0.5) * 10); g.stroke(); }
    for (let i = 0; i < 6; i++) { const x = rnd() * w, y = rnd() * h; const gr = g.createRadialGradient(x, y, 1, x, y, 18 + rnd() * 20); gr.addColorStop(0, `rgba(${dark},.35)`); gr.addColorStop(1, `rgba(${dark},0)`); g.fillStyle = gr; g.fillRect(x - 40, y - 40, 80, 80); }
  }, [1, 1]);
  M.wood = std({ map: woodTex('#7a4a2a', '40,20,8'), roughness: 0.48 });
  M.woodPanel = std({ map: woodTex('#6b3f22', '35,16,6'), roughness: 0.5 });
  M.woodDark = std({ map: woodTex('#4a2a17', '20,8,2'), roughness: 0.45 });
  M.woodLight = std({ map: woodTex('#a77b52', '60,35,15'), roughness: 0.55 });
  M.leather = std({ color: 0x141414, roughness: 0.42 });
  M.leatherBrown = std({ color: 0x3b2116, roughness: 0.5 });
  M.fabric = std({ color: 0x5b6470, roughness: 0.95 });
  M.metal = std({ color: 0xb7bcc2, metalness: 0.85, roughness: 0.3 });
  M.chrome = std({ color: 0xe0e4ea, metalness: 1, roughness: 0.12 });
  M.black = std({ color: 0x111111, roughness: 0.55 });
  M.plastic = std({ color: 0x2a2d31, roughness: 0.4 });
  M.white = std({ color: 0xf6f6f6, roughness: 0.7 });
  M.ceiling = std({ color: 0xfbfaf6, roughness: 1 });
  M.lamp = std({ color: 0xffffff, emissive: 0xfff3da, emissiveIntensity: 1.6 });
  M.vent = std({ color: 0xdddddd, roughness: 0.6 });
  M.paper = std({ color: 0xfbfaf4, roughness: 0.9 });
  M.folder = std({ color: 0x2c4f7c, roughness: 0.7 });
  M.screen = std({ color: 0x0c1622, emissive: 0x1c3550, emissiveIntensity: 0.6, roughness: 0.2 });
  M.granite = std({ color: 0x1a1a1c, metalness: 0.2, roughness: 0.18 });
  M.carpet = std({ color: 0x6a2228, roughness: 1 });
  // พื้นภายนอก
  M.asphalt = std({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#45484c'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, 0.4, 'rgba(0,0,0,A)'); speckle(g, w, h, 5000, 0.22, 'rgba(220,220,220,A)'); }, [1, 1]), roughness: 0.92 });
  M.concrete = std({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b9b5ad'; g.fillRect(0, 0, w, h); speckle(g, w, h, 5000, 0.18, 'rgba(0,0,0,A)'); g.strokeStyle = 'rgba(60,55,50,.35)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); }, [1, 1]), roughness: 0.85 });
  M.paving = std({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c9c2b4'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,80,70,.45)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } speckle(g, w, h, 3000, 0.12, 'rgba(0,0,0,A)'); }, [1, 1]), roughness: 0.82 });
  // ขอบทางเท้าสีแดง-ขาว (ภาพอ้างอิงหน้า 9, 12)
  M.kerb = std({ map: canvasTex(128, 16, (g, w, h) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#f2f2f2' : '#b3262b'; g.fillRect(i * 32, 0, 32, h); } }, [1, 1]), roughness: 0.7 });
  M.lineW = std({ color: 0xf4f4f4, roughness: 0.8 });
  M.lineY = std({ color: 0xe9c23a, roughness: 0.8 });
  M.grass = std({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#4f6e32'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, 0.35, 'rgba(25,50,10,A)'); speckle(g, w, h, 6000, 0.25, 'rgba(150,180,80,A)'); }, [1, 1]), roughness: 1 });
  M.soil = std({ color: 0x5b4632, roughness: 1 });
  M.hedge = std({ color: 0x3e6b2c, roughness: 0.95 });
  M.ready = true; return M;
}

/** เท็กซ์เจอร์ข้อความไทย (บรรทัดหลายบรรทัด) */
export function textCanvas(text, w, h, opt = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (opt.bg !== null) { g.fillStyle = opt.bg || '#1f3a5f'; g.fillRect(0, 0, w, h); }
  if (opt.border) { g.strokeStyle = opt.border; g.lineWidth = Math.max(4, h * 0.04); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth); }
  const lines = String(text).split('\n'), fs0 = Math.min(h / (lines.length + 0.5) * 0.92, opt.fs || 9999);
  g.fillStyle = opt.color || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => { let f = fs0; g.font = `${opt.weight || 700} ${f}px ${FONT}`; while (g.measureText(l).width > w * 0.92 && f > 8) { f -= 2; g.font = `${opt.weight || 700} ${f}px ${FONT}`; } if (opt.shadow) { g.shadowColor = opt.shadow; g.shadowBlur = f * 0.15; } g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * fs0 * 1.15); });
  return c;
}
export function sign(text, w, h, opt = {}) {
  const pxW = opt.px || 1024, pxH = Math.round(pxW * h / w), c = textCanvas(text, pxW, pxH, opt);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: opt.bg === null, roughness: opt.rough ?? 0.6, metalness: opt.metal ?? 0, emissive: opt.glow ? 0xffffff : 0, emissiveMap: opt.glow ? t : null, emissiveIntensity: opt.glow || 0 }));
  return m;
}

/** ตัวรวมเรขาคณิตตามวัสดุ — วัตถุนิ่งทั้งหมดถูกรวมเป็นไม่กี่ draw call */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
export class Batch {
  constructor(name) { this.name = name; this.by = new Map(); this.group = new THREE.Group(); this.group.name = name; }
  add(geo, mat, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1, opt = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)); g.applyMatrix4(_m);
    if (opt.wuv) { // พิกัดเท็กซ์เจอร์ตามขนาดจริง (เมตร) — ลายไม่ยืดตามขนาดกล่อง
      const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, k = 1 / opt.wuv;
      for (let i = 0; i < P.count; i++) {
        const nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)), nz = Math.abs(N.getZ(i)), px = P.getX(i), py = P.getY(i), pz = P.getZ(i);
        let u, v; if (ny >= nx && ny >= nz) { u = px; v = pz; } else if (nx >= nz) { u = pz; v = py; } else { u = px; v = py; }
        if (opt.swap) { const t = u; u = v; v = t; } U.setXY(i, u * k, v * k);
      }
    }
    const key = mat.uuid + (opt.noShadow ? '|n' : '');
    if (!this.by.has(key)) this.by.set(key, { mat, list: [], shadow: !opt.noShadow });
    this.by.get(key).list.push(g); return g;
  }
  build() {
    for (const { mat, list, shadow } of this.by.values()) {
      for (let i = 0; i < list.length; i += 400) { // แบ่งก้อนเพื่อให้ frustum culling ทำงาน
        const m = new THREE.Mesh(mergeGeometries(list.slice(i, i + 400), false), mat); m.castShadow = shadow; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); this.group.add(m);
      }
    }
    this.by.clear(); return this.group;
  }
}
export const GEO = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 20), cyl8: new THREE.CylinderGeometry(0.5, 0.5, 1, 8), sph: new THREE.SphereGeometry(0.5, 16, 12), plane: new THREE.PlaneGeometry(1, 1) };
