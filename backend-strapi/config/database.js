// PostgreSQL บน Railway (DATABASE_URL) · ถ้าไม่ตั้งค่า ใช้ SQLite สำหรับทดสอบในเครื่อง
const path = require('path');
module.exports = ({ env }) => {
  const url = env('DATABASE_URL');
  if (url) {
    return {
      connection: {
        client: 'postgres',
        connection: { connectionString: url, ssl: env.bool('DATABASE_SSL', false) ? { rejectUnauthorized: env.bool('DATABASE_SSL_REJECT_UNAUTHORIZED', false) } : false },
        pool: { min: env.int('DATABASE_POOL_MIN', 2), max: env.int('DATABASE_POOL_MAX', 10) },
        acquireConnectionTimeout: env.int('DATABASE_CONNECTION_TIMEOUT', 60000),
      },
    };
  }
  /* ห้ามใช้ SQLite ในเครื่องเซิร์ฟเวอร์จริง: ไฟล์อยู่ในคอนเทนเนอร์และหายทุกครั้งที่ deploy ใหม่
     (สาเหตุที่ข้อมูลกฎหมาย ผู้ดูแล และ API Token หายหลังอัปเดต) → ให้ระบบหยุดพร้อมแจ้งสาเหตุแทน */
  if (env('NODE_ENV') === 'production' && !env.bool('ALLOW_EPHEMERAL_SQLITE', false)) {
    throw new Error('DATABASE_URL is not set: link the Railway PostgreSQL service (DATABASE_URL=${{Postgres.DATABASE_URL}}). Refusing to start with an ephemeral SQLite file that is wiped on every deploy.');
  }
  return { connection: { client: 'sqlite', connection: { filename: path.join(__dirname, '..', env('DATABASE_FILENAME', '.tmp/data.db')) }, useNullAsDefault: true } };
};
