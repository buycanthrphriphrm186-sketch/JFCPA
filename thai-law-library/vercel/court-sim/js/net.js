/* ศาลจำลอง — การเชื่อมต่อ: ไฟล์ข้อมูลเกม · ระบบหลังบ้าน (Apps Script) · เสียงอ่านตัวบท (เสียงหลักเดียวกับเว็บไซต์)
 * - ผู้เล่นที่เปิดจากเมนูของเว็บไซต์หลักหลังเข้าสู่ระบบ จะได้ตั๋วใช้ครั้งเดียว (#t=…) แลกเป็นรหัสเกมชั่วคราว
 * - ไม่มีตั๋ว = โหมดผู้เยี่ยมชม: บันทึกเกมในเครื่องเท่านั้น ส่วน AI/เสียงตัวละคร แจ้งว่าต้องเข้าสู่ระบบ
 */
const REPO = 'buycanthrphriphrm186-sketch/JFCPA', BR = 'claude/legal-ai-website-system-4h1org';
/* ไฟล์ข้อมูลเกมตรึงกับ commit (แก้ค่า GAME_SHA เมื่อปรับปรุงไฟล์ในโฟลเดอร์ thai-law-library/game) */
export const GAME_SHA = 'badc09262549c7cb956319e3f03d09f2141b0189';
export function assetBase() {
  const q = new URLSearchParams(location.search).get('assets');
  if (q && /^\.?\/[\w\-./]*$/.test(q)) return q.endsWith('/') ? q : q + '/';
  if (GAME_SHA.startsWith('__')) return './assets/';
  // GitHub raw ตรึงกับ commit (jsDelivr ปฏิเสธคลังนี้เพราะเกินขนาดแพ็กเกจ 50 MB)
  return 'https://raw.githubusercontent.com/' + REPO + '/' + GAME_SHA + '/thai-law-library/game/';
}
export async function getJSON(url) { const r = await fetch(url, { cache: 'force-cache' }); if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url); return r.json(); }

/* ---------- ระบบหลังบ้าน ---------- */
const API = () => window.TLL_APP_URL || '';
let gtok = '';
try { gtok = sessionStorage.getItem('cs_gtok') || ''; } catch (e) {}
export const net = {
  get member() { return !!gtok; },
  async call(op, data = {}, timeout = 45000) {
    const url = API(); if (!url) throw { code: 'NO_API', msg: 'ไม่พบที่อยู่ระบบหลังบ้าน' };
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout);
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ game: op, g: gtok, ...data }), signal: ctl.signal, redirect: 'follow' });
      const j = await r.json().catch(() => null);
      if (!j) throw { code: 'BAD', msg: 'ระบบหลังบ้านตอบกลับไม่ถูกต้อง' };
      if (j.ok === false) { if (j.code === 'NO_SESSION') { gtok = ''; try { sessionStorage.removeItem('cs_gtok'); } catch (e) {} } throw j; }
      return j;
    } catch (e) {
      if (e && e.name === 'AbortError') throw { code: 'TIMEOUT', msg: 'ระบบหลังบ้านใช้เวลานานเกินไป' };
      if (e && e.code) throw e; throw { code: 'NETWORK', msg: 'ติดต่อระบบหลังบ้านไม่ได้' };
    } finally { clearTimeout(t); }
  },
  /** แลกตั๋วจากเว็บไซต์หลัก (ถ้ามี) */
  async redeem() {
    const m = location.hash.match(/[#&]t=([A-Za-z0-9_-]{16,80})/);
    if (!m) return { member: !!gtok, name: sessionStorageGet('cs_name') };
    history.replaceState(null, '', location.pathname + location.search);
    try {
      const r = await this.call('redeem', { t: m[1] }, 20000);
      gtok = r.g; try { sessionStorage.setItem('cs_gtok', gtok); sessionStorage.setItem('cs_name', r.name || ''); } catch (e) {}
      return { member: true, name: r.name || '' };
    } catch (e) { return { member: false, err: e.msg || 'แลกตั๋วไม่สำเร็จ' }; }
  }
};
function sessionStorageGet(k) { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }

/* ---------- เสียงอ่านตัวบท (ไฟล์อัดล่วงหน้า เสียงหลักเดียวกับเว็บไซต์) ---------- */
const MAN = 'https://raw.githubusercontent.com/' + REPO + '/' + BR + '/thai-law-library/audio/manifest.json';
let man = null, manP = null;
export function lawAudioManifest() {
  if (man) return Promise.resolve(man);
  if (!manP) manP = fetch(MAN, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => (man = j && j.sha && j.laws ? j : null)).catch(() => null).finally(() => { if (!man) manP = null; });
  return manP;
}
const fileOf = no => String(no).replace(/[^0-9A-Za-z๐-๙ก-ฮ]+/g, '-').replace(/^-+|-+$/g, '');
/** คืน URL ไฟล์เสียงของมาตรา หรือ null ถ้ายังไม่มีไฟล์ */
export function lawAudioUrl(law, no) {
  const L = man && man.laws && man.laws[law], set = L && L.th, f = fileOf(no);
  if (!set || set.indexOf(f) < 0) return null;
  const path = '/thai-law-library/audio/' + law + '/th/' + f + '.mp3';
  return { url: 'https://cdn.jsdelivr.net/gh/' + REPO + '@' + man.sha + path, alt: 'https://raw.githubusercontent.com/' + REPO + '/' + man.sha + path };
}
