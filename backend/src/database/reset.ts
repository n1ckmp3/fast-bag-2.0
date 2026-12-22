import fs from 'node:fs';
import { config } from '../config.js';
import { openDatabase } from './index.js';

/**
 * Recria o banco de demonstração com datas de voo relativas ao dia atual.
 * Uso: npm run db:reset (com o servidor parado).
 */
function resetDatabase(): void {
  if (config.dbPath !== ':memory:') {
    for (const suffix of ['', '-wal', '-shm']) {
      fs.rmSync(`${config.dbPath}${suffix}`, { force: true });
    }
  }

  const db = openDatabase(config.dbPath);
  const count = db.prepare('SELECT COUNT(*) AS count FROM Reservations').get() as { count: number };
  db.close();

  console.log(`[fast-bag-api] Banco de demonstração recriado com ${count.count} reservas fictícias.`);
  console.log(`[fast-bag-api] Arquivo: ${config.dbPath}`);
}

resetDatabase();
