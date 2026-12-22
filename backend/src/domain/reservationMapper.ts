import { BAGGAGE_CATEGORY_RULES, buildBaggageSummary } from './baggageRules.js';
import { evaluateReservationEligibility } from './reservationEligibility.js';
import type {
  BaggageServiceRecord,
  BaggageTagRecord,
  BaggageTagSummary,
  IdentifiedReservation,
  ReservationSummary,
  StoredReservationRecord,
} from './types.js';

/** Dados públicos da reserva, sem identificadores internos do banco. */
function toReservationSummary(record: StoredReservationRecord): ReservationSummary {
  return {
    bookingCode: record.bookingCode,
    passengerName: record.passengerName,
    flightNumber: record.flightNumber,
    origin: record.origin,
    destination: record.destination,
    departureAt: record.departureAt,
    reservationStatus: record.reservationStatus,
    checkInStatus: record.checkedInAt ? 'CHECKED_IN' : 'NOT_CHECKED_IN',
    demoScenario: record.demoScenario,
    isDemo: true,
  };
}

/** Converte o registro no contrato público do totem (reserva identificada). */
export function toIdentifiedReservation(
  record: StoredReservationRecord,
  baggageServices: BaggageServiceRecord[] = [],
  tags: BaggageTagRecord[] = [],
  attendanceCompletedAt: string | null = null,
): IdentifiedReservation {
  return {
    ...toReservationSummary(record),
    seat: record.seat,
    eligibility: evaluateReservationEligibility(record.reservationStatus, record.statusReason),
    checkIn: {
      status: record.checkedInAt ? 'CHECKED_IN' : 'NOT_CHECKED_IN',
      checkedInAt: record.checkedInAt,
    },
    attendance: {
      status: attendanceCompletedAt ? 'COMPLETED' : 'NOT_COMPLETED',
      completedAt: attendanceCompletedAt,
    },
    baggage: buildBaggageSummary(baggageServices, tags),
  };
}

/** Etiquetas emitidas no formato público, numeradas na ordem de emissão. */
export function toBaggageTagSummaries(tags: BaggageTagRecord[]): BaggageTagSummary[] {
  return [...tags]
    .sort((a, b) => a.issuedAt.localeCompare(b.issuedAt) || a.id - b.id)
    .map((tag, index) => ({
      tagCode: tag.tagCode,
      category: tag.category,
      categoryLabel: BAGGAGE_CATEGORY_RULES[tag.category].label,
      sequence: index + 1,
      status: tag.status,
      issuedAt: tag.issuedAt,
    }));
}
