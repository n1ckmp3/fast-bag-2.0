import type { DatabaseSync } from 'node:sqlite';
import type { OperationEvent, OperationLogRecord } from '../domain/types.js';

interface OperationLogRow {
  id: number;
  reservation_id: number | null;
  booking_code: string | null;
  event_type: string;
  description: string;
  metadata_json: string | null;
  created_at: string;
}

function mapRow(row: OperationLogRow): OperationLogRecord {
  return {
    id: Number(row.id),
    reservationId: row.reservation_id === null ? null : Number(row.reservation_id),
    bookingCode: row.booking_code,
    eventType: row.event_type,
    description: row.description,
    metadataJson: row.metadata_json,
    createdAt: row.created_at,
  };
}

export interface InsertOperationLogInput {
  reservationId: number;
  bookingCode: string;
  eventType: string;
  description: string;
  metadata?: Record<string, unknown>;
  /** Padrão: agora (ISO UTC). */
  createdAt?: string;
}

/** Grava um evento de auditoria em OperationLogs. */
export function insertOperationLog(db: DatabaseSync, input: InsertOperationLogInput): void {
  db.prepare(
    `INSERT INTO OperationLogs
      (reservation_id, booking_code, event_type, description, metadata_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    input.reservationId,
    input.bookingCode,
    input.eventType,
    input.description,
    input.metadata ? JSON.stringify(input.metadata) : null,
    input.createdAt ?? new Date().toISOString(),
  );
}

/** Linhas completas de log de uma reserva (uso interno; inclui metadados). */
export function listOperationLogRecords(
  db: DatabaseSync,
  reservationId: number,
): OperationLogRecord[] {
  const rows = db
    .prepare(
      `SELECT id, reservation_id, booking_code, event_type, description, metadata_json, created_at
       FROM OperationLogs
       WHERE reservation_id = ?
       ORDER BY created_at ASC, id ASC`,
    )
    .all(reservationId) as unknown as OperationLogRow[];

  return rows.map(mapRow);
}

/** Eventos públicos do histórico de uma reserva, sem metadados internos. */
export function listOperationEventsByReservation(
  db: DatabaseSync,
  reservationId: number,
): OperationEvent[] {
  return listOperationLogRecords(db, reservationId).map((row) => ({
    eventType: row.eventType,
    description: row.description,
    createdAt: row.createdAt,
  }));
}
