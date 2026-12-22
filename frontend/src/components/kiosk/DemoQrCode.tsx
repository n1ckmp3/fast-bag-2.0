import { useMemo } from 'react';
import { cn } from '../../lib/cn';

const SIZE = 25;
const QUIET_ZONE = 2;

function inFinderZone(row: number, col: number): boolean {
  return (
    (row <= 7 && col <= 7) ||
    (row <= 7 && col >= SIZE - 8) ||
    (row >= SIZE - 8 && col <= 7)
  );
}

function finderValue(row: number, col: number): boolean {
  let r = row;
  let c = col;

  if (row >= SIZE - 8) {
    r = row - (SIZE - 7);
  }
  if (col >= SIZE - 8) {
    c = col - (SIZE - 7);
  }

  const border = r === 0 || r === 6 || c === 0 || c === 6;
  const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
  return border || center;
}

function alignmentValue(row: number, col: number): boolean | null {
  const start = SIZE - 9;
  const r = row - start;
  const c = col - start;

  if (r < 0 || r > 4 || c < 0 || c > 4) {
    return null;
  }

  const border = r === 0 || r === 4 || c === 0 || c === 4;
  const center = r === 2 && c === 2;
  return border || center;
}

function hashCell(seed: string, row: number, col: number): number {
  let h =
    (2166136261 ^ Math.imul(row + 1, 374761393) ^ Math.imul(col + 1, 668265263)) >>> 0;

  for (let index = 0; index < seed.length; index += 1) {
    h ^= seed.charCodeAt(index);
    h = Math.imul(h, 16777619);
  }

  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function buildMatrix(seed: string): boolean[][] {
  const matrix: boolean[][] = [];

  for (let row = 0; row < SIZE; row += 1) {
    const cells: boolean[] = [];

    for (let col = 0; col < SIZE; col += 1) {
      let dark: boolean;

      if (inFinderZone(row, col)) {
        dark = finderValue(row, col);
      } else if (row === 6) {
        dark = col % 2 === 0;
      } else if (col === 6) {
        dark = row % 2 === 0;
      } else {
        const alignment = alignmentValue(row, col);
        dark = alignment !== null ? alignment : hashCell(seed, row, col) > 0.52;
      }

      cells.push(dark);
    }

    matrix.push(cells);
  }

  return matrix;
}

interface DemoQrCodeProps {
  /** Texto usado para gerar o padrão visual. O código é ilustrativo e não escaneável. */
  seed: string;
  className?: string;
}

/**
 * QR Code puramente ilustrativo para o cartão de embarque demonstrativo.
 * O padrão é determinístico, mas não codifica dados — a leitura é simulada pela API.
 */
export function DemoQrCode({ seed, className }: DemoQrCodeProps) {
  const matrix = useMemo(() => buildMatrix(seed), [seed]);
  const span = SIZE + QUIET_ZONE * 2;

  return (
    <svg
      viewBox={`${-QUIET_ZONE} ${-QUIET_ZONE} ${span} ${span}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
      className={cn('block', className)}
    >
      <rect x={-QUIET_ZONE} y={-QUIET_ZONE} width={span} height={span} fill="#ffffff" />
      {matrix.map((row, rowIndex) =>
        row.map((dark, colIndex) =>
          dark ? (
            <rect
              key={`${rowIndex}-${colIndex}`}
              x={colIndex}
              y={rowIndex}
              width="1"
              height="1"
              fill="#0f100d"
            />
          ) : null,
        ),
      )}
    </svg>
  );
}
