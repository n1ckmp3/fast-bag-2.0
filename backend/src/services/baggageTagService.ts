import type { DatabaseSync } from 'node:sqlite';
import {
  baggageTagCodeExists,
  insertBaggageTagRecord,
  listBaggageServiceRecords,
  listBaggageTagRecords,
} from '../database/baggageRepository.js';
import {
  insertOperationLog,
  listOperationLogRecords,
} from '../database/operationLogRepository.js';
import {
  describeBaggageQuantities,
  validateBaggageSelection,
} from '../domain/baggageRules.js';
import { AppError } from '../domain/errors.js';
import { toBaggageTagSummaries } from '../domain/reservationMapper.js';
import { generateDemoTagCode } from '../domain/tagCode.js';
import type {
  BaggageSelectionItem,
  BaggageTagsState,
  BaggageTagSummary,
  IdentifiedReservation,
} from '../domain/types.js';
import type { PrinterService, PrintJobResult } from './PrinterService/index.js';
import {
  assertAttendanceOpen,
  assertReservationEligible,
  loadIdentifiedReservation,
  requireReservationRecord,
} from './reservationService.js';

export interface IssueBaggageTagsResult {
  reservation: IdentifiedReservation;
  tags: BaggageTagSummary[];
}

export interface PrintBaggageTagsResult {
  job: PrintJobResult;
  reservation: IdentifiedReservation;
  tags: BaggageTagSummary[];
  printedAt: string;
  printCount: number;
}

function createUniqueTagCode(db: DatabaseSync): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const tagCode = generateDemoTagCode();
    if (!baggageTagCodeExists(db, tagCode)) {
      return tagCode;
    }
  }

  throw new Error('Não foi possível gerar um código único de etiqueta.');
}

/** Última impressão simulada e quantidade de jobs registrados em OperationLogs. */
function readPrintState(
  db: DatabaseSync,
  reservationId: number,
): { printedAt: string | null; printCount: number } {
  const printedDates = listOperationLogRecords(db, reservationId)
    .filter((log) => log.eventType === 'TAGS_PRINTED')
    .map((log) => log.createdAt);

  return {
    printedAt: printedDates.at(-1) ?? null,
    printCount: printedDates.length,
  };
}

/**
 * Etapa 4/5 — valida a seleção de bagagens e emite as etiquetas simuladas.
 *
 * Regras de negócio (fictícias, em `baggageRules.ts`):
 * - reserva confirmada, com check-in realizado;
 * - somente categorias contratadas e disponíveis no totem;
 * - quantidade limitada ao que ainda falta despachar e ao teto por categoria;
 * - a operação é atômica: ou todas as etiquetas são emitidas, ou nenhuma.
 */
export function issueBaggageTags(
  db: DatabaseSync,
  bookingCode: string,
  selection: BaggageSelectionItem[],
): IssueBaggageTagsResult {
  const record = requireReservationRecord(db, bookingCode);

  assertReservationEligible(record);
  assertAttendanceOpen(db, record);

  if (!record.checkedInAt) {
    throw new AppError(
      'CHECK_IN_REQUIRED',
      'Realize o check-in antes de despachar bagagens.',
      409,
    );
  }

  const services = listBaggageServiceRecords(db, record.internalId);
  const existingTags = listBaggageTagRecords(db, record.internalId);
  const validation = validateBaggageSelection(services, existingTags, selection);

  if (!validation.ok) {
    throw new AppError(validation.code, validation.message, 409);
  }

  const issuedAt = new Date().toISOString();
  const issuedCodes: string[] = [];

  db.exec('BEGIN');

  try {
    for (const item of selection) {
      const service = services.find((candidate) => candidate.category === item.category);

      if (!service) {
        continue;
      }

      for (let unit = 0; unit < item.quantity; unit += 1) {
        const tagCode = createUniqueTagCode(db);
        insertBaggageTagRecord(db, {
          reservationId: record.internalId,
          baggageServiceId: service.id,
          tagCode,
          category: item.category,
          issuedAt,
        });
        issuedCodes.push(tagCode);
      }
    }

    const quantities = describeBaggageQuantities(selection);
    const label = issuedCodes.length === 1 ? 'etiqueta emitida' : 'etiquetas emitidas';

    insertOperationLog(db, {
      reservationId: record.internalId,
      bookingCode: record.bookingCode,
      eventType: 'TAGS_ISSUED',
      description: `${issuedCodes.length} ${label}: ${quantities}.`,
      metadata: { tagCodes: issuedCodes, items: selection },
      createdAt: issuedAt,
    });

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return {
    reservation: loadIdentifiedReservation(db, record.bookingCode),
    tags: toBaggageTagSummaries(listBaggageTagRecords(db, record.internalId)),
  };
}

/** Estado atual das etiquetas (emitidas + histórico de impressão simulada). */
export function getBaggageTagsState(db: DatabaseSync, bookingCode: string): BaggageTagsState {
  const record = requireReservationRecord(db, bookingCode);
  const tags = toBaggageTagSummaries(listBaggageTagRecords(db, record.internalId));
  const printState = readPrintState(db, record.internalId);

  return {
    bookingCode: record.bookingCode,
    tags,
    printedAt: printState.printedAt,
    printCount: printState.printCount,
  };
}

/**
 * Etapa 5 — envia as etiquetas emitidas para a impressora simulada e registra
 * o job em `OperationLogs`. Não acessa hardware.
 */
export async function printBaggageTags(
  db: DatabaseSync,
  printer: PrinterService,
  bookingCode: string,
): Promise<PrintBaggageTagsResult> {
  const record = requireReservationRecord(db, bookingCode);

  assertReservationEligible(record);
  assertAttendanceOpen(db, record);

  if (!record.checkedInAt) {
    throw new AppError(
      'CHECK_IN_REQUIRED',
      'Realize o check-in antes de imprimir etiquetas.',
      409,
    );
  }

  const issuedTags = toBaggageTagSummaries(listBaggageTagRecords(db, record.internalId)).filter(
    (tag) => tag.status === 'ISSUED',
  );

  if (issuedTags.length === 0) {
    throw new AppError(
      'TAGS_NOT_ISSUED',
      'Nenhuma etiqueta foi emitida para esta reserva. Selecione as bagagens para despachar.',
      409,
    );
  }

  const tagCodes = issuedTags.map((tag) => tag.tagCode);
  const job = await printer.printBaggageTags({ bookingCode: record.bookingCode, tagCodes });

  insertOperationLog(db, {
    reservationId: record.internalId,
    bookingCode: record.bookingCode,
    eventType: 'TAGS_PRINTED',
    description: `Etiquetas enviadas para impressão simulada (${issuedTags.length} ${
      issuedTags.length === 1 ? 'etiqueta' : 'etiquetas'
    }).`,
    metadata: { jobId: job.jobId, tagCodes: job.tagCodes, provider: job.provider },
    createdAt: job.printedAt,
  });

  const printState = readPrintState(db, record.internalId);

  return {
    job,
    reservation: loadIdentifiedReservation(db, record.bookingCode),
    tags: issuedTags,
    printedAt: printState.printedAt ?? job.printedAt,
    printCount: printState.printCount,
  };
}
