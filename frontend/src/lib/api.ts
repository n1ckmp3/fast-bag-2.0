import type {
  ApiErrorPayload,
  AttendanceCompletion,
  BaggageSelectionItem,
  BaggageTagsState,
  CreateReservationInput,
  CreateReservationResult,
  IdentifiedReservation,
  IssueBaggageTagsResult,
  PrintBaggageTagsResult,
  PrintBoardingPassResult,
  ReservationFormOptions,
  ReservationHistory,
} from '../types/api';

/** Erro normalizado da API de demonstração. */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  signal?: AbortSignal;
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

/** Extrai a mensagem exibível de um erro da API, com texto alternativo. */
export function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal } = options;

  let response: Response;

  try {
    response = await fetch(path, {
      method,
      signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }

    throw new ApiError(
      'NETWORK_ERROR',
      'Não foi possível conectar ao servidor de demonstração. Verifique se a API está em execução e tente novamente.',
      0,
    );
  }

  let payload: unknown = null;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const apiError = (payload as Partial<ApiErrorPayload> | null)?.error;

    throw new ApiError(
      apiError?.code ?? 'UNKNOWN_ERROR',
      apiError?.message ?? 'Não foi possível concluir a operação. Tente novamente.',
      response.status,
    );
  }

  return payload as T;
}

function reservationPath(bookingCode: string): string {
  return `/api/reservations/${encodeURIComponent(bookingCode)}`;
}

// ---------- Formulário público de reserva (compra simulada) ----------

export async function fetchReservationFormOptions(
  signal?: AbortSignal,
): Promise<ReservationFormOptions> {
  const response = await request<{ data: ReservationFormOptions }>(
    '/api/demo/reservation-options',
    { signal },
  );
  return response.data;
}

export async function createReservation(
  input: CreateReservationInput,
  signal?: AbortSignal,
): Promise<CreateReservationResult> {
  const response = await request<{ data: CreateReservationResult }>('/api/reservations', {
    method: 'POST',
    body: input,
    signal,
  });
  return response.data;
}

// ---------- Identificação ----------

export async function identifyByQrPayload(
  payload: string,
  signal?: AbortSignal,
): Promise<IdentifiedReservation> {
  const response = await request<{ data: IdentifiedReservation }>('/api/identification/qr', {
    method: 'POST',
    body: { payload },
    signal,
  });
  return response.data;
}

export async function identifyByBookingCode(
  bookingCode: string,
  signal?: AbortSignal,
): Promise<IdentifiedReservation> {
  const response = await request<{ data: IdentifiedReservation }>(reservationPath(bookingCode), {
    signal,
  });
  return response.data;
}

// ---------- Check-in ----------

export async function performCheckIn(
  bookingCode: string,
  signal?: AbortSignal,
): Promise<IdentifiedReservation> {
  const response = await request<{ data: IdentifiedReservation }>(
    `${reservationPath(bookingCode)}/check-in`,
    { method: 'POST', signal },
  );
  return response.data;
}

// ---------- Cartão de embarque (impressão simulada) ----------

export async function printBoardingPass(
  bookingCode: string,
  signal?: AbortSignal,
): Promise<PrintBoardingPassResult> {
  const response = await request<{ data: PrintBoardingPassResult }>(
    `${reservationPath(bookingCode)}/boarding-pass/print`,
    { method: 'POST', signal },
  );
  return response.data;
}

// ---------- Bagagens, etiquetas e impressão simulada ----------

export async function fetchBaggageTags(
  bookingCode: string,
  signal?: AbortSignal,
): Promise<BaggageTagsState> {
  const response = await request<{ data: BaggageTagsState }>(
    `${reservationPath(bookingCode)}/tags`,
    { signal },
  );
  return response.data;
}

export async function issueBaggageTags(
  bookingCode: string,
  items: BaggageSelectionItem[],
  signal?: AbortSignal,
): Promise<IssueBaggageTagsResult> {
  const response = await request<{ data: IssueBaggageTagsResult }>(
    `${reservationPath(bookingCode)}/tags`,
    { method: 'POST', body: { items }, signal },
  );
  return response.data;
}

export async function printBaggageTags(
  bookingCode: string,
  signal?: AbortSignal,
): Promise<PrintBaggageTagsResult> {
  const response = await request<{ data: PrintBaggageTagsResult }>(
    `${reservationPath(bookingCode)}/tags/print`,
    { method: 'POST', signal },
  );
  return response.data;
}

// ---------- Histórico e conclusão do atendimento ----------

export async function fetchReservationHistory(
  bookingCode: string,
  signal?: AbortSignal,
): Promise<ReservationHistory> {
  const response = await request<{ data: ReservationHistory }>(
    `${reservationPath(bookingCode)}/history`,
    { signal },
  );
  return response.data;
}

export async function completeAttendance(
  bookingCode: string,
  signal?: AbortSignal,
): Promise<AttendanceCompletion> {
  const response = await request<{ data: AttendanceCompletion }>(
    `${reservationPath(bookingCode)}/attendance/complete`,
    { method: 'POST', signal },
  );
  return response.data;
}
