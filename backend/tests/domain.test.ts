import { describe, expect, it } from 'vitest';
import {
  BAGGAGE_CATEGORY_RULES,
  COUNTER_ONLY_NOTE,
  buildBaggageSummary,
  describeBaggageQuantities,
  normalizeBaggageSelection,
  validateBaggageSelection,
} from '../src/domain/baggageRules.js';
import {
  buildDemoQrPayload,
  isValidBookingCode,
  normalizeBookingCode,
  parseDemoQrPayload,
} from '../src/domain/qr.js';
import { evaluateReservationEligibility } from '../src/domain/reservationEligibility.js';
import {
  RESERVATION_FORM_DESTINATIONS,
  generateDemoBookingCode,
  generateDemoFlightNumber,
  generateDemoSeat,
  getPublicReservationFormOptions,
  validateReservationFormInput,
} from '../src/domain/reservationForm.js';
import { generateDemoTagCode, isValidDemoTagCode } from '../src/domain/tagCode.js';
import type { BaggageServiceRecord, BaggageTagRecord } from '../src/domain/types.js';

function service(
  overrides: Partial<BaggageServiceRecord> & Pick<BaggageServiceRecord, 'category'>,
): BaggageServiceRecord {
  return {
    id: 1,
    reservationId: 1,
    quantityContracted: 1,
    quantityPaid: 1,
    isAvailable: true,
    unitPriceCents: 9500,
    ...overrides,
  };
}

function tag(
  overrides: Partial<BaggageTagRecord> & Pick<BaggageTagRecord, 'category'>,
): BaggageTagRecord {
  return {
    id: 1,
    reservationId: 1,
    baggageServiceId: 1,
    tagCode: 'FB20000001',
    status: 'ISSUED',
    issuedAt: '2026-01-01T12:00:00.000Z',
    ...overrides,
  };
}

describe('domínio — QR demonstrativo', () => {
  it('normaliza e valida códigos de reserva', () => {
    expect(normalizeBookingCode(' fb-10 01 ')).toBe('FB1001');
    expect(isValidBookingCode('FB1001')).toBe(true);
    expect(isValidBookingCode('FB100')).toBe(false);
    expect(isValidBookingCode('FB1001!')).toBe(false);
  });

  it('monta o payload padrão do QR', () => {
    expect(buildDemoQrPayload('fb1004')).toBe('FASTBAG2:DEMO:FB1004');
  });

  it('extrai o código dos formatos aceitos', () => {
    expect(parseDemoQrPayload('FASTBAG2:DEMO:FB1001')).toBe('FB1001');
    expect(parseDemoQrPayload('  fastbag2:demo:fb1002 ')).toBe('FB1002');
    expect(parseDemoQrPayload('fastbag2://demo/FB1003')).toBe('FB1003');
    expect(
      parseDemoQrPayload(JSON.stringify({ type: 'FASTBAG2_DEMO', bookingCode: 'fb1004' })),
    ).toBe('FB1004');
  });

  it('recusa conteúdos que não são QR demonstrativos', () => {
    const invalidPayloads = [
      '',
      '   ',
      'FB1001',
      'FASTBAG2:DEMO:',
      'FASTBAG2:DEMO:FB10',
      'FASTBAG2:DEMO:FB1001!',
      'OUTRO:DEMO:FB1001',
      '{"type":"OUTRO","bookingCode":"FB1001"}',
      '{"type":"FASTBAG2_DEMO","bookingCode":"x"}',
      '{json inválido',
      'x'.repeat(600),
    ];

    for (const payload of invalidPayloads) {
      expect(parseDemoQrPayload(payload), payload).toBeNull();
    }
  });
});

describe('domínio — elegibilidade da reserva', () => {
  it('permite reservas confirmadas', () => {
    expect(evaluateReservationEligibility('CONFIRMED', null)).toEqual({
      allowed: true,
      reason: null,
    });
  });

  it('usa o motivo personalizado quando informado', () => {
    expect(evaluateReservationEligibility('CANCELLED', 'Cancelada a pedido do passageiro.')).toEqual(
      {
        allowed: false,
        reason: 'Cancelada a pedido do passageiro.',
      },
    );
  });

  it('fornece motivo padrão quando o banco não informa um', () => {
    const cancelled = evaluateReservationEligibility('CANCELLED', null);
    expect(cancelled.allowed).toBe(false);
    expect(cancelled.reason).toMatch(/cancelada/i);

    const ineligible = evaluateReservationEligibility('INELIGIBLE', '   ');
    expect(ineligible.allowed).toBe(false);
    expect(ineligible.reason).toMatch(/inelegível/i);
  });
});

