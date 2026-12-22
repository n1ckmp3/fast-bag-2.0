import path from 'node:path';
import { fileURLToPath } from 'node:url';

const backendRoot = fileURLToPath(new URL('..', import.meta.url));

function parsePort(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 65535 ? parsed : 3001;
}

function parsePositiveMinutes(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export const config = {
  host: process.env.HOST?.trim() || '127.0.0.1',
  port: parsePort(process.env.PORT),
  dbPath: process.env.DB_PATH?.trim() || path.join(backendRoot, 'data', 'fast-bag.sqlite'),
  /** Validade (minutos) das reservas criadas pelo formulário público. */
  reservationTtlMinutes: parsePositiveMinutes(process.env.DEMO_RESERVATION_TTL_MINUTES, 120),
  nodeEnv: process.env.NODE_ENV ?? 'development',
} as const;
