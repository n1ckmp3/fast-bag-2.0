import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';
import { GolLogo } from './GolLogo';

type BrandMarkProps = Omit<SVGProps<SVGSVGElement>, 'children'> & {
  /**
   * `brand`: placa laranja com símbolo escuro (para fundos claros/escuros).
   * `ink`: placa escura com símbolo laranja (para o cabeçalho laranja).
   */
  variant?: 'brand' | 'ink';
};

/**
 * Símbolo próprio do FAST BAG 2.0: uma etiqueta de bagagem com marcas de
 * conferência. Complementa o logotipo da GOL, sem substituí-lo.
 */
export function BrandMark({ className, variant = 'brand', ...props }: BrandMarkProps) {
  const plate = variant === 'ink' ? '#0F100D' : '#FF7020';
  const glyph = variant === 'ink' ? '#FF7020' : '#0F100D';
  const detail = variant === 'ink' ? '#0F100D' : '#FF7020';

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={cn('size-11 shrink-0', className)}
      {...props}
    >
      <rect width="48" height="48" rx="14" fill={plate} />
      <path
        d="M15.5 10.5h11.2L35.5 19.3V35a2.5 2.5 0 0 1-2.5 2.5H15.5A2.5 2.5 0 0 1 13 35V13a2.5 2.5 0 0 1 2.5-2.5Z"
        fill={glyph}
      />
      <circle cx="24" cy="18.3" r="2.6" fill={detail} />
      <path
        d="M19.5 26.3h9M19.5 30.8h5.5"
        stroke={detail}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface BrandProps {
  className?: string;
  subtitle?: string;
}

/** Assinatura visual GOL · FAST BAG 2.0 — PROTÓTIPO. */
export function Brand({ className, subtitle = 'Autoatendimento' }: BrandProps) {
  return (
    <div
      className={cn('inline-flex min-w-0 items-center gap-2.5 sm:gap-3', className)}
      role="img"
      aria-label={`GOL · FAST BAG 2.0 — ${subtitle} · Protótipo`}
    >
      <span className="inline-flex shrink-0 items-center rounded-[13px] bg-white px-2.5 py-2 shadow-[0_10px_22px_-14px_rgba(15,16,13,0.65)] sm:rounded-[15px] sm:px-3 sm:py-2.5">
        <GolLogo className="h-[20px] sm:h-[24px] xl:h-[27px]" />
      </span>

      <span className="hidden h-9 w-px bg-ink/25 min-[430px]:block" aria-hidden="true" />

      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-1.5 leading-none">
          <span className="flex items-baseline gap-[0.14em] text-[17px] font-extrabold uppercase leading-none tracking-[-0.045em] text-ink sm:text-[20px] xl:text-[22px]">
            <span>Fast</span>
            <span className="text-ink/75">Bag</span>
          </span>
          <span className="rounded-md bg-ink px-1.5 py-[3px] font-mono text-[8.5px] font-bold leading-none text-brand sm:text-[9.5px]">
            2.0
          </span>
        </span>
        <span className="mt-1.5 flex items-center gap-1.5 text-[8.5px] font-bold uppercase tracking-[0.18em] text-ink/80 sm:text-[9.5px]">
          <span className="hidden sm:inline">{subtitle}</span>
          <span className="hidden text-ink/45 sm:inline" aria-hidden="true">
            ·
          </span>
          <span>Protótipo</span>
        </span>
      </span>
    </div>
  );
}
