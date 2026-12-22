const SAO_PAULO_TIME_ZONE = 'America/Sao_Paulo';

function pad(value: number): string {
  return value.toString().padStart(2, '0');
}

function formatDateInSaoPaulo(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SAO_PAULO_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';

  return `${get('year')}-${get('month')}-${get('day')}`;
}

/**
 * Gera a partida de um voo fictício em horário de São Paulo (-03:00) relativa
 * à data de referência, sempre para os próximos dias (voos futuros).
 */
export function buildDemoDepartureIso(
  daysFromToday: number,
  hour: number,
  minute: number,
  reference: Date = new Date(),
): string {
  const today = formatDateInSaoPaulo(reference);
  const anchor = new Date(`${today}T12:00:00-03:00`);
  anchor.setUTCDate(anchor.getUTCDate() + daysFromToday);
  const flightDate = formatDateInSaoPaulo(anchor);

  return new Date(`${flightDate}T${pad(hour)}:${pad(minute)}:00-03:00`).toISOString();
}
