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

/** Situação do atendimento no totem: cada reserva pode ser atendida uma única vez. */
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
  /** true quando existe ao menos uma unidade disponível para despacho no totem. */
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

/** Estado das etiquetas de uma reserva (usado na tela de etiquetas). */
export interface BaggageTagsState {
  bookingCode: string;
  tags: BaggageTagSummary[];
  printedAt: string | null;
  printCount: number;
}

/** Evento público do histórico de atendimento (sem metadados internos). */
export interface OperationEvent {
  eventType: string;
  description: string;
  createdAt: string;
}

/** Linha de reserva como armazenada no banco, antes das regras de domínio. */
export interface StoredReservationRecord {
  internalId: number;
  passengerId: number;
  flightId: number;
  bookingCode: string;
  passengerName: string;
  flightNumber: string;
  origin: AirportSummary;
  destination: AirportSummary;
  departureAt: string;
  seat: string | null;
  reservationStatus: ReservationStatus;
  statusReason: string | null;
  demoScenario: string;
  checkedInAt: string | null;
}

/** Registro interno da reserva, com identificadores de banco não expostos pela API. */
export interface ReservationRecord extends IdentifiedReservation {
  internalId: number;
  passengerId: number;
  flightId: number;
}

export interface Passenger {
  id: number;
  fullName: string;
  isDemo: boolean;
}

export interface Flight {
  id: number;
  flightNumber: string;
  origin: AirportSummary;
  destination: AirportSummary;
  departureAt: string;
  isDemo: boolean;
}

export interface BaggageServiceRecord {
  id: number;
  reservationId: number;
  category: BaggageCategory;
  quantityContracted: number;
  quantityPaid: number;
  isAvailable: boolean;
  unitPriceCents: number;
}

export interface CheckInRecord {
  id: number;
  reservationId: number;
  checkedInAt: string;
}

export interface BaggageTagRecord {
  id: number;
  reservationId: number;
  baggageServiceId: number;
  tagCode: string;
  category: BaggageCategory;
  status: BaggageTagStatus;
  issuedAt: string;
}

export interface OperationLogRecord {
  id: number;
  reservationId: number | null;
  bookingCode: string | null;
  eventType: string;
  description: string;
  metadataJson: string | null;
  createdAt: string;
}
