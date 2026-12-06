module.exports = ({ env }) => [
  'strapi::logger',
  'strapi::errors',
  'strapi::security',
  { name: 'strapi::cors', config: { origin: env.array('CORS_ORIGINS', ['https://thailawlibrary.vercel.app', 'http://localhost:1337']) } },
  'strapi::poweredBy',
  'strapi::query',
  { name: 'strapi::body', config: { jsonLimit: '20mb' } },
  'strapi::session',
  'strapi::favicon',
  'strapi::public',
];
