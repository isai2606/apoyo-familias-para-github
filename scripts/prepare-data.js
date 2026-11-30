import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const target = path.resolve(here, '..', '.data', 'pglite');
fs.mkdirSync(target, { recursive: true });
console.log(`[db] Carpeta local lista: ${target}`);
