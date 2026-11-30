import { app } from './app.js';
import { config } from './config.js';
import { closePool } from './db/index.js';

const server = app.listen(config.port, () => {
  console.log(`[web] Apoyo Familias escuchando en http://localhost:${config.port}`);
  console.log(`[web] Modo demo: ${config.demoMode ? 'sí' : 'no'}`);
});

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[web] Cerrando por ${signal}...`);
  server.close(async () => {
    await closePool().catch((error) => console.error('[db]', error.message));
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
