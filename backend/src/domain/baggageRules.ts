import type {
  BaggageCategory,
  BaggageItemState,
  BaggageSelectionItem,
  BaggageServiceRecord,
  BaggageSummary,
  BaggageTagRecord,
} from './types.js';

/**
 * Regras FICTÍCIAS de bagagem do protótipo.
 *
 * Não representam a política comercial real da GOL. Definem limites por
 * reserva, descrições para a interface e as mensagens de validação usadas
 * pela API. A venda de bagagem adicional não existe no totem.
 */
export interface BaggageCategoryRule {
  category: BaggageCategory;
  label: string;
  /** Rótulo no singular com artigo indefinido embutido ("bagagem grande"). */
  shortLabel: string;
  pluralShortLabel: string;
  description: string;
  maxPerReservation: number;
}

export const BAGGAGE_CATEGORIES: readonly BaggageCategory[] = ['SMALL', 'LARGE', 'SPECIAL'];

export const BAGGAGE_CATEGORY_RULES: Record<BaggageCategory, BaggageCategoryRule> = {
  SMALL: {
    category: 'SMALL',
    label: 'Bagagem pequena',
    shortLabel: 'bagagem pequena',
    pluralShortLabel: 'bagagens pequenas',
    description: 'Mala pequena de bordo · até 12 kg · 35 × 55 × 25 cm',
    maxPerReservation: 2,
  },
  LARGE: {
    category: 'LARGE',
    label: 'Bagagem grande',
    shortLabel: 'bagagem grande',
    pluralShortLabel: 'bagagens grandes',
    description: 'Mala despachada · até 23 kg · 80 × 50 × 28 cm',
    maxPerReservation: 2,
  },
  SPECIAL: {
    category: 'SPECIAL',
    label: 'Bagagem diferenciada',
    shortLabel: 'bagagem diferenciada',
    pluralShortLabel: 'bagagens diferenciadas',
    description: 'Pranchas, equipamentos e instrumentos · até 23 kg · até 292 cm (A+B+C)',
    maxPerReservation: 2,
  },
};

export const COUNTER_ONLY_NOTE = 'Disponível apenas no balcão de atendimento.';

export function isBaggageCategory(value: unknown): value is BaggageCategory {
  return typeof value === 'string' && (BAGGAGE_CATEGORIES as readonly string[]).includes(value);
}

/** Monta a situação das bagagens da reserva a partir das linhas do banco. */
export function buildBaggageSummary(
  services: BaggageServiceRecord[],
  tags: BaggageTagRecord[],
): BaggageSummary {
  const items: BaggageItemState[] = [];

  for (const category of BAGGAGE_CATEGORIES) {
    const rows = services.filter((service) => service.category === category);
    if (rows.length === 0) {
      continue;
    }

    const rule = BAGGAGE_CATEGORY_RULES[category];
    const contracted = rows.reduce((total, row) => total + Math.max(0, row.quantityContracted), 0);
    const paid = rows.reduce((total, row) => total + Math.max(0, row.quantityPaid), 0);
    const dispatched = tags.filter(
      (tag) => tag.category === category && tag.status === 'ISSUED',
    ).length;
    const isAvailable = rows.some((row) => row.isAvailable);
    const cap = Math.min(contracted, rule.maxPerReservation);
    const remaining = isAvailable ? Math.max(0, cap - dispatched) : 0;

    items.push({
      category,
      label: rule.label,
      description: rule.description,
      quantityContracted: contracted,
      quantityPaid: paid,
      quantityDispatched: dispatched,
      quantityRemaining: remaining,
      unitPriceCents: Math.max(...rows.map((row) => row.unitPriceCents)),
      isAvailable,
      maxPerReservation: rule.maxPerReservation,
      note: isAvailable ? null : COUNTER_ONLY_NOTE,
    });
  }

  const totalContracted = items.reduce((total, item) => total + item.quantityContracted, 0);
  const totalDispatched = items.reduce((total, item) => total + item.quantityDispatched, 0);

  return {
    items,
    totalContracted,
    totalDispatched,
    canDispatchMore: items.some((item) => item.quantityRemaining > 0),
    hasIssuedTags: totalDispatched > 0,
    requiresCounter: items.some(
      (item) => !item.isAvailable && item.quantityContracted > item.quantityDispatched,
    ),
  };
}

