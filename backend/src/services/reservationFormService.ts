import type { DatabaseSync } from 'node:sqlite';
import { config } from '../config.js';
import { describeBaggageQuantities } from '../domain/baggageRules.js';
import { buildDemoDepartureIso } from '../domain/demoSchedule.js';
import { AppError } from '../domain/errors.js';
import { buildDemoQrPayload } from '../domain/qr.js';
import {
  FORM_ORIGIN,
  RESERVATION_FORM_BAGGAGE_OPTIONS,
  RESERVATION_FORM_EXCESS_BAGGAGE,
  generateDemoBookingCode,
  generateDemoFlightNumber,
  generateDemoSeat,
  getPublicReservationFormOptions,
  validateReservationFormInput,
  type ValidatedFormBaggageItem,
} from '../domain/reservationForm.js';
import type { IdentifiedReservation } from '../domain/types.js';
import { loadIdentifiedReservation } from './reservationService.js';

export interface ReservationPurchaseSummary {
  fareCents: number;
  baggageCents: number;
  excessCents: number;
  totalCents: number;
  baggageItems: ValidatedFormBaggageItem[];
  excessBaggage: boolean;
}

export interface CreatedDemoReservation {
  reservation: IdentifiedReservation;
  purchase: ReservationPurchaseSummary;
  qrPayload: string;
  expiresAt: string;
}

function uniqueFlightNumber(db: DatabaseSync): string {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const candidate = generateDemoFlightNumber();
    const exists = db
      .prepare('SELECT 1 AS found FROM Flights WHERE flight_number = ?')
      .get(candidate);

    if (!exists) {
      return candidate;
    }
  }

  throw new Error('Não foi possível gerar um número de voo fictício único.');
}

function uniqueBookingCode(db: DatabaseSync): string {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const candidate = generateDemoBookingCode();
    const exists = db
      .prepare('SELECT 1 AS found FROM Reservations WHERE booking_code = ?')
      .get(candidate);

    if (!exists) {
      return candidate;
    }
  }

  throw new Error('Não foi possível gerar um código de reserva único.');
}

/** Opções públicas do formulário de reserva (destinos, bagagens, excesso). */
export function getReservationFormOptions() {
  return getPublicReservationFormOptions();
}

/**
 * Remove reservas criadas pelo formulário cujo prazo de demonstração expirou.
 * Reservas do seed têm `expires_at = NULL` e nunca são removidas.
 * Faz a limpeza em transação, apagando também filhos e passageiro/voo órfãos.
 */
