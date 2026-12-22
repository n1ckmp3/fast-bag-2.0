import { cn } from '../../lib/cn';

export type GolLogoVariant = 'color' | 'white';

interface GolLogoProps {
  /** `color`: logotipo original para fundos claros. `white`: versão negativa para fundos escuros. */
  variant?: GolLogoVariant;
  className?: string;
  /** Vazio quando o logotipo é decorativo (o contexto já anuncia a marca). */
  alt?: string;
}

/**
 * Logotipo da GOL Linhas Aéreas obtido no Wikimedia Commons
 * (`File:Gol Linhas Aéreas Inteligentes logo (2015, without the slogan).svg`,
 * domínio público; marca registrada de seus respectivos titulares).
 *
 * Usado apenas como referência visual deste protótipo independente.
 */
export function GolLogo({ variant = 'color', className, alt = '' }: GolLogoProps) {
  return (
    <img
      src={variant === 'white' ? '/images/gol-logo-branco.svg' : '/images/gol-logo.svg'}
      alt={alt}
      aria-hidden={alt === '' ? true : undefined}
      draggable={false}
      className={cn('block h-6 w-auto shrink-0 select-none', className)}
    />
  );
}
