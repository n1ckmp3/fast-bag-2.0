import type { DatabaseSync } from 'node:sqlite';
import { insertOperationLog } from '../database/operationLogRepository.js';
import { AppError } from '../domain/errors.js';
import type { IdentifiedReservation } from '../domain/types.js';
import {
  assertAttendanceOpen,
  assertReservationEligible,
  loadIdentifiedReservation,
  requireReservationRecord,
} from './reservationService.js';

/**
 * Etapa 3 — confirma o check-in de uma reserva confirmada e ainda não
 * checkada, gravando em `CheckIns` e registrando o evento em `OperationLogs`.
 *
 * Regras:
 * - apenas reservas `CONFIRMED` podem fazer check-in;
 * - passageiro que já tem check-in recebe 409 `CHECK_IN_ALREADY_DONE` e deve
 *   apenas seguir para o despacho de bagagens.
 */
export function performCheckIn(db: DatabaseSync, bookingCode: string): IdentifiedReservation {
  const record = requireReservationRecord(db, bookingCode);

  assertReservationEligible(record);
  assertAttendanceOpen(db, record);

  if (record.checkedInAt) {
    throw new AppError(
      'CHECK_IN_ALREADY_DONE',
      'O check-in desta reserva já foi realizado. Continue para o despacho de bagagens.',
      409,
    );
  }

  const checkedInAt = new Date().toISOString();

  db.exec('BEGIN');

  try {
    db.prepare('INSERT INTO CheckIns (reservation_id, checked_in_at, is_demo) VALUES (?, ?, 1)').run(
      record.internalId,
      checkedInAt,
    );

    insertOperationLog(db, {
      reservationId: record.internalId,
      bookingCode: record.bookingCode,
      eventType: 'CHECK_IN_COMPLETED',
      description: 'Check-in confirmado.',
      metadata: { checkedInAt },
      createdAt: checkedInAt,
    });

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return loadIdentifiedReservation(db, record.bookingCode);
}
