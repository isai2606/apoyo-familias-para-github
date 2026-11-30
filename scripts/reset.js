import { closePool, query } from '../src/db/index.js';
import { migrate } from './migrate.js';
import { seed } from './seed.js';

async function reset() {
  await migrate();
  await query(`
    TRUNCATE TABLE
      session, comments, guide_situations, guides,
      specialists, schools, hospitals, benefits, laws,
      milestones, appointments, children,
      diagnoses, situations, users
    RESTART IDENTITY CASCADE
  `);
  console.log('[db] Tablas vaciadas.');
  await seed({ force: true });
}

reset()
  .then(() => closePool())
  .catch(async (error) => {
    console.error('[db] Error al reiniciar:', error.message);
    await closePool().catch(() => {});
    process.exit(1);
  });
