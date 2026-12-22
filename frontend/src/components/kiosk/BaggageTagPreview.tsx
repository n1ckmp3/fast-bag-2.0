import { Luggage, Plane, ScanLine } from 'lucide-react';
import { GolLogo } from '../brand/GolLogo';
import { DemoBarcode } from './DemoBarcode';

/**
 * Painel da tela inicial: fotografia licenciada de uma aeronave da GOL ao
 * fundo e, em primeiro plano, uma prévia ilustrativa da etiqueta FAST BAG 2.0.
 * Todo o conteúdo da etiqueta é fictício e identificado como demonstração.
 */
export function BaggageTagPreview() {
  return (
    <aside
      aria-label="Prévia ilustrativa de uma etiqueta de bagagem do FAST BAG 2.0"
      className="relative flex h-full min-h-[600px] w-full flex-col overflow-hidden rounded-[34px] bg-ink text-white shadow-[0_34px_80px_-34px_rgba(15,16,13,0.7)] ring-1 ring-ink/10 sm:rounded-[40px] lg:min-h-0 lg:rounded-[44px]"
    >
      <img
        src="/images/gol-winglet.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full object-cover object-[74%_45%] saturate-[1.05]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(10,11,9,0.68)_0%,rgba(10,11,9,0.2)_20%,rgba(10,11,9,0)_36%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(10,11,9,0)_30%,rgba(10,11,9,0.52)_54%,rgba(10,11,9,0.95)_84%,#0a0b09_100%)]"
      />
      <div
        aria-hidden="true"
        className="photo-stripe pointer-events-none absolute inset-0 opacity-60"
      />

      <div className="relative z-10 flex items-start justify-between gap-3 px-5 pt-5 sm:px-8 sm:pt-7 2xl:px-10 2xl:pt-8">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center rounded-[14px] bg-white px-3 py-2 shadow-[0_12px_26px_-14px_rgba(0,0,0,0.75)]">
              <GolLogo className="h-[22px] sm:h-[26px] 2xl:h-[30px]" />
            </span>
            <p className="inline-flex items-center gap-2 rounded-full bg-brand px-3 py-1.5 font-mono text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink">
              Prévia do atendimento
            </p>
          </div>
          <p className="mt-3 text-[13px] font-semibold text-white/85 2xl:text-sm">
            <span className="xl:hidden">Pronta para despachar.</span>
            <span className="hidden xl:inline">Sua bagagem, pronta para despachar.</span>
          </p>
          <p className="mt-1 max-w-[320px] text-[11.5px] leading-snug text-white/65">
            Prévia ilustrativa. No atendimento, as etiquetas emitidas são demonstrativas e sem validade.
          </p>
          <p className="mt-1.5 max-w-[320px] text-[9.5px] leading-snug text-white/75 [text-shadow:0_1px_3px_rgba(0,0,0,0.6)]">
            Foto: Gustavo Ribeiro Faria · Wikimedia Commons · domínio público
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/20 bg-ink/45 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-white/85 backdrop-blur-md">
          <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
          Ilustrativo
        </span>
      </div>

      <div className="relative z-10 flex flex-1 flex-col lg:block">
        <div className="flex flex-1 items-center justify-center px-3 py-3 sm:px-5 lg:static lg:block lg:p-0">
          <div className="lg:absolute lg:bottom-[-1%] lg:left-[-2%] xl:left-0 2xl:left-[1%]">
            <TagComposition />
          </div>
        </div>

        <div className="absolute bottom-[7%] right-[3.5%] hidden w-[208px] items-center gap-2.5 rounded-2xl border border-white/15 bg-[#12130f]/85 py-3 pl-3 pr-3.5 shadow-[0_18px_40px_rgba(0,0,0,0.5)] backdrop-blur-md xl:flex 2xl:w-[252px] 2xl:gap-3.5 2xl:py-3.5 2xl:pl-3 2xl:pr-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-brand text-ink">
            <ScanLine className="size-5" strokeWidth={2.4} />
          </span>
          <div className="min-w-0">
            <p className="text-[12.5px] font-extrabold leading-tight text-white 2xl:text-[13px]">
              Check-in + etiqueta
            </p>
            <p className="mt-0.5 text-[10.5px] leading-tight text-white/65 2xl:text-[11px]">
              Em um só atendimento
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}

function TagComposition() {
  return (
    <div className="tag-composition photo-tag-composition" aria-hidden="true">
      <BrandTagBackdrop />

      <div className="tag-float relative z-10 -translate-x-[5%] drop-shadow-[0_26px_34px_rgba(0,0,0,0.45)]">
        <DemoBaggageTag />
      </div>

      <div className="absolute bottom-0 right-[1%] z-20 hidden items-center gap-2.5 rounded-2xl border border-white/10 bg-[#1b1d17]/95 py-2.5 pl-2.5 pr-4 shadow-[0_18px_40px_rgba(0,0,0,0.45)] backdrop-blur sm:flex lg:hidden">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand text-ink">
          <ScanLine className="size-[18px]" strokeWidth={2.4} />
        </span>
        <div>
          <p className="text-xs font-bold leading-tight text-white">Check-in + etiqueta</p>
          <p className="mt-0.5 text-[11px] leading-tight text-white/60">Em um só atendimento</p>
        </div>
      </div>
    </div>
  );
}

function BrandTagBackdrop() {
  return (
    <div className="tag-float-brand absolute right-0 top-[1%] z-0 h-[80%] w-[64%] overflow-hidden rounded-[26px] bg-brand text-ink shadow-[0_24px_55px_-18px_rgba(0,0,0,0.55)] [container-type:inline-size]">
      <div className="absolute inset-0 p-[7cqw]">
        <div className="flex items-start justify-between">
          <GolLogo variant="white" className="h-[8cqw] opacity-95" />
          <span className="flex size-[8.5cqw] items-center justify-center rounded-full border-[0.45cqw] border-ink font-mono text-[4.1cqw] font-extrabold text-ink">
            2.0
          </span>
        </div>

        <div className="absolute right-[7cqw] top-[36cqw] flex size-[34cqw] items-center justify-center rounded-full bg-ink text-brand">
          <Plane className="size-[19cqw] rotate-45" strokeWidth={2} />
        </div>

        <div className="absolute -bottom-[18cqw] -left-[18cqw] size-[44cqw] rounded-full border-[2.2cqw] border-ink/10" />
      </div>
    </div>
  );
}

function DemoBaggageTag() {
  return (
    <div className="demo-tag relative overflow-hidden rounded-[26px] bg-surface text-ink ring-1 ring-black/5">
      <div className="absolute left-1/2 top-[4.3cqw] size-[4.2cqw] -translate-x-1/2 rounded-full bg-[#151611] shadow-[inset_0_0.4cqw_0.8cqw_rgba(0,0,0,0.65),0_0_0_0.7cqw_rgba(16,17,15,0.06)]" />

      <div className="tag-content relative flex h-full flex-col px-[7cqw] pt-[12.5cqw]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[2cqw]">
            <GolLogo className="h-[6.4cqw]" />
            <span className="h-[6.2cqw] w-px bg-ink/15" />
            <span className="font-mono text-[2.2cqw] font-extrabold uppercase leading-[1.15] tracking-[0.1em]">
              Fast Bag
              <br />
              2.0
            </span>
          </div>
          <span className="rounded-full border border-ink/20 px-[2.4cqw] py-[1cqw] font-mono text-[1.9cqw] font-bold uppercase tracking-[0.16em] text-ink/75">
            Demo
          </span>
        </div>

        <div className="mt-[6.2cqw] flex items-start justify-between">
          <div>
            <span className="block font-mono text-[1.8cqw] font-bold uppercase tracking-[0.18em] text-muted">
              Origem
            </span>
            <span className="mt-[0.6cqw] block text-[14.8cqw] font-extrabold leading-[0.86] tracking-[-0.07em]">
              CGH
            </span>
          </div>

          <div className="flex flex-col items-center pt-[2.4cqw]">
            <span className="h-px w-[6cqw] border-t border-dashed border-ink/25" />
            <span className="my-[1.3cqw] flex size-[7.8cqw] items-center justify-center rounded-full bg-ink text-brand">
              <Plane className="size-[4.1cqw] rotate-45" strokeWidth={2.3} />
            </span>
            <span className="h-px w-[6cqw] border-t border-dashed border-ink/25" />
          </div>

          <div className="text-right">
            <span className="block font-mono text-[1.8cqw] font-bold uppercase tracking-[0.18em] text-muted">
              Destino
            </span>
            <span className="mt-[0.6cqw] block text-[14.8cqw] font-extrabold leading-[0.86] tracking-[-0.07em]">
              SDU
            </span>
          </div>
        </div>

        <p className="mt-[1.4cqw] text-center text-[2.3cqw] font-semibold text-ink/75">
          São Paulo → Rio de Janeiro
        </p>

        <div className="mt-[5cqw] grid grid-cols-2 gap-x-[3cqw] gap-y-[3.2cqw] rounded-[3.6cqw] border border-ink/10 bg-white/75 px-[4cqw] py-[3.8cqw]">
          <div>
            <span className="block font-mono text-[1.75cqw] font-bold uppercase tracking-[0.16em] text-muted">
              Voo
            </span>
            <span className="mt-[1cqw] block text-[4.3cqw] font-extrabold leading-none tracking-[-0.035em]">
              G3 1032
            </span>
          </div>
          <div className="text-right">
            <span className="block font-mono text-[1.75cqw] font-bold uppercase tracking-[0.16em] text-muted">
              Data
            </span>
            <span className="mt-[1cqw] block text-[4.3cqw] font-extrabold leading-none tracking-[-0.035em]">
              22 DEZ
            </span>
          </div>
          <div className="col-span-2 border-t border-ink/10 pt-[3cqw]">
            <span className="block font-mono text-[1.75cqw] font-bold uppercase tracking-[0.16em] text-muted">
              Passageiro
            </span>
            <span className="mt-[1cqw] block text-[4.5cqw] font-extrabold uppercase leading-none tracking-[-0.03em]">
              Passageiro Demo
            </span>
          </div>
        </div>

        <div className="mt-[5cqw] flex items-center gap-[2.4cqw] rounded-[3.2cqw] bg-brand px-[3.4cqw] py-[2.7cqw] text-ink">
          <span className="flex size-[8.2cqw] shrink-0 items-center justify-center rounded-[2.4cqw] bg-ink text-brand">
            <Luggage className="size-[4.6cqw]" strokeWidth={2.3} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[2.85cqw] font-extrabold uppercase leading-none tracking-[0.015em]">
              Bagagem despachada
            </p>
            <p className="mt-[1cqw] font-mono text-[1.7cqw] font-bold uppercase tracking-[0.13em] text-ink/80">
              Categoria demonstrativa
            </p>
          </div>
          <span className="font-mono text-[2.6cqw] font-extrabold">01</span>
        </div>

        <div className="mt-auto border-t border-dashed border-ink/20 pt-[3.5cqw]">
          <DemoBarcode className="h-[14.5cqw] w-full" />
          <div className="mt-[1.7cqw] flex items-center justify-between font-mono text-[1.9cqw] font-bold tracking-[0.11em] text-ink/75">
            <span>FB20 DEMO 0001</span>
            <span>ETQ 001</span>
          </div>
        </div>
      </div>

      <div className="tag-demo-band absolute inset-x-0 bottom-0 flex items-center justify-center bg-ink font-mono font-bold uppercase text-brand">
        <span className="tag-demo-band-dot shrink-0 rounded-full bg-brand" />
        Documento demonstrativo · sem validade
      </div>
    </div>
  );
}
