export type ReservationStatus = 'CONFIRMED' | 'CANCELLED' | 'INELIGIBLE';
export type CheckInStatus = 'CHECKED_IN' | 'NOT_CHECKED_IN';
export type BaggageCategory = 'SMALL' | 'LARGE' | 'SPECIAL';
export type BaggageTagStatus = 'ISSUED' | 'VOIDED' | 'REISSUED';

export interface AirportSummary {
  code: string;
  city: string;
}

/** Dados públicos de uma reserva identificada, sem identificadores internos. */
export interface ReservationSummary {
  bookingCode: string;
  passengerName: string;
  flightNumber: string;
  origin: AirportSummary;
  destination: AirportSummary;
  departureAt: string;
  reservationStatus: ReservationStatus;
  checkInStatus: CheckInStatus;
  demoScenario: string;
  isDemo: true;
}

export interface ReservationEligibility {
  allowed: boolean;
  reason: string | null;
}

export interface CheckInSummary {
  status: CheckInStatus;
  checkedInAt: string | null;
}

export type AttendanceStatus = 'COMPLETED' | 'NOT_COMPLETED';

/** Situação do atendimento: cada reserva pode ser atendida uma única vez. */
export interface AttendanceSummary {
  status: AttendanceStatus;
  completedAt: string | null;
}

/** Situação de uma categoria de bagagem da reserva, já com as regras aplicadas. */
export interface BaggageItemState {
  category: BaggageCategory;
  label: string;
  description: string;
  quantityContracted: number;
  quantityPaid: number;
  quantityDispatched: number;
  /** Unidades que ainda podem ser despachadas no totem (0 quando indisponível). */
  quantityRemaining: number;
  unitPriceCents: number;
  isAvailable: boolean;
  maxPerReservation: number;
  /** Aviso operacional (ex.: item disponível apenas no balcão). */
  note: string | null;
}

export interface BaggageSummary {
  items: BaggageItemState[];
  totalContracted: number;
  totalDispatched: number;
  canDispatchMore: boolean;
  hasIssuedTags: boolean;
  /** true quando há item contratado que precisa ser entregue no balcão. */
  requiresCounter: boolean;
}

/** Reserva identificada e exibida nas telas do totem. */
export interface IdentifiedReservation extends ReservationSummary {
  seat: string | null;
  eligibility: ReservationEligibility;
  checkIn: CheckInSummary;
  attendance: AttendanceSummary;
  baggage: BaggageSummary;
}

/** Etiqueta de bagagem emitida (documento demonstrativo). */
export interface BaggageTagSummary {
  tagCode: string;
  category: BaggageCategory;
  categoryLabel: string;
  sequence: number;
  status: BaggageTagStatus;
  issuedAt: string;
}

/** Item de seleção de bagagens enviado pelo totem. */
export interface BaggageSelectionItem {
  category: BaggageCategory;
  quantity: number;
}

/** Estado das etiquetas de uma reserva (emitidas + histórico de impressão simulada). */
export interface BaggageTagsState {
  bookingCode: string;
  tags: BaggageTagSummary[];
  printedAt: string | null;
  printCount: number;
}

export interface IssueBaggageTagsResult {
  reservation: IdentifiedReservation;
  tags: BaggageTagSummary[];
}

/** Resultado comum de um job de impressão simulada. */
export interface PrintJobResult {
  jobId: string;
  provider: 'SIMULATED' | 'OFFICIAL_DRIVER';
  printedAt: string;
  message: string;
}

/** Job de impressão das etiquetas de bagagem. */
export interface BaggageTagPrintJobResult extends PrintJobResult {
  tagCodes: string[];
}

/** Job de impressão do cartão de embarque. */
export interface BoardingPassPrintJobResult extends PrintJobResult {
  passengerName: string;
  seat: string | null;
}

export interface PrintBaggageTagsResult {
  job: BaggageTagPrintJobResult;
  reservation: IdentifiedReservation;
  tags: BaggageTagSummary[];
  printedAt: string;
  printCount: number;
}

export interface PrintBoardingPassResult {
  job: BoardingPassPrintJobResult;
  reservation: IdentifiedReservation;
  printedAt: string;
  printCount: number;
}

/** Evento público do histórico de atendimento (sem metadados internos). */
export interface OperationEvent {
  eventType: string;
  description: string;
  createdAt: string;
}

export interface ReservationHistory {
  bookingCode: string;
  events: OperationEvent[];
}

export interface AttendanceCompletion {
  bookingCode: string;
  completedAt: string;
}

// ---------- Formulário público de reserva (compra simulada) ----------

export interface ReservationFormDestination {
  code: string;
  city: string;
  fareCents: number;
}

export interface ReservationFormBaggageOption {
  category: BaggageCategory;
  label: string;
  description: string;
  rules: string;
  priceCents: number;
  quantity: number;
  maxQuantity: number;
}

export interface ReservationFormExcessBaggage {
  category: 'EXCESS';
  label: string;
  description: string;
  rules: string;
  priceCents: number;
}

export interface ReservationFormOptions {
  origin: AirportSummary;
  destinations: ReservationFormDestination[];
  baggageOptions: ReservationFormBaggageOption[];
  excessBaggage: ReservationFormExcessBaggage;
  disclaimer: string;
}

export interface CreateReservationInput {
  passengerName: string;
  destinationCode: string;
  baggageItems: BaggageSelectionItem[];
  excessBaggage: boolean;
}

export interface ReservationPurchaseSummary {
  fareCents: number;
  baggageCents: number;
  excessCents: number;
  totalCents: number;
  baggageItems: BaggageSelectionItem[];
  excessBaggage: boolean;
}

export interface CreateReservationResult {
  reservation: IdentifiedReservation;
  purchase: ReservationPurchaseSummary;
  qrPayload: string;
  expiresAt: string;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
  };
}
