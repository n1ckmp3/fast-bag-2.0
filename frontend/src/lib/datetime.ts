const WEEKDAYS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'] as const;
const MONTHS = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'] as const;

/** Fuso usado para exibir voos e horários do protótipo. */
const FLIGHT_TIME_ZONE = 'America/Sao_Paulo';

function pad(value: number): string {
  return value.toString().padStart(2, '0');
}

/** Ex.: "TER, 22 DEZ" */
export function formatKioskDate(date: Date): string {
  return `${WEEKDAYS[date.getDay()]}, ${pad(date.getDate())} ${MONTHS[date.getMonth()]}`;
}

/** Ex.: "14:05" */
export function formatKioskTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getZonedParts(iso: string, options: Intl.DateTimeFormatOptions): Record<string, string> {
  const parts = new Intl.DateTimeFormat('pt-BR', {
    timeZone: FLIGHT_TIME_ZONE,
    ...options,
  }).formatToParts(new Date(iso));

  const result: Record<string, string> = {};

  for (const part of parts) {
    if (part.type !== 'literal') {
      result[part.type] = part.value;
    }
  }

  return result;
}

function cleanLabel(value: string | undefined): string {
  return (value ?? '').replace(/\./g, '').trim().toUpperCase();
}

/** Ex.: "QUA, 23 DEZ" no horário de São Paulo. */
export function formatFlightDate(iso: string): string {
  const parts = getZonedParts(iso, { weekday: 'short', day: '2-digit', month: 'short' });
  return `${cleanLabel(parts.weekday)}, ${parts.day ?? ''} ${cleanLabel(parts.month)}`.trim();
}

/** Ex.: "23 DEZ" no horário de São Paulo. */
export function formatFlightDayMonth(iso: string): string {
  const parts = getZonedParts(iso, { day: '2-digit', month: 'short' });
  return `${parts.day ?? ''} ${cleanLabel(parts.month)}`.trim();
}

/** Ex.: "14:35" no horário de São Paulo. */
export function formatFlightTime(iso: string): string {
  const parts = getZonedParts(iso, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  return `${parts.hour ?? '00'}:${parts.minute ?? '00'}`;
}

/** Ex.: "22 DEZ, 03:05" no horário de São Paulo. */
export function formatShortDateTime(iso: string): string {
  const parts = getZonedParts(iso, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  return `${parts.day ?? ''} ${cleanLabel(parts.month)}, ${parts.hour ?? '00'}:${parts.minute ?? '00'}`.trim();
}
