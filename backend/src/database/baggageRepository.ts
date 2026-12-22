import type { DatabaseSync } from 'node:sqlite';
import type {
  BaggageCategory,
  BaggageServiceRecord,
  BaggageTagRecord,
  BaggageTagStatus,
} from '../domain/types.js';

interface BaggageServiceRow {
  id: number;
  reservation_id: number;
  category: BaggageCategory;
  quantity_contracted: number;
  quantity_paid: number;
  is_available: number;
  unit_price_cents: number;
}

interface BaggageTagRow {
  id: number;
  reservation_id: number;
  baggage_service_id: number;
  tag_code: string;
  category: BaggageCategory;
  status: BaggageTagStatus;
  issued_at: string;
}

function mapServiceRow(row: BaggageServiceRow): BaggageServiceRecord {
  return {
    id: Number(row.id),
    reservationId: Number(row.reservation_id),
    category: row.category,
    quantityContracted: Number(row.quantity_contracted),
    quantityPaid: Number(row.quantity_paid),
    isAvailable: Number(row.is_available) === 1,
    unitPriceCents: Number(row.unit_price_cents),
  };
}

function mapTagRow(row: BaggageTagRow): BaggageTagRecord {
  return {
    id: Number(row.id),
    reservationId: Number(row.reservation_id),
    baggageServiceId: Number(row.baggage_service_id),
    tagCode: row.tag_code,
    category: row.category,
    status: row.status,
    issuedAt: row.issued_at,
  };
}

/** Serviços de bagagem contratados/pagos de uma reserva (uso interno). */
export function listBaggageServiceRecords(
  db: DatabaseSync,
  reservationId: number,
): BaggageServiceRecord[] {
  const rows = db
    .prepare(
      `SELECT id, reservation_id, category, quantity_contracted, quantity_paid, is_available, unit_price_cents
       FROM BaggageServices
       WHERE reservation_id = ?
       ORDER BY id ASC`,
    )
    .all(reservationId) as unknown as BaggageServiceRow[];

  return rows.map(mapServiceRow);
}

/** Etiquetas de bagagem emitidas para uma reserva (uso interno). */
export function listBaggageTagRecords(db: DatabaseSync, reservationId: number): BaggageTagRecord[] {
  const rows = db
    .prepare(
      `SELECT id, reservation_id, baggage_service_id, tag_code, category, status, issued_at
       FROM BaggageTags
       WHERE reservation_id = ?
       ORDER BY issued_at ASC, id ASC`,
    )
    .all(reservationId) as unknown as BaggageTagRow[];

  return rows.map(mapTagRow);
}

export function baggageTagCodeExists(db: DatabaseSync, tagCode: string): boolean {
  const row = db.prepare('SELECT 1 AS found FROM BaggageTags WHERE tag_code = ?').get(tagCode);
  return row !== undefined;
}

export interface InsertBaggageTagInput {
  reservationId: number;
  baggageServiceId: number;
  tagCode: string;
  category: BaggageCategory;
  issuedAt: string;
}

export function insertBaggageTagRecord(db: DatabaseSync, input: InsertBaggageTagInput): number {
  const result = db
    .prepare(
      `INSERT INTO BaggageTags
        (reservation_id, baggage_service_id, tag_code, category, status, issued_at, is_demo)
       VALUES (?, ?, ?, ?, 'ISSUED', ?, 1)`,
    )
    .run(
      input.reservationId,
      input.baggageServiceId,
      input.tagCode,
      input.category,
      input.issuedAt,
    );

  return Number(result.lastInsertRowid);
}