describe('domínio — regras de bagagem (fictícias)', () => {
  it('monta o resumo com quantidades, teto por categoria, etiquetas emitidas e aviso de balcão', () => {
    const summary = buildBaggageSummary(
      [
        service({ id: 1, category: 'SMALL', unitPriceCents: 4500, isAvailable: false }),
        service({ id: 2, category: 'LARGE', quantityContracted: 2, quantityPaid: 2 }),
      ],
      [tag({ id: 1, category: 'LARGE', baggageServiceId: 2 })],
    );

    expect(summary.items.map((item) => item.category)).toEqual(['SMALL', 'LARGE']);
    expect(summary.items[0]).toMatchObject({
      label: 'Bagagem pequena',
      quantityContracted: 1,
      quantityDispatched: 0,
      quantityRemaining: 0,
      isAvailable: false,
      maxPerReservation: BAGGAGE_CATEGORY_RULES.SMALL.maxPerReservation,
      note: COUNTER_ONLY_NOTE,
    });
    expect(summary.items[1]).toMatchObject({
      label: 'Bagagem grande',
      quantityContracted: 2,
      quantityPaid: 2,
      quantityDispatched: 1,
      quantityRemaining: 1,
      unitPriceCents: 9500,
      isAvailable: true,
      note: null,
    });
    expect(summary.totalContracted).toBe(3);
    expect(summary.totalDispatched).toBe(1);
    expect(summary.canDispatchMore).toBe(true);
    expect(summary.hasIssuedTags).toBe(true);
    expect(summary.requiresCounter).toBe(true);
  });

  it('respeita o teto por reserva mesmo quando o banco traz quantidade maior', () => {
    const summary = buildBaggageSummary(
      [service({ category: 'LARGE', quantityContracted: 5, quantityPaid: 5 })],
      [],
    );
    const large = summary.items[0];

    expect(large.maxPerReservation).toBe(2);
    expect(large.quantityContracted).toBe(5);
    expect(large.quantityRemaining).toBe(2);
  });

  it('retorna resumo vazio quando não há bagagens contratadas', () => {
    expect(buildBaggageSummary([], [])).toEqual({
      items: [],
      totalContracted: 0,
      totalDispatched: 0,
      canDispatchMore: false,
      hasIssuedTags: false,
      requiresCounter: false,
    });
  });

  it('valida seleção: aceita dentro do limite e recusa categoria não contratada', () => {
    const services = [service({ category: 'LARGE', quantityContracted: 2, quantityPaid: 2 })];

    expect(validateBaggageSelection(services, [], [{ category: 'LARGE', quantity: 2 }])).toEqual({
      ok: true,
    });

    const notContracted = validateBaggageSelection(services, [], [{ category: 'SMALL', quantity: 1 }]);
    expect(notContracted).toMatchObject({ ok: false, code: 'BAGGAGE_NOT_CONTRACTED' });
    if (!notContracted.ok) {
      expect(notContracted.message).toMatch(/não está incluída nesta reserva/i);
    }
  });

  it('recusa categoria indisponível no totem', () => {
    const services = [service({ category: 'SMALL', isAvailable: false })];
    const result = validateBaggageSelection(services, [], [{ category: 'SMALL', quantity: 1 }]);

    expect(result).toMatchObject({ ok: false, code: 'BAGGAGE_UNAVAILABLE' });
    if (!result.ok) {
      expect(result.message).toMatch(/balcão de atendimento/i);
    }
  });

  it('recusa quantidade acima do limite restante e quando tudo já foi despachado', () => {
    const services = [service({ category: 'LARGE', quantityContracted: 2, quantityPaid: 2 })];

    const exceeded = validateBaggageSelection(services, [], [{ category: 'LARGE', quantity: 3 }]);
    expect(exceeded).toMatchObject({ ok: false, code: 'BAGGAGE_LIMIT_EXCEEDED' });
    if (!exceeded.ok) {
      expect(exceeded.message).toMatch(/excede o limite disponível.*\(2\)/);
    }

    const issued = [
      tag({ id: 1, category: 'LARGE', tagCode: 'FB20000001' }),
      tag({ id: 2, category: 'LARGE', tagCode: 'FB20000002' }),
    ];
    const exhausted = validateBaggageSelection(services, issued, [
      { category: 'LARGE', quantity: 1 },
    ]);
    expect(exhausted).toMatchObject({ ok: false, code: 'BAGGAGE_LIMIT_EXCEEDED' });
    if (!exhausted.ok) {
      expect(exhausted.message).toMatch(/já foram despachadas/i);
    }
  });

  it('normaliza a seleção de bagagens e rejeita formatos inválidos', () => {
    expect(
      normalizeBaggageSelection({
        items: [
          { category: 'SMALL', quantity: 1 },
          { category: 'LARGE', quantity: 2 },
        ],
      }),
    ).toEqual({
      ok: true,
      items: [
        { category: 'SMALL', quantity: 1 },
        { category: 'LARGE', quantity: 2 },
      ],
    });

    const invalidInputs: unknown[] = [
      null,
      undefined,
      'LARGE',
      {},
      { items: 'LARGE' },
      { items: [] },
      { items: [null] },
      { items: [{ category: 'XL', quantity: 1 }] },
      { items: [{ category: 'large', quantity: 1 }] },
      { items: [{ category: 'LARGE', quantity: 0 }] },
      { items: [{ category: 'LARGE', quantity: -1 }] },
      { items: [{ category: 'LARGE', quantity: 1.5 }] },
      { items: [{ category: 'LARGE', quantity: '1' }] },
      { items: [{ category: 'LARGE', quantity: 11 }] },
      {
        items: [
          { category: 'LARGE', quantity: 1 },
          { category: 'LARGE', quantity: 1 },
        ],
      },
      {
        items: [
          { category: 'SMALL', quantity: 1 },
          { category: 'LARGE', quantity: 1 },
          { category: 'SPECIAL', quantity: 1 },
          { category: 'LARGE', quantity: 1 },
        ],
      },
    ];

    for (const input of invalidInputs) {
      const result = normalizeBaggageSelection(input);
      expect(result.ok, JSON.stringify(input)).toBe(false);
      if (!result.ok) {
        expect(result.message.length).toBeGreaterThan(0);
      }
    }
  });

  it('descreve quantidades no singular e no plural para o histórico', () => {
    expect(
      describeBaggageQuantities([
        { category: 'LARGE', quantity: 1 },
        { category: 'SMALL', quantity: 2 },
        { category: 'SPECIAL', quantity: 1 },
      ]),
    ).toBe('1 bagagem grande, 2 bagagens pequenas, 1 bagagem diferenciada');
  });
});

