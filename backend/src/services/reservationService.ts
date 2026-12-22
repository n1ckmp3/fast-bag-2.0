import type { DatabaseSync } from 'node:sqlite';
import {
  listBaggageServiceRecords,
  listBaggageTagRecords,
} from '../database/baggageRepository.js';
import { listOperationLogRecords } from '../database/operationLogRepository.js';
import { findReservationRecordByBookingCode } from '../database/reservationRepository.js';
import { AppError } from '../domain/errors.js';
import { toIdentifiedReservation } from '../domain/reservationMapper.js';
import type { IdentifiedReservation, StoredReservationRecord } from '../domain/types.js';

export const RESERVATION_NOT_FOUND_MESSAGE =
  'Nenhuma reserva fictícia foi encontrada para o código informado.';

export const ATTENDANCE_ALREADY_DONE_MESSAGE =
  'O atendimento desta reserva já foi concluído e não pode ser realizado novamente pelo totem.';

/** Data/hora em que o atendimento da reserva foi concluído (se concluído). */
export function findAttendanceCompletedAt(db: DatabaseSync, reservationId: number): string | null {
  const log = listOperationLogRecords(db, reservationId).find(
    (entry) => entry.eventType === 'ATTENDANCE_COMPLETED',
  );
  return log?.createdAt ?? null;
}

/** Cada reserva pode ser atendida uma única vez: bloqueia novas ações após a conclusão. */
export function assertAttendanceOpen(db: DatabaseSync, record: StoredReservationRecord): void {
  if (findAttendanceCompletedAt(db, record.internalId)) {
    throw new AppError('ATTENDANCE_ALREADY_DONE', ATTENDANCE_ALREADY_DONE_MESSAGE, 409);
  }
}

/** Busca interna da reserva; lança 404 padronizado quando não existe. */
export function requireReservationRecord(
  db: DatabaseSync,
  bookingCode: string,
): StoredReservationRecord {
  const record = findReservationRecordByBookingCode(db, bookingCode);

  if (!record) {
    throw new AppError('RESERVATION_NOT_FOUND', RESERVATION_NOT_FOUND_MESSAGE, 404);
  }

  return record;
}

/** Monta o DTO público (identificação) de um registro já carregado. */
export function mapReservationRecord(
  db: DatabaseSync,
  record: StoredReservationRecord,
): IdentifiedReservation {
  return toIdentifiedReservation(
    record,
    listBaggageServiceRecords(db, record.internalId),
    listBaggageTagRecords(db, record.internalId),
    findAttendanceCompletedAt(db, record.internalId),
  );
}

/** Carrega a reserva identificada completa (check-in + situação das bagagens). */
export function loadIdentifiedReservation(
  db: DatabaseSync,
  bookingCode: string,
): IdentifiedReservation {
  const record = requireReservationRecord(db, bookingCode);
  return mapReservationRecord(db, record);
}

/** Garante que a reserva está confirmada e elegível para o autoatendimento. */
export function assertReservationEligible(record: StoredReservationRecord): void {
  if (record.reservationStatus === 'CONFIRMED') {
    return;
  }

  const reason =
    record.statusReason?.trim() ||
    (record.reservationStatus === 'CANCELLED'
      ? 'Esta reserva foi cancelada e não está elegível para check-in ou despacho de bagagem. Procure o atendimento da companhia aérea.'
      : 'Esta reserva está inelegível para autoatendimento. Procure o balcão de atendimento da companhia aérea.');

  throw new AppError('RESERVATION_NOT_ELIGIBLE', reason, 409);
}
