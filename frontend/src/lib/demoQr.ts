/** Formato do QR Code demonstrativo — o mesmo aceito pela API. */
export const DEMO_QR_PREFIX = 'FASTBAG2:DEMO:';

/** Reserva fictícia usada pelo botão de leitura simulada do QR Code. */
export const DEFAULT_DEMO_BOOKING_CODE = 'FB1001';
export const DEFAULT_DEMO_QR_PAYLOAD = `${DEMO_QR_PREFIX}${DEFAULT_DEMO_BOOKING_CODE}`;

const BOOKING_CODE_PATTERN = /^[A-Z0-9]{6}$/;

/** Remove espaços/hífens e converte para maiúsculas. */
export function normalizeBookingCodeInput(value: string): string {
  return value.replace(/[\s-]/g, '').toUpperCase();
}

export function isValidBookingCodeInput(value: string): boolean {
  return BOOKING_CODE_PATTERN.test(value);
}
