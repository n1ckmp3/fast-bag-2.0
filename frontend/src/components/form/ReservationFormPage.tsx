import {
  ArrowRight,
  Check,
  ChevronDown,
  CircleCheck,
  Copy,
  LoaderCircle,
  Luggage,
  Minus,
  Plane,
  Plus,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  createReservation,
  fetchReservationFormOptions,
  getErrorMessage,
  isAbortError,
} from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatBRL } from '../../lib/currency';
import {
  formatFlightDate,
  formatFlightDayMonth,
  formatFlightTime,
  formatShortDateTime,
} from '../../lib/datetime';
import { revealDelay } from '../../lib/reveal';
import type {
  BaggageCategory,
  BaggageSelectionItem,
  CreateReservationResult,
  ReservationFormOptions,
} from '../../types/api';
import { ErrorNotice } from '../kiosk/ErrorNotice';
import { KioskFooter } from '../kiosk/KioskFooter';
import { KioskHeader } from '../kiosk/KioskHeader';

const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}' .-]*$/u;
const BAGGAGE_CATEGORY_ORDER: readonly BaggageCategory[] = ['SMALL', 'LARGE', 'SPECIAL'];

function emptyQuantities(): Record<BaggageCategory, number> {
  return { SMALL: 0, LARGE: 0, SPECIAL: 0 };
}

interface FormErrors {
  passengerName?: string;
  destinationCode?: string;
  form?: string;
}

/**
 * Página pública de "compra simulada" (fora do fluxo do totem), aberta pelo QR
 * Code da tela de identificação. A pessoa informa o nome, escolhe um destino
 * pré-selecionado e decide se inclui bagagem; a reserva é criada no backend e
 * o código gerado é usado no atendimento do totem.
 */
