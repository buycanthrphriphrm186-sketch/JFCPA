'use strict';
// เปิดสิทธิ์อ่านอย่างเดียว (find / findOne) ให้ผู้ใช้ทั่วไปสำหรับข้อมูลกฎหมาย · การเขียนต้องใช้ API token ของผู้ดูแล
const PUBLIC_READ = ['api::category.category', 'api::law.law', 'api::law-section.law-section', 'api::judgment.judgment', 'api::voice-file.voice-file'];
module.exports = {
  register() {},
  async bootstrap({ strapi }) {
    const role = await strapi.db.query('plugin::users-permissions.role').findOne({ where: { type: 'public' } });
    if (!role) return;
    for (const uid of PUBLIC_READ) {
      for (const act of ['find', 'findOne']) {
        const action = `${uid}.${act}`;
        const has = await strapi.db.query('plugin::users-permissions.permission').findOne({ where: { action, role: role.id } });
        if (!has) await strapi.db.query('plugin::users-permissions.permission').create({ data: { action, role: role.id } });
      }
    }
  },
};
