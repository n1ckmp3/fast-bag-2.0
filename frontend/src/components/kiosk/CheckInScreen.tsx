import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleCheck,
  ClipboardCheck,
  House,
  LoaderCircle,
  Luggage,
  Plane,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getErrorMessage, performCheckIn, printBoardingPass } from '../../lib/api';
import { cn } from '../../lib/cn';
import {
  formatFlightDate,
  formatFlightDayMonth,
  formatFlightTime,
  formatShortDateTime,
} from '../../lib/datetime';
import { revealDelay } from '../../lib/reveal';
import type {
  BoardingPassPrintJobResult,
  IdentifiedReservation,
} from '../../types/api';
import { GolLogo } from '../brand/GolLogo';
import { ErrorNotice } from './ErrorNotice';
import { FlowIndicator } from './FlowIndicator';

interface CheckInScreenProps {
  reservation: IdentifiedReservation;
  /** Avança para a etapa de bagagens com a reserva atualizada (já com check-in). */
  onContinue: (reservation: IdentifiedReservation) => void;
  onBack: () => void;
  onHome: () => void;
}

const DEMO_CHECKS = [
  'Check-in simulado, sem consultar sistemas reais da companhia aérea.',
  'O cartão de embarque é impresso de forma simulada; nenhuma impressora física é acionada.',
  'O registro entra em CheckIns e no histórico desta reserva fictícia.',
  'Nenhuma cobrança é feita e não há venda de bagagem no totem.',
] as const;

type BusyStage = 'checkin' | 'printing' | null;

/**
 * Tela 2 do fluxo — confirmação do check-in e impressão simulada do cartão de
 * embarque (Etapa 3).
 *
 * - Se a reserva ainda não tem check-in, pergunta "Deseja realizar o check-in
 *   da sua reserva?"; ao confirmar, grava o check-in e envia o cartão de
 *   embarque para a impressora simulada.
 * - Reservas com check-in já realizado (ex.: QR Code do cartão de embarque)
 *   não passam por aqui: seguem direto para a etapa de bagagens.
 */
