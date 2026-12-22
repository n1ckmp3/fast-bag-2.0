import { Router, type Request, type Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { normalizeBaggageSelection } from '../domain/baggageRules.js';
import { AppError } from '../domain/errors.js';
import { isValidBookingCode, normalizeBookingCode, parseDemoQrPayload } from '../domain/qr.js';
import type { IdentifiedReservation } from '../domain/types.js';
import { completeAttendance, getReservationHistory } from '../services/attendanceService.js';
import { printBoardingPass } from '../services/boardingPassService.js';
import {
  createDemoReservation,
  getReservationFormOptions,
  purgeExpiredReservations,
} from '../services/reservationFormService.js';
import {
  getBaggageTagsState,
  issueBaggageTags,
  printBaggageTags,
} from '../services/baggageTagService.js';
import { performCheckIn } from '../services/checkInService.js';
import type { PrinterService } from '../services/PrinterService/index.js';
import type { SabreIntegration } from '../services/SabreIntegration/index.js';

export interface ApiDependencies {
  db: DatabaseSync;
  sabre: SabreIntegration;
  printer: PrinterService;
}

const API_VERSION = '0.7.0';
const CURRENT_STAGE = 7;

function sendError(res: Response, status: number, code: string, message: string): void {
  res.status(status).json({ error: { code, message } });
}

/** Normaliza e valida o localizador recebido na URL. */
function parseBookingCodeParam(raw: unknown): string {
  const bookingCode = normalizeBookingCode(typeof raw === 'string' ? raw : '');

  if (!isValidBookingCode(bookingCode)) {
    throw new AppError(
      'INVALID_BOOKING_CODE',
      'Código de reserva inválido. Informe 6 letras ou números (ex.: FB1001).',
      400,
    );
  }

  return bookingCode;
}

/**
 * Rotas do FAST BAG 2.0 (Etapas 2 a 7):
 *
 * - saúde do serviço;
 * - formulário público de "compra simulada" (opções de destino e criação de reserva);
 * - identificação do passageiro por QR Code demonstrativo ou código de reserva;
 * - check-in simulado e impressão (reimpressão) simulada do cartão de embarque;
 * - situação das bagagens, emissão e impressão simulada de etiquetas;
 * - histórico da própria reserva e conclusão do atendimento (uma única vez por reserva).
 *
 * Não há rota de listagem pública de reservas: por confidencialidade, apenas a
 * reserva identificada pelo próprio passageiro é retornada.
 */
export function createApiRouter({ db, sabre, printer }: ApiDependencies): Router {
  const router = Router();

  // Reservas criadas pelo formulário público expiram e são removidas aqui,
  // antes de qualquer leitura/escrita, para o sistema não acumular reservas.
  router.use((_req: Request, _res: Response, next) => {
    purgeExpiredReservations(db);
    next();
  });

  router.get('/health', (_req: Request, res: Response) => {
    db.prepare('SELECT 1').get();

    res.json({
      data: {
        status: 'ok',
        service: 'fast-bag-api',
        version: API_VERSION,
        stage: CURRENT_STAGE,
        sabre: { provider: sabre.provider },
        printer: { provider: printer.provider },
        database: { engine: 'sqlite', status: 'ok' },
        timestamp: new Date().toISOString(),
      },
    });
  });

  // ---------- Formulário público de reserva (compra simulada) ----------

  router.get('/demo/reservation-options', (_req: Request, res: Response) => {
    res.json({ data: getReservationFormOptions() });
  });

  router.post('/reservations', (req: Request, res: Response) => {
    const result = createDemoReservation(db, req.body);
    res.status(201).json({ data: result });
  });

  // ---------- Etapa 2 — identificação ----------

  router.post('/identification/qr', async (req: Request, res: Response) => {
    const payload = (req.body as { payload?: unknown } | undefined)?.payload;

    if (typeof payload !== 'string' || payload.trim().length === 0) {
      throw new AppError(
        'VALIDATION_ERROR',
        'Informe o conteúdo do QR Code para identificação.',
        400,
      );
    }

    if (payload.length > 512) {
      throw new AppError('INVALID_QR_PAYLOAD', 'Conteúdo de QR Code inválido.', 400);
    }

    const bookingCode = parseDemoQrPayload(payload);
    if (!bookingCode) {
      throw new AppError(
        'INVALID_QR_PAYLOAD',
        'QR Code não reconhecido. Use um QR Code demonstrativo do FAST BAG 2.0.',
        400,
      );
    }

    const reservation: IdentifiedReservation | null =
      await sabre.identifyByQrPayload(payload);

    if (!reservation) {
      throw new AppError(
        'RESERVATION_NOT_FOUND',
        'Reserva não encontrada para este QR Code demonstrativo.',
        404,
      );
    }

    res.json({ data: reservation });
  });

  router.get('/reservations/:bookingCode', async (req: Request, res: Response) => {
    const bookingCode = parseBookingCodeParam(req.params.bookingCode);
    const reservation: IdentifiedReservation | null =
      await sabre.identifyByBookingCode(bookingCode);

    if (!reservation) {
      throw new AppError(
        'RESERVATION_NOT_FOUND',
        'Nenhuma reserva fictícia foi encontrada para o código informado.',
        404,
      );
    }

    res.json({ data: reservation });
  });

  // ---------- Etapa 3 — check-in ----------

  router.post('/reservations/:bookingCode/check-in', (req: Request, res: Response) => {
    const bookingCode = parseBookingCodeParam(req.params.bookingCode);
    const reservation = performCheckIn(db, bookingCode);

    res.json({ data: reservation });
  });

  // ---------- Impressão simulada do cartão de embarque ----------

  router.post('/reservations/:bookingCode/boarding-pass/print', async (req: Request, res: Response) => {
    const bookingCode = parseBookingCodeParam(req.params.bookingCode);
    const result = await printBoardingPass(db, printer, bookingCode);
    res.json({ data: result });
  });

  // ---------- Etapas 4 e 5 — bagagens, etiquetas e impressão ----------

  router.post('/reservations/:bookingCode/tags', (req: Request, res: Response) => {
    const bookingCode = parseBookingCodeParam(req.params.bookingCode);
    const selection = normalizeBaggageSelection(req.body);

    if (!selection.ok) {
      throw new AppError('VALIDATION_ERROR', selection.message, 400);
    }

    const result = issueBaggageTags(db, bookingCode, selection.items);
    res.status(201).json({ data: result });
  });

  router.get('/reservations/:bookingCode/tags', (req: Request, res: Response) => {
    const bookingCode = parseBookingCodeParam(req.params.bookingCode);
    res.json({ data: getBaggageTagsState(db, bookingCode) });
  });

  router.post('/reservations/:bookingCode/tags/print', async (req: Request, res: Response) => {
    const bookingCode = parseBookingCodeParam(req.params.bookingCode);
    const result = await printBaggageTags(db, printer, bookingCode);
    res.json({ data: result });
  });

  // ---------- Etapa 6 — histórico e conclusão do atendimento ----------

  router.get('/reservations/:bookingCode/history', (req: Request, res: Response) => {
    const bookingCode = parseBookingCodeParam(req.params.bookingCode);
    const events = getReservationHistory(db, bookingCode);

    res.json({ data: { bookingCode, events } });
  });

  router.post('/reservations/:bookingCode/attendance/complete', (req: Request, res: Response) => {
    const bookingCode = parseBookingCodeParam(req.params.bookingCode);
    const completion = completeAttendance(db, bookingCode);
    res.json({ data: completion });
  });

  return router;
}

export { API_VERSION, CURRENT_STAGE, sendError };
