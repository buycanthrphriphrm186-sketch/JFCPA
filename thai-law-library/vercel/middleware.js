/* THAI LAW LIBRARY — Vercel Routing Middleware (ชั้นที่ 1 และ 6 ของระบบความปลอดภัย)
 * - จำกัดอัตราคำขอต่อ IP: ทั่วไป 60 ครั้ง/นาที · หน้าเข้าสู่ระบบ/ยืนยันตัวตน 15 ครั้ง/นาที
 * - บล็อกเครื่องมือสแกนช่องโหว่ที่ระบุตัวชัดเจน (ไม่บล็อกบอทค้นหา เช่น Googlebot)
 * - เส้นทางล่อ (honeypot) เช่น /wp-admin, /.env, /api/v1/admin-config → 403 และแบน IP ชั่วคราว 1 ชั่วโมง
 * หมายเหตุ: ตัวนับอยู่ในหน่วยความจำของแต่ละ edge instance (best effort) · API หลักอยู่ที่ Google Apps Script ซึ่งมี rate limit ของตัวเองทุกคำสั่ง
 */
export const config = { matcher: ['/((?!.*\\.(?:png|jpg|jpeg|ico|svg|webmanifest|woff2?|txt|xml|js|css|map)$).*)'] };

const HIT = new Map(), BAN = new Map();
const HONEY = /^\/(?:wp-admin|wp-login\.php|xmlrpc\.php|\.env(?:\..*)?|\.git(?:\/.*)?|phpmyadmin|admin\.php|api\/v1\/admin-config|api\/internal\/db-dump|server-status|config\.json|backup\.(?:zip|sql|tar\.gz)|db\.sql)(?:\/.*)?$/i;
const BAD_UA = /(sqlmap|nikto|nmap|masscan|zgrab|acunetix|nessus|openvas|wpscan|dirbuster|gobuster|feroxbuster|ffuf|nuclei|havij|w3af|arachni|jaeles|commix|hydra)/i;

function ipOf(req) {
  const f = req.headers.get('x-forwarded-for') || '';
  return (f.split(',')[0] || req.headers.get('x-real-ip') || 'unknown').trim();
}
function deny(status, msg, extra) {
  return new Response(msg, { status, headers: Object.assign({ 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' }, extra || {}) });
}
function tooMany(ip, key, limit, now) {
  const k = key + '|' + ip, w = HIT.get(k);
  if (!w || now - w.t > 60000) { HIT.set(k, { t: now, n: 1 }); return false; }
  w.n++;
  return w.n > limit;
}
function sweep(now) {
  if (HIT.size > 5000) for (const [k, v] of HIT) if (now - v.t > 60000) HIT.delete(k);
  if (BAN.size > 5000) for (const [k, v] of BAN) if (v < now) BAN.delete(k);
}

export default function middleware(req) {
  const url = new URL(req.url), now = Date.now(), ip = ipOf(req), path = url.pathname;
  sweep(now);
  const ban = BAN.get(ip);
  if (ban && ban > now) return deny(403, 'Forbidden');
  if (HONEY.test(path)) {
    BAN.set(ip, now + 3600000);
    console.warn(JSON.stringify({ sec: 'honeypot', path, ip: ip.replace(/\.\d+$/, '.x'), ua: (req.headers.get('user-agent') || '').slice(0, 80), t: new Date(now).toISOString() }));
    return deny(403, 'Forbidden');
  }
  const ua = req.headers.get('user-agent') || '';
  if (!ua || BAD_UA.test(ua)) {
    console.warn(JSON.stringify({ sec: 'bad-ua', path, ua: ua.slice(0, 80) }));
    return deny(403, 'Forbidden');
  }
  const sensitive = /^\/auth/i.test(path);
  if (tooMany(ip, sensitive ? 'auth' : 'all', sensitive ? 15 : 60, now)) {
    return deny(429, 'คำขอถี่เกินกำหนด กรุณารอสักครู่แล้วลองใหม่ (Too Many Requests)', { 'retry-after': '60' });
  }
  return undefined;   // ผ่าน → ให้ Vercel ส่งไฟล์ตามปกติ
}
