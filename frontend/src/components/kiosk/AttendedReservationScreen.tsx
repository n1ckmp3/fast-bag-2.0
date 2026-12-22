import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CircleCheck,
  House,
  Lock,
  Plane,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import {
  formatFlightDate,
  formatFlightDayMonth,
  formatFlightTime,
  formatShortDateTime,
} from '../../lib/datetime';
import { revealDelay } from '../../lib/reveal';
import type { IdentifiedReservation } from '../../types/api';
import { GolLogo } from '../brand/GolLogo';

interface AttendedReservationScreenProps {
  reservation: IdentifiedReservation;
  onBack: () => void;
  onHome: () => void;
}

/**
 * Tela de reserva já atendida — cada reserva pode passar pelo atendimento uma
 * única vez no totem. Impede que outra pessoa use o mesmo código de reserva
 * para refazer o atendimento ou reimprimir cartão/etiquetas.
 */
export function AttendedReservationScreen({
  reservation,
  onBack,
  onHome,
}: AttendedReservationScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  const firstName = reservation.passengerName.split(' ')[0] ?? reservation.passengerName;
  const completedAt = reservation.attendance.completedAt;

  const flightFields = [
    { label: 'Voo', value: reservation.flightNumber },
    { label: 'Data', value: formatFlightDayMonth(reservation.departureAt) },
    { label: 'Partida', value: formatFlightTime(reservation.departureAt) },
    { label: 'Poltrona', value: reservation.seat ?? '—' },
  ];

  return (
    <section aria-labelledby="attended-title" className="flex flex-1 flex-col py-1 lg:py-3">
      <div
        className="reveal flex flex-wrap items-center justify-between gap-2"
        style={revealDelay(20)}
      >
        <button type="button" onClick={onBack} className="btn-ghost">
          <ArrowLeft className="size-4" strokeWidth={2.4} aria-hidden="true" />
          Voltar à identificação
        </button>
        <button type="button" onClick={onHome} className="btn-ghost">
          <House className="size-4" strokeWidth={2.3} aria-hidden="true" />
          Início
        </button>
      </div>

      <div
        className="reveal mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 lg:mt-5"
        style={revealDelay(70)}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-md bg-ink px-2 py-1 font-mono text-[10px] font-extrabold uppercase leading-none tracking-[0.14em] text-brand">
              Atendimento único
            </span>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-muted sm:text-[11px]">
              Reserva já atendida
            </span>
          </div>

          <h1
            id="attended-title"
            ref={headingRef}
            tabIndex={-1}
            className="mt-2.5 text-[28px] font-extrabold leading-[1.02] tracking-[-0.045em] text-ink outline-none sm:text-[36px] xl:text-[42px] 2xl:text-[46px]"
          >
            Reserva de {firstName}.
          </h1>

          <p className="mt-2 max-w-[700px] text-[14px] leading-relaxed text-muted xl:text-[15px]">
            Esta reserva já passou pelo atendimento neste totem. Cada reserva pode ser atendida
            uma única vez — inclusive pelo código da reserva.
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
          <UserRound className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
          {reservation.isDemo ? 'Reserva fictícia' : 'Reserva'}
        </span>
      </div>

      <div className="mt-4 grid flex-1 grid-cols-1 items-start gap-4 lg:mt-5 lg:grid-cols-[minmax(0,1.28fr)_minmax(0,0.72fr)] xl:gap-5">
        {/* Cartão de embarque demonstrativo */}
        <article
          aria-label={`Cartão de embarque demonstrativo de ${reservation.passengerName}`}
          className="reveal relative overflow-hidden rounded-[28px] bg-brand text-ink shadow-[0_26px_60px_-32px_rgba(15,16,13,0.5)] xl:rounded-[34px]"
          style={revealDelay(140)}
        >
          <div
            aria-hidden="true"
            className="stripe-band pointer-events-none absolute inset-0 opacity-80"
          />

          <div className="relative flex flex-col p-5 sm:p-7 xl:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center rounded-[13px] bg-white px-3 py-2.5 shadow-[0_12px_24px_-16px_rgba(15,16,13,0.55)] sm:rounded-[15px]">
                  <GolLogo className="h-[22px] sm:h-[26px] xl:h-[28px]" />
                </span>
                <div>
                  <p className="font-mono text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-ink/80">
                    Cartão de embarque · demonstração
                  </p>
                  <p className="text-[14px] font-extrabold uppercase leading-tight tracking-[0.03em]">
                    Fast Bag 2.0 · Protótipo
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 font-mono text-[10px] font-extrabold uppercase tracking-[0.14em] text-brand">
                Localizador {reservation.bookingCode}
              </span>
            </div>

            <div className="mt-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 sm:mt-6">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-ink/80">
                  Passageiro
                </p>
                <p className="mt-1 text-[26px] font-extrabold uppercase leading-[0.98] tracking-[-0.04em] sm:text-[32px] xl:text-[36px] 2xl:text-[40px]">
                  {reservation.passengerName}
                </p>
              </div>

              <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-ink px-3.5 py-2 font-mono text-[10px] font-extrabold uppercase tracking-[0.12em] text-brand">
                <CircleCheck className="size-4" strokeWidth={2.4} aria-hidden="true" />
                Atendimento concluído
              </span>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 sm:mt-6 sm:gap-5">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-ink/80">
                  Origem
                </p>
                <p className="mt-1 text-[46px] font-extrabold leading-[0.85] tracking-[-0.07em] sm:text-[58px] xl:text-[66px] 2xl:text-[72px]">
                  {reservation.origin.code}
                </p>
                <p className="mt-2 truncate text-[12px] font-bold text-ink/80 sm:text-[13px]">
                  {reservation.origin.city}
                </p>
              </div>

              <div className="flex min-w-0 flex-1 flex-col items-center px-1" aria-hidden="true">
                <span className="h-px w-full border-t border-dashed border-ink/35" />
                <span className="my-2 flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-brand sm:size-12">
                  <Plane className="size-5 rotate-45 sm:size-6" strokeWidth={2.2} />
                </span>
                <span className="h-px w-full border-t border-dashed border-ink/35" />
              </div>

              <div className="min-w-0 text-right">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-ink/80">
                  Destino
                </p>
                <p className="mt-1 text-[46px] font-extrabold leading-[0.85] tracking-[-0.07em] sm:text-[58px] xl:text-[66px] 2xl:text-[72px]">
                  {reservation.destination.code}
                </p>
                <p className="mt-2 truncate text-[12px] font-bold text-ink/80 sm:text-[13px]">
                  {reservation.destination.city}
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-[18px] bg-ink/10 sm:grid-cols-4">
              {flightFields.map((field) => (
                <div key={field.label} className="bg-white/92 px-4 py-3 xl:px-5 xl:py-3.5">
                  <p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-muted">
                    {field.label}
                  </p>
                  <p className="mt-1.5 text-[19px] font-extrabold leading-none tracking-[-0.03em] text-ink xl:text-[21px]">
                    {field.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-dashed border-ink/25 pt-4">
              <p className="flex items-start gap-2 text-[11.5px] leading-snug text-ink/80">
                <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>
                  Cenário de demonstração:{' '}
                  <strong className="font-extrabold text-ink">{reservation.demoScenario}</strong>
                </span>
              </p>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink/80">
                {formatFlightDate(reservation.departureAt)}
              </p>
            </div>
          </div>
        </article>

        <div className="flex min-w-0 flex-col gap-4">
          {/* Motivo do bloqueio */}
          <div
            className="reveal rounded-[26px] border border-line bg-white p-5 sm:p-6"
            style={revealDelay(200)}
          >
            <div className="flex items-start gap-3.5">
              <span
                className="flex size-12 shrink-0 items-center justify-center rounded-[16px] bg-ink text-brand"
                aria-hidden="true"
              >
                <Lock className="size-6" strokeWidth={2.3} />
              </span>

              <div className="min-w-0">
                <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
                  Situação da reserva
                </p>
                <h2 className="mt-1 text-[19px] font-extrabold leading-tight tracking-[-0.025em] text-ink xl:text-[21px]">
                  Atendimento já concluído
                </h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
                  Esta reserva já foi atendida neste totem e não pode ser atendida novamente.
                  Para uma nova via do cartão de embarque ou das etiquetas, procure o balcão de
                  atendimento.
                </p>
              </div>
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-2.5">
              <div className="rounded-[16px] bg-canvas px-3.5 py-3">
                <dt className="font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-muted">
                  Atendimento
                </dt>
                <dd className="mt-1.5 flex items-center gap-2 text-[13.5px] font-extrabold text-ink">
                  <span className="size-2 shrink-0 rounded-full bg-brand-strong" aria-hidden="true" />
                  Concluído
                </dd>
                <dd className="mt-1 text-[11.5px] leading-snug text-muted">
                  {completedAt ? formatShortDateTime(completedAt) : 'Encerrado no totem'}
                </dd>
              </div>

              <div className="rounded-[16px] bg-canvas px-3.5 py-3">
                <dt className="font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-muted">
                  Novo atendimento
                </dt>
                <dd className="mt-1.5 flex items-center gap-2 text-[13.5px] font-extrabold text-ink">
                  <span className="size-2 shrink-0 rounded-full bg-danger" aria-hidden="true" />
                  Bloqueado
                </dd>
                <dd className="mt-1 text-[11.5px] leading-snug text-muted">
                  Atendimento único por reserva
                </dd>
              </div>
            </dl>

            <p className="mt-4 flex items-start gap-2 rounded-[14px] border border-brand/35 bg-brand-soft px-3.5 py-2.5 text-[11.5px] leading-snug text-ink">
              <BadgeCheck className="mt-0.5 size-4 shrink-0 text-brand-deep" aria-hidden="true" />
              <span>
                Por segurança, o código desta reserva não libera um novo atendimento, cartão de
                embarque ou etiquetas.
              </span>
            </p>
          </div>

          {/* Próximo passo */}
          <div
            className="reveal flex flex-1 flex-col justify-between gap-5 rounded-[26px] bg-ink p-5 text-white sm:p-6"
            style={revealDelay(260)}
          >
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-brand">
                <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
                O que fazer agora?
              </p>
              <h2 className="mt-3 text-[21px] font-extrabold leading-tight tracking-[-0.03em] xl:text-[23px]">
                Atendimento encerrado
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-white/75">
                Volte à identificação para consultar outra reserva ou procure o balcão de
                atendimento da companhia aérea.
              </p>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onBack}
                className="group inline-flex h-14 w-full items-center justify-between gap-3 rounded-[16px] bg-brand pl-5 pr-3 text-left text-[14px] font-extrabold uppercase tracking-[0.02em] text-ink transition-[transform,background-color] duration-200 hover:bg-brand-hover active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
              >
                Identificar outra reserva
                <span
                  className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-ink text-brand"
                  aria-hidden="true"
                >
                  <ArrowRight
                    className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                    strokeWidth={2.4}
                  />
                </span>
              </button>
              <button
                type="button"
                onClick={onHome}
                className="inline-flex h-12 w-full items-center justify-center rounded-[14px] border border-white/20 px-4 text-[13px] font-bold text-white transition-colors duration-150 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
              >
                Voltar ao início
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
