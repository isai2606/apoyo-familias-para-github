import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query, closePool } from '../src/db/index.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.join(here, '..', 'db', 'schema.sql');

export async function migrate() {
  const schema = fs.readFileSync(schemaPath, 'utf8');
  const statements = schema
    .split(';')
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0 && !/^--\s*$/.test(statement));

  for (const statement of statements) {
    await query(statement);
  }
  console.log(`[db] Esquema aplicado (${statements.length} sentencias).`);
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  migrate()
    .then(() => closePool())
    .catch(async (error) => {
      console.error('[db] Error al aplicar el esquema:', error.message);
      await closePool().catch(() => {});
      process.exit(1);
    });
}
