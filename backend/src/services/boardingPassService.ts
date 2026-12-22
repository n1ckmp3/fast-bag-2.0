import type { DatabaseSync } from 'node:sqlite';
import {
  insertOperationLog,
  listOperationLogRecords,
} from '../database/operationLogRepository.js';
import { AppError } from '../domain/errors.js';
import type { IdentifiedReservation } from '../domain/types.js';
import type {
  BoardingPassPrintJobResult,
  PrinterService,
} from './PrinterService/index.js';
import {
  assertAttendanceOpen,
  assertReservationEligible,
  loadIdentifiedReservation,
  requireReservationRecord,
} from './reservationService.js';

export interface PrintBoardingPassResult {
  job: BoardingPassPrintJobResult;
  reservation: IdentifiedReservation;
  printedAt: string;
  printCount: number;
}

/** Última impressão do cartão e quantidade de jobs registrados em OperationLogs. */
function readBoardingPassPrintState(
  db: DatabaseSync,
  reservationId: number,
): { printedAt: string | null; printCount: number } {
  const printedDates = listOperationLogRecords(db, reservationId)
    .filter((log) => log.eventType === 'BOARDING_PASS_PRINTED')
    .map((log) => log.createdAt);

  return {
    printedAt: printedDates.at(-1) ?? null,
    printCount: printedDates.length,
  };
}

/**
 * Impressão simulada do cartão de embarque (primeira via ou reimpressão).
 *
 * Regras:
 * - a reserva precisa estar elegível (CONFIRMED);
 * - o check-in precisa estar realizado (o cartão só existe após o check-in);
 * - cada chamada gera um job fictício e registra `BOARDING_PASS_PRINTED`.
 */
export async function printBoardingPass(
  db: DatabaseSync,
  printer: PrinterService,
  bookingCode: string,
): Promise<PrintBoardingPassResult> {
  const record = requireReservationRecord(db, bookingCode);

  assertReservationEligible(record);
  assertAttendanceOpen(db, record);

  if (!record.checkedInAt) {
    throw new AppError(
      'CHECK_IN_REQUIRED',
      'Realize o check-in antes de imprimir o cartão de embarque.',
      409,
    );
  }

  const job = await printer.printBoardingPass({
    bookingCode: record.bookingCode,
    passengerName: record.passengerName,
    flightNumber: record.flightNumber,
    originCode: record.origin.code,
    destinationCode: record.destination.code,
    seat: record.seat,
  });

  insertOperationLog(db, {
    reservationId: record.internalId,
    bookingCode: record.bookingCode,
    eventType: 'BOARDING_PASS_PRINTED',
    description: 'Cartão de embarque enviado para impressão simulada.',
    metadata: {
      jobId: job.jobId,
      provider: job.provider,
      passengerName: job.passengerName,
      seat: job.seat,
    },
    createdAt: job.printedAt,
  });

  const printState = readBoardingPassPrintState(db, record.internalId);

  return {
    job,
    reservation: loadIdentifiedReservation(db, record.bookingCode),
    printedAt: printState.printedAt ?? job.printedAt,
    printCount: printState.printCount,
  };
}