export type BaggageRuleErrorCode =
  | 'BAGGAGE_NOT_CONTRACTED'
  | 'BAGGAGE_UNAVAILABLE'
  | 'BAGGAGE_LIMIT_EXCEEDED';

export type BaggageRuleResult =
  | { ok: true }
  | { ok: false; code: BaggageRuleErrorCode; message: string };

/**
 * Valida a seleção de bagagens contra as regras fictícias:
 * - a categoria precisa estar contratada na reserva;
 * - a categoria precisa estar disponível para despacho no totem;
 * - a quantidade não pode exceder o que falta despachar.
 */
export function validateBaggageSelection(
  services: BaggageServiceRecord[],
  tags: BaggageTagRecord[],
  selection: BaggageSelectionItem[],
): BaggageRuleResult {
  const summary = buildBaggageSummary(services, tags);

  for (const item of selection) {
    const rule = BAGGAGE_CATEGORY_RULES[item.category];
    const state = summary.items.find((candidate) => candidate.category === item.category);

    if (!state) {
      return {
        ok: false,
        code: 'BAGGAGE_NOT_CONTRACTED',
        message: `A ${rule.shortLabel} não está incluída nesta reserva. A contratação de bagagem adicional não está disponível no totem — procure o balcão de atendimento.`,
      };
    }

    if (!state.isAvailable) {
      return {
        ok: false,
        code: 'BAGGAGE_UNAVAILABLE',
        message: `A ${rule.shortLabel} está indisponível para despacho no totem e deve ser entregue no balcão de atendimento.`,
      };
    }

    if (item.quantity > state.quantityRemaining) {
      const message =
        state.quantityRemaining === 0
          ? `Todas as unidades de ${rule.shortLabel} desta reserva já foram despachadas.`
          : `A quantidade de ${rule.shortLabel} selecionada (${item.quantity}) excede o limite disponível para despacho (${state.quantityRemaining}).`;

      return { ok: false, code: 'BAGGAGE_LIMIT_EXCEEDED', message };
    }
  }

  return { ok: true };
}

export type NormalizeBaggageSelectionResult =
  | { ok: true; items: BaggageSelectionItem[] }
  | { ok: false; message: string };

/** Valida o formato do corpo `{ items: [{ category, quantity }] }`. */
export function normalizeBaggageSelection(input: unknown): NormalizeBaggageSelectionResult {
  if (!input || typeof input !== 'object' || !Array.isArray((input as { items?: unknown }).items)) {
    return { ok: false, message: 'Informe a lista de bagagens selecionadas (items).' };
  }

  const rawItems = (input as { items: unknown[] }).items;

  if (rawItems.length === 0) {
    return { ok: false, message: 'Selecione ao menos uma bagagem para despachar.' };
  }

  if (rawItems.length > BAGGAGE_CATEGORIES.length) {
    return {
      ok: false,
      message: 'Informe no máximo uma entrada por categoria de bagagem.',
    };
  }

  const items: BaggageSelectionItem[] = [];
  const seen = new Set<BaggageCategory>();

  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, message: 'Item de bagagem inválido.' };
    }

    const { category, quantity } = raw as { category?: unknown; quantity?: unknown };

    if (!isBaggageCategory(category)) {
      return {
        ok: false,
        message: 'Categoria de bagagem inválida. Use SMALL, LARGE ou SPECIAL.',
      };
    }

    if (
      typeof quantity !== 'number' ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 10
    ) {
      return {
        ok: false,
        message: 'A quantidade de bagagens deve ser um número inteiro entre 1 e 10.',
      };
    }

    if (seen.has(category)) {
      return { ok: false, message: 'Cada categoria de bagagem pode aparecer apenas uma vez.' };
    }

    seen.add(category);
    items.push({ category, quantity });
  }

  return { ok: true, items };
}

/** Descrição legível para o histórico: "1 bagagem grande, 2 bagagens pequenas". */
export function describeBaggageQuantities(items: BaggageSelectionItem[]): string {
  return items
    .map((item) => {
      const rule = BAGGAGE_CATEGORY_RULES[item.category];
      return `${item.quantity} ${item.quantity === 1 ? rule.shortLabel : rule.pluralShortLabel}`;
    })
    .join(', ');
}
