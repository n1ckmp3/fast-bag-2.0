import type { CSSProperties } from 'react';

/** Atrasa a animação de entrada de um bloco sem criar classes extras. */
export function revealDelay(milliseconds: number): CSSProperties {
  return { '--reveal-delay': `${milliseconds}ms` } as CSSProperties;
}
