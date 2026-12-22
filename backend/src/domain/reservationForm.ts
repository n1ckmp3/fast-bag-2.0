import { randomInt } from 'node:crypto';

/**
 * Catálogo FICTÍCIO do formulário público de reserva ("compra simulada").
 *
 * Destinos, voos e horários são inventados. Os VALORES e REGRAS de bagagem
 * usam como referência as regras oficiais da GOL para voos nacionais
 * (tabela pública da companhia): a mala pequena de bordo (até 12 kg) é
 * inclusa nas tarifas domésticas; a 1ª bagagem despachada (até 23 kg) custa
 * a partir de R$ 175,00 comprada com mais de 48h de antecedência; a bagagem
 * diferenciada custa R$ 195,00; o excesso de 23 a 32 kg custa R$ 275,00.
 * A compra aqui é apenas uma simulação — nada é cobrado.
 */
export interface ReservationFormDestination {
  code: string;
  city: string;
  fareCents: number;
  daysFromToday: number;
  hour: number;
  minute: number;
}

export type FormBaggageChoice = 'NONE' | 'SMALL' | 'LARGE' | 'SPECIAL';

export interface FormBaggageOption {
  category: 'SMALL' | 'LARGE' | 'SPECIAL';
  label: string;
  description: string;
  rules: string;
  priceCents: number;
  quantity: number;
  /** Quantidade máxima por reserva no formulário (e no totem). */
  maxQuantity: number;
}

export const FORM_ORIGIN = { code: 'CGH', city: 'São Paulo' } as const;

export const RESERVATION_FORM_DESTINATIONS: readonly ReservationFormDestination[] = [
  { code: 'SDU', city: 'Rio de Janeiro', fareCents: 28900, daysFromToday: 1, hour: 14, minute: 35 },
  { code: 'SSA', city: 'Salvador', fareCents: 64900, daysFromToday: 2, hour: 9, minute: 20 },
  { code: 'CNF', city: 'Belo Horizonte', fareCents: 34900, daysFromToday: 3, hour: 16, minute: 10 },
  { code: 'POA', city: 'Porto Alegre', fareCents: 42900, daysFromToday: 4, hour: 11, minute: 45 },
  { code: 'REC', city: 'Recife', fareCents: 79900, daysFromToday: 5, hour: 7, minute: 30 },
  { code: 'FLN', city: 'Florianópolis', fareCents: 39900, daysFromToday: 2, hour: 18, minute: 0 },
  { code: 'BSB', city: 'Brasília', fareCents: 45900, daysFromToday: 3, hour: 13, minute: 15 },
  { code: 'GIG', city: 'Rio de Janeiro', fareCents: 29900, daysFromToday: 4, hour: 20, minute: 5 },
];

export const RESERVATION_FORM_BAGGAGE_OPTIONS: Record<
  'SMALL' | 'LARGE' | 'SPECIAL',
  FormBaggageOption
