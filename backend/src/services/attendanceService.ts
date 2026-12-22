import type { DatabaseSync } from 'node:sqlite';
import { listBaggageTagRecords } from '../database/baggageRepository.js';
import {
  insertOperationLog,
  listOperationEventsByReservation,
  listOperationLogRecords,
} from '../database/operationLogRepository.js';
import { AppError } from '../domain/errors.js';
import type { OperationEvent } from '../domain/types.js';
import { assertAttendanceOpen, requireReservationRecord } from './reservationService.js';

export interface AttendanceCompletion {
  bookingCode: string;
  completedAt: string;
}

/**
 * Etapa 6 — encerra o atendimento no totem e registra o evento de conclusão
 * em `OperationLogs`. Exige check-in realizado.
 */
export function completeAttendance(db: DatabaseSync, bookingCode: string): AttendanceCompletion {
  const record = requireReservationRecord(db, bookingCode);

  assertAttendanceOpen(db, record);

  if (!record.checkedInAt) {
    throw new AppError(
      'CHECK_IN_REQUIRED',
      'Realize o check-in antes de concluir o atendimento.',
      409,
    );
  }

  const tagsIssued = listBaggageTagRecords(db, record.internalId).filter(
    (tag) => tag.status === 'ISSUED',
  ).length;
  const tagsPrinted = listOperationLogRecords(db, record.internalId).some(
    (log) => log.eventType === 'TAGS_PRINTED',
  );
  const boardingPassPrinted = listOperationLogRecords(db, record.internalId).some(
    (log) => log.eventType === 'BOARDING_PASS_PRINTED',
  );
  const completedAt = new Date().toISOString();

  insertOperationLog(db, {
    reservationId: record.internalId,
    bookingCode: record.bookingCode,
    eventType: 'ATTENDANCE_COMPLETED',
    description: 'Atendimento concluído no totem.',
    metadata: { tagsIssued, tagsPrinted, boardingPassPrinted },
    createdAt: completedAt,
  });

  return { bookingCode: record.bookingCode, completedAt };
}

/** Histórico público de eventos da própria reserva (sem metadados internos). */
export function getReservationHistory(db: DatabaseSync, bookingCode: string): OperationEvent[] {
  const record = requireReservationRecord(db, bookingCode);
  return listOperationEventsByReservation(db, record.internalId);
}
