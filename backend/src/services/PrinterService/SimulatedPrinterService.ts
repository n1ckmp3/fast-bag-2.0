import { randomInt } from 'node:crypto';
import type {
  BaggageTagPrintInput,
  BaggageTagPrintJobResult,
  BoardingPassPrintInput,
  BoardingPassPrintJobResult,
  PrinterService,
} from './types.js';

/**
 * Impressora simulada: registra um job fictício e não aciona nenhum
 * equipamento (nem para etiquetas, nem para cartão de embarque). O atraso
 * padrão (150 ms) apenas torna o estado de carregamento perceptível na interface.
 */
export class SimulatedPrinterService implements PrinterService {
  readonly provider = 'SIMULATED' as const;

  constructor(private readonly delayMs = 150) {}

  private async startJob(): Promise<{ jobId: string; printedAt: string }> {
    if (this.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.delayMs));
    }

    const printedAt = new Date().toISOString();
    const datePart = printedAt.slice(2, 10).replace(/-/g, '');
    const jobId = `PRT-${datePart}-${randomInt(0, 10_000).toString().padStart(4, '0')}`;

    return { jobId, printedAt };
  }

  async printBaggageTags({ bookingCode, tagCodes }: BaggageTagPrintInput): Promise<BaggageTagPrintJobResult> {
    const { jobId, printedAt } = await this.startJob();
    const label = tagCodes.length === 1 ? 'etiqueta' : 'etiquetas';

    return {
      jobId,
      provider: this.provider,
      printedAt,
      tagCodes: [...tagCodes],
      message: `Impressão simulada de ${tagCodes.length} ${label} da reserva ${bookingCode} concluída. Nenhuma impressora física foi acionada.`,
    };
  }

  async printBoardingPass(input: BoardingPassPrintInput): Promise<BoardingPassPrintJobResult> {
    const { jobId, printedAt } = await this.startJob();

    return {
      jobId,
      provider: this.provider,
      printedAt,
      passengerName: input.passengerName,
      seat: input.seat,
      message: `Impressão simulada do cartão de embarque da reserva ${input.bookingCode} concluída. Nenhuma impressora física foi acionada.`,
    };
  }
}