> = {
  SMALL: {
    category: 'SMALL',
    label: 'Bagagem pequena',
    description: 'Mala pequena de bordo · até 12 kg · 35 × 55 × 25 cm',
    rules:
      'Mala pequena (de cabine) de até 12 kg e 35 × 55 × 25 cm, incluindo rodas, bolsos e alças. Vai no compartimento superior e pode precisar ser despachada no portão. Nas tarifas domésticas da GOL (Light, Classic e Flex) está incluída — sem cobrança avulsa em voos nacionais.',
    priceCents: 0,
    quantity: 1,
    maxQuantity: 2,
  },
  LARGE: {
    category: 'LARGE',
    label: 'Bagagem grande',
    description: 'Mala despachada · até 23 kg · 80 × 50 × 28 cm',
    rules:
      'Mala despachada de até 23 kg e 80 × 50 × 28 cm (com bolsos, rodas e alças). Valor oficial de referência da GOL para a 1ª bagagem despachada em voo nacional, comprada com mais de 48h de antecedência: R$ 175,00 (pode variar até R$ 300,00 conforme antecedência e canal). Acima de 23 kg, é cobrado excesso de peso.',
    priceCents: 17500,
    quantity: 1,
    maxQuantity: 2,
  },
  SPECIAL: {
    category: 'SPECIAL',
    label: 'Bagagem diferenciada',
    description:
      'Pranchas, equipamentos esportivos, instrumentos e itens fora do padrão · até 23 kg · até 292 cm (A+B+C)',
    rules:
      'Para itens fora do padrão de uma mala de viagem: pranchas de surf, stand-up paddle, wakeboard ou bodyboard (até 3 pranchas por case), esquis, snowboard, bicicleta em caixa rígida (sem motor, pneus murchos), equipamento de mergulho, golfe, hóquei e instrumentos musicais grandes (violoncelo, tuba, contrabaixo, bumbo) em estojo rígido. Limites: até 23 kg e 292 cm na soma A+B+C; acima disso, excesso. Valor oficial GOL: R$ 195,00 por volume em voos nacionais.',
    priceCents: 19500,
    quantity: 1,
    maxQuantity: 2,
  },
};

export interface ValidatedFormBaggageItem {
  category: 'SMALL' | 'LARGE' | 'SPECIAL';
  quantity: number;
}

export const RESERVATION_FORM_EXCESS_BAGGAGE = {
  category: 'EXCESS' as const,
  label: 'Excesso de bagagem (23 a 32 kg)',
  description: 'Para bagagem grande ou bagagem diferenciada acima de 23 kg',
  rules:
    'Cobrança de excesso de peso da GOL em voos nacionais: R$ 275,00 para peças de 23 a 32 kg (e R$ 350,00 para 33 a 45 kg, limite máximo por peça). Só se aplica a bagagem grande ou bagagem diferenciada — não vale para a mala pequena de bordo.',
  priceCents: 27500,
};

export interface ValidatedReservationForm {
  passengerName: string;
  destination: ReservationFormDestination;
  baggageItems: ValidatedFormBaggageItem[];
  excessBaggage: boolean;
}

export type ReservationFormValidation =
  | { ok: true; value: ValidatedReservationForm }
  | { ok: false; message: string };

const FORM_BAGGAGE_CATEGORIES: readonly ('SMALL' | 'LARGE' | 'SPECIAL')[] = ['SMALL', 'LARGE', 'SPECIAL'];

