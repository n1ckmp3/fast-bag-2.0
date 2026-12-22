import type { IdentifiedReservation } from '../../domain/types.js';

/**
 * Contrato de integração com a fonte de reservas.
 *
 * A única implementação é `SimulatedSabreIntegration`, que lê as reservas
 * fictícias do SQLite. Uma futura integração real (API oficial autorizada)
 * deverá implementar esta mesma interface, sem alterar as rotas.
 *
 * O contrato intencionalmente não possui listagem de reservas: por
 * confidencialidade, o totem só conhece a reserva que o passageiro identifica.
 */
export interface SabreIntegration {
  readonly provider: 'SIMULATED' | 'OFFICIAL_API';
  /** Identifica a reserva a partir do conteúdo lido de um QR Code demonstrativo. */
  identifyByQrPayload(payload: string): Promise<IdentifiedReservation | null>;
  /** Identifica a reserva pelo código de reserva digitado manualmente. */
  identifyByBookingCode(bookingCode: string): Promise<IdentifiedReservation | null>;
}
