import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  CircleAlert,
  CircleCheck,
  ClipboardCheck,
  History,
  House,
  LoaderCircle,
  Luggage,
  Plane,
  Printer,
  ShieldCheck,
  Tag,
  Ticket,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  completeAttendance,
  fetchReservationHistory,
  getErrorMessage,
  isAbortError,
  printBaggageTags,
  printBoardingPass,
} from '../../lib/api';
import { cn } from '../../lib/cn';
import {
  formatFlightDate,
  formatFlightDayMonth,
  formatFlightTime,
  formatShortDateTime,
} from '../../lib/datetime';
import { revealDelay } from '../../lib/reveal';
import type { IdentifiedReservation, OperationEvent } from '../../types/api';
import { ErrorNotice } from './ErrorNotice';
import { FlowIndicator } from './FlowIndicator';

interface CompletionScreenProps {
  reservation: IdentifiedReservation;
  onHome: () => void;
  onIdentifyAnother: () => void;
  /** Retorna às bagagens enquanto o atendimento ainda não foi concluído. */
  onBackToBaggage?: () => void;
}

const EVENT_ICONS: Record<string, typeof History> = {
  CHECK_IN_COMPLETED: ClipboardCheck,
  BOARDING_PASS_PRINTED: Ticket,
  TAGS_ISSUED: Tag,
  TAGS_PRINTED: Printer,
  ATTENDANCE_COMPLETED: BadgeCheck,
};