export function ReservationFormPage() {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const destinationRef = useRef<HTMLSelectElement>(null);

  const [options, setOptions] = useState<ReservationFormOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [destinationCode, setDestinationCode] = useState('');
  const [quantities, setQuantities] = useState<Record<BaggageCategory, number>>(emptyQuantities);
  const [excessBaggage, setExcessBaggage] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<CreateReservationResult | null>(null);
  const [copied, setCopied] = useState<'idle' | 'copied' | 'error'>('idle');

  const loadOptions = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setLoadError(null);

    try {
      const data = await fetchReservationFormOptions(signal);
      setOptions(data);
    } catch (failure) {
      if (isAbortError(failure)) {
        return;
      }
      setLoadError(
        getErrorMessage(
          failure,
          'Não foi possível carregar os destinos da demonstração. Tente novamente.',
        ),
      );
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadOptions(controller.signal);
    return () => controller.abort();
  }, [loadOptions]);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Criar reserva — FAST BAG 2.0';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [created, loading]);

  const selectedDestination =
    options?.destinations.find((item) => item.code === destinationCode) ?? null;
  const selectedBaggageItems = BAGGAGE_CATEGORY_ORDER.filter(
    (category) => (quantities[category] ?? 0) > 0,
  ).map<BaggageSelectionItem>((category) => ({ category, quantity: quantities[category] ?? 0 }));
  const excessAvailable = selectedBaggageItems.some(
    (item) => item.category === 'LARGE' || item.category === 'SPECIAL',
  );
  const excessApplied = excessAvailable && excessBaggage;
  const fareCents = selectedDestination?.fareCents ?? 0;
  const baggageCents = selectedBaggageItems.reduce((total, item) => {
    const option = options?.baggageOptions.find((candidate) => candidate.category === item.category);
    return total + item.quantity * (option?.priceCents ?? 0);
  }, 0);
  const excessCents = excessApplied && options ? options.excessBaggage.priceCents : 0;
  const totalCents = fareCents + baggageCents + excessCents;
  const createdBaggageText = created
    ? created.purchase.baggageItems.length === 0
      ? 'Não incluída'
      : created.purchase.baggageItems
          .map((item) => {
            const option = options?.baggageOptions.find(
              (candidate) => candidate.category === item.category,
            );
            return `${item.quantity}× ${option?.label ?? item.category}`;
          })
          .join(' + ')
    : '';

  function setQuantity(category: BaggageCategory, next: number) {
    const option = options?.baggageOptions.find((candidate) => candidate.category === category);
    const max = option?.maxQuantity ?? 0;
    const clamped = Math.max(0, Math.min(next, max));
    setQuantities((previous) => ({ ...previous, [category]: clamped }));
    clearError('form');
  }

  function clearError(key: keyof FormErrors) {
    setErrors((previous) => {
      if (!previous[key]) {
        return previous;
      }
      const next = { ...previous };
      delete next[key];
      return next;
    });
  }

  async function submitReservation() {
    if (submitting) {
      return;
    }

    const nextErrors: FormErrors = {};
    const normalizedName = name.trim().replace(/\s+/g, ' ');

    if (!normalizedName) {
      nextErrors.passengerName = 'Informe o nome do passageiro.';
    } else if (
      normalizedName.length < 2 ||
      normalizedName.length > 80 ||
      !NAME_PATTERN.test(normalizedName)
    ) {
      nextErrors.passengerName =
        'Informe um nome válido (de 2 a 80 caracteres, usando apenas letras, espaços, hífen ou apóstrofo).';
    }

    if (!destinationCode) {
      nextErrors.destinationCode = 'Escolha um destino para continuar.';
    }

    setErrors(nextErrors);

    if (nextErrors.passengerName) {
      nameRef.current?.focus();
      return;
    }

    if (nextErrors.destinationCode) {
      destinationRef.current?.focus();
      return;
    }

    setSubmitting(true);

    try {
      const result = await createReservation({
        passengerName: normalizedName,
        destinationCode,
        baggageItems: selectedBaggageItems,
        excessBaggage: excessApplied,
      });
      setCreated(result);
      setCopied('idle');
      window.scrollTo({ top: 0, left: 0 });
    } catch (failure) {
      setErrors({
        form: getErrorMessage(
          failure,
          'Não foi possível criar sua reserva. Verifique os dados e tente novamente.',
        ),
      });
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitReservation();
  }

  async function handleCopy() {
    if (!created) {
      return;
    }

    try {
      await navigator.clipboard.writeText(created.reservation.bookingCode);
      setCopied('copied');
    } catch {
      setCopied('error');
    }
  }

  function handleReset() {
    setCreated(null);
    setCopied('idle');
    setName('');
    setDestinationCode('');
    setQuantities(emptyQuantities());
    setExcessBaggage(false);
    setErrors({});
    window.scrollTo({ top: 0, left: 0 });
  }

  const firstName = created
    ? (created.reservation.passengerName.split(' ')[0] ?? created.reservation.passengerName)
    : '';

  return (
    <div className="kiosk-canvas relative flex min-h-screen min-h-dvh flex-col">
      <KioskHeader canGoHome={false} onHome={() => undefined} />

      <main className="relative z-10 flex flex-1 flex-col">
        <div className="mx-auto flex w-full max-w-[780px] flex-1 flex-col px-4 pb-10 pt-5 sm:px-6 sm:pt-7">
          {loading ? (
            <div
              role="status"
              className="reveal mt-6 flex flex-col items-center gap-3 rounded-[28px] border border-line bg-white px-6 py-10 text-center shadow-[0_22px_50px_-34px_rgba(15,16,13,0.4)]"
            >
              <LoaderCircle className="size-7 animate-spin text-brand-strong" aria-hidden="true" />
              <p className="text-[14px] font-bold text-ink">Carregando destinos e tarifas...</p>
              <p className="text-[12px] leading-snug text-muted">Aguarde um instante.</p>
            </div>
          ) : loadError || !options ? (
            <div className="reveal mt-6 rounded-[28px] border border-line bg-white p-5 shadow-[0_22px_50px_-34px_rgba(15,16,13,0.4)] sm:p-6">
              <ErrorNotice
                message={loadError ?? 'Não foi possível carregar o formulário.'}
                onRetry={() => void loadOptions()}
                retrying={loading}
              />
            </div>
          ) : created ? (
            <>
              <div className="reveal" style={revealDelay(30)}>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded-md bg-brand px-2 py-1 font-mono text-[10px] font-extrabold uppercase leading-none tracking-[0.14em] text-ink">
                    Compra simulada concluída
                  </span>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-muted">
                    Reserva fictícia
                  </span>
                </div>

                <h1
                  id="reservation-form-title"
                  ref={headingRef}
                  tabIndex={-1}
                  className="mt-2.5 text-[28px] font-extrabold leading-[1.04] tracking-[-0.045em] text-ink outline-none sm:text-[36px]"
                >
                  Reserva criada, {firstName}!
                </h1>

                <p className="mt-2 max-w-[640px] text-[14px] leading-relaxed text-muted sm:text-[15px]">
                  Guarde o código abaixo. É com ele que você faz o atendimento no totem —
                  cada reserva pode ser atendida uma única vez.
                </p>
              </div>

              <div className="mt-4 grid gap-4">
                {/* Código da reserva */}
                <div
                  className="reveal relative overflow-hidden rounded-[28px] bg-ink p-5 text-white shadow-[0_26px_60px_-34px_rgba(15,16,13,0.75)] sm:p-6"
                  style={revealDelay(100)}
                >
                  <div
                    aria-hidden="true"
                    className="stripe-band pointer-events-none absolute inset-0 opacity-[0.12]"
                  />

                  <div className="relative">
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-brand">
                      <Ticket className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
                      Seu código de reserva
                    </span>

                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <p className="font-mono text-[42px] font-extrabold leading-none tracking-[0.06em] text-white sm:text-[54px]">
                        {created.reservation.bookingCode}
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleCopy()}
                        className="inline-flex h-12 items-center gap-2 rounded-[14px] bg-brand px-4 text-[13px] font-extrabold text-ink transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                      >
                        {copied === 'copied' ? (
                          <Check className="size-4" strokeWidth={2.8} aria-hidden="true" />
                        ) : (
                          <Copy className="size-4" strokeWidth={2.4} aria-hidden="true" />
                        )}
                        {copied === 'copied' ? 'Código copiado' : 'Copiar código'}
                      </button>
                    </div>

                    <p
                      role="status"
                      aria-live="polite"
                      className="mt-3 font-mono text-[10px] font-bold uppercase leading-relaxed tracking-[0.08em] text-white/70"
                    >
                      {copied === 'copied'
                        ? 'Código copiado para a área de transferência.'
                        : copied === 'error'
                          ? 'Não foi possível copiar automaticamente. Anote o código exibido.'
                          : 'Digite este código no totem para iniciar o atendimento.'}
                    </p>
                    <p className="mt-2 text-[11px] leading-snug text-white/65">
                      Reserva fictícia válida para atendimento até {formatShortDateTime(created.expiresAt)}.
                      Depois desse prazo, ela é removida automaticamente do sistema.
                    </p>
                  </div>
                </div>

                {/* Como usar no totem */}
                <div
                  className="reveal rounded-[26px] border border-line bg-white p-5 shadow-[0_22px_50px_-34px_rgba(15,16,13,0.4)] sm:p-6"
                  style={revealDelay(160)}
                >
                  <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
                    Como usar no totem
                  </p>
                  <h2 className="mt-1.5 text-[21px] font-extrabold leading-tight tracking-[-0.03em] text-ink sm:text-[24px]">
                    Três passos para testar
                  </h2>

                  <ol className="mt-4 grid gap-2.5">
                    <li className="flex items-start gap-3 rounded-[16px] border border-line bg-canvas px-3.5 py-3 text-[13px] leading-snug text-ink">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand font-mono text-[11px] font-extrabold text-ink">
                        1
                      </span>
                      <span>
                        No totem, toque em <strong className="font-extrabold">Iniciar</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-3 rounded-[16px] border border-line bg-canvas px-3.5 py-3 text-[13px] leading-snug text-ink">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand font-mono text-[11px] font-extrabold text-ink">
                        2
                      </span>
                      <span>
                        Na tela de identificação, digite{' '}
                        <strong className="font-mono text-[12.5px] font-extrabold">
                          {created.reservation.bookingCode}
                        </strong>{' '}
                        no campo <strong className="font-extrabold">Código da reserva</strong> e
                        toque em <strong className="font-extrabold">Buscar</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-3 rounded-[16px] border border-line bg-canvas px-3.5 py-3 text-[13px] leading-snug text-ink">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand font-mono text-[11px] font-extrabold text-ink">
                        3
                      </span>
                      <span>
                        Confirme o check-in, imprima o cartão de embarque, responda se precisa
                        despachar bagagem e conclua o atendimento.
                      </span>
                    </li>
                  </ol>

                  <p className="mt-4 flex items-start gap-2 text-[11.5px] leading-snug text-muted">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-strong" aria-hidden="true" />
                    <span>
                      Cada reserva pode ser atendida uma única vez pelo totem. Depois de
                      concluído, o código não libera um novo atendimento.
                    </span>
                  </p>
                </div>

                {/* Resumo da reserva criada */}
                <div
                  className="reveal rounded-[26px] border border-line bg-white p-5 shadow-[0_22px_50px_-34px_rgba(15,16,13,0.4)] sm:p-6"
                  style={revealDelay(220)}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
                        Reserva fictícia · compra simulada
                      </p>
                      <h2 className="mt-1.5 text-[21px] font-extrabold uppercase leading-tight tracking-[-0.03em] text-ink sm:text-[24px]">
                        {created.reservation.passengerName}
                      </h2>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1.5 font-mono text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink">
                      <CircleCheck className="size-3.5 text-brand-strong" strokeWidth={2.6} aria-hidden="true" />
                      Confirmada · check-in pendente
                    </span>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3 rounded-[18px] bg-brand px-4 py-3.5 text-ink">
                    <div className="min-w-0">
                      <p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-ink/80">
                        Origem
                      </p>
                      <p className="mt-0.5 text-[30px] font-extrabold leading-none tracking-[-0.06em]">
                        {created.reservation.origin.code}
                      </p>
                      <p className="mt-1 text-[11px] font-bold text-ink/80">
                        {created.reservation.origin.city}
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
                        {created.reservation.destination.code}
                      </p>
                      <p className="mt-1 text-[11px] font-bold text-ink/80">
                        {created.reservation.destination.city}
                      </p>
                    </div>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-2 text-[12px] sm:grid-cols-3">
                    <div className="rounded-[14px] bg-canvas px-3.5 py-2.5">
                      <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
                        Voo
                      </dt>
                      <dd className="mt-1 font-extrabold text-ink">
                        {created.reservation.flightNumber}
                      </dd>
                    </div>
                    <div className="rounded-[14px] bg-canvas px-3.5 py-2.5">
                      <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
                        Data
                      </dt>
                      <dd className="mt-1 font-extrabold text-ink">
                        {formatFlightDayMonth(created.reservation.departureAt)}
                      </dd>
                    </div>
                    <div className="rounded-[14px] bg-canvas px-3.5 py-2.5">
                      <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
                        Partida
                      </dt>
                      <dd className="mt-1 font-extrabold text-ink">
                        {formatFlightTime(created.reservation.departureAt)}
                      </dd>
                    </div>
                    <div className="rounded-[14px] bg-canvas px-3.5 py-2.5">
                      <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
                        Poltrona
                      </dt>
                      <dd className="mt-1 font-extrabold text-ink">
                        {created.reservation.seat ?? '—'}
                      </dd>
                    </div>
                    <div className="rounded-[14px] bg-canvas px-3.5 py-2.5">
                      <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
                        Bagagem
                      </dt>
                      <dd className="mt-1 font-extrabold text-ink">
                        {createdBaggageText}
                      </dd>
                    </div>
                    {created.purchase.excessBaggage ? (
                      <div className="rounded-[14px] bg-canvas px-3.5 py-2.5">
                        <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
                          Excesso de bagagem
                        </dt>
                        <dd className="mt-1 font-extrabold text-ink">
                          Sim · + {formatBRL(created.purchase.excessCents)}
                        </dd>
                      </div>
                    ) : null}
                    <div className="rounded-[14px] bg-canvas px-3.5 py-2.5">
                      <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
                        Total fictício pago
                      </dt>
                      <dd className="mt-1 font-extrabold text-ink">
                        {formatBRL(created.purchase.totalCents)}
                      </dd>
                    </div>
                    <div className="col-span-2 rounded-[14px] bg-canvas px-3.5 py-2.5 sm:col-span-3">
                      <dt className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-muted">
                        Partida prevista
                      </dt>
                      <dd className="mt-1 font-extrabold text-ink">
                        {formatFlightDate(created.reservation.departureAt)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="reveal flex flex-col gap-3 sm:flex-row" style={revealDelay(280)}>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="group inline-flex h-14 flex-1 items-center justify-between gap-3 rounded-[16px] bg-ink pl-5 pr-3 text-left text-[14px] font-extrabold uppercase tracking-[0.02em] text-white transition-[transform,background-color] duration-200 hover:bg-ink-soft active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-strong/70 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                  >
                    Criar outra reserva
                    <span
                      className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-brand text-ink"
                      aria-hidden="true"
                    >
                      <Plus className="size-4" strokeWidth={2.6} />
                    </span>
                  </button>
                </div>

                <p className="reveal flex items-start gap-2 text-[11.5px] leading-snug text-muted" style={revealDelay(320)}>
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-strong" aria-hidden="true" />
                  <span>
                    Ambiente de demonstração: nenhuma passagem real é emitida, nenhuma cobrança
                    é feita e este protótipo não é um sistema oficial da GOL Linhas Aéreas.
                  </span>
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="reveal" style={revealDelay(30)}>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded-md bg-brand px-2 py-1 font-mono text-[10px] font-extrabold uppercase leading-none tracking-[0.14em] text-ink">
                    Reserva fictícia · compra simulada
                  </span>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-muted">
                    Para testar o totem
                  </span>
                </div>

                <h1
                  id="reservation-form-title"
                  ref={headingRef}
                  tabIndex={-1}
                  className="mt-2.5 text-[28px] font-extrabold leading-[1.04] tracking-[-0.045em] text-ink outline-none sm:text-[36px]"
                >
                  Crie sua reserva para testar o atendimento.
                </h1>

                <p className="mt-2 max-w-[640px] text-[14px] leading-relaxed text-muted sm:text-[15px]">
                  Preencha seu nome, escolha um destino e diga se vai incluir bagagem. Ao
                  finalizar a compra simulada, você recebe um código para usar no totem.
                </p>
              </div>

              <form onSubmit={handleSubmit} noValidate className="mt-4 grid gap-4 sm:mt-5">
                {/* Dados, destino e bagagem */}
                <div
                  className="reveal rounded-[28px] border border-line bg-white p-5 shadow-[0_22px_50px_-34px_rgba(15,16,13,0.4)] sm:p-6"
                  style={revealDelay(100)}
                >
                  {/* 1 — Nome */}
                  <div>
                    <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-deep">
                      1 · Seus dados
                    </p>
                    <label
                      htmlFor="passenger-name"
                      className="mt-2 block text-[13px] font-extrabold text-ink"
                    >
                      Nome completo
                    </label>
                    <input
                      id="passenger-name"
                      ref={nameRef}
                      name="passengerName"
                      type="text"
                      value={name}
                      onChange={(event) => {
                        setName(event.target.value);
                        clearError('passengerName');
                        clearError('form');
                      }}
                      placeholder="Ex.: Maria Silva"
                      maxLength={80}
                      autoComplete="name"
                      disabled={submitting}
                      aria-invalid={errors.passengerName ? true : undefined}
                      aria-describedby={errors.passengerName ? 'passenger-name-error' : undefined}
                      className={cn(
                        'mt-1.5 h-14 w-full rounded-[14px] border bg-white px-4 text-[15px] font-semibold text-ink placeholder:text-muted/60 focus:outline-none focus:ring-4 disabled:opacity-70',
                        errors.passengerName
                          ? 'border-danger focus:border-danger focus:ring-danger/20'
                          : 'border-line focus:border-brand-strong focus:ring-brand-strong/25',
                      )}
                    />
                    {errors.passengerName ? (
                      <p
                        id="passenger-name-error"
                        role="alert"
                        className="mt-1.5 text-[12px] font-semibold leading-snug text-danger"
                      >
                        {errors.passengerName}
                      </p>
                    ) : null}
                  </div>

                  <div className="my-5 border-t border-line" aria-hidden="true" />

                  {/* 2 — Destino */}
                  <div>
                    <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-deep">
                      2 · Destino
                    </p>
                    <label
                      htmlFor="destination"
                      className="mt-2 block text-[13px] font-extrabold text-ink"
                    >
                      Para onde você vai?
                    </label>
                    <div className="relative mt-1.5">
                      <select
                        id="destination"
                        ref={destinationRef}
                        name="destinationCode"
                        value={destinationCode}
                        onChange={(event) => {
                          setDestinationCode(event.target.value);
                          clearError('destinationCode');
                          clearError('form');
                        }}
                        disabled={submitting}
                        aria-invalid={errors.destinationCode ? true : undefined}
                        aria-describedby={
                          errors.destinationCode ? 'destination-error' : 'destination-hint'
                        }
                        className={cn(
                          'h-14 w-full appearance-none rounded-[14px] border bg-white pl-4 pr-11 text-[15px] font-bold text-ink focus:outline-none focus:ring-4 disabled:opacity-70',
                          errors.destinationCode
                            ? 'border-danger focus:border-danger focus:ring-danger/20'
                            : 'border-line focus:border-brand-strong focus:ring-brand-strong/25',
                        )}
                      >
                        <option value="" disabled>
                          Selecione o destino
                        </option>
                        {options.destinations.map((destination) => (
                          <option key={destination.code} value={destination.code}>
                            {destination.city} ({destination.code}) — {formatBRL(destination.fareCents)}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-muted"
                        strokeWidth={2.4}
                        aria-hidden="true"
                      />
                    </div>

                    {errors.destinationCode ? (
                      <p
                        id="destination-error"
                        role="alert"
                        className="mt-1.5 text-[12px] font-semibold leading-snug text-danger"
                      >
                        {errors.destinationCode}
                      </p>
                    ) : (
                      <p id="destination-hint" className="mt-1.5 text-[11.5px] leading-snug text-muted">
                        Trecho saindo de Congonhas (CGH) · destinos e tarifas fictícios · o voo e
                        o horário são definidos na confirmação.
                      </p>
                    )}

                    {selectedDestination ? (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-canvas px-3.5 py-2.5 text-[12.5px]">
                        <span className="font-extrabold text-ink">
                          CGH → {selectedDestination.code} · {selectedDestination.city}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-muted">
                          {formatBRL(selectedDestination.fareCents)} · tarifa fictícia
                        </span>
                      </div>
                    ) : null}
                  </div>

                  <div className="my-5 border-t border-line" aria-hidden="true" />

                  {/* 3 — Bagagem */}
                  <fieldset>
                    <legend className="font-mono text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-deep">
                      3 · Bagagem
                    </legend>
                    <p className="mt-2 text-[13px] font-extrabold text-ink">
                      Escolha as bagagens e as quantidades
                    </p>

                    <div className="mt-3 grid gap-2.5">
                      {options.baggageOptions.map((option) => {
                        const quantity = quantities[option.category] ?? 0;

                        return (
                          <div
                            key={option.category}
                            className={cn(
                              'rounded-[16px] border p-3.5 transition-colors',
                              quantity > 0 ? 'border-ink bg-brand-soft' : 'border-line bg-white',
                            )}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <p className="text-[13.5px] font-extrabold leading-tight text-ink">
                                  {option.label}{' '}
                                  <span className="ml-1 font-mono text-[11px] font-extrabold text-muted">
                                    {option.priceCents === 0
                                      ? '· incluída na tarifa'
                                      : `· ${formatBRL(option.priceCents)} / unidade`}
                                  </span>
                                </p>
                                <p className="mt-1 text-[11.5px] leading-snug text-muted">
                                  {option.description}
                                </p>
                              </div>

                              <div className="flex shrink-0 flex-col items-end gap-1">
                                <div
                                  role="group"
                                  aria-label={`Quantidade de ${option.label}`}
                                  className="flex items-center gap-2"
                                >
                                  <button
                                    type="button"
                                    onClick={() => setQuantity(option.category, quantity - 1)}
                                    disabled={quantity === 0 || submitting}
                                    aria-label={`Diminuir quantidade de ${option.label}`}
                                    className="flex size-10 items-center justify-center rounded-[12px] border border-line bg-white text-ink transition-colors hover:border-ink/40 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-strong/50 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                                  >
                                    <Minus className="size-4" strokeWidth={2.6} aria-hidden="true" />
                                  </button>
                                  <span
                                    aria-live="polite"
                                    className="w-7 text-center font-mono text-[19px] font-extrabold leading-none text-ink"
                                  >
                                    {quantity}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setQuantity(option.category, quantity + 1)}
                                    disabled={quantity >= option.maxQuantity || submitting}
                                    aria-label={`Aumentar quantidade de ${option.label}`}
                                    className="flex size-10 items-center justify-center rounded-[12px] bg-brand text-ink shadow-[0_3px_0_0_#b8480a] transition-[transform,background-color] duration-150 hover:bg-brand-hover active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-strong/50 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                                  >
                                    <Plus className="size-4" strokeWidth={2.6} aria-hidden="true" />
                                  </button>
                                </div>
                                <span className="font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-muted">
                                  máx. {option.maxQuantity}
                                </span>
                              </div>
                            </div>

                            <span className="mt-2 block rounded-[10px] border border-line bg-white/70 px-2.5 py-2 text-[11px] leading-snug text-muted">
                              {option.rules}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <p className="mt-3 text-[11.5px] leading-snug text-muted">
                      Deixe todas as quantidades em zero para viajar só com a bolsa ou mochila
                      pessoal (até 10 kg), sem despacho no totem.
                    </p>

                    <label
                      className={cn(
                        'mt-3 flex items-start gap-3 rounded-[16px] border p-3.5 transition-colors focus-within:ring-4 focus-within:ring-brand-strong/35',
                        excessAvailable
                          ? 'cursor-pointer border-line bg-canvas hover:border-ink/30'
                          : 'cursor-not-allowed border-line bg-canvas opacity-65',
                      )}
                    >
                      <input
                        type="checkbox"
                        name="excessBaggage"
                        checked={excessApplied}
                        disabled={!excessAvailable || submitting}
                        onChange={(event) => {
                          setExcessBaggage(event.target.checked);
                          clearError('form');
                        }}
                        className="mt-0.5 size-5 shrink-0 accent-ink focus-visible:outline-none"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[13.5px] font-extrabold leading-tight text-ink">
                            {options.excessBaggage.label}
                          </span>
                          <span className="font-mono text-[11px] font-extrabold text-ink">
                            + {formatBRL(options.excessBaggage.priceCents)}
                          </span>
                        </span>
                        <span className="mt-1 block text-[11.5px] leading-snug text-muted">
                          {excessAvailable
                            ? options.excessBaggage.description
                            : 'Disponível apenas com bagagem grande ou bagagem diferenciada.'}
                        </span>
                        <span className="mt-1.5 block rounded-[10px] bg-white/70 px-2.5 py-2 text-[11px] leading-snug text-muted">
                          {options.excessBaggage.rules}
                        </span>
                      </span>
                    </label>

                    <p className="mt-3 text-[11.5px] leading-snug text-muted">
                      Valores e regras de referência das regras oficiais da GOL para voos nacionais
                      (tabela pública). A bagagem incluída já fica paga (valor fictício) e disponível
                      para despacho no totem.
                    </p>
                  </fieldset>
                </div>

                {/* Resumo e finalização */}
                <div
                  className="reveal flex flex-col gap-4 rounded-[28px] bg-ink p-5 text-white shadow-[0_26px_60px_-34px_rgba(15,16,13,0.75)] sm:p-6"
                  style={revealDelay(160)}
                >
                  <div>
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-brand">
                      <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
                      Resumo da compra simulada
                    </span>

                    <dl className="mt-4 grid gap-2.5 text-[13px]">
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-white/75">
                          Passagem CGH → {selectedDestination ? selectedDestination.code : '—'}
                        </dt>
                        <dd className="font-mono text-[12px] font-bold text-white">
                          {selectedDestination ? formatBRL(fareCents) : '—'}
                        </dd>
                      </div>
                      {selectedBaggageItems.length === 0 ? (
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-white/75">Bagagem (não incluída)</dt>
                          <dd className="font-mono text-[12px] font-bold text-white">
                            {formatBRL(0)}
                          </dd>
                        </div>
                      ) : (
                        selectedBaggageItems.map((item) => {
                          const option = options.baggageOptions.find(
                            (candidate) => candidate.category === item.category,
                          );
                          const lineCents = item.quantity * (option?.priceCents ?? 0);

                          return (
                            <div
                              key={item.category}
                              className="flex items-center justify-between gap-3"
                            >
                              <dt className="text-white/75">
                                {item.quantity}× {option?.label ?? item.category}
                              </dt>
                              <dd className="font-mono text-[12px] font-bold text-white">
                                {lineCents === 0 ? 'Incluída' : formatBRL(lineCents)}
                              </dd>
                            </div>
                          );
                        })
                      )}
                      {excessApplied ? (
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-white/75">Excesso de bagagem (23 a 32 kg)</dt>
                          <dd className="font-mono text-[12px] font-bold text-white">
                            {formatBRL(excessCents)}
                          </dd>
                        </div>
                      ) : null}
                      <div className="flex items-end justify-between gap-3 border-t border-white/15 pt-3">
                        <dt>
                          <span className="block font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-white/70">
                            Total fictício
                          </span>
                          <span className="mt-0.5 block text-[11.5px] leading-snug text-white/70">
                            Nenhuma cobrança real é feita.
                          </span>
                        </dt>
                        <dd className="font-mono text-[22px] font-extrabold leading-none text-brand">
                          {selectedDestination ? formatBRL(totalCents) : '—'}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {errors.form ? (
                    <ErrorNotice
                      message={errors.form}
                      tone="dark"
                      onRetry={() => void submitReservation()}
                      retrying={submitting}
                    />
                  ) : null}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="group inline-flex h-16 w-full items-center justify-between gap-3 rounded-[18px] bg-brand pl-5 pr-2.5 text-left text-ink transition-[transform,background-color] duration-200 hover:bg-brand-hover active:translate-y-0.5 disabled:cursor-wait disabled:opacity-85 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                  >
                    <span className="flex flex-col">
                      <span className="text-[15px] font-extrabold uppercase leading-tight tracking-[0.02em]">
                        {submitting ? 'Criando sua reserva...' : 'Finalizar compra simulada'}
                      </span>
                      <span className="mt-1 text-[11.5px] font-semibold leading-none text-ink/90">
                        {submitting
                          ? 'Aguarde um instante'
                          : selectedDestination
                            ? `Total fictício ${formatBRL(totalCents)}`
                            : 'Preencha os dados acima'}
                      </span>
                    </span>
                    <span
                      className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-ink text-brand"
                      aria-hidden="true"
                    >
                      {submitting ? (
                        <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                      ) : (
                        <ArrowRight
                          className="size-5 transition-transform duration-200 group-hover:translate-x-0.5"
                          strokeWidth={2.4}
                        />
                      )}
                    </span>
                  </button>

                  <p className="flex items-start gap-2 text-[11.5px] leading-snug text-white/75">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                    <span>
                      Compra simulada para demonstração: nenhuma cobrança é feita, nenhuma
                      passagem real é emitida e todos os dados são fictícios.
                    </span>
                  </p>
                </div>

                <p className="reveal flex items-start gap-2 text-[11.5px] leading-snug text-muted" style={revealDelay(220)}>
                  <Luggage className="mt-0.5 size-4 shrink-0 text-brand-strong" aria-hidden="true" />
                  <span>
                    Protótipo independente — não é um sistema oficial da GOL Linhas Aéreas. O
                    atendimento no totem fica disponível para cada reserva uma única vez.
                  </span>
                </p>
              </form>
            </>
          )}
        </div>
      </main>

      <KioskFooter />
    </div>
  );
}
