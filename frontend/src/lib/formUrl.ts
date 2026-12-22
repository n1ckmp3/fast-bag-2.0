export const RESERVATION_FORM_PATH = '/reservar';

/**
 * URL pública do formulário de reserva exibida no QR Code da tela de
 * identificação. Em produção usa o próprio domínio do site; pode ser
 * sobrescrita por `VITE_FORM_URL` quando necessário.
 */
export function getReservationFormUrl(): string {
  const configured = import.meta.env.VITE_FORM_URL;

  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim();
  }

  return `${window.location.origin}${RESERVATION_FORM_PATH}`;
}

/** Verifica se o caminho atual é o do formulário público (fora do totem). */
export function isReservationFormPath(): boolean {
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  return path === RESERVATION_FORM_PATH;
}
