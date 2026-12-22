import type { DatabaseSync } from 'node:sqlite';
import type { ReservationStatus, StoredReservationRecord } from '../domain/types.js';

interface ReservationRow {
  reservation_id: number;
  booking_code: string;
  seat: string | null;
  reservation_status: ReservationStatus;
  status_reason: string | null;
  demo_scenario: string;
  passenger_id: number;
  passenger_name: string;
  flight_id: number;
  flight_number: string;
  origin_code: string;
  origin_city: string;
  destination_code: string;
  destination_city: string;
  departure_at: string;
  checked_in_at: string | null;
}

const RESERVATION_SELECT = `
  SELECT
    r.id AS reservation_id,
    r.booking_code,
    r.seat,
    r.status AS reservation_status,
    r.status_reason,
    r.demo_scenario,
    p.id AS passenger_id,
    p.full_name AS passenger_name,
    f.id AS flight_id,
    f.flight_number,
    f.origin_code,
    f.origin_city,
    f.destination_code,
    f.destination_city,
    f.departure_at,
    c.checked_in_at
  FROM Reservations r
  INNER JOIN Passengers p ON p.id = r.passenger_id
  INNER JOIN Flights f ON f.id = r.flight_id
  LEFT JOIN CheckIns c ON c.reservation_id = r.id
`;

function mapRow(row: ReservationRow): StoredReservationRecord {
  return {
    internalId: Number(row.reservation_id),
    passengerId: Number(row.passenger_id),
    flightId: Number(row.flight_id),
    bookingCode: row.booking_code,
    passengerName: row.passenger_name,
    flightNumber: row.flight_number,
    origin: { code: row.origin_code, city: row.origin_city },
    destination: { code: row.destination_code, city: row.destination_city },
    departureAt: row.departure_at,
    seat: row.seat,
    reservationStatus: row.reservation_status,
    statusReason: row.status_reason,
    demoScenario: row.demo_scenario,
    checkedInAt: row.checked_in_at,
  };
}

/**
 * Lista as reservas fictícias ordenadas pela partida prevista.
 * Uso interno (testes de seed e inspeção); não é exposta por nenhuma rota.
 */
export function listReservationRecords(db: DatabaseSync): StoredReservationRecord[] {
  const rows = db
    .prepare(`${RESERVATION_SELECT} ORDER BY f.departure_at ASC, r.id ASC`)
    .all() as unknown as ReservationRow[];

  return rows.map(mapRow);
}

export function findReservationRecordByBookingCode(
  db: DatabaseSync,
  bookingCode: string,
): StoredReservationRecord | null {
  const row = db
    .prepare(`${RESERVATION_SELECT} WHERE r.booking_code = ?`)
    .get(bookingCode) as unknown as ReservationRow | undefined;

  return row ? mapRow(row) : null;
}
