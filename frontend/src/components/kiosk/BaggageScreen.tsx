import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  CircleCheck,
  House,
  LoaderCircle,
  Luggage,
  Minus,
  Plus,
  Printer,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchBaggageTags,
  getErrorMessage,
  isAbortError,
  issueBaggageTags,
  printBaggageTags,
} from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatBRL } from '../../lib/currency';
import { formatShortDateTime } from '../../lib/datetime';
import { revealDelay } from '../../lib/reveal';
import type {
  BaggageCategory,
  BaggageSelectionItem,
  BaggageTagsState,
  IdentifiedReservation,
  PrintJobResult,
} from '../../types/api';
import { BaggageTagCard } from './BaggageTagCard';
import { ErrorNotice } from './ErrorNotice';
import { FlowIndicator } from './FlowIndicator';

interface BaggageScreenProps {
  reservation: IdentifiedReservation;
  onBack: () => void;
  onFinish: (reservation: IdentifiedReservation) => void;
  onHome: () => void;
}

const CATEGORY_ORDER: readonly BaggageCategory[] = ['SMALL', 'LARGE', 'SPECIAL'];

function emptyQuantities(): Record<BaggageCategory, number> {
  return { SMALL: 0, LARGE: 0, SPECIAL: 0 };
}

function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/**
 * Tela 3 do fluxo — pergunta se a pessoa precisa despachar bagagem e, quando
 * precisa, valida a seleção, emite as etiquetas e faz a impressão simulada
 * (Etapas 4 e 5).
 *
 * Fases: `ask` (precisa despachar?) → `select` (quantidades) → `tags`
 * (etiquetas emitidas e impressão). Toda regra (categoria contratada,
 * disponibilidade no totem, limite por categoria e exigência de check-in) é
 * validada pelo servidor; a interface apenas limita os passos de quantidade e
 * exibe os erros retornados pela API.
 */
