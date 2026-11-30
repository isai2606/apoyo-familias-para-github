import { closePool } from '../src/db/index.js';
import { seedConditions } from './seed.js';

seedConditions()
  .then(() => closePool())
  .catch(async (error) => {
    console.error('[conditions] Error:', error.message);
    await closePool().catch(() => {});
    process.exit(1);
  });
