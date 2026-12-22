import type { DatabaseSync } from 'node:sqlite';
import { buildDemoDepartureIso } from '../domain/demoSchedule.js';
import type { BaggageCategory, ReservationStatus } from '../domain/types.js';

interface SeedBaggageService {
  category: BaggageCategory;
  contracted: number;
  paid: number;
  unitPriceCents: number;
  available?: boolean;
}

interface SeedReservation {
  bookingCode: string;
  passengerName: string;
  flight: {
    number: string;
    originCode: string;
    originCity: string;
    destinationCode: string;
    destinationCity: string;
    daysFromToday: number;
    hour: number;
    minute: number;
  };
  seat: string | null;
  status: ReservationStatus;
  statusReason?: string;
  /** Minutos atrás em relação à criação do seed; ausente = sem check-in. */
  checkedInMinutesAgo?: number;
  scenario: string;
  baggage?: SeedBaggageService[];
}

/*
 * ATENÇÃO: todos os passageiros, voos, reservas e valores abaixo são FICTÍCIOS
 * e existem apenas para demonstração. Não representam dados nem regras comerciais
 * reais da GOL Linhas Aéreas.
 *
 * Os números de voo (prefixo G3) e as rotas saindo de Congonhas (CGH) foram
 * escolhidos como referência plausível de operações da GOL; horários, datas,
 * passageiros, poltronas, localizadores e regras de bagagem são inventados.
 *
 * Cenários de bagagem para a demonstração:
 * - FB1004 (Diego): 2 bagagens grandes + 1 pequena — exercita o limite por categoria;
 * - FB1008 (Helena): bagagem pequena marcada como indisponível no totem
 *   (`available: false`), devendo ser entregue no balcão;
 * - os demais passageiros têm as categorias pagas e disponíveis no totem.
 *
 * Os check-ins já realizados no seed (FB1001 e FB1005) também registram
 * BOARDING_PASS_PRINTED: o QR Code só existe no cartão de embarque já impresso.
 */
const DEMO_RESERVATIONS: SeedReservation[] = [
  {
    bookingCode: 'FB1001',
    passengerName: 'Ana Beatriz Souza',
    flight: {
      number: 'G3 1032',
      originCode: 'CGH',
      originCity: 'São Paulo',
      destinationCode: 'SDU',
      destinationCity: 'Rio de Janeiro',
      daysFromToday: 1,
      hour: 14,
      minute: 35,
    },
    seat: '12A',
    status: 'CONFIRMED',
    checkedInMinutesAgo: 95,
    scenario: 'Check-in realizado · bagagem grande paga',
    baggage: [{ category: 'LARGE', contracted: 1, paid: 1, unitPriceCents: 17500 }],
  },
  {
    bookingCode: 'FB1002',
    passengerName: 'Bruno Carvalho Lima',
    flight: {
      number: 'G3 1632',
      originCode: 'CGH',
      originCity: 'São Paulo',
      destinationCode: 'SSA',
      destinationCity: 'Salvador',
      daysFromToday: 2,
      hour: 9,
      minute: 20,
    },
    seat: '18C',
    status: 'CONFIRMED',
    scenario: 'Sem check-in · bagagem grande paga',
    baggage: [{ category: 'LARGE', contracted: 1, paid: 1, unitPriceCents: 17500 }],
  },
  {
    bookingCode: 'FB1003',
    passengerName: 'Carla Mendes Oliveira',
    flight: {
      number: 'G3 1312',
      originCode: 'CGH',
      originCity: 'São Paulo',
      destinationCode: 'CNF',
      destinationCity: 'Belo Horizonte',
      daysFromToday: 3,
      hour: 16,
      minute: 10,
    },
    seat: '22F',
    status: 'CONFIRMED',
    scenario: 'Sem bagagem contratada',
  },
  {
    bookingCode: 'FB1004',
    passengerName: 'Diego Fernandes Rocha',
    flight: {
      number: 'G3 1280',
      originCode: 'CGH',
      originCity: 'São Paulo',
      destinationCode: 'POA',
      destinationCity: 'Porto Alegre',
      daysFromToday: 4,
      hour: 11,
      minute: 45,
    },
    seat: '8A',
    status: 'CONFIRMED',
    scenario: 'Bagagem pequena + duas grandes pagas',
    baggage: [
      { category: 'SMALL', contracted: 1, paid: 1, unitPriceCents: 0 },
      { category: 'LARGE', contracted: 2, paid: 2, unitPriceCents: 17500 },
    ],
  },
  {
    bookingCode: 'FB1005',
    passengerName: 'Elisa Martins Pereira',
    flight: {
      number: 'G3 1614',
      originCode: 'CGH',
      originCity: 'São Paulo',
      destinationCode: 'REC',
      destinationCity: 'Recife',
      daysFromToday: 5,
      hour: 7,
      minute: 30,
    },
    seat: '3A',
    status: 'CONFIRMED',
    checkedInMinutesAgo: 26 * 60,
    scenario: 'Check-in realizado · bagagem especial paga',
    baggage: [{ category: 'SPECIAL', contracted: 1, paid: 1, unitPriceCents: 19500 }],
  },
  {
    bookingCode: 'FB1006',
    passengerName: 'Felipe Augusto Nunes',
    flight: {
      number: 'G3 1254',
      originCode: 'CGH',
      originCity: 'São Paulo',
      destinationCode: 'FLN',
      destinationCity: 'Florianópolis',
      daysFromToday: 2,
      hour: 18,
      minute: 0,
    },
    seat: null,
    status: 'CANCELLED',
    statusReason:
      'Esta reserva foi cancelada e não está elegível para check-in ou despacho de bagagem. Procure o atendimento da companhia aérea.',
    scenario: 'Reserva cancelada',
  },
  {
    bookingCode: 'FB1007',
    passengerName: 'Gabriela Santana Ribeiro',
    flight: {
      number: 'G3 1402',
      originCode: 'CGH',
      originCity: 'São Paulo',
      destinationCode: 'BSB',
      destinationCity: 'Brasília',
      daysFromToday: 3,
      hour: 13,
      minute: 15,
    },
    seat: null,
    status: 'INELIGIBLE',
    statusReason:
      'Esta reserva está inelegível para autoatendimento. Procure o balcão de atendimento da companhia aérea.',
    scenario: 'Reserva inelegível',
  },
  {
    bookingCode: 'FB1008',
    passengerName: 'Helena Duarte Campos',
    flight: {
      number: 'G3 1446',
      originCode: 'CGH',
      originCity: 'São Paulo',
      destinationCode: 'GIG',
      destinationCity: 'Rio de Janeiro',
      daysFromToday: 4,
      hour: 20,
      minute: 5,
    },
    seat: '27A',
    status: 'CONFIRMED',
    scenario: 'Sem check-in · bagagem pequena paga · despacho no balcão',
    baggage: [
      { category: 'SMALL', contracted: 1, paid: 1, unitPriceCents: 0, available: false },
    ],
  },
];

