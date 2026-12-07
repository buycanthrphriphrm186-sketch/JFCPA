#!/usr/bin/env node
/* นำเข้าฐานข้อมูลกฎหมายจาก thai-law-library/db (index.json.gz + s*.json.gz) เข้า Strapi ผ่าน REST API
   ใช้: STRAPI_URL=https://<railway-app> STRAPI_TOKEN=<full-access token> node scripts/import-laws.js [--laws K01,K02] [--limit-laws 10]
   รันซ้ำได้ (ข้ามรายการที่มีอยู่แล้วโดยดูจาก lawId / sectionId) */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const URL0 = (process.env.STRAPI_URL || 'http://localhost:1337').replace(/\/$/, ''), TOKEN = process.env.STRAPI_TOKEN;
const DB = process.env.LAW_DB_DIR || path.join(__dirname, '..', '..', 'thai-law-library', 'db');
if (!TOKEN) { console.error('ต้องตั้งค่า STRAPI_TOKEN'); process.exit(1); }
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
// คิวพร้อมกัน (ค่าเริ่มต้น 4) และหน่วงเวลาต่อคำขอของแต่ละคิว (ค่าเริ่มต้น 400ms)
const QUEUES = Math.max(1, Number(process.env.IMPORT_QUEUES || 4)), DELAY_MS = Math.max(0, Number(process.env.IMPORT_DELAY_MS || 400));
const ONLY = arg('--laws') ? new Set(arg('--laws').split(',')) : null, LIMIT = Number(arg('--limit-laws') || 0);
const gz = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DB, f))).toString('utf8'));
async function api(method, p, body) {
  for (let t = 0; t < 8; t++) {
    let r;
    try { r = await fetch(URL0 + '/api/' + p, { method, headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: body ? JSON.stringify({ data: body }) : undefined }); }
    catch (e) { await new Promise(s => setTimeout(s, 2000 * (t + 1))); continue; } // เครือข่ายหลุดชั่วคราว → ลองใหม่
    if (r.ok) return r.json();
    if (r.status < 500 && r.status !== 429) throw new Error(method + ' ' + p + ' → ' + r.status + ' ' + (await r.text()).slice(0, 300));
    await new Promise(s => setTimeout(s, 1000 * (t + 1)));
  }
  throw new Error('retries exhausted ' + p);
}
// ช่อง sourceUrl ใน Strapi ยาวได้ 255 ตัว: ถ้ายาวเกิน ถอดรหัส %xx กลับเป็นอักษรไทย (สั้นกว่าและยังเปิดได้) แล้วตัดเฉพาะกรณีที่ยังเกิน
const shortUrl = u => { u = u || ''; if (u.length > 255) { try { u = decodeURI(u); } catch (e) {} } return u.slice(0, 255); };
const find = async (coll, field, val) => (await api('GET', `${coll}?filters[${field}][$eq]=${encodeURIComponent(val)}&pagination[pageSize]=1`)).data[0];
async function pool(items, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; await fn(items[k], k); if (DELAY_MS) await new Promise(s => setTimeout(s, DELAY_MS)); } })); }
(async () => {
  const idx = gz('index.json.gz'); let laws = idx.laws.filter(l => !ONLY || ONLY.has(l.id)); if (LIMIT) laws = laws.slice(0, LIMIT);
  const cats = {}; let order = 0;
  for (const c of [...new Set(laws.map(l => l.cat))]) cats[c] = (await find('categories', 'name', c)) || (await api('POST', 'categories', { name: c, order: order++ })).data;
  const byShard = {}; laws.forEach(l => (byShard[l.shard] = byShard[l.shard] || []).push(l));
  let nLaw = 0, nSec = 0;
  for (const shard of Object.keys(byShard).sort((a, b) => a - b)) {
    const data = gz('s' + String(shard).padStart(3, '0') + '.json.gz'), secs = {}; data.forEach(e => { secs[e.id] = e.s; });
    for (const l of byShard[shard]) {
      const s = secs[l.id] || [];
      const law = (await find('laws', 'lawId', l.id)) || (await api('POST', 'laws', { lawId: l.id, title: l.title, short: l.short || '', year: String(l.year || ''), status: l.status || '', source: l.source || '', sourceUrl: shortUrl(l.url), license: l.license || '', sectionCount: s.length, category: cats[l.cat].documentId })).data;
      const have = (await api('GET', `law-sections?filters[law][lawId][$eq]=${encodeURIComponent(l.id)}&pagination[pageSize]=1`)).meta.pagination.total;
      if (have >= new Set(s.map(x => String(x[0]))).size) { nLaw++; if (nLaw % 25 === 0) console.log(`laws ${nLaw}/${laws.length} · sections +${nSec}`); continue; } // ครบแล้ว ข้ามทั้งฉบับ
      await pool(s, QUEUES, async (x, k) => {
        const sid = l.id + '-' + x[0];
        if (await find('law-sections', 'sectionId', sid)) return;
        try { await api('POST', 'law-sections', { sectionId: sid, no: String(x[0]), name: x[1] || '', text: x[2] || '', order: k, law: law.documentId }); } catch (e) { if (!/must be unique/.test(e.message)) throw e; return; }
        nSec++;
      });
      nLaw++; if (nLaw % 25 === 0) console.log(`laws ${nLaw}/${laws.length} · sections +${nSec}`);
    }
  }
  console.log(`เสร็จ: กฎหมาย ${nLaw} ฉบับ · มาตราใหม่ ${nSec}`);
})().catch(e => { console.error(e.message); process.exit(1); });
