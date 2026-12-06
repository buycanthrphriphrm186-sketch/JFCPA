# THAI LAW LIBRARY · Strapi backend

ระบบหลังบ้าน (Strapi 5) สำหรับเว็บไซต์ https://thailawlibrary.vercel.app

## โครงสร้างข้อมูล (Content types)
| Collection | ฟิลด์หลัก |
|---|---|
| `category` หมวดกฎหมาย | name, slug, order → laws |
| `law` กฎหมาย | lawId, title, short, year, status, source, sourceUrl, license, sectionCount → category, sections |
| `law-section` มาตรา | sectionId, no, name, text, order → law |
| `judgment` คำพิพากษาศาลฎีกา | caseNo, year, title, topic, summary, fullText, sourceUrl |
| `voice-file` ไฟล์เสียงมาตรา | key, lawId, no, lang, url, duration, verified, marks, lines |

ผู้ใช้ทั่วไปอ่านได้อย่างเดียว (find / findOne) · การเพิ่ม/แก้ไขต้องใช้ API token ของผู้ดูแล

## รันในเครื่อง
```bash
cp .env.example .env   # แล้วสุ่มค่า secret ใหม่ทุกตัว
npm install
npm run develop        # http://localhost:1337/admin
```

## Deploy บน Railway
1. New Project → Deploy from GitHub repo → เลือก `buycanthrphriphrm186-sketch/JFCPA` branch `main` · Settings → Source → Root Directory = `backend-strapi` (อ่าน `railway.json` + `Dockerfile` อัตโนมัติ · build ใหม่เฉพาะเมื่อไฟล์ใน backend-strapi เปลี่ยน)
2. Add → Database → PostgreSQL แล้วตั้งตัวแปร `DATABASE_URL=${{Postgres.DATABASE_URL}}`
3. ใส่ตัวแปรตาม `.env.example` (APP_KEYS, API_TOKEN_SALT, ADMIN_JWT_SECRET, TRANSFER_TOKEN_SALT, JWT_SECRET, ENCRYPTION_KEY) ด้วยค่าที่สุ่มใหม่
4. Settings → Networking → Generate Domain แล้วเข้า `/admin` เพื่อสร้างบัญชีผู้ดูแล

## นำเข้าฐานข้อมูลกฎหมาย
สร้าง API token (Settings → API Tokens → Full access) แล้วรันจากเครื่องที่มีโฟลเดอร์ `thai-law-library/db`:
```bash
STRAPI_URL=https://<โดเมน-railway> STRAPI_TOKEN=<token> npm run import:laws -- --laws K01,K02,K03,K04
STRAPI_URL=https://<โดเมน-railway> STRAPI_TOKEN=<token> npm run import:laws      # ทั้งหมด (~4,300 ฉบับ / ~120,000 มาตรา)
```
