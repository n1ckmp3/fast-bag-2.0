import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { SCHEMA_SQL } from './schema.js';
import { seedDatabase } from './seed.js';

/**
 * Abre (ou cria) o banco SQLite, aplica o schema idempotente e insere os dados
 * fictícios quando o banco está vazio. Use ':memory:' em testes.
 */
export function openDatabase(dbPath: string, options: { seed?: boolean } = {}): DatabaseSync {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA_SQL);

  // Migração leve para bancos já existentes criados antes da expiração automática.
  const reservationColumns = db
    .prepare('PRAGMA table_info(Reservations)')
    .all() as unknown as Array<{ name: string }>;
  if (!reservationColumns.some((column) => column.name === 'expires_at')) {
    db.exec('ALTER TABLE Reservations ADD COLUMN expires_at TEXT');
  }

  if (options.seed !== false) {
    seedDatabase(db);
  }

  return db;
}