interface HistoryPanelProps {
  events: OperationEvent[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

function HistoryPanel({ events, loading, error, onRetry }: HistoryPanelProps) {
  return (
    <div className="rounded-[26px] border border-line bg-white p-4 shadow-[0_22px_50px_-34px_rgba(15,16,13,0.4)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
            Histórico do atendimento · mais recentes primeiro
          </p>
          <h2 className="mt-1.5 text-[21px] font-extrabold leading-tight tracking-[-0.03em] text-ink">
            Operações registradas
          </h2>
        </div>
        <span className="rounded-full bg-ink px-3 py-1.5 font-mono text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-brand">
          OperationLogs
        </span>
      </div>

      {loading ? (
        <div role="status" className="mt-3 flex items-center gap-2.5 text-[13px] font-semibold text-muted">
          <LoaderCircle className="size-4 animate-spin text-brand-strong" aria-hidden="true" />
          Carregando histórico...
        </div>
      ) : error && events.length === 0 ? (
        <ErrorNotice message={error} onRetry={onRetry} className="mt-4" />
      ) : events.length === 0 ? (
        <p className="mt-4 rounded-[16px] border border-line bg-canvas px-4 py-3.5 text-[12.5px] leading-snug text-muted">
          Nenhuma operação registrada ainda. O check-in e as etiquetas aparecem aqui conforme
          são confirmados.
        </p>
      ) : (
        <>
          {error ? <ErrorNotice message={error} onRetry={onRetry} className="mt-4" /> : null}
          <div
            role="region"
            aria-label="Eventos do histórico"
            tabIndex={0}
            className="history-scroll mt-3 max-h-[220px] overflow-y-auto overscroll-contain rounded-[12px] pr-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-strong/40"
          >
            <ol className="grid gap-2">
              {[...events].reverse().map((event, index) => {
                const Icon = EVENT_ICONS[event.eventType] ?? History;

                return (
                  <li
                    key={`${event.eventType}-${event.createdAt}-${index}`}
                    className="flex items-start gap-3 rounded-[16px] border border-line bg-canvas px-3.5 py-1.5"
                  >
                    <span
                      className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-brand text-ink"
                      aria-hidden="true"
                    >
                      <Icon className="size-[17px]" strokeWidth={2.3} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-extrabold leading-snug text-ink">
                        {event.description}
                      </p>
                      <p className="mt-1 font-mono text-[9.5px] font-bold uppercase tracking-[0.1em] text-muted">
                        {event.eventType} · {formatShortDateTime(event.createdAt)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </>
      )}

      <p className="mt-3 flex items-start gap-2 text-[11.5px] leading-snug text-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-strong" aria-hidden="true" />
        Apenas os eventos desta reserva fictícia são exibidos. Metadados internos não são
        enviados ao totem.
      </p>
    </div>
  );
}

interface ReservationMiniCardProps {
  reservation: IdentifiedReservation;
}

function ReservationMiniCard({ reservation }: ReservationMiniCardProps) {
  return (
    <div className="rounded-[26px] border border-line bg-white p-4 shadow-[0_22px_50px_-34px_rgba(15,16,13,0.4)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
            Reserva fictícia
          </p>
          <h2 className="mt-1.5 text-[21px] font-extrabold leading-tight tracking-[-0.03em] text-ink">
            {reservation.passengerName}
          </h2>
        </div>
        <span className="rounded-full border border-line bg-canvas px-3 py-1.5 font-mono text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink">
          {reservation.bookingCode}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 rounded-[18px] bg-brand px-4 py-3 text-ink">
        <div className="min-w-0">
          <p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-ink/80">
            Origem
          </p>
          <p className="mt-0.5 text-[30px] font-extrabold leading-none tracking-[-0.06em]">
            {reservation.origin.code}
          </p>
        </div>
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-brand"
          aria-hidden="true"
        >
          <Plane className="size-4 rotate-45" strokeWidth={2.3} />
        </span>
        <div className="min-w-0 text-right">
          <p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-ink/80">
            Destino
          </p>
          <p className="mt-0.5 text-[30px] font-extrabold leading-none tracking-[-0.06em]">
            {reservation.destination.code}
          </p>
        </div>
      </div>

      <dl className="mt-2.5 grid grid-cols-2 gap-2 text-[12px] sm:grid-cols-3">
        <div className="rounded-[14px] bg-canvas px-3.5 py-2">
          <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
            Voo
          </dt>
          <dd className="mt-1 font-extrabold text-ink">{reservation.flightNumber}</dd>
        </div>
        <div className="rounded-[14px] bg-canvas px-3.5 py-2">
          <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
            Data
          </dt>
          <dd className="mt-1 font-extrabold text-ink">
            {formatFlightDayMonth(reservation.departureAt)}
          </dd>
        </div>
        <div className="rounded-[14px] bg-canvas px-3.5 py-2">
          <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
            Partida
          </dt>
          <dd className="mt-1 font-extrabold text-ink">
            {formatFlightTime(reservation.departureAt)}
          </dd>
        </div>
        <div className="rounded-[14px] bg-canvas px-3.5 py-2">
          <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
            Poltrona
          </dt>
          <dd className="mt-1 font-extrabold text-ink">{reservation.seat ?? '—'}</dd>
        </div>
        <div className="col-span-2 rounded-[14px] bg-canvas px-3.5 py-2">
          <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
            Partida prevista
          </dt>
          <dd className="mt-1 font-extrabold text-ink">
            {formatFlightDate(reservation.departureAt)}
          </dd>
        </div>
      </dl>
    </div>
  );
}

export type ReprintKind = 'boarding-pass' | 'tags';

interface ReprintFeedback {
  kind: ReprintKind;
  jobId: string;
  printedAt: string;
  message: string;
}

interface ReprintPanelProps {
  tone: 'light' | 'dark';
  boardingPassCount: number;
  tagsIssued: boolean;
  tagsPrinted: boolean;
  busy: ReprintKind | null;
  notice: ReprintFeedback | null;
  error: { kind: ReprintKind; message: string } | null;
  onReprint: (kind: ReprintKind) => void;
}

/** Reimpressão simulada do cartão de embarque e das etiquetas emitidas. */
function ReprintPanel({
  tone,
  boardingPassCount,
  tagsIssued,
  tagsPrinted,
  busy,
  notice,
  error,
  onReprint,
}: ReprintPanelProps) {
  const dark = tone === 'dark';

  const buttonClass = cn(
    'inline-flex h-11 items-center gap-2 rounded-[13px] border px-3.5 text-[12px] font-bold transition-colors disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-offset-2',
    dark
      ? 'border-white/20 bg-white/[0.06] text-white hover:bg-white/15 focus-visible:ring-brand/45 focus-visible:ring-offset-ink'
      : 'border-line bg-white text-ink hover:border-ink/40 hover:bg-brand-soft focus-visible:ring-brand-strong/70 focus-visible:ring-offset-canvas',
  );

  return (
    <div
      className={cn(
        'rounded-[18px] border px-4 py-3.5',
        dark ? 'border-white/15 bg-white/[0.05]' : 'border-line bg-canvas',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              'flex size-9 shrink-0 items-center justify-center rounded-[12px]',
              dark ? 'bg-brand text-ink' : 'bg-ink text-brand',
            )}
            aria-hidden="true"
          >
            <Printer className="size-[17px]" strokeWidth={2.3} />
          </span>
          <div className="min-w-0">
            <p
              className={cn(
                'text-[13px] font-extrabold leading-tight',
                dark ? 'text-white' : 'text-ink',
              )}
            >
              Problema na impressão?
            </p>
            <p
              className={cn(
                'mt-0.5 text-[11.5px] leading-snug',
                dark ? 'text-white/70' : 'text-muted',
              )}
            >
              Reimprima o cartão de embarque ou as etiquetas simuladas, sem custo.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onReprint('boarding-pass')}
            disabled={busy !== null}
            className={buttonClass}
          >
            {busy === 'boarding-pass' ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Ticket className="size-4" strokeWidth={2.3} aria-hidden="true" />
            )}
            {busy === 'boarding-pass'
              ? 'Reimprimindo cartão...'
              : boardingPassCount > 0
                ? 'Reimprimir cartão de embarque'
                : 'Imprimir cartão de embarque'}
          </button>

          {tagsIssued ? (
            <button
              type="button"
              onClick={() => onReprint('tags')}
              disabled={busy !== null}
              className={buttonClass}
            >
              {busy === 'tags' ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Tag className="size-4" strokeWidth={2.3} aria-hidden="true" />
              )}
              {busy === 'tags'
                ? 'Reimprimindo etiquetas...'
                : tagsPrinted
                  ? 'Reimprimir etiquetas'
                  : 'Imprimir etiquetas'}
            </button>
          ) : null}
        </div>
      </div>

      <div aria-live="polite">
        {notice ? (
          <p
            role="status"
            className={cn(
              'mt-3 flex items-start gap-2 text-[11.5px] leading-snug',
              dark ? 'text-white/80' : 'text-muted',
            )}
          >
            <CircleCheck
              className={cn('mt-0.5 size-4 shrink-0', dark ? 'text-brand' : 'text-brand-strong')}
              strokeWidth={2.4}
              aria-hidden="true"
            />
            <span>
              {notice.message}{' '}
              <span
                className={cn(
                  'font-mono text-[10px] font-bold uppercase tracking-[0.08em]',
                  dark ? 'text-brand' : 'text-muted',
                )}
              >
                Job {notice.jobId} · {formatShortDateTime(notice.printedAt)}
              </span>
            </span>
          </p>
        ) : null}

        {error ? (
          <ErrorNotice
            message={error.message}
            tone={tone}
            onRetry={() => onReprint(error.kind)}
            retrying={busy === error.kind}
            className="mt-3"
          />
        ) : null}
      </div>
    </div>
  );
}

/**
 * Tela 4 do fluxo — resumo, histórico (`OperationLogs`), reimpressão simulada
 * do cartão de embarque/etiquetas e conclusão do atendimento (Etapa 6).
 * O encerramento só é confirmado após o `POST` de conclusão; se a reserva já
 * tiver sido concluída, o estado vem do histórico.
 */
export function CompletionScreen({
  reservation,
  onHome,
  onIdentifyAnother,
  onBackToBaggage,
}: CompletionScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const code = reservation.bookingCode;

  const [history, setHistory] = useState<OperationEvent[] | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [completedAt, setCompletedAt] = useState<string | null>(null);
  const [completing, setCompleting] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [reprintBusy, setReprintBusy] = useState<ReprintKind | null>(null);
  const [reprintNotice, setReprintNotice] = useState<ReprintFeedback | null>(null);
  const [reprintError, setReprintError] = useState<{
    kind: ReprintKind;
    message: string;
  } | null>(null);

  const loadHistory = useCallback(
    async (signal?: AbortSignal, options: { silent?: boolean } = {}) => {
      if (!options.silent) {
        setHistoryLoading(true);
      }
      setHistoryError(null);

      try {
        const data = await fetchReservationHistory(code, signal);
        setHistory(data.events);
      } catch (failure) {
        if (isAbortError(failure)) {
          return;
        }
        setHistoryError(
          getErrorMessage(
            failure,
            'Não foi possível carregar o histórico do atendimento. Tente novamente.',
          ),
        );
      } finally {
        if (!options.silent && !signal?.aborted) {
          setHistoryLoading(false);
        }
      }
    },
    [code],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadHistory(controller.signal);
    return () => controller.abort();
  }, [loadHistory]);

  const events = history ?? [];
  const completionFromHistory = events.find(
    (event) => event.eventType === 'ATTENDANCE_COMPLETED',
  );
  const effectiveCompletedAt = completedAt ?? completionFromHistory?.createdAt ?? null;
  const completed = effectiveCompletedAt !== null;

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [completed]);

  const firstName = reservation.passengerName.split(' ')[0] ?? reservation.passengerName;
  const baggage = reservation.baggage;
  const totalContracted = baggage.totalContracted;
  const totalDispatched = baggage.totalDispatched;
  const hasBaggage = totalContracted > 0;
  const printEvents = events.filter((event) => event.eventType === 'TAGS_PRINTED');
  const printed = printEvents.length > 0;
  const boardingPassPrintCount = events.filter(
    (event) => event.eventType === 'BOARDING_PASS_PRINTED',
  ).length;
  const canGoBack = !completed && hasBaggage && Boolean(onBackToBaggage);
  const checkedInAt = reservation.checkIn.checkedInAt;

  async function handleComplete() {
    if (completing || completed) {
      return;
    }

    setCompleting(true);
    setCompleteError(null);

    try {
      const result = await completeAttendance(code);
      setCompletedAt(result.completedAt);
      setHistory((previous) => {
        const base = previous ?? [];
        if (base.some((event) => event.eventType === 'ATTENDANCE_COMPLETED')) {
          return base;
        }
        return [
          ...base,
          {
            eventType: 'ATTENDANCE_COMPLETED',
            description: 'Atendimento concluído no totem.',
            createdAt: result.completedAt,
          },
        ];
      });
      void loadHistory(undefined, { silent: true });
    } catch (failure) {
      setCompleteError(
        getErrorMessage(failure, 'Não foi possível concluir o atendimento. Tente novamente.'),
      );
    } finally {
      setCompleting(false);
    }
  }

  async function handleReprint(kind: ReprintKind) {
    if (reprintBusy || completing) {
      return;
    }

    setReprintBusy(kind);
    setReprintError(null);

    try {
      if (kind === 'boarding-pass') {
        const result = await printBoardingPass(code);
        setReprintNotice({
          kind,
          jobId: result.job.jobId,
          printedAt: result.job.printedAt,
          message: result.job.message,
        });
        setHistory((previous) => [
          ...(previous ?? []),
          {
            eventType: 'BOARDING_PASS_PRINTED',
            description: 'Cartão de embarque enviado para impressão simulada.',
            createdAt: result.job.printedAt,
          },
        ]);
      } else {
        const result = await printBaggageTags(code);
        const count = result.tags.length;
        const label = count === 1 ? 'etiqueta' : 'etiquetas';
        setReprintNotice({
          kind,
          jobId: result.job.jobId,
          printedAt: result.job.printedAt,
          message: result.job.message,
        });
        setHistory((previous) => [
          ...(previous ?? []),
          {
            eventType: 'TAGS_PRINTED',
            description: `Etiquetas enviadas para impressão simulada (${count} ${label}).`,
            createdAt: result.job.printedAt,
          },
        ]);
      }
      void loadHistory(undefined, { silent: true });
    } catch (failure) {
      setReprintError({
        kind,
        message: getErrorMessage(
          failure,
          kind === 'boarding-pass'
            ? 'Não foi possível reimprimir o cartão de embarque. Tente novamente.'
            : 'Não foi possível reimprimir as etiquetas. Tente novamente.',
        ),
      });
    } finally {
      setReprintBusy(null);
    }
  }

  return (
    <section aria-labelledby="completion-title" className="flex flex-1 flex-col py-1 lg:py-2">
      <div
        className="reveal flex flex-wrap items-center justify-between gap-2"
        style={revealDelay(20)}
      >
        {canGoBack && onBackToBaggage ? (
          <button type="button" onClick={onBackToBaggage} className="btn-ghost">
            <ArrowLeft className="size-4" strokeWidth={2.4} aria-hidden="true" />
            Voltar às bagagens
          </button>
        ) : (
          <span aria-hidden="true" />
        )}
        <button type="button" onClick={onHome} className="btn-ghost">
          <House className="size-4" strokeWidth={2.3} aria-hidden="true" />
          Início
        </button>
      </div>

      <FlowIndicator current={4} className="reveal mt-2" />

      <div
        className="reveal mt-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2"
        style={revealDelay(70)}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-md bg-brand px-2 py-1 font-mono text-[10px] font-extrabold uppercase leading-none tracking-[0.14em] text-ink">
              Etapa 04 · Conclusão
            </span>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-muted sm:text-[11px]">
              Fim do atendimento
            </span>
          </div>

          <h1
            id="completion-title"
            ref={headingRef}
            tabIndex={-1}
            className="mt-2.5 text-[28px] font-extrabold leading-[1.02] tracking-[-0.045em] text-ink outline-none sm:text-[36px] xl:text-[42px] 2xl:text-[46px]"
          >
            {completed ? `Atendimento concluído, ${firstName}.` : `Tudo pronto, ${firstName}?`}
          </h1>

          <p className="mt-2 max-w-[760px] text-[14px] leading-relaxed text-muted xl:text-[15px]">
            {completed
              ? 'Seu atendimento neste totem foi encerrado. Guarde suas etiquetas demonstrativas e siga viagem.'
              : 'Confira o resumo do atendimento, consulte o histórico registrado e conclua no totem.'}
          </p>
        </div>

        <span
          className={cn(
            'inline-flex items-center gap-2 rounded-full border px-3.5 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em]',
            completed
              ? 'border-line bg-white text-ink'
              : 'border-line bg-white text-muted',
          )}
        >
          {completed ? (
            <CircleCheck className="size-3.5 text-brand-strong" strokeWidth={2.5} aria-hidden="true" />
          ) : (
            <ClipboardCheck className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
          )}
          {completed ? 'Atendimento concluído' : 'Aguardando conclusão'}
        </span>
      </div>

      {completed ? (
        <div className="mt-4 grid flex-1 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] xl:gap-5">
          {/* Confirmação final */}
          <div
            className="reveal relative overflow-hidden rounded-[28px] bg-ink p-5 text-white shadow-[0_26px_60px_-34px_rgba(15,16,13,0.75)] sm:p-6 xl:rounded-[34px] xl:p-7"
            style={revealDelay(140)}
          >
            <div
              aria-hidden="true"
              className="stripe-band pointer-events-none absolute inset-0 opacity-[0.12]"
            />

            <div className="relative">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-brand">
                  <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
                  Atendimento finalizado
                </span>
                <span className="rounded-full bg-white/10 px-3.5 py-2 font-mono text-[10px] font-extrabold uppercase tracking-[0.14em] text-brand">
                  Localizador {reservation.bookingCode}
                </span>
              </div>

              <span
                className="mt-4 flex size-16 items-center justify-center rounded-[20px] bg-brand text-ink shadow-[0_5px_0_0_#b8480a,0_20px_34px_-18px_rgba(184,72,10,0.8)] sm:size-[72px] sm:rounded-[22px]"
                aria-hidden="true"
              >
                <CircleCheck className="size-8 sm:size-9" strokeWidth={2.2} />
              </span>

              <p
                role="status"
                className="mt-4 text-[26px] font-extrabold leading-[1.02] tracking-[-0.04em] sm:text-[30px] xl:text-[34px]"
              >
                Atendimento concluído!
              </p>
              <p className="mt-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-brand">
                {effectiveCompletedAt
                  ? `Encerrado em ${formatShortDateTime(effectiveCompletedAt)}`
                  : 'Atendimento encerrado'}
              </p>
              <p className="mt-3 max-w-[560px] text-[13.5px] leading-relaxed text-white/80">
                Obrigado, {firstName}. Seu check-in está confirmado e o atendimento fictício foi
                registrado no histórico desta reserva.
              </p>

              <dl className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-[16px] bg-white/[0.07] px-4 py-3">
                  <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-white/70">
                    Check-in
                  </dt>
                  <dd className="mt-1.5 flex items-center gap-1.5 text-[13px] font-extrabold text-white">
                    <CircleCheck className="size-4 shrink-0 text-brand" strokeWidth={2.5} aria-hidden="true" />
                    Confirmado
                  </dd>
                  <dd className="mt-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-white/70">
                    {checkedInAt ? formatShortDateTime(checkedInAt) : '—'}
                  </dd>
                </div>

                <div className="rounded-[16px] bg-white/[0.07] px-4 py-3">
                  <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-white/70">
                    Cartão de embarque
                  </dt>
                  <dd className="mt-1.5 text-[13px] font-extrabold text-white">
                    {boardingPassPrintCount > 0 ? 'Impresso' : 'Não impresso'}
                  </dd>
                  <dd className="mt-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-white/70">
                    {boardingPassPrintCount > 0
                      ? `${boardingPassPrintCount} ${boardingPassPrintCount === 1 ? 'via registrada' : 'vias registradas'}`
                      : 'Não impresso neste totem'}
                  </dd>
                </div>

                <div className="rounded-[16px] bg-white/[0.07] px-4 py-3">
                  <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-white/70">
                    Bagagens e etiquetas
                  </dt>
                  <dd className="mt-1.5 text-[13px] font-extrabold text-white">
                    {totalContracted === 0
                      ? 'Sem bagagem'
                      : totalDispatched === 0
                        ? baggage.requiresCounter
                          ? 'No balcão'
                          : 'Não despachadas'
                        : `${totalDispatched} de ${totalContracted}`}
                  </dd>
                  <dd className="mt-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-white/70">
                    {totalContracted === 0
                      ? 'Nada para despachar'
                      : totalDispatched === 0
                        ? 'Nenhuma etiqueta emitida'
                        : printed
                          ? `${printEvents.length} ${printEvents.length === 1 ? 'via impressa' : 'vias impressas'}`
                          : 'Impressão pendente'}
                  </dd>
                </div>
              </dl>

              <ul className="mt-4 grid gap-2 text-[12.5px] leading-snug text-white/85">
                {totalDispatched > 0 ? (
                  <li className="flex items-start gap-2.5">
                    <span
                      className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand text-ink"
                      aria-hidden="true"
                    >
                      <Check className="size-3" strokeWidth={3.2} />
                    </span>
                    <span>
                      Siga para o despacho com as bagagens que já estão etiquetadas.
                    </span>
                  </li>
                ) : null}
                {baggage.requiresCounter ? (
                  <li className="flex items-start gap-2.5">
                    <span
                      className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand text-ink"
                      aria-hidden="true"
                    >
                      <CircleAlert className="size-3" strokeWidth={3} />
                    </span>
                    <span>
                      Há item que deve ser entregue no balcão de atendimento.
                    </span>
                  </li>
                ) : null}
                {totalDispatched > 0 && !printed ? (
                  <li className="flex items-start gap-2.5">
                    <span
                      className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand text-ink"
                      aria-hidden="true"
                    >
                      <Printer className="size-3" strokeWidth={3} />
                    </span>
                    <span>
                      As etiquetas ainda não foram impressas. Procure o balcão de atendimento
                      para orientação.
                    </span>
                  </li>
                ) : null}
                {hasBaggage && totalDispatched === 0 && !baggage.requiresCounter ? (
                  <li className="flex items-start gap-2.5">
                    <span
                      className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand text-ink"
                      aria-hidden="true"
                    >
                      <Luggage className="size-3" strokeWidth={3} />
                    </span>
                    <span>Você optou por não despachar bagagens neste atendimento.</span>
                  </li>
                ) : null}
                <li className="flex items-start gap-2.5">
                  <span
                    className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand text-ink"
                    aria-hidden="true"
                  >
                    <ShieldCheck className="size-3" strokeWidth={3} />
                  </span>
                  <span>
                    Cartões de embarque e etiquetas emitidos são demonstrativos e não têm
                    validade real.
                  </span>
                </li>
              </ul>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={onIdentifyAnother}
                  className="group inline-flex h-14 flex-1 items-center justify-between gap-3 rounded-[16px] bg-brand pl-5 pr-2.5 text-left text-[14px] font-extrabold uppercase tracking-[0.02em] text-ink transition-[transform,background-color] duration-200 hover:bg-brand-hover active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                >
                  Iniciar novo atendimento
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
                  className="inline-flex h-14 items-center justify-center rounded-[16px] border border-white/20 px-5 text-[13px] font-bold text-white transition-colors duration-150 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                >
                  Voltar ao início
                </button>
              </div>

              <p className="mt-4 flex items-start gap-2 text-[11.5px] leading-snug text-white/70">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                Atendimento encerrado. Reimpressões ficam disponíveis somente antes de concluir;
                depois, procure o balcão de atendimento.
              </p>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <div className="reveal" style={revealDelay(180)}>
              <ReservationMiniCard reservation={reservation} />
            </div>
            <div className="reveal" style={revealDelay(230)}>
              <HistoryPanel
                events={events}
                loading={historyLoading}
                error={historyError}
                onRetry={() => void loadHistory()}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-4 grid flex-1 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] xl:gap-5">
          {/* Resumo antes de concluir */}
          <div
            className="reveal relative overflow-hidden rounded-[28px] border border-line bg-white p-5 shadow-[0_22px_50px_-34px_rgba(15,16,13,0.4)] sm:p-6 xl:rounded-[32px] xl:p-7"
            style={revealDelay(140)}
          >
            <div
              aria-hidden="true"
              className="stripe-band pointer-events-none absolute inset-x-0 top-0 h-28 opacity-70 [mask-image:linear-gradient(to_bottom,black,transparent)]"
            />

            <div className="relative">
              <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
                Resumo do atendimento
              </p>
              <h2 className="mt-1.5 text-[23px] font-extrabold leading-tight tracking-[-0.035em] text-ink sm:text-[26px]">
                Confira antes de concluir
              </h2>

              <div className="relative mt-4 overflow-hidden rounded-[20px] bg-brand p-4 text-ink">
                <div
                  aria-hidden="true"
                  className="stripe-band pointer-events-none absolute inset-0 opacity-80"
                />
                <div className="relative">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-ink/80">
                        Passageiro
                      </p>
                      <p className="mt-1 truncate text-[19px] font-extrabold uppercase leading-tight tracking-[-0.03em]">
                        {reservation.passengerName}
                      </p>
                    </div>
                    <span className="rounded-full bg-ink px-3 py-1.5 font-mono text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-brand">
                      {reservation.bookingCode}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-ink/80">
                        Origem
                      </p>
                      <p className="mt-0.5 text-[34px] font-extrabold leading-none tracking-[-0.06em] sm:text-[38px]">
                        {reservation.origin.code}
                      </p>
                    </div>
                    <span
                      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-brand"
                      aria-hidden="true"
                    >
                      <Plane className="size-5 rotate-45" strokeWidth={2.3} />
                    </span>
                    <div className="text-right">
                      <p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-ink/80">
                        Destino
                      </p>
                      <p className="mt-0.5 text-[34px] font-extrabold leading-none tracking-[-0.06em] sm:text-[38px]">
                        {reservation.destination.code}
                      </p>
                    </div>
                  </div>

                  <p className="mt-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-ink/85">
                    {reservation.flightNumber} · {formatFlightDayMonth(reservation.departureAt)}{' '}
                    {formatFlightTime(reservation.departureAt)} · Poltrona{' '}
                    {reservation.seat ?? '—'}
                  </p>
                </div>
              </div>

              <div className="mt-3 grid gap-2.5">
                <div className="flex items-start gap-3 rounded-[18px] border border-line bg-canvas px-4 py-2.5">
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-brand text-ink"
                    aria-hidden="true"
                  >
                    <ClipboardCheck className="size-[18px]" strokeWidth={2.3} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-muted">
                      Check-in
                    </p>
                    <p className="mt-1 text-[13.5px] font-extrabold text-ink">
                      Confirmado
                      {checkedInAt ? (
                        <span className="ml-2 font-mono text-[10px] font-semibold normal-case tracking-normal text-muted">
                          {formatShortDateTime(checkedInAt)}
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <CircleCheck
                    className="mt-1 size-5 shrink-0 text-brand-strong"
                    strokeWidth={2.4}
                    aria-hidden="true"
                  />
                </div>

                <div className="flex items-start gap-3 rounded-[18px] border border-line bg-canvas px-4 py-2.5">
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-ink text-brand"
                    aria-hidden="true"
                  >
                    <Ticket className="size-[18px]" strokeWidth={2.3} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-muted">
                      Cartão de embarque
                    </p>
                    <p className="mt-1 text-[13.5px] font-extrabold text-ink">
                      {boardingPassPrintCount > 0
                        ? `Impresso (${boardingPassPrintCount} ${boardingPassPrintCount === 1 ? 'via' : 'vias'})`
                        : 'Não impresso neste totem'}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-snug text-muted">
                      {boardingPassPrintCount > 0
                        ? 'Documento demonstrativo · reimpressão disponível abaixo.'
                        : 'Imprima agora ou reimprima no fim do atendimento.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-[18px] border border-line bg-canvas px-4 py-2.5">
                  <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-ink text-brand"
                    aria-hidden="true"
                  >
                    <Luggage className="size-[18px]" strokeWidth={2.3} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-muted">
                      Bagagens e etiquetas
                    </p>
                    <p className="mt-1 text-[13.5px] font-extrabold text-ink">
                      {totalContracted === 0
                        ? 'Sem bagagens contratadas'
                        : totalDispatched === 0
                          ? baggage.requiresCounter
                            ? 'Entrega no balcão de atendimento'
                            : 'Não despachadas neste atendimento'
                          : `${totalDispatched} de ${totalContracted} ${totalContracted === 1 ? 'etiqueta emitida' : 'etiquetas emitidas'}`}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-snug text-muted">
                      {totalContracted === 0
                        ? 'Nada para despachar no totem.'
                        : baggage.requiresCounter && totalDispatched < totalContracted
                          ? 'Há item disponível apenas no balcão de atendimento.'
                          : totalDispatched === 0
                            ? 'Nenhuma etiqueta foi emitida. Volte às bagagens se quiser despachar.'
                            : printed
                              ? totalDispatched === totalContracted
                                ? `Impressão simulada realizada (${printEvents.length} ${printEvents.length === 1 ? 'via' : 'vias'}).`
                                : `Impressão simulada realizada (${printEvents.length} ${printEvents.length === 1 ? 'via' : 'vias'}) · ainda restam bagagens para despachar no totem.`
                              : 'Etiquetas emitidas; a impressão simulada ainda não foi realizada.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <ReprintPanel
                  tone="light"
                  boardingPassCount={boardingPassPrintCount}
                  tagsIssued={totalDispatched > 0}
                  tagsPrinted={printed}
                  busy={reprintBusy}
                  notice={reprintNotice}
                  error={reprintError}
                  onReprint={(kind) => void handleReprint(kind)}
                />
              </div>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            {/* Ação de conclusão */}
            <div
              className="reveal flex min-w-0 flex-col gap-3 rounded-[28px] bg-ink p-5 text-white shadow-[0_26px_60px_-34px_rgba(15,16,13,0.75)] sm:p-6 xl:rounded-[32px] xl:p-6"
              style={revealDelay(190)}
            >
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-brand">
                  <BadgeCheck className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
                  Conclusão do atendimento
                </span>
                <h2 className="mt-3 text-[24px] font-extrabold leading-tight tracking-[-0.03em] xl:text-[27px]">
                  Encerrar no totem
                </h2>
                <p className="mt-2 text-[13px] leading-relaxed text-white/80">
                  Ao concluir, o evento de encerramento fica registrado no histórico desta
                  reserva fictícia. Nenhum sistema real da GOL é acionado.
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                {completeError ? (
                  <ErrorNotice
                    message={completeError}
                    tone="dark"
                    onRetry={() => void handleComplete()}
                    retrying={completing}
                  />
                ) : null}

                <button
                  type="button"
                  onClick={() => void handleComplete()}
                  disabled={completing}
                  className="group inline-flex h-16 w-full items-center justify-between gap-3 rounded-[18px] bg-brand pl-5 pr-2.5 text-left text-ink transition-[transform,background-color] duration-200 hover:bg-brand-hover active:translate-y-0.5 disabled:cursor-wait disabled:opacity-85 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                >
                  <span className="flex flex-col">
                    <span className="text-[15px] font-extrabold uppercase leading-tight tracking-[0.02em]">
                      {completing ? 'Concluindo atendimento...' : 'Concluir atendimento'}
                    </span>
                    <span className="mt-1 text-[11.5px] font-semibold leading-none text-ink/90">
                      {completing ? 'Aguarde um instante' : 'Registrar o fim no histórico'}
                    </span>
                  </span>
                  <span
                    className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-ink text-brand"
                    aria-hidden="true"
                  >
                    {completing ? (
                      <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                    ) : (
                      <BadgeCheck
                        className="size-5 transition-transform duration-200 group-hover:scale-110"
                        strokeWidth={2.4}
                      />
                    )}
                  </span>
                </button>

                {canGoBack && onBackToBaggage ? (
                  <button
                    type="button"
                    onClick={onBackToBaggage}
                    disabled={completing}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-[14px] border border-white/20 px-4 text-[13px] font-bold text-white transition-colors duration-150 hover:bg-white/10 disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                  >
                    <ArrowLeft className="size-4" strokeWidth={2.4} aria-hidden="true" />
                    Voltar às bagagens
                  </button>
                ) : null}
              </div>

              <p className="flex items-start gap-2 text-[11.5px] leading-snug text-white/75">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                O histórico exibido ao lado contém apenas os eventos desta reserva.
              </p>
            </div>

            <div className="reveal" style={revealDelay(240)}>
              <HistoryPanel
                events={events}
                loading={historyLoading}
                error={historyError}
                onRetry={() => void loadHistory()}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
