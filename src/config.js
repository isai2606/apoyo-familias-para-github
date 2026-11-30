import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(root, '.env') });

const isProd = process.env.NODE_ENV === 'production';

if (isProd && !process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET es obligatorio en producción');
}
if (isProd && !process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL es obligatorio en producción');
}

export const config = {
  root,
  isProd,
  port: Number(process.env.PORT || 3000),
  databaseUrl:
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@127.0.0.1:5433/postgres',
  databaseSsl: process.env.DATABASE_SSL === 'true',
  sessionSecret: process.env.SESSION_SECRET || 'dev-only-change-me',
  demoMode: process.env.DEMO_MODE
    ? process.env.DEMO_MODE !== 'false'
    : !isProd,
  adminEmail: (process.env.ADMIN_EMAIL || 'admin@apoyofamilias.cl').toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin1234!',
  demoEmail: (process.env.DEMO_EMAIL || 'mama_valentina@apoyofamilias.cl').toLowerCase(),
  demoPassword: process.env.DEMO_PASSWORD || 'demo1234',
};
