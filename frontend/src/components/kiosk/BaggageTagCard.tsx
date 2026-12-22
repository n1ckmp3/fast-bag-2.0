import { GolLogo } from '../brand/GolLogo';
import { formatFlightDayMonth, formatFlightTime } from '../../lib/datetime';
import type { BaggageTagSummary, IdentifiedReservation } from '../../types/api';
import { DemoBarcode } from './DemoBarcode';

interface BaggageTagCardProps {
  tag: BaggageTagSummary;
  reservation: IdentifiedReservation;
}

/** Etiqueta de bagagem demonstrativa emitida pela API (Etapa 5). */
export function BaggageTagCard({ tag, reservation }: BaggageTagCardProps) {
  const sequenceLabel = tag.sequence.toString().padStart(3, '0');

  return (
    <article
      aria-label={`Etiqueta ${tag.sequence} · ${tag.categoryLabel} · ${tag.tagCode}`}
      className="flex min-w-0 flex-col overflow-hidden rounded-[22px] bg-white text-ink shadow-[0_18px_40px_-30px_rgba(15,16,13,0.55)] ring-1 ring-line"
    >
      <div className="stripe-band relative flex items-center justify-between gap-2 bg-brand px-4 py-3 text-ink">
        <span className="relative inline-flex items-center rounded-[10px] bg-white px-2.5 py-1.5 shadow-[0_8px_18px_-12px_rgba(15,16,13,0.55)]">
          <GolLogo className="h-[18px]" />
        </span>
        <span className="relative font-mono text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-ink/90">
          Etiqueta {sequenceLabel}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 px-4 pb-4 pt-3.5">
        <div>
          <p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-muted">
            Código da etiqueta
          </p>
          <p className="mt-1 font-mono text-[21px] font-extrabold leading-none tracking-[-0.02em] text-ink">
            {tag.tagCode}
          </p>
        </div>

        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-muted">
              Trecho
            </p>
            <p className="mt-1 text-[21px] font-extrabold leading-none tracking-[-0.045em] text-ink">
              {reservation.origin.code}
              <span className="mx-1 text-brand-strong" aria-hidden="true">
                →
              </span>
              {reservation.destination.code}
            </p>
          </div>
          <div className="min-w-0 text-right">
            <p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-muted">
              Categoria
            </p>
            <p className="mt-1 text-[13px] font-extrabold leading-tight text-ink">
              {tag.categoryLabel}
            </p>
          </div>
        </div>

        <div className="rounded-[12px] border border-line bg-canvas px-3 py-2 text-[11px] leading-snug text-muted">
          <span className="block truncate font-bold uppercase text-ink">
            {reservation.passengerName}
          </span>
          <span className="mt-0.5 block font-mono text-[10px] font-semibold uppercase tracking-[0.06em]">
            {reservation.flightNumber} · {formatFlightDayMonth(reservation.departureAt)}{' '}
            {formatFlightTime(reservation.departureAt)}
          </span>
        </div>

        <div>
          <DemoBarcode className="h-8 w-full text-ink" />
          <p className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-muted">
            <span>{tag.tagCode}</span>
            <span>FB2 · DEMO</span>
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center gap-1.5 bg-ink px-3 py-2 font-mono text-[8.5px] font-bold uppercase tracking-[0.1em] text-brand">
        <span className="size-1.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
        Documento demonstrativo · sem validade
      </div>
    </article>
  );
}
