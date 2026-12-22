import {
  ArrowRight,
  CircleAlert,
  ExternalLink,
  House,
  LoaderCircle,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, identifyByBookingCode, identifyByQrPayload } from '../../lib/api';
import { cn } from '../../lib/cn';
import {
  DEFAULT_DEMO_BOOKING_CODE,
  DEFAULT_DEMO_QR_PAYLOAD,
  isValidBookingCodeInput,
  normalizeBookingCodeInput,
} from '../../lib/demoQr';
import { getReservationFormUrl } from '../../lib/formUrl';
import { revealDelay } from '../../lib/reveal';
import type { IdentifiedReservation } from '../../types/api';
import { GolLogo } from '../brand/GolLogo';
import { DemoQrCode } from './DemoQrCode';

interface IdentificationScreenProps {
  onIdentified: (reservation: IdentifiedReservation) => void;
  onHome: () => void;
}

type LookupKey = 'qr' | 'manual';

interface LookupAttempt {
  key: LookupKey;
  task: () => Promise<IdentifiedReservation>;
}

const PRIVACY_ITEMS = [
  {
    icon: ScanLine,
    title: 'Leitura simulada',
    detail: 'O botão do QR Code envia o cartão demonstrativo para a API, sem acionar câmera.',
  },
  {
    icon: Ticket,
    title: 'Código da reserva',
    detail: 'São 6 letras ou números, sem espaços. O código é normalizado para maiúsculas.',
  },
  {
    icon: ShieldCheck,
    title: 'Só a sua reserva',
    detail: 'Nenhuma outra reserva é listada ou exibida neste totem.',
  },
] as const;

/**
 * Tela 1 do fluxo — Identificação do passageiro.
 * Lê um QR Code demonstrativo (simulado) ou consulta a reserva pelo código
 * digitado. Por confidencialidade, não existe lista de reservas de terceiros.
 */
