import { GolLogo } from '../brand/GolLogo';

export function KioskFooter() {
  return (
    <footer className="relative z-20 mt-auto shrink-0 bg-ink text-white">
      <div className="mx-auto flex w-full max-w-[1920px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3 sm:px-8 lg:px-12 xl:px-14">
        <div className="flex min-w-0 items-center gap-3">
          <GolLogo variant="white" className="h-4 sm:h-[18px]" />
          <span className="h-5 w-px shrink-0 bg-white/20" aria-hidden="true" />
          <p className="flex min-w-0 items-start gap-2 text-[11px] leading-relaxed text-white/70">
            <span className="mt-[6px] size-1.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
            <span>
              <strong className="font-bold text-white">FAST BAG 2.0</strong> — Protótipo
              independente. Não é um sistema oficial da GOL Linhas Aéreas.
            </span>
          </p>
        </div>
        <p className="hidden font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-white/60 sm:block">
          Etapa 7 de 7 · v0.7.0
        </p>
      </div>
    </footer>
  );
}
