import { useClock } from '../../hooks/useClock';
import { formatKioskDate, formatKioskTime } from '../../lib/datetime';
import { Brand } from '../brand/Brand';

interface KioskHeaderProps {
  canGoHome: boolean;
  onHome: () => void;
}

export function KioskHeader({ canGoHome, onHome }: KioskHeaderProps) {
  const now = useClock();
  const dateLabel = formatKioskDate(now);
  const timeLabel = formatKioskTime(now);

  return (
    <header className="sticky top-0 z-40 shrink-0 border-b border-ink/10 bg-brand shadow-[0_12px_32px_-26px_rgba(15,16,13,0.65)]">
      <div
        aria-hidden="true"
        className="stripe-band pointer-events-none absolute inset-0 opacity-70"
      />

      <div className="relative mx-auto flex h-[72px] w-full max-w-[1920px] items-center justify-between gap-3 px-4 sm:px-8 lg:px-12 xl:h-20 xl:px-14 2xl:h-[86px]">
        {canGoHome ? (
          <button
            type="button"
            onClick={onHome}
            title="Voltar ao início"
            className="min-w-0 rounded-2xl text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ink/30 focus-visible:ring-offset-4 focus-visible:ring-offset-brand"
          >
            <Brand />
          </button>
        ) : (
          <Brand />
        )}

        <div className="flex shrink-0 items-center gap-2.5 sm:gap-5">
          <span className="inline-flex items-center gap-2 rounded-full bg-ink px-3 py-2 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-brand sm:px-3.5 sm:text-[10px]">
            <span className="relative flex size-2" aria-hidden="true">
              <span className="status-dot-pulse absolute inline-flex size-full rounded-full bg-brand" />
              <span className="relative inline-flex size-2 rounded-full bg-brand" />
            </span>
            <span className="sm:hidden">Demo</span>
            <span className="hidden sm:inline">Modo demonstração</span>
          </span>

          <span className="hidden h-8 w-px bg-ink/25 md:block" aria-hidden="true" />

          <time
            dateTime={`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}T${timeLabel}`}
            className="flex flex-col items-end"
          >
            <span className="hidden text-[11px] font-bold uppercase tracking-[0.14em] text-ink/80 md:block">
              {dateLabel}
            </span>
            <span className="font-mono text-[18px] font-extrabold leading-none tracking-[-0.04em] text-ink md:mt-1.5 md:text-[20px]">
              {timeLabel}
            </span>
          </time>
        </div>
      </div>
    </header>
  );
}