describe('domínio — formulário público de reserva (compra simulada)', () => {
  it('valida nome, destino pré-selecionado e opção de bagagem', () => {
    const valid = validateReservationFormInput({
      passengerName: '  Ana   Maria  ',
      destinationCode: 'sdu',
      baggageItems: [
        { category: 'large', quantity: 2 },
        { category: 'SMALL', quantity: 1 },
      ],
      excessBaggage: true,
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.value.passengerName).toBe('Ana Maria');
      expect(valid.value.destination.code).toBe('SDU');
      expect(valid.value.baggageItems).toEqual([
        { category: 'LARGE', quantity: 2 },
        { category: 'SMALL', quantity: 1 },
      ]);
      expect(valid.value.excessBaggage).toBe(true);
    }

    const withoutBaggage = validateReservationFormInput({
      passengerName: "D'Ávila Conceição",
      destinationCode: 'GIG',
      baggageItems: [],
      excessBaggage: false,
    });
    expect(withoutBaggage.ok).toBe(true);

    const specialWithExcess = validateReservationFormInput({
      passengerName: 'Pedro Álvares',
      destinationCode: 'SSA',
      baggageItems: [{ category: 'SPECIAL', quantity: 1 }],
      excessBaggage: true,
    });
    expect(specialWithExcess.ok).toBe(true);

    const base = { passengerName: 'Maria Silva', destinationCode: 'SDU', baggageItems: [], excessBaggage: false };
    const invalidInputs: unknown[] = [
      undefined,
      null,
      'Maria',
      {},
      { ...base, passengerName: '' },
      { ...base, passengerName: 'A' },
      { ...base, passengerName: 'Maria 123' },
      { ...base, destinationCode: 'XXX' },
      { ...base, destinationCode: 'GRU' },
      { passengerName: 'Maria Silva', destinationCode: 'SDU' },
      { ...base, baggageItems: 'LARGE' },
      { ...base, excessBaggage: 'sim' },
      { ...base, baggageItems: [{ category: 'XL', quantity: 1 }] },
      { ...base, baggageItems: [{ category: 'LARGE', quantity: 0 }] },
      { ...base, baggageItems: [{ category: 'LARGE', quantity: 3 }] },
      { ...base, baggageItems: [{ category: 'SPECIAL', quantity: 3 }] },
      { ...base, baggageItems: [{ category: 'LARGE', quantity: 1.5 }] },
      { ...base, baggageItems: [{ category: 'LARGE', quantity: 1 }, { category: 'LARGE', quantity: 1 }] },
      { ...base, baggageItems: [{ category: 'SMALL', quantity: 1 }], excessBaggage: true },
      { ...base, excessBaggage: true },
      { ...base, passengerName: 'M'.repeat(81) },
    ];

    for (const input of invalidInputs) {
      const result = validateReservationFormInput(input);
      expect(result.ok, JSON.stringify(input)).toBe(false);
      if (!result.ok) {
        expect(result.message.length).toBeGreaterThan(0);
      }
    }
  });

  it('gera códigos, voos e poltronas fictícios dentro dos padrões', () => {
    const codes = new Set(Array.from({ length: 40 }, () => generateDemoBookingCode()));
    for (const code of codes) {
      expect(code).toMatch(/^FB[A-HJ-NP-Z2-9]{4}$/);
      expect(isValidBookingCode(code)).toBe(true);
      expect(code).not.toMatch(/[IO01]/);
    }
    expect(codes.size).toBeGreaterThan(35);

    for (let index = 0; index < 30; index += 1) {
      expect(generateDemoFlightNumber()).toMatch(/^G3 \d{4}$/);
      expect(generateDemoSeat()).toMatch(/^\d{2}[A-F]$/);
    }
  });

  it('expõe somente os campos públicos das opções do formulário', () => {
    const options = getPublicReservationFormOptions();
    expect(options.origin).toEqual({ code: 'CGH', city: 'São Paulo' });
    expect(options.destinations).toHaveLength(RESERVATION_FORM_DESTINATIONS.length);
    expect(new Set(options.destinations.map((item) => item.code)).size).toBe(
      RESERVATION_FORM_DESTINATIONS.length,
    );
    for (const destination of options.destinations) {
      expect(Object.keys(destination).sort()).toEqual(['city', 'code', 'fareCents']);
      expect(destination.fareCents).toBeGreaterThan(0);
    }
    expect(options.baggageOptions).toHaveLength(3);
    expect(options.baggageOptions.map((item) => item.category)).toEqual(['SMALL', 'LARGE', 'SPECIAL']);
    const [small, large, special] = options.baggageOptions;
    expect(small).toMatchObject({ label: 'Bagagem pequena', priceCents: 0, quantity: 1, maxQuantity: 2 });
    expect(large).toMatchObject({ label: 'Bagagem grande', priceCents: 17500, quantity: 1, maxQuantity: 2 });
    expect(special).toMatchObject({ label: 'Bagagem diferenciada', priceCents: 19500, quantity: 1, maxQuantity: 2 });
    expect(large?.rules).toMatch(/R\$ 175,00/);
    expect(special?.rules).toMatch(/pranchas|snowboard|bicicleta/i);
    expect(options.excessBaggage).toMatchObject({
      category: 'EXCESS',
      label: 'Excesso de bagagem (23 a 32 kg)',
      priceCents: 27500,
    });
    expect(options.excessBaggage.rules).toMatch(/R\$ 275,00.*R\$ 350,00/);
  });
});

describe('domínio — código demonstrativo de etiqueta', () => {
  it('gera códigos no padrão FB2 + 7 dígitos', () => {
    const codes = new Set(Array.from({ length: 40 }, () => generateDemoTagCode()));

    for (const code of codes) {
      expect(code).toMatch(/^FB2\d{7}$/);
      expect(isValidDemoTagCode(code)).toBe(true);
    }
    expect(codes.size).toBeGreaterThan(35);
  });

  it('recusa códigos fora do padrão', () => {
    for (const value of ['', 'FB2000000', 'FB200000001', 'AB20000001', 'fb20000001', 'FB2ABCDEFG']) {
      expect(isValidDemoTagCode(value), value).toBe(false);
    }
  });
});