export function CheckInScreen({
  reservation,
  onContinue,
  onBack,
  onHome,
}: CheckInScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  const [current, setCurrent] = useState<IdentifiedReservation>(reservation);
  const [checkInDone, setCheckInDone] = useState(
    reservation.checkIn.status === 'CHECKED_IN',
  );
  const [busy, setBusy] = useState<BusyStage>(null);
  const [checkInError, setCheckInError] = useState<string | null>(null);
  const [printError, setPrintError] = useState<string | null>(null);
  const [job, setJob] = useState<BoardingPassPrintJobResult | null>(null);
  const [printCount, setPrintCount] = useState(0);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [checkInDone]);

  const firstName = current.passengerName.split(' ')[0] ?? current.passengerName;
  const checkingIn = busy === 'checkin';
  const printing = busy === 'printing';
  const hasBaggage = current.baggage.totalContracted > 0;

  const flightFields = [
    { label: 'Voo', value: current.flightNumber },
    { label: 'Data', value: formatFlightDayMonth(current.departureAt) },
    { label: 'Partida', value: formatFlightTime(current.departureAt) },
    { label: 'Poltrona', value: current.seat ?? '—' },
  ];

  async function runBoardingPassPrint(bookingCode: string) {
    setBusy('printing');
    setPrintError(null);

    try {
      const result = await printBoardingPass(bookingCode);
      setJob(result.job);
      setPrintCount(result.printCount);
      setCurrent(result.reservation);
    } catch (failure) {
      setPrintError(
        getErrorMessage(
          failure,
          'Não foi possível imprimir o cartão de embarque. Tente novamente.',
        ),
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleConfirm() {
    if (busy || checkInDone) {
      return;
    }

    setBusy('checkin');
    setCheckInError(null);

    let updated: IdentifiedReservation;

    try {
      updated = await performCheckIn(current.bookingCode);
    } catch (failure) {
      setCheckInError(
        getErrorMessage(
          failure,
          'Não foi possível confirmar o check-in. Tente novamente.',
        ),
      );
      setBusy(null);
      return;
    }

    setCurrent(updated);
    setCheckInDone(true);
    await runBoardingPassPrint(updated.bookingCode);
  }

  return (
    <section aria-labelledby="checkin-title" className="flex flex-1 flex-col py-1 lg:py-3">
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

      <FlowIndicator current={2} className="reveal mt-2.5" />

      <div
        className="reveal mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2"
        style={revealDelay(70)}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-md bg-brand px-2 py-1 font-mono text-[10px] font-extrabold uppercase leading-none tracking-[0.14em] text-ink">
              Etapa 02 · Check-in
            </span>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-muted sm:text-[11px]">
              Confirmação e cartão de embarque
            </span>
          </div>

          <h1
            id="checkin-title"
            ref={headingRef}
            tabIndex={-1}
            className="mt-2.5 text-[28px] font-extrabold leading-[1.02] tracking-[-0.045em] text-ink outline-none sm:text-[36px] xl:text-[42px] 2xl:text-[46px]"
          >
            {checkInDone
              ? `Check-in confirmado, ${firstName}!`
              : 'Deseja realizar o check-in da sua reserva?'}
          </h1>

          <p className="mt-2 max-w-[760px] text-[14px] leading-relaxed text-muted xl:text-[15px]">
            {checkInDone
              ? 'O check-in foi registrado e o cartão de embarque foi enviado para a impressão simulada. Depois, você decide se precisa despachar bagagem.'
              : `Confira os dados do voo de ${firstName}. Ao confirmar, o check-in é registrado e o cartão de embarque é enviado para a impressão simulada.`}
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
          <ClipboardCheck className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
          {checkInDone ? 'Check-in realizado' : 'Check-in pendente'}
        </span>
      </div>

      <div className="mt-4 grid flex-1 grid-cols-1 items-start gap-4 lg:mt-5 lg:grid-cols-[minmax(0,1.14fr)_minmax(0,0.86fr)] xl:gap-5">
        <div className="flex min-w-0 flex-col gap-3.5">
          {/* Cartão de embarque demonstrativo */}
          <article
            aria-label={`Cartão de embarque demonstrativo de ${current.passengerName}`}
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
                  Localizador {current.bookingCode}
                </span>
              </div>

              <div className="mt-5 sm:mt-6">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-ink/80">
                  Passageiro
                </p>
                <p className="mt-1 text-[26px] font-extrabold uppercase leading-[0.98] tracking-[-0.04em] sm:text-[32px] xl:text-[36px] 2xl:text-[40px]">
                  {current.passengerName}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between gap-3 sm:gap-5">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-ink/80">
                    Origem
                  </p>
                  <p className="mt-1 text-[46px] font-extrabold leading-[0.85] tracking-[-0.07em] sm:text-[56px] xl:text-[62px]">
                    {current.origin.code}
                  </p>
                  <p className="mt-2 truncate text-[12px] font-bold text-ink/80 sm:text-[13px]">
                    {current.origin.city}
                  </p>
                </div>

                <div
                  className="flex min-w-0 flex-1 flex-col items-center px-1"
                  aria-hidden="true"
                >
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
                  <p className="mt-1 text-[46px] font-extrabold leading-[0.85] tracking-[-0.07em] sm:text-[56px] xl:text-[62px]">
                    {current.destination.code}
                  </p>
                  <p className="mt-2 truncate text-[12px] font-bold text-ink/80 sm:text-[13px]">
                    {current.destination.city}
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

              <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-dashed border-ink/25 pt-3.5">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-ink/80">
                  {formatFlightDate(current.departureAt)}
                </p>
                <p className="flex items-start gap-2 text-[11.5px] leading-snug text-ink/80">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>
                    Cenário: <strong className="font-extrabold text-ink">{current.demoScenario}</strong>
                  </span>
                </p>
              </div>
            </div>
          </article>

          {/* O que acontece nesta etapa */}
          <div
            className="reveal grid grid-cols-1 gap-2.5 sm:grid-cols-2"
            style={revealDelay(200)}
          >
            <div className="flex items-start gap-3 rounded-2xl border border-line bg-white px-4 py-3.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand text-ink">
                <ClipboardCheck className="size-[18px]" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-extrabold leading-tight text-ink">
                  {checkInDone ? 'Check-in registrado' : 'Confirmação registrada'}
                </p>
                <p className="mt-1 text-[11.5px] leading-snug text-muted">
                  {checkInDone
                    ? `Horário do check-in: ${
                        current.checkIn.checkedInAt
                          ? formatShortDateTime(current.checkIn.checkedInAt)
                          : '—'
                      }.`
                    : 'Ao confirmar, o horário do check-in é gravado na base de demonstração.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-line bg-white px-4 py-3.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ink text-brand">
                <Printer className="size-[18px]" strokeWidth={2.2} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-extrabold leading-tight text-ink">
                  {job
                    ? 'Cartão de embarque impresso'
                    : printError
                      ? 'Impressão pendente'
                      : checkInDone
                        ? 'Cartão de embarque'
                        : 'Cartão de embarque simulado'}
                </p>
                <p className="mt-1 text-[11.5px] leading-snug text-muted">
                  {job
                    ? `Job ${job.jobId} · ${printCount} ${printCount === 1 ? 'via simulada' : 'vias simuladas'}.`
                    : printError
                      ? 'Tente novamente na tela ao lado ou reimprima na conclusão.'
                      : checkInDone
                        ? 'Imprima o cartão ou reimprima depois, na tela de conclusão.'
                        : 'Junto com o check-in, o cartão vai para a impressão simulada.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Ação de check-in e cartão de embarque */}
        <div
          className="reveal flex min-w-0 flex-col gap-4 rounded-[28px] bg-ink p-5 text-white shadow-[0_26px_60px_-34px_rgba(15,16,13,0.75)] sm:p-6 xl:rounded-[32px] xl:p-7"
          style={revealDelay(240)}
        >
          {checkInDone ? (
            <>
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-brand">
                  <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
                  Check-in confirmado
                </span>

                <span
                  className="mt-4 flex size-16 items-center justify-center rounded-[22px] bg-brand text-ink shadow-[0_6px_0_0_#b8480a,0_22px_36px_-18px_rgba(184,72,10,0.8)]"
                  aria-hidden="true"
                >
                  <CircleCheck className="size-8" strokeWidth={2.3} />
                </span>

                <p
                  role="status"
                  className="mt-4 text-[23px] font-extrabold leading-tight tracking-[-0.03em] xl:text-[26px]"
                >
                  Check-in confirmado!
                </p>
                <p className="mt-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-brand">
                  {current.checkIn.checkedInAt
                    ? `Realizado em ${formatShortDateTime(current.checkIn.checkedInAt)}`
                    : 'Registro concluído'}
                </p>
                <p className="mt-3 text-[13px] leading-relaxed text-white/80">
                  {printing
                    ? 'Enviando o cartão de embarque para a impressão simulada...'
                    : job
                      ? 'O cartão de embarque foi enviado para a impressão simulada. Depois, você decide se precisa despachar bagagem.'
                      : printError
                        ? 'A impressão do cartão falhou, mas o check-in está confirmado. Tente novamente ou reimprima na tela de conclusão.'
                        : 'Imprima o cartão de embarque ou siga para a próxima etapa; a reimpressão fica disponível no fim do atendimento.'}
                </p>
              </div>

              <div aria-live="polite">
                {printing ? (
                  <div
                    role="status"
                    className="rounded-[18px] border border-white/15 bg-white/[0.05] px-4 py-3.5 text-[12.5px] leading-snug text-white/85"
                  >
                    <p className="flex items-center gap-2.5">
                      <LoaderCircle className="size-4 animate-spin text-brand" aria-hidden="true" />
                      Imprimindo o cartão de embarque (simulado)...
                    </p>
                  </div>
                ) : printError ? (
                  <div className="flex flex-col gap-2">
                    <ErrorNotice
                      message={printError}
                      tone="dark"
                      onRetry={() => void runBoardingPassPrint(current.bookingCode)}
                      retrying={printing}
                    />
                    <p className="text-[11.5px] leading-snug text-white/70">
                      O check-in já está confirmado. Você também pode reimprimir o cartão na
                      tela de conclusão.
                    </p>
                  </div>
                ) : job ? (
                  <div className="rounded-[18px] border border-white/15 bg-white/[0.05] px-4 py-3.5 text-[12.5px] leading-snug text-white/85">
                    <p className="flex items-start gap-2.5">
                      <CircleCheck
                        className="mt-0.5 size-4 shrink-0 text-brand"
                        strokeWidth={2.4}
                        aria-hidden="true"
                      />
                      <span>{job.message}</span>
                    </p>
                    <p className="mt-2 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-brand">
                      Job {job.jobId} · {formatShortDateTime(job.printedAt)} · {printCount}{' '}
                      {printCount === 1 ? 'via simulada' : 'vias simuladas'}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-[18px] border border-white/15 bg-white/[0.05] px-4 py-3.5 text-[12.5px] leading-snug text-white/85">
                    <p className="flex items-start gap-2.5">
                      <Printer
                        className="mt-0.5 size-4 shrink-0 text-brand"
                        strokeWidth={2.3}
                        aria-hidden="true"
                      />
                      <span>O cartão de embarque ainda não foi impresso neste totem.</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => void runBoardingPassPrint(current.bookingCode)}
                      disabled={printing}
                      className="mt-2.5 inline-flex h-10 items-center gap-2 rounded-[12px] bg-white/10 px-3.5 text-[12px] font-bold text-white transition-colors hover:bg-white/15 disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                    >
                      <Printer className="size-4" strokeWidth={2.3} aria-hidden="true" />
                      Imprimir cartão de embarque
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => onContinue(current)}
                  disabled={printing}
                  className={cn(
                    'group inline-flex h-16 w-full items-center justify-between gap-3 rounded-[18px] bg-brand pl-5 pr-2.5 text-left text-ink transition-[transform,background-color] duration-200 hover:bg-brand-hover active:translate-y-0.5 disabled:cursor-wait disabled:opacity-80 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink',
                  )}
                >
                  <span className="flex flex-col">
                    <span className="text-[15px] font-extrabold uppercase leading-tight tracking-[0.02em]">
                      Continuar para bagagens
                    </span>
                    <span className="mt-1 text-[11.5px] font-semibold leading-none text-ink/90">
                      {printing ? 'Aguarde a impressão simulada' : 'A seguir: você decide se precisa despachar'}
                    </span>
                  </span>
                  <span
                    className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-ink text-brand"
                    aria-hidden="true"
                  >
                    <ArrowRight
                      className="size-5 transition-transform duration-200 group-hover:translate-x-0.5"
                      strokeWidth={2.4}
                    />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onBack}
                  disabled={printing}
                  className="inline-flex h-12 w-full items-center justify-center rounded-[14px] border border-white/20 px-4 text-[13px] font-bold text-white transition-colors duration-150 hover:bg-white/10 disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                >
                  Voltar à identificação
                </button>
              </div>

              <p className="flex items-start gap-2 text-[11.5px] leading-snug text-white/75">
                <Luggage className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                {hasBaggage
                  ? 'Na próxima tela você informa se precisa despachar as bagagens incluídas na reserva.'
                  : 'Esta reserva não tem bagagens contratadas; na próxima tela você conclui o atendimento.'}
              </p>
            </>
          ) : (
            <>
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-brand">
                  <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
                  Próxima etapa · Check-in
                </span>
                <h2 className="mt-3 text-[24px] font-extrabold leading-tight tracking-[-0.03em] xl:text-[27px]">
                  Tudo certo para fazer o check-in?
                </h2>
                <p className="mt-2 text-[13px] leading-relaxed text-white/80">
                  Ao confirmar, o check-in desta reserva fictícia é gravado na base de
                  demonstração e o cartão de embarque é enviado para a impressão simulada.
                </p>

                <ul className="mt-5 grid gap-2.5">
                  {DEMO_CHECKS.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-[12.5px] leading-snug text-white/80"
                    >
                      <span
                        className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand text-ink"
                        aria-hidden="true"
                      >
                        <Check className="size-3" strokeWidth={3.2} />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-col gap-2.5">
                {checkInError ? (
                  <ErrorNotice
                    message={checkInError}
                    tone="dark"
                    onRetry={() => void handleConfirm()}
                    retrying={checkingIn}
                  />
                ) : null}

                <button
                  type="button"
                  onClick={() => void handleConfirm()}
                  disabled={busy !== null || checkInDone}
                  className={cn(
                    'group inline-flex h-16 w-full items-center justify-between gap-3 rounded-[18px] bg-brand pl-5 pr-2.5 text-left text-ink transition-[transform,background-color] duration-200 hover:bg-brand-hover active:translate-y-0.5 disabled:cursor-wait disabled:opacity-85 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink',
                  )}
                >
                  <span className="flex flex-col">
                    <span className="text-[15px] font-extrabold uppercase leading-tight tracking-[0.02em]">
                      {checkingIn
                        ? 'Confirmando check-in...'
                        : printing
                          ? 'Imprimindo cartão de embarque...'
                          : 'Sim, fazer check-in e imprimir'}
                    </span>
                    <span className="mt-1 text-[11.5px] font-semibold leading-none text-ink/90">
                      {checkingIn
                        ? 'Aguarde um instante'
                        : printing
                          ? 'Impressão simulada em andamento'
                          : 'Check-in + cartão de embarque'}
                    </span>
                  </span>
                  <span
                    className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-ink text-brand"
                    aria-hidden="true"
                  >
                    {checkingIn || printing ? (
                      <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                    ) : (
                      <ArrowRight
                        className="size-5 transition-transform duration-200 group-hover:translate-x-0.5"
                        strokeWidth={2.4}
                      />
                    )}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onBack}
                  disabled={busy !== null}
                  className="inline-flex h-12 w-full items-center justify-center rounded-[14px] border border-white/20 px-4 text-[13px] font-bold text-white transition-colors duration-150 hover:bg-white/10 disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                >
                  Não, voltar à identificação
                </button>
              </div>

              <p className="flex items-start gap-2 text-[11.5px] leading-snug text-white/75">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                Ambiente de demonstração: nenhum sistema real da GOL é consultado.
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
