import type { ReservationEligibility, ReservationStatus } from './types.js';

const DEFAULT_REASONS: Record<Exclude<ReservationStatus, 'CONFIRMED'>, string> = {
  CANCELLED:
    'Esta reserva foi cancelada e não está elegível para check-in ou despacho de bagagem. Procure o atendimento da companhia aérea.',
  INELIGIBLE:
    'Esta reserva está inelegível para autoatendimento. Procure o balcão de atendimento da companhia aérea.',
};

/**
 * Elegibilidade operacional da reserva: apenas reservas CONFIRMED podem
 * seguir no autoatendimento (check-in, bagagens e etiquetas). As regras de
 * bagagem ficam em `baggageRules.ts`.
 */
export function evaluateReservationEligibility(
  status: ReservationStatus,
  statusReason: string | null,
): ReservationEligibility {
  if (status === 'CONFIRMED') {
    return { allowed: true, reason: null };
  }

  return {
    allowed: false,
    reason: statusReason?.trim() || DEFAULT_REASONS[status],
  };
}
