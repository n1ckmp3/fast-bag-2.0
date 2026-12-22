import { ArrowRight, BadgeCheck, Luggage, Printer, QrCode, ScanLine } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { revealDelay } from '../../lib/reveal';
import { BaggageTagPreview } from './BaggageTagPreview';

interface HomeScreenProps {
  onStart: () => void;
}

const STEPS = [
  { number: '01', title: 'Identifique-se', detail: 'QR Code ou código da reserva', icon: ScanLine },
  { number: '02', title: 'Check-in e cartão', detail: 'Impressão simulada do cartão', icon: Printer },
  { number: '03', title: 'Despache a bagagem', detail: 'Se precisar · etiquetas simuladas', icon: Luggage },
  { number: '04', title: 'Conclua e reimprima', detail: 'Cartão ou etiquetas quando precisar', icon: BadgeCheck },
] as const;

export function HomeScreen({ onStart }: HomeScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section
      aria-labelledby="home-title"
      className="grid flex-1 grid-cols-1 items-stretch gap-7 py-1 lg:grid-cols-[minmax(0,1.06fr)_minmax(0,0.94fr)] lg:gap-8 lg:py-2 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] xl:gap-10 2xl:gap-16 2xl:py-3"
    >
      <div className="flex min-w-0 flex-col justify-center py-2 lg:py-0 lg:pr-1">
        <div className="reveal" style={revealDelay(40)}>
          <span className="inline-flex items-center gap-2 rounded-full bg-ink px-3.5 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-brand sm:text-[11px] xl:text-xs">
            <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
            Congonhas · CGH
          </span>
        </div>

        <h1
          id="home-title"
          ref={headingRef}
          tabIndex={-1}
          className="reveal mt-4 text-[clamp(2.75rem,11.5vw,3.5rem)] font-extrabold leading-[0.98] tracking-[-0.055em] text-ink outline-none sm:text-[clamp(3rem,5.4vw,6.5rem)] xl:mt-5 2xl:mt-6"
          style={revealDelay(110)}
        >
          Seu embarque
          <br />
          começa mais
          <br />
          <span className="relative isolate inline-block">
            <span
              aria-hidden="true"
              className="absolute inset-x-[-0.05em] bottom-[0.055em] top-[48%] -z-10 -rotate-[0.9deg] rounded-[0.05em] bg-brand"
            />
            rápido.
          </span>
        </h1>

        <p
          className="reveal mt-4 max-w-[590px] text-[15px] leading-[1.56] text-muted sm:text-[16px] xl:mt-5 xl:text-[17px] 2xl:mt-6 2xl:text-[18px] 2xl:leading-[1.62]"
          style={revealDelay(190)}
        >
          No Aeroporto de Congonhas, faça o check-in, imprima o cartão de embarque e despache
          suas bagagens por aqui. A validação do que já está incluído na sua reserva acontece a
          cada etapa — sem precisar passar pelo balcão.
        </p>

        <div
          className="reveal mt-6 flex flex-wrap items-center gap-3 xl:mt-7 xl:gap-3.5 2xl:mt-9 2xl:gap-5"
          style={revealDelay(270)}
        >
          <button
            type="button"
            onClick={onStart}
            className="group inline-flex h-[76px] min-w-[296px] items-center justify-between gap-5 rounded-[22px] bg-ink pl-7 pr-3 text-left text-white shadow-[0_18px_36px_-18px_rgba(15,16,13,0.85)] transition-[transform,background-color,box-shadow] duration-200 ease-out hover:bg-ink-soft active:translate-y-[3px] active:shadow-[0_8px_18px_-12px_rgba(15,16,13,0.8)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-strong focus-visible:ring-offset-4 focus-visible:ring-offset-canvas 2xl:h-[86px] 2xl:min-w-[336px] 2xl:gap-6 2xl:rounded-[26px] 2xl:pl-8 2xl:pr-4"
          >
            <span className="flex flex-col">
              <span className="text-[22px] font-extrabold uppercase leading-none tracking-[0.04em] 2xl:text-[24px]">
                Iniciar
              </span>
              <span className="mt-2 text-[13px] font-semibold leading-none text-brand">
                Toque para começar
              </span>
            </span>
            <span
              aria-hidden="true"
              className="flex size-12 shrink-0 items-center justify-center rounded-[16px] bg-brand text-ink transition-transform duration-200 group-hover:translate-x-1 2xl:size-14 2xl:rounded-[18px]"
            >
              <ArrowRight className="size-6" strokeWidth={2.4} />
            </span>
          </button>

          <div className="flex items-center gap-3 rounded-[20px] border border-line bg-white px-3.5 py-2.5 shadow-[0_10px_28px_-22px_rgba(15,16,13,0.45)] 2xl:py-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-brand text-ink">
              <QrCode className="size-5" strokeWidth={2.2} aria-hidden="true" />
            </span>
            <p className="text-[11.5px] leading-[1.4] text-muted 2xl:text-[12.5px]">
              <strong className="block text-[12.5px] font-bold text-ink 2xl:text-[13px]">
                Já tem cartão de embarque?
              </strong>
              Use o QR Code para ir direto ao despacho de bagagem.
            </p>
          </div>
        </div>

        <ol
          aria-label="Etapas do atendimento"
          className="reveal mt-6 grid max-w-[700px] grid-cols-2 gap-2.5 sm:grid-cols-4 xl:mt-7 xl:gap-3 2xl:mt-9"
          style={revealDelay(350)}
        >
          {STEPS.map((step) => {
            const Icon = step.icon;

            return (
              <li
                key={step.number}
                className="rounded-[20px] border border-line bg-white px-3.5 py-3 shadow-[0_10px_28px_-24px_rgba(15,16,13,0.4)] 2xl:px-4 2xl:py-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-brand px-2 py-1 font-mono text-[9px] font-extrabold uppercase leading-none tracking-[0.12em] text-ink 2xl:text-[10px]">
                    Etapa {step.number}
                  </span>
                  <Icon className="size-[17px] shrink-0 text-ink/55" strokeWidth={2.2} aria-hidden="true" />
                </div>
                <p className="mt-2.5 text-[13px] font-extrabold leading-tight tracking-[-0.015em] text-ink 2xl:mt-3 2xl:text-[14.5px]">
                  {step.title}
                </p>
                <p className="mt-1 hidden text-[11.5px] leading-snug text-muted min-[420px]:block 2xl:text-xs">
                  {step.detail}
                </p>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="reveal flex min-h-0 min-w-0" style={revealDelay(220)}>
        <BaggageTagPreview />
      </div>
    </section>
  );
}
