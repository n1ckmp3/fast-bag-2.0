import { cn } from '../../lib/cn';

/**
 * Sequência fixa de larguras para um código de barras puramente ilustrativo.
 * Não codifica nenhum dado real e não é legível por equipamentos aeroportuários.
 */
const BAR_WIDTHS = [
  2, 1, 1, 3, 1, 2, 1, 1, 4, 1, 2, 1, 3, 2, 1, 1, 2, 4, 1, 1, 3, 1, 2, 1, 4, 1, 1, 2,
  1, 3, 1, 2, 1, 1, 4, 2, 1, 1, 3, 1, 2, 2, 1, 4, 1, 1, 2, 1, 3, 1, 1, 2,
] as const;

interface DemoBarcodeProps {
  className?: string;
}

export function DemoBarcode({ className }: DemoBarcodeProps) {
  let cursor = 0;

  const bars = BAR_WIDTHS.map((width, index) => {
    const x = cursor;
    cursor += width + (index % 2 === 0 ? 1.3 : 1.8);
    return { x, width };
  });

  return (
    <svg
      viewBox={`0 0 ${cursor.toFixed(2)} 44`}
      preserveAspectRatio="none"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={cn('block', className)}
    >
      {bars.map((bar, index) => (
        <rect key={index} x={bar.x} y="0" width={bar.width} height="44" />
      ))}
    </svg>
  );
}