export function BaggageScreen({
  reservation,
  onBack,
  onFinish,
  onHome,
}: BaggageScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  const [current, setCurrent] = useState(reservation);
  const [tagsState, setTagsState] = useState<BaggageTagsState | null>(null);
  const [tagsLoading, setTagsLoading] = useState(true);
  const [tagsError, setTagsError] = useState<string | null>(null);
  const [quantities, setQuantities] = useState<Record<BaggageCategory, number>>(emptyQuantities);
  const [addingMore, setAddingMore] = useState(false);
  const [questionPhase, setQuestionPhase] = useState<'ask' | 'select' | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [issueError, setIssueError] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);
  const [printJob, setPrintJob] = useState<PrintJobResult | null>(null);
  const [liveMessage, setLiveMessage] = useState('');

  const bookingCode = reservation.bookingCode;

  const loadTags = useCallback(
    async (signal?: AbortSignal) => {
      setTagsLoading(true);
      setTagsError(null);

      try {
        const state = await fetchBaggageTags(bookingCode, signal);
        setTagsState(state);
      } catch (failure) {
        if (isAbortError(failure)) {
          return;
        }
        setTagsError(
          getErrorMessage(
            failure,
            'Não foi possível consultar as etiquetas desta reserva. Tente novamente.',
          ),
        );
      } finally {
        if (!signal?.aborted) {
          setTagsLoading(false);
        }
      }
    },
    [bookingCode],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadTags(controller.signal);
    return () => controller.abort();
  }, [loadTags]);

  const items = current.baggage.items;
  const dispatchableItems = items.filter(
    (item) => item.isAvailable && item.quantityRemaining > 0,
  );
  const checkedIn = current.checkIn.status === 'CHECKED_IN';
  const phase: 'ask' | 'select' | 'tags' =
    current.baggage.hasIssuedTags && !addingMore
      ? 'tags'
      : (questionPhase ??
        (items.length > 0 && dispatchableItems.length > 0 ? 'ask' : 'select'));

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [phase]);

  const firstName = current.passengerName.split(' ')[0] ?? current.passengerName;
  const totalContracted = current.baggage.totalContracted;
  const totalDispatched = current.baggage.totalDispatched;

  const selectedItems = useMemo<BaggageSelectionItem[]>(
    () =>
      CATEGORY_ORDER.filter((category) => (quantities[category] ?? 0) > 0).map((category) => ({
        category,
        quantity: quantities[category] ?? 0,
      })),
    [quantities],
  );
  const selectedCount = selectedItems.reduce((total, item) => total + item.quantity, 0);
  const selectedTotalCents = selectedItems.reduce((total, selection) => {
    const item = items.find((candidate) => candidate.category === selection.category);
    return total + selection.quantity * (item?.unitPriceCents ?? 0);
  }, 0);

  const tags = tagsState?.tags ?? [];
  const printCount = tagsState?.printCount ?? 0;
  const hasPrinted = printCount > 0;
  const lastPrintedAt = printJob?.printedAt ?? tagsState?.printedAt ?? null;

  const allSelected =
    dispatchableItems.length > 0 &&
    dispatchableItems.every(
      (item) => (quantities[item.category] ?? 0) === item.quantityRemaining,
    );

  function setQuantity(category: BaggageCategory, next: number) {
    const item = items.find((candidate) => candidate.category === category);
    if (!item) {
      return;
    }

    const max = item.isAvailable ? item.quantityRemaining : 0;
    const clamped = Math.max(0, Math.min(next, max));
    setQuantities((previous) => ({ ...previous, [category]: clamped }));
    if (issueError) {
      setIssueError(null);
    }
  }

  function handleSelectAll() {
    if (allSelected) {
      setQuantities(emptyQuantities());
    } else {
      const next = emptyQuantities();
      for (const item of dispatchableItems) {
        next[item.category] = item.quantityRemaining;
      }
      setQuantities(next);
    }
    if (issueError) {
      setIssueError(null);
    }
  }

  async function handleIssue() {
    if (issuing || selectedCount === 0) {
      return;
    }

    setIssuing(true);
    setIssueError(null);

    try {
      const result = await issueBaggageTags(current.bookingCode, selectedItems);
      setCurrent(result.reservation);
      setTagsState((previous) => ({
        bookingCode: result.reservation.bookingCode,
        tags: result.tags,
        printedAt: previous?.printedAt ?? null,
        printCount: previous?.printCount ?? 0,
      }));
      setQuantities(emptyQuantities());
      setAddingMore(false);
      setQuestionPhase(null);
      setPrintJob(null);
      setPrintError(null);
      setLiveMessage(
        `${pluralize(result.tags.length, 'Etiqueta emitida', 'Etiquetas emitidas')} com sucesso. ${pluralize(result.tags.length, 'etiqueta disponível', 'etiquetas disponíveis')} para impressão simulada.`,
      );
    } catch (failure) {
      setIssueError(
        getErrorMessage(failure, 'Não foi possível emitir as etiquetas. Tente novamente.'),
      );
    } finally {
      setIssuing(false);
    }
  }

  async function handlePrint() {
    if (printing) {
      return;
    }

    setPrinting(true);
    setPrintError(null);

    try {
      const result = await printBaggageTags(current.bookingCode);
      setCurrent(result.reservation);
      setPrintJob(result.job);
      setTagsState({
        bookingCode: result.reservation.bookingCode,
        tags: result.tags,
        printedAt: result.printedAt,
        printCount: result.printCount,
      });
      setLiveMessage(result.job.message);
    } catch (failure) {
      setPrintError(
        getErrorMessage(
          failure,
          'Não foi possível concluir a impressão simulada. Tente novamente.',
        ),
      );
    } finally {
      setPrinting(false);
    }
  }

  function handleAddMore() {
    setAddingMore(true);
    setQuestionPhase('select');
    setQuantities(emptyQuantities());
    setPrintJob(null);
    setPrintError(null);
    setIssueError(null);
    setLiveMessage('');
  }

  function handleCancelAddMore() {
    if (issuing) {
      return;
    }
    setAddingMore(false);
    setQuestionPhase(null);
    setQuantities(emptyQuantities());
    setIssueError(null);
  }

  const remainingDispatchable = dispatchableItems.reduce(
    (total, item) => total + item.quantityRemaining,
    0,
  );
  const headingText =
    phase === 'ask'
      ? `Precisa despachar bagagem, ${firstName}?`
      : phase === 'tags'
        ? `Etiquetas prontas, ${firstName}.`
        : items.length === 0
          ? `Nenhuma bagagem contratada, ${firstName}.`
          : dispatchableItems.length === 0
            ? `Bagagem no balcão, ${firstName}.`
            : `Despache suas bagagens, ${firstName}.`;
  const introText =
    phase === 'ask'
      ? `Sua reserva inclui ${pluralize(totalContracted, 'bagagem', 'bagagens')} para despacho. Diga se quer despachar agora no totem ou ir direto para a conclusão do atendimento.`
      : phase === 'tags'
        ? 'Confira as etiquetas demonstrativas e envie para a impressão simulada. Nenhuma impressora física é acionada.'
        : addingMore
          ? 'Selecione as bagagens restantes para emitir novas etiquetas demonstrativas.'
          : items.length === 0
            ? 'Esta reserva não tem bagagens contratadas. Você pode concluir o atendimento diretamente.'
            : dispatchableItems.length === 0
              ? 'Nenhuma bagagem desta reserva pode ser despachada no totem. Entregue o item sinalizado no balcão e conclua o atendimento.'
              : 'Escolha o que vai despachar agora. As regras e os limites são fictícios e validados pelo servidor.';

  // ---------- Guarda defensiva: o fluxo só chega aqui após o check-in ----------

  if (!checkedIn) {
    return (
      <section aria-labelledby="baggage-title" className="flex flex-1 flex-col py-1 lg:py-3">
        <div className="reveal flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={onBack} className="btn-ghost">
            <ArrowLeft className="size-4" strokeWidth={2.4} aria-hidden="true" />
            Voltar à identificação
          </button>
          <button type="button" onClick={onHome} className="btn-ghost">
            <House className="size-4" strokeWidth={2.3} aria-hidden="true" />
            Início
          </button>
        </div>

        <FlowIndicator current={3} className="reveal mt-2.5" />

        <div className="mt-5 flex flex-1 items-center justify-center">
          <div className="reveal w-full max-w-[640px] rounded-[28px] border border-line bg-white p-6 shadow-[0_26px_60px_-38px_rgba(15,16,13,0.45)] sm:p-8">
            <span className="flex size-14 items-center justify-center rounded-[18px] bg-ink text-brand">
              <CircleAlert className="size-7" strokeWidth={2.3} aria-hidden="true" />
            </span>
            <h1
              id="baggage-title"
              ref={headingRef}
              tabIndex={-1}
              className="mt-4 text-[28px] font-extrabold leading-[1.04] tracking-[-0.04em] text-ink outline-none"
            >
              Check-in necessário
            </h1>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              Realize o check-in antes de despachar bagagens ou emitir etiquetas.
            </p>
            <button
              type="button"
              onClick={onBack}
              className="mt-6 inline-flex h-12 items-center gap-2 rounded-[14px] bg-brand px-5 text-[13px] font-extrabold uppercase tracking-[0.02em] text-ink transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-strong/70 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
            >
              <ArrowLeft className="size-4" strokeWidth={2.4} aria-hidden="true" />
              Voltar à identificação
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="baggage-title" className="flex flex-1 flex-col py-1 lg:py-3">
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

      <FlowIndicator current={3} className="reveal mt-2.5" />

      <div
        className="reveal mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2"
        style={revealDelay(70)}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-md bg-brand px-2 py-1 font-mono text-[10px] font-extrabold uppercase leading-none tracking-[0.14em] text-ink">
              Etapa 03 · Bagagens
            </span>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-muted sm:text-[11px]">
              Validação, etiquetas e impressão simulada
            </span>
          </div>

          <h1
            id="baggage-title"
            ref={headingRef}
            tabIndex={-1}
            className="mt-2.5 text-[28px] font-extrabold leading-[1.02] tracking-[-0.045em] text-ink outline-none sm:text-[36px] xl:text-[42px] 2xl:text-[46px]"
          >
            {headingText}
          </h1>

          <p className="mt-2 max-w-[760px] text-[14px] leading-relaxed text-muted xl:text-[15px]">
            {introText}
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
          <Tag className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
          {totalDispatched} de {totalContracted}{' '}
          {totalContracted === 1 ? 'etiqueta emitida' : 'etiquetas emitidas'}
        </span>
      </div>

      {phase === 'ask' ? (
        <div className="mt-4 grid flex-1 grid-cols-1 content-center items-start gap-4 lg:mt-5 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] xl:gap-5">
          {/* Bagagens incluídas na reserva */}
          <div
            className="reveal relative overflow-hidden rounded-[28px] border border-line bg-white p-5 shadow-[0_22px_50px_-34px_rgba(15,16,13,0.4)] sm:p-7 xl:rounded-[32px] xl:p-8"
            style={revealDelay(140)}
          >
            <div
              aria-hidden="true"
              className="stripe-band pointer-events-none absolute inset-x-0 top-0 h-28 opacity-70 [mask-image:linear-gradient(to_bottom,black,transparent)]"
            />

            <div className="relative">
              <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
                Bagagens incluídas na reserva
              </p>
              <h2 className="mt-1.5 text-[23px] font-extrabold leading-tight tracking-[-0.035em] text-ink sm:text-[26px]">
                O que está incluído
              </h2>

              <ul className="mt-5 grid gap-3">
                {items.map((item) => {
                  const available = item.isAvailable && item.quantityRemaining > 0;

                  return (
                    <li
                      key={item.category}
                      className="flex items-start gap-3.5 rounded-[20px] border border-line bg-canvas px-4 py-3.5 sm:px-5"
                    >
                      <span
                        className={cn(
                          'flex size-11 shrink-0 items-center justify-center rounded-[14px]',
                          available ? 'bg-brand text-ink' : 'bg-ink text-brand',
                        )}
                        aria-hidden="true"
                      >
                        <Luggage className="size-5" strokeWidth={2.2} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[15px] font-extrabold leading-tight tracking-[-0.015em] text-ink">
                            {item.label}
                          </p>
                          <span className="font-mono text-[11px] font-extrabold text-muted">
                            ×{item.quantityContracted}
                          </span>
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-1 font-mono text-[9px] font-extrabold uppercase leading-none tracking-[0.1em]',
                              available
                                ? 'border border-line bg-white text-ink'
                                : 'bg-ink text-brand',
                            )}
                          >
                            {available ? 'Disponível no totem' : 'Somente no balcão'}
                          </span>
                        </div>

                        <p className="mt-1.5 text-[12.5px] leading-snug text-muted">
                          {item.description}
                        </p>

                        <p className="mt-2 text-[11.5px] leading-snug text-muted">
                          {available
                            ? `${pluralize(item.quantityRemaining, 'unidade disponível', 'unidades disponíveis')} para despacho no totem · valor fictício já pago: ${formatBRL(item.unitPriceCents)} / unidade`
                            : (item.note ?? 'Disponível apenas no balcão de atendimento.')}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <p className="mt-4 flex items-start gap-2 text-[11.5px] leading-snug text-muted">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-strong" aria-hidden="true" />
                <span>
                  Regras fictícias do protótipo: só é possível despachar o que já está incluído
                  na reserva. A venda de bagagem adicional não está disponível no totem.
                </span>
              </p>
            </div>
          </div>

          {/* Pergunta: precisa despachar? */}
          <div
            className="reveal flex min-w-0 flex-col gap-4 rounded-[28px] bg-ink p-5 text-white shadow-[0_26px_60px_-34px_rgba(15,16,13,0.75)] sm:p-6 xl:rounded-[32px] xl:p-7"
            style={revealDelay(200)}
          >
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-brand">
                <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
                Despacho de bagagens
              </span>
              <h2 className="mt-3 text-[24px] font-extrabold leading-tight tracking-[-0.03em] xl:text-[27px]">
                Precisa despachar bagagem?
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-white/80">
                Se sim, você escolhe o que vai despachar e emite as etiquetas demonstrativas.
                Se não, seguimos direto para a conclusão — você ainda pode voltar depois para
                despachar ou reimprimir o cartão de embarque.
              </p>
              {remainingDispatchable > 0 ? (
                <p className="mt-3 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-brand">
                  {pluralize(remainingDispatchable, 'bagagem disponível', 'bagagens disponíveis')}{' '}
                  para despacho no totem
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setQuestionPhase('select')}
                className="group inline-flex h-16 w-full items-center justify-between gap-3 rounded-[18px] bg-brand pl-5 pr-2.5 text-left text-ink transition-[transform,background-color] duration-200 hover:bg-brand-hover active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
              >
                <span className="flex flex-col">
                  <span className="text-[15px] font-extrabold uppercase leading-tight tracking-[0.02em]">
                    Sim, quero despachar
                  </span>
                  <span className="mt-1 text-[11.5px] font-semibold leading-none text-ink/90">
                    Selecionar bagagens e emitir etiquetas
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
                onClick={() => onFinish(current)}
                className="inline-flex h-12 w-full items-center justify-center rounded-[14px] border border-white/20 px-4 text-[13px] font-bold text-white transition-colors duration-150 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
              >
                Não, concluir sem despachar
              </button>
            </div>

            <p className="flex items-start gap-2 text-[11.5px] leading-snug text-white/75">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
              Nenhuma cobrança é feita no totem e não há venda de bagagem adicional.
            </p>
          </div>
        </div>
      ) : phase === 'tags' && tagsLoading ? (
        <div className="mt-5 flex flex-1 items-center justify-center">
          <div
            role="status"
            className="reveal flex w-full max-w-[560px] flex-col items-center gap-3 rounded-[28px] border border-line bg-white px-6 py-10 text-center shadow-[0_22px_50px_-34px_rgba(15,16,13,0.4)]"
          >
            <LoaderCircle className="size-7 animate-spin text-brand-strong" aria-hidden="true" />
            <p className="text-[14px] font-bold text-ink">
              Consultando as etiquetas desta reserva...
            </p>
            <p className="text-[12px] leading-snug text-muted">Aguarde um instante.</p>
          </div>
        </div>
      ) : phase === 'tags' && tagsError ? (
        <div className="mt-5 flex flex-1 items-center justify-center">
          <div className="reveal w-full max-w-[640px] rounded-[28px] border border-line bg-white p-5 shadow-[0_22px_50px_-34px_rgba(15,16,13,0.4)]">
            <ErrorNotice message={tagsError} onRetry={() => void loadTags()} />
          </div>
        </div>
      ) : phase === 'select' ? (
        <div className="mt-4 grid flex-1 grid-cols-1 items-start gap-4 lg:mt-5 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] xl:gap-5">
          {/* Seleção de bagagens */}
          <div
            className="reveal relative overflow-hidden rounded-[28px] border border-line bg-white p-5 shadow-[0_22px_50px_-34px_rgba(15,16,13,0.4)] sm:p-7 xl:rounded-[32px] xl:p-8"
            style={revealDelay(140)}
          >
            <div
              aria-hidden="true"
              className="stripe-band pointer-events-none absolute inset-x-0 top-0 h-28 opacity-70 [mask-image:linear-gradient(to_bottom,black,transparent)]"
            />

            <div className="relative">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
                    Bagagens da reserva
                  </p>
                  <h2 className="mt-1.5 text-[23px] font-extrabold leading-tight tracking-[-0.035em] text-ink sm:text-[26px]">
                    O que você vai despachar?
                  </h2>
                </div>

                {dispatchableItems.length > 0 ? (
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    disabled={issuing}
                    className="inline-flex h-10 shrink-0 items-center gap-2 rounded-[12px] border border-line bg-white px-3.5 text-[12px] font-bold text-ink transition-colors hover:border-ink/40 hover:bg-brand-soft disabled:cursor-wait disabled:opacity-60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-strong/70 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                  >
                    {allSelected ? 'Limpar seleção' : 'Selecionar tudo'}
                  </button>
                ) : null}
              </div>

              {items.length === 0 ? (
                <div className="mt-5 flex items-start gap-3.5 rounded-[20px] border border-line bg-canvas px-4 py-4 sm:px-5">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-ink text-brand">
                    <Luggage className="size-5" strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-extrabold leading-tight text-ink">
                      Nenhuma bagagem contratada
                    </p>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                      Esta reserva não inclui bagagens para despacho. Você pode concluir o
                      atendimento diretamente.
                    </p>
                  </div>
                </div>
              ) : (
                <ul className="mt-5 grid gap-3">
                  {items.map((item) => {
                    const canSelect = item.isAvailable && item.quantityRemaining > 0;
                    const quantity = quantities[item.category] ?? 0;
                    const fullyDispatched = item.quantityDispatched >= item.quantityContracted;

                    return (
                      <li
                        key={item.category}
                        className={cn(
                          'flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-[20px] border px-4 py-4 sm:px-5',
                          canSelect ? 'border-line bg-canvas' : 'border-line bg-white',
                        )}
                      >
                        <div className="flex min-w-0 flex-1 basis-[240px] items-start gap-3.5">
                          <span
                            className={cn(
                              'flex size-11 shrink-0 items-center justify-center rounded-[14px]',
                              canSelect ? 'bg-brand text-ink' : 'bg-ink text-brand',
                            )}
                            aria-hidden="true"
                          >
                            <Luggage className="size-5" strokeWidth={2.2} />
                          </span>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-[15px] font-extrabold leading-tight tracking-[-0.015em] text-ink">
                                {item.label}
                              </p>
                              <span
                                className={cn(
                                  'rounded-full px-2.5 py-1 font-mono text-[9px] font-extrabold uppercase leading-none tracking-[0.1em]',
                                  canSelect
                                    ? 'border border-line bg-white text-ink'
                                    : !item.isAvailable
                                      ? 'bg-ink text-brand'
                                      : 'bg-brand text-ink',
                                )}
                              >
                                {canSelect
                                  ? 'Disponível no totem'
                                  : !item.isAvailable
                                    ? 'Somente no balcão'
                                    : 'Etiqueta emitida'}
                              </span>
                            </div>

                            <p className="mt-1.5 text-[12.5px] leading-snug text-muted">
                              {item.description}
                            </p>

                            <p className="mt-2 text-[11.5px] leading-snug text-muted">
                              {canSelect
                                ? `${item.quantityDispatched > 0 ? `${pluralize(item.quantityDispatched, 'unidade já despachada', 'unidades já despachadas')} · ` : ''}Restam ${item.quantityRemaining} de ${item.quantityContracted} para despachar no totem.`
                                : !item.isAvailable
                                  ? (item.note ?? 'Disponível apenas no balcão de atendimento.')
                                  : `${pluralize(item.quantityDispatched, 'unidade despachada', 'unidades despachadas')} de ${item.quantityContracted} nesta reserva.`}
                            </p>

                            <p className="mt-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                              Incluída na reserva · valor fictício já pago:{' '}
                              {formatBRL(item.unitPriceCents)} / unidade
                            </p>
                          </div>
                        </div>

                        {canSelect ? (
                          <div className="flex shrink-0 flex-col items-end gap-1.5">
                            <div
                              role="group"
                              aria-label={`Quantidade de ${item.label}`}
                              className="flex items-center gap-2"
                            >
                              <button
                                type="button"
                                onClick={() => setQuantity(item.category, quantity - 1)}
                                disabled={quantity === 0 || issuing}
                                aria-label={`Diminuir quantidade de ${item.label}`}
                                className="flex size-11 items-center justify-center rounded-[13px] border border-line bg-white text-ink transition-colors hover:border-ink/40 hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-strong/70 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                              >
                                <Minus className="size-4" strokeWidth={2.6} aria-hidden="true" />
                              </button>
                              <span
                                aria-live="polite"
                                className="w-9 text-center font-mono text-[20px] font-extrabold leading-none text-ink"
                              >
                                {quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => setQuantity(item.category, quantity + 1)}
                                disabled={quantity >= item.quantityRemaining || issuing}
                                aria-label={`Aumentar quantidade de ${item.label}`}
                                className="flex size-11 items-center justify-center rounded-[13px] bg-brand text-ink shadow-[0_4px_0_0_#b8480a] transition-[transform,background-color] duration-150 hover:bg-brand-hover active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-strong/70 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                              >
                                <Plus className="size-4" strokeWidth={2.6} aria-hidden="true" />
                              </button>
                            </div>
                            <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.12em] text-muted">
                              máx. {item.quantityRemaining}
                            </span>
                          </div>
                        ) : (
                          <span
                            className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-canvas text-muted"
                            aria-hidden="true"
                          >
                            {fullyDispatched && item.isAvailable ? (
                              <CircleCheck className="size-5" strokeWidth={2.3} />
                            ) : (
                              <CircleAlert className="size-5" strokeWidth={2.3} />
                            )}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              <p className="mt-4 flex items-start gap-2 text-[11.5px] leading-snug text-muted">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-strong" aria-hidden="true" />
                <span>
                  Regras fictícias do protótipo: só é possível despachar o que já está incluído
                  na reserva. A venda de bagagem adicional não está disponível no totem.
                </span>
              </p>
            </div>
          </div>

          {/* Resumo e ação */}
          <div
            className="reveal flex min-w-0 flex-col gap-4 rounded-[28px] bg-ink p-5 text-white shadow-[0_26px_60px_-34px_rgba(15,16,13,0.75)] sm:p-6 xl:rounded-[32px] xl:p-7"
            style={revealDelay(200)}
          >
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-brand">
                <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
                {items.length === 0
                  ? 'Sem bagagens'
                  : dispatchableItems.length === 0
                    ? 'Orientação de bagagem'
                    : 'Resumo do despacho'}
              </span>
              <h2 className="mt-3 text-[24px] font-extrabold leading-tight tracking-[-0.03em] xl:text-[27px]">
                {items.length === 0
                  ? 'Nada para despachar'
                  : dispatchableItems.length === 0
                    ? 'Bagagem no balcão de atendimento'
                    : selectedCount === 0
                      ? 'Selecione o que despachar'
                      : `${pluralize(selectedCount, 'bagagem selecionada', 'bagagens selecionadas')}`}
              </h2>

              {items.length === 0 ? (
                <p className="mt-2 text-[13px] leading-relaxed text-white/80">
                  Esta reserva não tem bagagens contratadas. Você já pode concluir o
                  atendimento no totem.
                </p>
              ) : dispatchableItems.length === 0 ? (
                <>
                  <p className="mt-2 text-[13px] leading-relaxed text-white/80">
                    Nenhuma bagagem desta reserva pode ser despachada no totem. Entregue o item
                    sinalizado no balcão de atendimento e conclua o atendimento.
                  </p>
                  <ul className="mt-4 grid gap-2">
                    {items.map((item) => (
                      <li
                        key={item.category}
                        className="rounded-[14px] border border-brand/35 bg-white/[0.07] px-3.5 py-3 text-[12.5px] leading-snug text-white/85"
                      >
                        <strong className="block font-bold text-white">
                          {item.label} · {pluralize(item.quantityContracted, 'unidade', 'unidades')}
                        </strong>
                        <span className="mt-1 block">
                          {item.note ?? 'Disponível apenas no balcão de atendimento.'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : selectedCount === 0 ? (
                <p className="mt-2 text-[13px] leading-relaxed text-white/80">
                  Use os botões <strong className="font-bold text-white">+</strong> ao lado de cada
                  bagagem para escolher a quantidade. O limite de cada categoria é validado pelo
                  servidor.
                </p>
              ) : (
                <>
                  <ul className="mt-4 grid gap-2">
                    {selectedItems.map((selection) => {
                      const item = items.find(
                        (candidate) => candidate.category === selection.category,
                      );
                      if (!item) {
                        return null;
                      }

                      return (
                        <li
                          key={selection.category}
                          className="flex items-center justify-between gap-3 rounded-[14px] bg-white/[0.07] px-3.5 py-2.5 text-[12.5px]"
                        >
                          <span className="min-w-0 font-semibold text-white">
                            {selection.quantity}× {item.label}
                          </span>
                          <span className="shrink-0 font-mono text-[11px] font-bold text-brand">
                            {formatBRL(selection.quantity * item.unitPriceCents)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mt-3 flex items-end justify-between gap-3 border-t border-white/15 pt-3">
                    <div>
                      <p className="font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-white/70">
                        Valor fictício já pago
                      </p>
                      <p className="mt-1 text-[11.5px] leading-snug text-white/70">
                        Nenhuma cobrança é feita no totem.
                      </p>
                    </div>
                    <p className="font-mono text-[20px] font-extrabold leading-none text-brand">
                      {formatBRL(selectedTotalCents)}
                    </p>
                  </div>
                </>
              )}

              {items.length > 0 && current.baggage.requiresCounter ? (
                <p className="mt-4 flex items-start gap-2.5 rounded-[16px] border border-brand/35 bg-white/[0.07] px-3.5 py-3 text-[12px] leading-snug text-white/85">
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                  <span>
                    Há item desta reserva disponível apenas no balcão de atendimento. Entregue-o
                    no balcão.
                  </span>
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-2.5">
              {items.length === 0 || dispatchableItems.length === 0 ? (
                <button
                  type="button"
                  onClick={() => onFinish(current)}
                  className="group inline-flex h-16 w-full items-center justify-between gap-3 rounded-[18px] bg-brand pl-5 pr-2.5 text-left text-ink transition-[transform,background-color] duration-200 hover:bg-brand-hover active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                >
                  <span className="flex flex-col">
                    <span className="text-[15px] font-extrabold uppercase leading-tight tracking-[0.02em]">
                      Concluir atendimento
                    </span>
                    <span className="mt-1 text-[11.5px] font-semibold leading-none text-ink/90">
                      Finalizar no totem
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
              ) : (
                <>
                  {issueError ? <ErrorNotice message={issueError} tone="dark" /> : null}

                  <button
                    type="button"
                    onClick={() => void handleIssue()}
                    disabled={issuing || selectedCount === 0}
                    className="group inline-flex h-16 w-full items-center justify-between gap-3 rounded-[18px] bg-brand pl-5 pr-2.5 text-left text-ink transition-[transform,background-color] duration-200 hover:bg-brand-hover active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-65 disabled:hover:bg-brand disabled:active:translate-y-0 disabled:focus-visible:ring-white/45 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                  >
                    <span className="flex flex-col">
                      <span className="text-[15px] font-extrabold uppercase leading-tight tracking-[0.02em]">
                        {issuing
                          ? 'Emitindo etiquetas...'
                          : selectedCount === 0
                            ? 'Selecione as bagagens'
                            : selectedCount === 1
                              ? 'Emitir 1 etiqueta'
                              : `Emitir ${selectedCount} etiquetas`}
                      </span>
                      <span className="mt-1 text-[11.5px] font-semibold leading-none text-ink/90">
                        {issuing
                          ? 'Aguarde um instante'
                          : selectedCount === 0
                            ? 'Escolha ao menos uma bagagem'
                            : 'Documentos demonstrativos, sem validade'}
                      </span>
                    </span>
                    <span
                      className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-ink text-brand"
                      aria-hidden="true"
                    >
                      {issuing ? (
                        <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Tag
                          className="size-5 transition-transform duration-200 group-hover:scale-110"
                          strokeWidth={2.4}
                        />
                      )}
                    </span>
                  </button>
                </>
              )}

              {addingMore ? (
                <button
                  type="button"
                  onClick={handleCancelAddMore}
                  disabled={issuing}
                  className="inline-flex h-12 w-full items-center justify-center rounded-[14px] border border-white/20 px-4 text-[13px] font-bold text-white transition-colors duration-150 hover:bg-white/10 disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                >
                  Voltar às etiquetas
                </button>
              ) : items.length > 0 && dispatchableItems.length > 0 && !current.baggage.hasIssuedTags ? (
                <button
                  type="button"
                  onClick={() => onFinish(current)}
                  disabled={issuing}
                  className="inline-flex h-12 w-full items-center justify-center rounded-[14px] border border-white/20 px-4 text-[13px] font-bold text-white transition-colors duration-150 hover:bg-white/10 disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                >
                  Concluir sem despachar
                </button>
              ) : null}
            </div>

            <p className="flex items-start gap-2 text-[11.5px] leading-snug text-white/75">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
              Ambiente de demonstração: nenhuma cobrança é feita e nenhum sistema real é consultado.
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-4 grid flex-1 grid-cols-1 items-start gap-4 lg:mt-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] xl:gap-5">
          {/* Etiquetas emitidas */}
          <div
            className="reveal relative overflow-hidden rounded-[28px] border border-line bg-white p-5 shadow-[0_22px_50px_-34px_rgba(15,16,13,0.4)] sm:p-7 xl:rounded-[32px] xl:p-8"
            style={revealDelay(140)}
          >
            <div
              aria-hidden="true"
              className="stripe-band pointer-events-none absolute inset-x-0 top-0 h-28 opacity-70 [mask-image:linear-gradient(to_bottom,black,transparent)]"
            />

            <div className="relative">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">
                    Etiquetas emitidas
                  </p>
                  <h2 className="mt-1.5 text-[23px] font-extrabold leading-tight tracking-[-0.035em] text-ink sm:text-[26px]">
                    Suas etiquetas demonstrativas
                  </h2>
                </div>

                <span className="rounded-full bg-brand px-3.5 py-2 font-mono text-[10px] font-extrabold uppercase leading-none tracking-[0.12em] text-ink">
                  {pluralize(tags.length, 'etiqueta', 'etiquetas')}
                </span>
              </div>

              <p role="status" aria-live="polite" className="sr-only">
                {liveMessage}
              </p>

              {tags.length === 0 ? (
                <p className="mt-5 rounded-[18px] border border-line bg-canvas px-4 py-4 text-[13px] leading-snug text-muted">
                  As etiquetas emitidas aparecerão aqui.
                </p>
              ) : (
                <div className="mt-5 grid gap-3.5 sm:grid-cols-2 2xl:grid-cols-3">
                  {tags.map((tag) => (
                    <BaggageTagCard key={tag.tagCode} tag={tag} reservation={current} />
                  ))}
                </div>
              )}

              <p className="mt-4 flex items-start gap-2 text-[11.5px] leading-snug text-muted">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-strong" aria-hidden="true" />
                <span>
                  Documentos demonstrativos gerados pela API. Os códigos <strong>FB2…</strong> não
                  são códigos IATA reais e não têm validade para embarque.
                </span>
              </p>
            </div>
          </div>

          {/* Impressão simulada e conclusão */}
          <div
            className="reveal flex min-w-0 flex-col gap-4 rounded-[28px] bg-ink p-5 text-white shadow-[0_26px_60px_-34px_rgba(15,16,13,0.75)] sm:p-6 xl:rounded-[32px] xl:p-7"
            style={revealDelay(200)}
          >
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-brand">
                <Printer className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
                Impressão simulada · sem hardware
              </span>
              <h2 className="mt-3 text-[24px] font-extrabold leading-tight tracking-[-0.03em] xl:text-[27px]">
                {hasPrinted ? 'Impressão registrada' : 'Imprimir as etiquetas'}
              </h2>

              <dl className="mt-4 grid grid-cols-2 gap-2.5">
                <div className="rounded-[16px] bg-white/[0.07] px-3.5 py-3">
                  <dt className="font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-white/70">
                    Etiquetas emitidas
                  </dt>
                  <dd className="mt-1.5 font-mono text-[24px] font-extrabold leading-none text-white">
                    {tags.length}
                  </dd>
                </div>
                <div className="rounded-[16px] bg-white/[0.07] px-3.5 py-3">
                  <dt className="font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-white/70">
                    Vias impressas
                  </dt>
                  <dd className="mt-1.5 font-mono text-[24px] font-extrabold leading-none text-brand">
                    {printCount}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 rounded-[18px] border border-white/15 bg-white/[0.05] px-4 py-3.5 text-[12.5px] leading-snug text-white/85">
                {printJob ? (
                  <>
                    <p className="flex items-start gap-2.5">
                      <CircleCheck
                        className="mt-0.5 size-4 shrink-0 text-brand"
                        strokeWidth={2.4}
                        aria-hidden="true"
                      />
                      <span>{printJob.message}</span>
                    </p>
                    <p className="mt-2 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-brand">
                      Job {printJob.jobId} · {formatShortDateTime(printJob.printedAt)}
                    </p>
                  </>
                ) : hasPrinted && lastPrintedAt ? (
                  <p className="flex items-start gap-2.5">
                    <CircleCheck
                      className="mt-0.5 size-4 shrink-0 text-brand"
                      strokeWidth={2.4}
                      aria-hidden="true"
                    />
                    <span>
                      Estas etiquetas já foram enviadas para impressão simulada em{' '}
                      {formatShortDateTime(lastPrintedAt)}.
                    </span>
                  </p>
                ) : (
                  <p className="flex items-start gap-2.5">
                    <Printer
                      className="mt-0.5 size-4 shrink-0 text-brand"
                      strokeWidth={2.3}
                      aria-hidden="true"
                    />
                    <span>
                      As etiquetas ainda não foram impressas. A impressão é simulada e registra
                      um job no histórico, sem acionar equipamento físico.
                    </span>
                  </p>
                )}
              </div>

              {current.baggage.requiresCounter ? (
                <p className="mt-3 flex items-start gap-2.5 rounded-[16px] border border-brand/35 bg-white/[0.07] px-3.5 py-3 text-[12px] leading-snug text-white/85">
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                  <span>
                    Há item desta reserva disponível apenas no balcão de atendimento. Entregue-o
                    no balcão.
                  </span>
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-2.5">
              {printError ? (
                <ErrorNotice
                  message={printError}
                  tone="dark"
                  onRetry={() => void handlePrint()}
                  retrying={printing}
                />
              ) : null}

              <button
                type="button"
                onClick={() => void handlePrint()}
                disabled={printing}
                className={cn(
                  'group inline-flex h-16 w-full items-center justify-between gap-3 rounded-[18px] pl-5 pr-2.5 text-left transition-[transform,background-color,color] duration-200 active:translate-y-0.5 disabled:cursor-wait disabled:opacity-80 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink',
                  hasPrinted
                    ? 'border border-white/20 bg-transparent text-white hover:bg-white/10'
                    : 'bg-brand text-ink hover:bg-brand-hover',
                )}
              >
                <span className="flex flex-col">
                  <span className="text-[15px] font-extrabold uppercase leading-tight tracking-[0.02em]">
                    {printing
                      ? 'Enviando para impressão...'
                      : hasPrinted
                        ? 'Reimprimir etiquetas'
                        : 'Imprimir etiquetas'}
                  </span>
                  <span
                    className={cn(
                      'mt-1 text-[11.5px] font-semibold leading-none',
                      hasPrinted ? 'text-white/75' : 'text-ink/90',
                    )}
                  >
                    {printing
                      ? 'Aguarde um instante'
                      : hasPrinted
                        ? 'Registrar uma nova via simulada'
                        : 'Impressão simulada · sem hardware'}
                  </span>
                </span>
                <span
                  className={cn(
                    'flex size-11 shrink-0 items-center justify-center rounded-[14px]',
                    hasPrinted ? 'bg-brand text-ink' : 'bg-ink text-brand',
                  )}
                  aria-hidden="true"
                >
                  {printing ? (
                    <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Printer
                      className="size-5 transition-transform duration-200 group-hover:scale-110"
                      strokeWidth={2.4}
                    />
                  )}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onFinish(current)}
                disabled={printing}
                className={cn(
                  'group inline-flex h-16 w-full items-center justify-between gap-3 rounded-[18px] pl-5 pr-2.5 text-left transition-[transform,background-color,color] duration-200 active:translate-y-0.5 disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink',
                  hasPrinted
                    ? 'bg-brand text-ink hover:bg-brand-hover'
                    : 'border border-white/20 bg-transparent text-white hover:bg-white/10',
                )}
              >
                <span className="flex flex-col">
                  <span className="text-[15px] font-extrabold uppercase leading-tight tracking-[0.02em]">
                    Concluir atendimento
                  </span>
                  <span
                    className={cn(
                      'mt-1 text-[11.5px] font-semibold leading-none',
                      hasPrinted ? 'text-ink/90' : 'text-white/75',
                    )}
                  >
                    {hasPrinted ? 'Finalizar no totem' : 'Pode imprimir depois, se preferir'}
                  </span>
                </span>
                <span
                  className={cn(
                    'flex size-11 shrink-0 items-center justify-center rounded-[14px]',
                    hasPrinted ? 'bg-ink text-brand' : 'bg-brand text-ink',
                  )}
                  aria-hidden="true"
                >
                  <ArrowRight
                    className="size-5 transition-transform duration-200 group-hover:translate-x-0.5"
                    strokeWidth={2.4}
                  />
                </span>
              </button>

              {current.baggage.canDispatchMore ? (
                <button
                  type="button"
                  onClick={handleAddMore}
                  disabled={printing}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-[14px] border border-white/20 px-4 text-[13px] font-bold text-white transition-colors duration-150 hover:bg-white/10 disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                >
                  <Plus className="size-4" strokeWidth={2.5} aria-hidden="true" />
                  Adicionar mais bagagens
                </button>
              ) : null}
            </div>

            <p className="flex items-start gap-2 text-[11.5px] leading-snug text-white/75">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
              A impressão é simulada: o job entra em OperationLogs, mas nenhum equipamento é
              acionado.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