export function purgeExpiredReservations(db: DatabaseSync, now: Date = new Date()): number {
  const nowIso = now.toISOString();
  const expired = db
    .prepare(
      `SELECT id, passenger_id, flight_id FROM Reservations
       WHERE expires_at IS NOT NULL AND expires_at <= ?
       ORDER BY id ASC`,
    )
    .all(nowIso) as unknown as Array<{ id: number; passenger_id: number; flight_id: number }>;

  if (expired.length === 0) {
    return 0;
  }

  db.exec('BEGIN');

  try {
    for (const row of expired) {
      const reservationId = Number(row.id);
      const passengerId = Number(row.passenger_id);
      const flightId = Number(row.flight_id);

      db.prepare('DELETE FROM BaggageTags WHERE reservation_id = ?').run(reservationId);
      db.prepare('DELETE FROM BaggageServices WHERE reservation_id = ?').run(reservationId);
      db.prepare('DELETE FROM CheckIns WHERE reservation_id = ?').run(reservationId);
      db.prepare('DELETE FROM OperationLogs WHERE reservation_id = ?').run(reservationId);
      db.prepare('DELETE FROM Reservations WHERE id = ?').run(reservationId);
      db.prepare(
        'DELETE FROM Passengers WHERE id = ? AND NOT EXISTS (SELECT 1 FROM Reservations WHERE passenger_id = ?)',
      ).run(passengerId, passengerId);
      db.prepare(
        'DELETE FROM Flights WHERE id = ? AND NOT EXISTS (SELECT 1 FROM Reservations WHERE flight_id = ?)',
      ).run(flightId, flightId);
    }

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return expired.length;
}

/**
 * Cria uma reserva fictícia a partir do formulário público ("compra simulada").
 *
 * - valida nome, destino pré-selecionado, categoria de bagagem e excesso;
 * - gera localizador FB + 4 caracteres, voo G3 único (partida futura) e poltrona;
 * - inclui 1 bagagem (pequena, grande ou diferenciada) e, opcionalmente,
 *   excesso de bagagem (apenas com grande/diferenciada);
 * - define `expires_at` (padrão: 120 minutos, configurável por
 *   DEMO_RESERVATION_TTL_MINUTES) — reservas criadas pelo formulário somem
 *   automaticamente depois desse prazo;
 * - nada é cobrado e nenhum dado real é usado.
 */
export function createDemoReservation(db: DatabaseSync, input: unknown): CreatedDemoReservation {
  const validation = validateReservationFormInput(input);

  if (!validation.ok) {
    throw new AppError('VALIDATION_ERROR', validation.message, 400);
  }

  const { passengerName, destination, baggageItems, excessBaggage } = validation.value;

  const departureAt = buildDemoDepartureIso(
    destination.daysFromToday,
    destination.hour,
    destination.minute,
  );
  const flightNumber = uniqueFlightNumber(db);
  const bookingCode = uniqueBookingCode(db);
  const seat = generateDemoSeat();

  const baggageCents = baggageItems.reduce((total, item) => {
    const option = RESERVATION_FORM_BAGGAGE_OPTIONS[item.category];
    return total + item.quantity * option.priceCents;
  }, 0);
  const excessCents = excessBaggage ? RESERVATION_FORM_EXCESS_BAGGAGE.priceCents : 0;

  const scenario =
    baggageItems.length > 0
      ? `Reserva criada no formulário · ${describeBaggageQuantities(baggageItems)}${excessBaggage ? ' + excesso 23–32 kg' : ''}`
      : 'Reserva criada no formulário · sem bagagem';

  const createdAt = new Date();
  const expiresAt = new Date(
    createdAt.getTime() + config.reservationTtlMinutes * 60_000,
  ).toISOString();

  db.exec('BEGIN');

  try {
    const passengerId = Number(
      db
        .prepare('INSERT INTO Passengers (full_name, is_demo) VALUES (?, 1)')
        .run(passengerName).lastInsertRowid,
    );

    const flightId = Number(
      db
        .prepare(
          `INSERT INTO Flights
            (flight_number, origin_code, origin_city, destination_code, destination_city, departure_at, is_demo)
           VALUES (?, ?, ?, ?, ?, ?, 1)`,
        )
        .run(
          flightNumber,
          FORM_ORIGIN.code,
          FORM_ORIGIN.city,
          destination.code,
          destination.city,
          departureAt,
        ).lastInsertRowid,
    );

    const reservationId = Number(
      db
        .prepare(
          `INSERT INTO Reservations
            (booking_code, passenger_id, flight_id, seat, status, status_reason, demo_scenario, is_demo, expires_at)
           VALUES (?, ?, ?, ?, 'CONFIRMED', NULL, ?, 1, ?)`,
        )
        .run(bookingCode, passengerId, flightId, seat, scenario, expiresAt).lastInsertRowid,
    );

    for (const item of baggageItems) {
      const option = RESERVATION_FORM_BAGGAGE_OPTIONS[item.category];
      db.prepare(
        `INSERT INTO BaggageServices
          (reservation_id, category, quantity_contracted, quantity_paid, is_available, unit_price_cents, is_demo)
         VALUES (?, ?, ?, ?, 1, ?, 1)`,
      ).run(reservationId, option.category, item.quantity, item.quantity, option.priceCents);
    }

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return {
    reservation: loadIdentifiedReservation(db, bookingCode),
    purchase: {
      fareCents: destination.fareCents,
      baggageCents,
      excessCents,
      totalCents: destination.fareCents + baggageCents + excessCents,
      baggageItems,
      excessBaggage,
    },
    qrPayload: buildDemoQrPayload(bookingCode),
    expiresAt,
  };
}
