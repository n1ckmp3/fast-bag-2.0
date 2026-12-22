/**
 * Formato do QR Code demonstrativo do FAST BAG 2.0.
 *
 * O conteúdo é texto simples: `FASTBAG2:DEMO:FB1001`. Não há assinatura
 * criptográfica nem dados reais de passageiro — o QR apenas aponta para uma
 * reserva fictícia do banco de demonstração.
 */
export const DEMO_QR_PREFIX = 'FASTBAG2:DEMO:';

const BOOKING_CODE_PATTERN = /^[A-Z0-9]{6}$/;
const MAX_PAYLOAD_LENGTH = 512;

/** Normaliza o código de reserva digitado (maiúsculas, sem espaços ou hífens). */
export function normalizeBookingCode(value: string): string {
  return value.replace(/[\s-]/g, '').toUpperCase();
}

export function isValidBookingCode(value: string): boolean {
  return BOOKING_CODE_PATTERN.test(value);
}

/** Monta o conteúdo de QR Code demonstrativo para uma reserva fictícia. */
export function buildDemoQrPayload(bookingCode: string): string {
  return `${DEMO_QR_PREFIX}${normalizeBookingCode(bookingCode)}`;
}

/**
 * Extrai o código de reserva de um QR Code demonstrativo. Aceita:
 * - `FASTBAG2:DEMO:FB1001`
 * - `fastbag2://demo/FB1001`
 * - `{"type":"FASTBAG2_DEMO","bookingCode":"FB1001"}`
 *
 * Retorna null quando o conteúdo não é um QR demonstrativo válido.
 */
export function parseDemoQrPayload(rawPayload: string): string | null {
  const payload = rawPayload.trim();
  if (!payload || payload.length > MAX_PAYLOAD_LENGTH) {
    return null;
  }

  if (payload.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (
        parsed &&
        typeof parsed === 'object' &&
        (parsed as { type?: unknown }).type === 'FASTBAG2_DEMO' &&
        typeof (parsed as { bookingCode?: unknown }).bookingCode === 'string'
      ) {
        const code = normalizeBookingCode((parsed as { bookingCode: string }).bookingCode);
        return isValidBookingCode(code) ? code : null;
      }
    } catch {
      return null;
    }
    return null;
  }

  const prefix = DEMO_QR_PREFIX;
  const uriPrefix = 'FASTBAG2://DEMO/';

  let code: string | null = null;

  if (payload.toUpperCase().startsWith(prefix)) {
    code = normalizeBookingCode(payload.slice(prefix.length));
  } else if (payload.toUpperCase().startsWith(uriPrefix)) {
    code = normalizeBookingCode(payload.slice(uriPrefix.length));
  }

  return code && isValidBookingCode(code) ? code : null;
}