export function IdentificationScreen({ onIdentified, onHome }: IdentificationScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const lastAttemptRef = useRef<LookupAttempt | null>(null);
  const formUrl = getReservationFormUrl();

  const [pending, setPending] = useState<LookupKey | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  async function runLookup(key: LookupKey, task: () => Promise<IdentifiedReservation>) {
    if (pending) {
      return;
    }

    lastAttemptRef.current = { key, task };
    setPending(key);
    setLookupError(null);

    try {
      const reservation = await task();
      onIdentified(reservation);
    } catch (lookupFailure) {
      setPending(null);
      setLookupError(
        lookupFailure instanceof ApiError
          ? lookupFailure.message
          : 'Não foi possível identificar a reserva. Tente novamente.',
      );
    }
  }

  function handleQrRead() {
    void runLookup('qr', () => identifyByQrPayload(DEFAULT_DEMO_QR_PAYLOAD));
  }

  function handleRetry() {
    const lastAttempt = lastAttemptRef.current;
    if (lastAttempt) {
      void runLookup(lastAttempt.key, lastAttempt.task);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalized = normalizeBookingCodeInput(code);

    if (!normalized) {
      setFieldError('Digite o código da reserva para continuar.');
      return;
    }

    if (!isValidBookingCodeInput(normalized)) {
      setFieldError('O código deve ter 6 letras ou números (ex.: ABC123).');
      return;
    }

    setFieldError(null);
    void runLookup('manual', () => identifyByBookingCode(normalized));
  }

  const isBusy = pending !== null;

  return (
    <section aria-labelledby="identification-title" className="flex flex-1 flex-col py-1 lg:py-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="reveal flex flex-wrap items-center gap-2.5" style={revealDelay(30)}>
            <span className="rounded-md bg-brand px-2 py-1 font-mono text-[10px] font-extrabold uppercase leading-none tracking-[0.14em] text-ink">
              Etapa 01 · Identificação
            </span>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-muted sm:text-[11px]">
              Identificação do passageiro
            </span>
          </div>

          <h1
            id="identification-title"
            ref={headingRef}
            tabIndex={-1}
            className="reveal mt-2.5 text-[28px] font-extrabold leading-[1.02] tracking-[-0.045em] text-ink outline-none sm:text-[36px] xl:text-[42px] 2xl:text-[48px]"
            style={revealDelay(80)}
          >
            Identifique-se para começar.
          </h1>

          <p
            className="reveal mt-2 max-w-[760px] text-[14px] leading-relaxed text-muted xl:text-[15px]"
            style={revealDelay(140)}
          >
            Leia o QR Code do cartão de embarque (para quem já fez o check-in) ou digite o
            código da reserva. Por segurança, apenas a sua reserva é exibida.
          </p>
        </div>

        <button
          type="button"
          onClick={onHome}
          className="btn-ghost reveal"
          style={revealDelay(140)}
        >
          <House className="size-4" strokeWidth={2.3} aria-hidden="true" />
          Início
        </button>
      </div>

      <div className="mt-4 grid flex-1 grid-cols-1 gap-5 lg:mt-5 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] xl:grid-cols-[minmax(0,540px)_minmax(0,1fr)] xl:gap-6 2xl:grid-cols-[minmax(0,600px)_minmax(0,1fr)]">
        {/* Leitura simulada de QR Code + código manual */}
        <div
          className="reveal flex min-w-0 flex-col overflow-hidden rounded-[28px] bg-ink text-white shadow-[0_26px_60px_-32px_rgba(15,16,13,0.7)] xl:rounded-[32px]"
          style={revealDelay(180)}
        >
          <div className="flex items-center justify-between gap-3 px-5 pt-5 sm:px-6 xl:px-7 xl:pt-6">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[14px] bg-brand text-ink">
                <ScanLine className="size-5" strokeWidth={2.4} aria-hidden="true" />
              </span>
              <div>
                <p className="text-[15px] font-extrabold leading-tight">Leitura do QR Code</p>
                <p className="mt-0.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-brand">
                  Simulada · sem câmera física
                </p>
              </div>
            </div>
            <span className="rounded-full border border-white/20 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-white/75">
              Demo
            </span>
          </div>

          <div className="px-5 pt-4 sm:px-6 xl:px-7">
            <div className="flex items-center gap-4 rounded-[20px] bg-brand p-3.5 text-ink sm:gap-5 sm:p-4">
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center rounded-[11px] bg-white px-2.5 py-1.5 shadow-[0_8px_18px_-12px_rgba(15,16,13,0.55)]">
                  <GolLogo className="h-[18px] sm:h-[21px]" />
                </span>
                <p className="mt-3 font-mono text-[9px] font-extrabold uppercase tracking-[0.16em] text-ink/80">
                  Cartão de embarque · demo
                </p>
                <p className="mt-1.5 text-[18px] font-extrabold uppercase leading-[1.05] tracking-[-0.03em] sm:text-[20px] xl:text-[22px]">
                  QR Code demonstrativo
                </p>
                <p className="mt-2 max-w-[270px] text-[12px] font-semibold leading-snug text-ink/85">
                  A leitura simulada consulta a reserva vinculada a este cartão; com check-in
                  feito, o atendimento segue direto para as bagagens.
                </p>
              </div>

              <div className="shrink-0 rounded-[14px] bg-white p-2 shadow-[0_8px_20px_-10px_rgba(15,16,13,0.45)]">
                <DemoQrCode
                  seed={DEFAULT_DEMO_BOOKING_CODE}
                  className="size-[90px] sm:size-[104px] xl:size-[112px]"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-1 flex-col px-5 pb-5 pt-4 sm:px-6 sm:pb-6 xl:px-7 xl:pb-7">
            <button
              type="button"
              onClick={handleQrRead}
              disabled={isBusy}
              className="group inline-flex h-[60px] w-full items-center justify-between gap-4 rounded-[18px] bg-brand pl-5 pr-2.5 text-left text-ink transition-[transform,background-color] duration-200 hover:bg-brand-hover active:translate-y-0.5 disabled:cursor-wait disabled:opacity-80 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
            >
              <span className="text-[15px] font-extrabold uppercase leading-tight tracking-[0.02em] sm:text-base">
                {pending === 'qr' ? 'Lendo QR Code...' : 'Simular leitura do QR Code'}
              </span>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-ink text-brand">
                {pending === 'qr' ? (
                  <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
                ) : (
                  <ScanLine
                    className="size-5 transition-transform duration-200 group-hover:scale-110"
                    strokeWidth={2.4}
                    aria-hidden="true"
                  />
                )}
              </span>
            </button>

            <div className="my-4 flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-white/15" />
              <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.16em] text-white/60">
                ou digite o código da reserva
              </span>
              <span className="h-px flex-1 bg-white/15" />
            </div>

            <form onSubmit={handleSubmit} noValidate>
              <label htmlFor="booking-code" className="sr-only">
                Código da reserva
              </label>
              <div className="flex gap-2">
                <input
                  id="booking-code"
                  name="bookingCode"
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value.toUpperCase());
                    if (fieldError) {
                      setFieldError(null);
                    }
                    if (lookupError) {
                      setLookupError(null);
                    }
                  }}
                  placeholder="Ex.: ABC123"
                  maxLength={12}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  disabled={isBusy}
                  aria-invalid={fieldError ? true : undefined}
                  aria-describedby={fieldError ? 'booking-code-error' : undefined}
                  className="h-[56px] min-w-0 flex-1 rounded-[16px] border border-white/20 bg-white/[0.08] px-4 font-mono text-[17px] font-bold uppercase tracking-[0.12em] text-white placeholder:font-sans placeholder:text-[14px] placeholder:font-semibold placeholder:normal-case placeholder:tracking-normal placeholder:text-white/45 focus:border-brand focus:bg-white/10 focus:outline-none focus:ring-2 focus:ring-brand/40 disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex h-[56px] shrink-0 items-center gap-2 rounded-[16px] bg-white px-5 text-[14px] font-extrabold text-ink transition-[transform,background-color] duration-150 hover:bg-brand active:translate-y-0.5 disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                >
                  {pending === 'manual' ? (
                    <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  ) : null}
                  Buscar
                  {pending !== 'manual' ? (
                    <ArrowRight className="size-4" strokeWidth={2.4} aria-hidden="true" />
                  ) : null}
                </button>
              </div>
              {fieldError ? (
                <p
                  id="booking-code-error"
                  role="alert"
                  className="mt-2 text-[12.5px] font-semibold text-[#ffd8c2]"
                >
                  {fieldError}
                </p>
              ) : null}
            </form>

            <p className="mt-3 flex items-start gap-2 text-[11.5px] leading-snug text-white/65">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
              Nenhuma lista de reservas é exibida neste totem.
            </p>

            {lookupError ? (
              <div
                role="alert"
                className="mt-3 rounded-[16px] border border-[#ffb4a8]/30 bg-[#a12a1f]/35 px-3.5 py-3 text-[12.5px] leading-snug text-[#ffe3dd]"
              >
                <div className="flex items-start gap-2.5">
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>{lookupError}</span>
                </div>
                <button
                  type="button"
                  onClick={handleRetry}
                  disabled={isBusy}
                  className="mt-2.5 inline-flex h-9 items-center gap-2 rounded-[10px] bg-white/10 px-3 text-[12px] font-bold text-white transition-colors hover:bg-white/15 disabled:cursor-wait disabled:opacity-70 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/35 focus-visible:ring-offset-2 focus-visible:ring-offset-[#45130e]"
                >
                  <RefreshCw
                    className={cn('size-3.5', isBusy ? 'animate-spin' : '')}
                    strokeWidth={2.4}
                    aria-hidden="true"
                  />
                  Tentar novamente
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {/* Privacidade e orientações */}
        <aside
          aria-label="Privacidade e orientações"
          className="reveal flex min-w-0 flex-col gap-4"
          style={revealDelay(240)}
        >
          <div className="relative flex-1 overflow-hidden rounded-[28px] border border-line bg-white p-5 shadow-[0_22px_50px_-34px_rgba(15,16,13,0.4)] sm:p-6 xl:rounded-[32px] xl:p-7">
            <div
              aria-hidden="true"
              className="stripe-band pointer-events-none absolute inset-x-0 top-0 h-28 opacity-70 [mask-image:linear-gradient(to_bottom,black,transparent)]"
            />

            <div className="relative">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <span className="flex size-12 items-center justify-center rounded-[16px] bg-brand text-ink shadow-[0_14px_28px_-18px_rgba(184,72,10,0.9)] sm:size-14">
                  <ShieldCheck className="size-6 sm:size-7" strokeWidth={2.3} aria-hidden="true" />
                </span>
                <span className="rounded-full border border-line bg-canvas px-3 py-1.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-muted">
                  Atendimento individual
                </span>
              </div>

              <h2 className="mt-4 text-[25px] font-extrabold leading-[1.04] tracking-[-0.038em] text-ink sm:text-[30px] xl:text-[34px] 2xl:text-[38px]">
                Sua reserva é privada.
              </h2>
              <p className="mt-2.5 max-w-[600px] text-[14px] leading-relaxed text-muted xl:text-[15px]">
                Por segurança, este totem não mostra a lista de reservas de outros passageiros.
                Na próxima tela aparece apenas a reserva identificada por você, pelo QR Code ou
                pelo código de reserva.
              </p>

              <ul className="mt-4 grid gap-2">
                {PRIVACY_ITEMS.map((item) => {
                  const Icon = item.icon;

                  return (
                    <li
                      key={item.title}
                      className="flex items-start gap-3 rounded-[16px] border border-line bg-canvas px-3.5 py-2.5 sm:px-4"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-brand text-ink">
                        <Icon className="size-[18px]" strokeWidth={2.3} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-extrabold leading-tight tracking-[-0.015em] text-ink">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-[12px] leading-snug text-muted">{item.detail}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* QR Code real: abre o formulário público de reserva no celular */}
              <div className="mt-4 flex items-center gap-3.5 rounded-[18px] border border-line bg-canvas p-3 sm:gap-4 sm:p-3.5">
                <div
                  role="img"
                  aria-label="QR Code que abre o formulário de reserva no celular"
                  className="shrink-0 rounded-[12px] bg-white p-2 shadow-[0_10px_20px_-16px_rgba(15,16,13,0.55)] ring-1 ring-line"
                >
                  <QRCodeSVG
                    value={formUrl}
                    size={104}
                    level="M"
                    marginSize={0}
                    bgColor="#ffffff"
                    fgColor="#0f100d"
                    aria-hidden="true"
                    focusable="false"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-mono text-[9px] font-extrabold uppercase tracking-[0.16em] text-ink">
                    Teste com a sua reserva
                  </p>
                  <p className="mt-0.5 text-[13.5px] font-extrabold leading-tight tracking-[-0.02em] text-ink">
                    Aponte a câmera do celular para o QR Code
                  </p>
                  <p className="mt-1 text-[11.5px] leading-snug text-muted">
                    Crie sua reserva fictícia em uma compra simulada no celular e use o código
                    gerado aqui no totem.
                  </p>
                  <a
                    href={formUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-[10px] font-extrabold uppercase tracking-[0.1em] text-ink underline decoration-brand decoration-2 underline-offset-2 transition-colors hover:text-brand-deep focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-strong/70 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                  >
                    <ExternalLink className="size-3.5" strokeWidth={2.4} aria-hidden="true" />
                    Abrir formulário
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] bg-ink px-5 py-4 text-white sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <GolLogo variant="white" className="h-6" />
              <span className="h-8 w-px shrink-0 bg-white/20" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-brand">
                  Check-in e bagagem
                </p>
                <p className="mt-0.5 text-[13px] font-extrabold leading-tight">
                  Aeroporto de Congonhas · CGH
                </p>
              </div>
            </div>
            <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-white/60">
              Etapa 1 de 4
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}
