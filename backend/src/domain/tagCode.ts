import { randomInt } from 'node:crypto';

const TAG_CODE_PATTERN = /^FB2\d{7}$/;

/**
 * Gera um código fictício de etiqueta de bagagem no formato `FB2` + 7 dígitos
 * (ex.: `FB20483017`). O prefixo `FB2` identifica o documento como
 * demonstrativo do FAST BAG 2.0 — não é um código IATA real.
 */
export function generateDemoTagCode(): string {
  return `FB2${randomInt(0, 10_000_000).toString().padStart(7, '0')}`;
}

export function isValidDemoTagCode(value: string): boolean {
  return TAG_CODE_PATTERN.test(value);
}