export const DEMO_RESERVATION_COUNT = DEMO_RESERVATIONS.length;

/**
 * Insere as reservas fictícias (e o log dos check-ins já realizados) apenas
 * se o banco ainda não tiver reservas. Retorna true quando o seed foi aplicado.
 */
export function seedDatabase(db: DatabaseSync, reference: Date = new Date()): boolean {
  const existing = db.prepare('SELECT COUNT(*) AS count FROM Reservations').get() as
    | { count: number }
    | undefined;

  if (Number(existing?.count ?? 0) > 0) {
    return false;
  }

  const insertPassenger = db.prepare('INSERT INTO Passengers (full_name, is_demo) VALUES (?, 1)');
  const insertFlight = db.prepare(
    `INSERT INTO Flights
      (flight_number, origin_code, origin_city, destination_code, destination_city, departure_at, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, 1)`,
  );
  const insertReservation = db.prepare(
    `INSERT INTO Reservations
      (booking_code, passenger_id, flight_id, seat, status, status_reason, demo_scenario, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
  );
  const insertCheckIn = db.prepare(
    'INSERT INTO CheckIns (reservation_id, checked_in_at, is_demo) VALUES (?, ?, 1)',
  );
  const insertBaggageService = db.prepare(
    `INSERT INTO BaggageServices
      (reservation_id, category, quantity_contracted, quantity_paid, is_available, unit_price_cents, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, 1)`,
  );
  const insertOperationLog = db.prepare(
    `INSERT INTO OperationLogs
      (reservation_id, booking_code, event_type, description, metadata_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );

  db.exec('BEGIN');

  try {
    for (const seed of DEMO_RESERVATIONS) {
      const passengerId = Number(insertPassenger.run(seed.passengerName).lastInsertRowid);

      const departureAt = buildDemoDepartureIso(
        seed.flight.daysFromToday,
        seed.flight.hour,
        seed.flight.minute,
        reference,
      );

      const flightId = Number(
        insertFlight.run(
          seed.flight.number,
          seed.flight.originCode,
          seed.flight.originCity,
          seed.flight.destinationCode,
          seed.flight.destinationCity,
          departureAt,
        ).lastInsertRowid,
      );

      const reservationId = Number(
        insertReservation.run(
          seed.bookingCode,
          passengerId,
          flightId,
          seed.seat,
          seed.status,
          seed.statusReason ?? null,
          seed.scenario,
        ).lastInsertRowid,
      );

      if (seed.checkedInMinutesAgo !== undefined) {
        const checkedInAt = new Date(reference.getTime() - seed.checkedInMinutesAgo * 60_000);
        const checkedInIso = checkedInAt.toISOString();
        insertCheckIn.run(reservationId, checkedInIso);
        insertOperationLog.run(
          reservationId,
          seed.bookingCode,
          'CHECK_IN_COMPLETED',
          'Check-in confirmado.',
          JSON.stringify({ checkedInAt: checkedInIso, source: 'seed' }),
          checkedInIso,
        );
        // O cartão de embarque (com QR Code) só existe depois do check-in;
        // no seed, os check-ins já realizados também já tiveram o cartão impresso.
        insertOperationLog.run(
          reservationId,
          seed.bookingCode,
          'BOARDING_PASS_PRINTED',
          'Cartão de embarque enviado para impressão simulada.',
          JSON.stringify({ source: 'seed', provider: 'SIMULATED' }),
          checkedInIso,
        );
      }

      for (const bag of seed.baggage ?? []) {
        insertBaggageService.run(
          reservationId,
          bag.category,
          bag.contracted,
          bag.paid,
          bag.available === false ? 0 : 1,
          bag.unitPriceCents,
        );
      }
    }

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  return true;
}
