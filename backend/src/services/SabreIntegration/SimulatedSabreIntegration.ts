import type { DatabaseSync } from 'node:sqlite';
import {
  listBaggageServiceRecords,
  listBaggageTagRecords,
} from '../../database/baggageRepository.js';
import { findReservationRecordByBookingCode } from '../../database/reservationRepository.js';
import { parseDemoQrPayload } from '../../domain/qr.js';
import { toIdentifiedReservation } from '../../domain/reservationMapper.js';
import type { IdentifiedReservation } from '../../domain/types.js';
import { findAttendanceCompletedAt } from '../reservationService.js';
import type { SabreIntegration } from './types.js';

/**
 * Implementação simulada do contrato SabreIntegration.
 *
 * Não acessa redes, sistemas corporativos nem automa qualquer interface.
 * Todas as respostas vêm do banco SQLite de demonstração e apenas a reserva
 * identificada é retornada — não há listagem pública de passageiros.
 */
export class SimulatedSabreIntegration implements SabreIntegration {
  readonly provider = 'SIMULATED' as const;

  constructor(private readonly db: DatabaseSync) {}

  async identifyByQrPayload(payload: string): Promise<IdentifiedReservation | null> {
    const bookingCode = parseDemoQrPayload(payload);
    if (!bookingCode) {
      return null;
    }

    return this.identifyByBookingCode(bookingCode);
  }

  async identifyByBookingCode(bookingCode: string): Promise<IdentifiedReservation | null> {
    const record = findReservationRecordByBookingCode(this.db, bookingCode);
    if (!record) {
      return null;
    }

    return toIdentifiedReservation(
      record,
      listBaggageServiceRecords(this.db, record.internalId),
      listBaggageTagRecords(this.db, record.internalId),
      findAttendanceCompletedAt(this.db, record.internalId),
    );
  }
}
