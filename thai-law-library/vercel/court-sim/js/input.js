/* ศาลจำลอง — ระบบควบคุม: คีย์บอร์ด (เปลี่ยนปุ่มได้) + ปุ่มบนจอสัมผัส (ย้ายตำแหน่ง/ปรับขนาด/สลับซ้าย-ขวาได้)
 * การกระทำ: เดินหน้า ถอยหลัง ซ้าย ขวา วิ่ง กระโดด โต้ตอบ (E) หยิบ/วางเอกสาร (F) เมนู (Esc)
 */
const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
export const ACTIONS = { fwd: 'เดินหน้า', back: 'ถอยหลัง', left: 'ไปทางซ้าย', right: 'ไปทางขวา', run: 'วิ่ง (กดค้าง)', jump: 'กระโดด', act: 'โต้ตอบ / เปิดประตู / นั่ง', pick: 'หยิบ / วางเอกสาร', menu: 'เมนู' };
export const DEFAULT_KEYS = { fwd: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], run: ['ShiftLeft', 'ShiftRight'], jump: ['Space'], act: ['KeyE', 'Enter'], pick: ['KeyF'], menu: ['Escape'] };
export const keyName = c => ({ Space: 'Space', ShiftLeft: 'Shift ซ้าย', ShiftRight: 'Shift ขวา', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc', Enter: 'Enter' }[c] || c.replace(/^Key|^Digit/, ''));

export class Input {
  constructor() {
    this.keys = {}; this.q = new Set(); this.hand = {}; this.joy = { x: 0, y: 0 }; this.runToggle = false; this.enabled = true;
    this.map = Object.assign({}, DEFAULT_KEYS, LS.get('cs_keys', {}));
    this.touchCfg = Object.assign({ scale: 1, opacity: 0.85, swap: false, pos: {} }, LS.get('cs_touch', {}));
    this._kd = e => {
      if (e.target.closest && e.target.closest('textarea,input,select')) return;
      if (this.capture) { e.preventDefault(); const f = this.capture; this.capture = null; f(e.code); return; }
      this.keys[e.code] = true; const a = this.actionOf(e.code);
      if (a && !e.repeat) { this.q.add(a); (this.hand[a] || []).forEach(f => f()); }
      if (a === 'jump' || (a && e.code.startsWith('Arrow'))) e.preventDefault();
    };
    this._ku = e => { this.keys[e.code] = false; };
    addEventListener('keydown', this._kd); addEventListener('keyup', this._ku); addEventListener('blur', () => { this.keys = {}; });
  }
  actionOf(code) { for (const [a, ks] of Object.entries(this.map)) if (ks.includes(code)) return a; return null; }
  down(a) { return this.enabled && (this.map[a] || []).some(k => this.keys[k]); }
  on(a, f) { (this.hand[a] = this.hand[a] || []).push(f); }
  take(a) { const h = this.q.has(a); this.q.delete(a); return h && this.enabled; }
  clear() { this.q.clear(); }
  move() {
    const f = (this.down('fwd') ? 1 : 0) - (this.down('back') ? 1 : 0) - this.joy.y, s = (this.down('right') ? 1 : 0) - (this.down('left') ? 1 : 0) + this.joy.x;
    return { f, s, run: this.down('run') || this.runToggle || Math.hypot(this.joy.x, this.joy.y) > 0.97 };
  }
  rebind(a, code) { for (const k of Object.keys(this.map)) this.map[k] = this.map[k].filter(c => c !== code); this.map[a] = [code, ...(this.map[a] || []).filter(c => c !== code)].slice(0, 2); LS.set('cs_keys', this.map); }
  resetKeys() { this.map = JSON.parse(JSON.stringify(DEFAULT_KEYS)); LS.set('cs_keys', {}); }
  /** รอรับปุ่มถัดไปเพื่อกำหนดให้การกระทำ a */
  listen(a, done) { this.capture = code => { if (code !== 'Escape') this.rebind(a, code); done && done(); }; }

  /* ---------- จอสัมผัส ---------- */
  buildTouch(root, joyEl, actEl) {
    this.troot = root; this.joyEl = joyEl; this.actEl = actEl;
    const mk = (id, label, a, hold) => {
      const b = document.createElement('button'); b.className = 'tbtn'; b.id = id; b.dataset.a = a; b.innerHTML = label; root.appendChild(b);
      b.addEventListener('pointerdown', e => { e.preventDefault(); if (this.editing) return this._dragStart(e, b); b.classList.add('on'); if (hold) this.runToggle = !this.runToggle, b.classList.toggle('lock', this.runToggle); else { this.q.add(a); (this.hand[a] || []).forEach(f => f()); } });
      b.addEventListener('pointerup', () => { if (!hold) b.classList.remove('on'); });
      return b;
    };
    this.tb = { jump: mk('tJump', '⤒<small>กระโดด</small>', 'jump'), run: mk('tRun', '»<small>วิ่ง</small>', 'run', true), pick: mk('tPick', '✋<small>หยิบ</small>', 'pick') };
    this.tb.act = actEl; actEl.dataset.a = 'act';
    actEl.addEventListener('pointerdown', e => { if (this.editing) { e.preventDefault(); e.stopImmediatePropagation(); this._dragStart(e, actEl); } }, true);
    this.tb.joy = joyEl;
    joyEl.addEventListener('pointerdown', e => { if (this.editing) { e.preventDefault(); e.stopImmediatePropagation(); this._dragStart(e, joyEl); } }, true);
    this.bindJoystick(joyEl); this.applyTouch();
  }
  bindJoystick(el) {
    const knob = el.firstElementChild; let id = null, cx = 0, cy = 0;
    el.addEventListener('pointerdown', e => { if (this.editing) return; id = e.pointerId; const b = el.getBoundingClientRect(); cx = b.left + b.width / 2; cy = b.top + b.height / 2; el.setPointerCapture(id); move(e); });
    const move = e => { if (e.pointerId !== id) return; const m = el.offsetWidth * 0.36; let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy); if (l > m) { dx *= m / l; dy *= m / l; } this.joy.x = dx / m; this.joy.y = dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`; };
    const up = e => { if (e.pointerId !== id) return; id = null; this.joy.x = this.joy.y = 0; knob.style.transform = ''; };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  applyTouch() {
    const c = this.touchCfg, W = innerWidth, H = innerHeight, s = c.scale;
    // ตำแหน่งเริ่มต้น (สัดส่วนของจอ) · สลับซ้าย-ขวาได้สำหรับผู้ถนัดซ้าย
    const def = { joy: [0.12, 0.74], act: [0.9, 0.62], jump: [0.9, 0.84], run: [0.78, 0.86], pick: [0.78, 0.66] };
    for (const [k, el] of Object.entries(this.tb || {})) {
      let [px, py] = c.pos[k] || def[k]; if (c.swap) px = 1 - px;
      const sz = (k === 'joy' ? 132 : k === 'act' ? 78 : 62) * s;
      Object.assign(el.style, { position: 'fixed', left: Math.round(px * W - sz / 2) + 'px', top: Math.round(py * H - sz / 2) + 'px', width: sz + 'px', height: sz + 'px', opacity: c.opacity, right: 'auto', bottom: 'auto', transform: k === 'joy' ? '' : el.style.transform });
    }
  }
  saveTouch() { LS.set('cs_touch', this.touchCfg); this.applyTouch(); }
  setEditing(on) { this.editing = on; this.troot && this.troot.classList.toggle('editing', on); for (const el of Object.values(this.tb || {})) el.classList.toggle('editing', on); }
  _dragStart(e, el) {
    const k = Object.entries(this.tb).find(([, v]) => v === el)[0], id = e.pointerId; el.setPointerCapture(id);
    const mv = ev => { if (ev.pointerId !== id) return; let px = ev.clientX / innerWidth, py = ev.clientY / innerHeight; px = Math.min(0.97, Math.max(0.03, px)); py = Math.min(0.97, Math.max(0.08, py)); if (this.touchCfg.swap) px = 1 - px; this.touchCfg.pos[k] = [px, py]; this.applyTouch(); };
    const up = ev => { if (ev.pointerId !== id) return; el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); this.saveTouch(); };
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
  }
}