export function validateReservationFormInput(input: unknown): ReservationFormValidation {
  if (!input || typeof input !== 'object') {
    return { ok: false, message: 'Informe os dados da reserva.' };
  }

  const data = input as {
    passengerName?: unknown;
    destinationCode?: unknown;
    baggageItems?: unknown;
    excessBaggage?: unknown;
  };

  if (typeof data.passengerName !== 'string' || data.passengerName.trim().length === 0) {
    return { ok: false, message: 'Informe o nome do passageiro.' };
  }

  const passengerName = data.passengerName.trim().replace(/\s+/g, ' ');
  const namePattern = /^[\p{L}\p{M}][\p{L}\p{M}' .-]*$/u;

  if (passengerName.length < 2 || passengerName.length > 80 || !namePattern.test(passengerName)) {
    return {
      ok: false,
      message:
        'Informe um nome válido (de 2 a 80 caracteres, usando apenas letras, espaços, hífen ou apóstrofo).',
    };
  }

  const destinationCode =
    typeof data.destinationCode === 'string' ? data.destinationCode.trim().toUpperCase() : '';
  const destination = RESERVATION_FORM_DESTINATIONS.find(
    (candidate) => candidate.code === destinationCode,
  );

  if (!destination) {
    return { ok: false, message: 'Escolha um destino válido da lista.' };
  }

  if (!Array.isArray(data.baggageItems)) {
    return { ok: false, message: 'Informe a lista de bagagens selecionadas (baggageItems).' };
  }

  if (data.baggageItems.length > FORM_BAGGAGE_CATEGORIES.length) {
    return { ok: false, message: 'Informe no máximo uma entrada por categoria de bagagem.' };
  }

  const seen = new Set<string>();
  const baggageItems: ValidatedFormBaggageItem[] = [];

  for (const rawItem of data.baggageItems) {
    if (!rawItem || typeof rawItem !== 'object') {
      return { ok: false, message: 'Item de bagagem inválido.' };
    }

    const item = rawItem as { category?: unknown; quantity?: unknown };
    const category = typeof item.category === 'string' ? item.category.trim().toUpperCase() : '';

    if (!FORM_BAGGAGE_CATEGORIES.includes(category as 'SMALL' | 'LARGE' | 'SPECIAL')) {
      return { ok: false, message: 'Escolha opções de bagagem válidas (SMALL, LARGE ou SPECIAL).' };
    }

    if (seen.has(category)) {
      return { ok: false, message: 'Cada categoria de bagagem pode aparecer apenas uma vez.' };
    }

    const option = RESERVATION_FORM_BAGGAGE_OPTIONS[category as 'SMALL' | 'LARGE' | 'SPECIAL'];
    const quantity = item.quantity;

    if (
      typeof quantity !== 'number' ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > option.maxQuantity
    ) {
      return {
        ok: false,
        message: `A quantidade de ${option.label.toLowerCase()} deve ser um número inteiro entre 1 e ${option.maxQuantity}.`,
      };
    }

    seen.add(category);
    baggageItems.push({ category: option.category, quantity });
  }

  if (typeof data.excessBaggage !== 'boolean') {
    return { ok: false, message: 'Informe se deseja adicionar excesso de bagagem (sim ou não).' };
  }

  const excessEligible = baggageItems.some(
    (item) => item.category === 'LARGE' || item.category === 'SPECIAL',
  );

  if (data.excessBaggage && !excessEligible) {
    return {
      ok: false,
      message: 'O excesso de bagagem só pode ser adicionado com bagagem grande ou bagagem diferenciada.',
    };
  }

  return {
    ok: true,
    value: {
      passengerName,
      destination,
      baggageItems,
      excessBaggage: data.excessBaggage,
    },
  };
}

const BOOKING_CODE_CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Código de reserva de 6 caracteres (FB + 4), sem letras/números ambíguos. */
export function generateDemoBookingCode(): string {
  let suffix = '';

  for (let index = 0; index < 4; index += 1) {
    suffix += BOOKING_CODE_CHARSET[randomInt(0, BOOKING_CODE_CHARSET.length)] ?? 'X';
  }

  return `FB${suffix}`;
}

/** Número de voo fictício único no formato G3 NNNN. */
export function generateDemoFlightNumber(): string {
  return `G3 ${randomInt(2000, 9900)}`;
}

/** Poltrona fictícia no formato linha + letra (ex.: 14C). */
export function generateDemoSeat(): string {
  const letter = 'ABCDEF'[randomInt(0, 6)] ?? 'A';
  return `${randomInt(10, 30)}${letter}`;
}

/** Dados públicos para renderizar o formulário (sem dados internos). */
export function getPublicReservationFormOptions() {
  return {
    origin: FORM_ORIGIN,
    destinations: RESERVATION_FORM_DESTINATIONS.map(({ code, city, fareCents }) => ({
      code,
      city,
      fareCents,
    })),
    baggageOptions: [
      RESERVATION_FORM_BAGGAGE_OPTIONS.SMALL,
      RESERVATION_FORM_BAGGAGE_OPTIONS.LARGE,
      RESERVATION_FORM_BAGGAGE_OPTIONS.SPECIAL,
    ],
    excessBaggage: RESERVATION_FORM_EXCESS_BAGGAGE,
    disclaimer:
      'Compra simulada para demonstração: nenhuma cobrança é feita, nenhuma passagem real é emitida e todos os dados são fictícios. Valores e regras de bagagem usam como referência as regras oficiais da GOL para voos nacionais.',
  };
}
