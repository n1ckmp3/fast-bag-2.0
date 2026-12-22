export type PrinterProvider = 'SIMULATED' | 'OFFICIAL_DRIVER';

export interface BaggageTagPrintInput {
  bookingCode: string;
  tagCodes: string[];
}

export interface BoardingPassPrintInput {
  bookingCode: string;
  passengerName: string;
  flightNumber: string;
  originCode: string;
  destinationCode: string;
  seat: string | null;
}

/** Resultado comum de um job de impressão simulada. */
export interface PrintJobResult {
  jobId: string;
  provider: PrinterProvider;
  printedAt: string;
  message: string;
}

/** Job de impressão de etiquetas de bagagem (inclui os códigos enviados). */
export interface BaggageTagPrintJobResult extends PrintJobResult {
  tagCodes: string[];
}

/** Job de impressão do cartão de embarque (inclui passageiro e poltrona). */
export interface BoardingPassPrintJobResult extends PrintJobResult {
  passengerName: string;
  seat: string | null;
}

/**
 * Contrato de impressão do totem (etiquetas de bagagem e cartão de embarque).
 *
 * A única implementação é `SimulatedPrinterService`, que não acessa hardware
 * nem spooler. Um driver futuro (impressora térmica do totem) deve implementar
 * esta mesma interface, sem alterar as rotas.
 */
export interface PrinterService {
  readonly provider: PrinterProvider;
  /** Envia as etiquetas emitidas para a impressora e devolve o resultado do job. */
  printBaggageTags(input: BaggageTagPrintInput): Promise<BaggageTagPrintJobResult>;
  /** Envia o cartão de embarque do passageiro para a impressora. */
  printBoardingPass(input: BoardingPassPrintInput): Promise<BoardingPassPrintJobResult>;
}
