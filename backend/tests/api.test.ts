import type { DatabaseSync } from 'node:sqlite';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/createApp.js';
import { openDatabase } from '../src/database/index.js';
import { listReservationRecords } from '../src/database/reservationRepository.js';
import { SimulatedPrinterService } from '../src/services/PrinterService/index.js';
import { SimulatedSabreIntegration } from '../src/services/SabreIntegration/index.js';

const INTERNAL_FIELDS = ['internalId', 'passengerId', 'flightId'];

describe('API FAST BAG 2.0 — identificação, reserva, privacidade e saúde do serviço', () => {
  let db: DatabaseSync;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    db = openDatabase(':memory:');
    app = createApp({
      db,
      sabre: new SimulatedSabreIntegration(db),
      printer: new SimulatedPrinterService(0),
    });
  });

  afterEach(() => {
    db.close();
  });

  it('expõe o estado de saúde com as integrações simuladas e a etapa atual', async () => {
    const response = await request(app).get('/api/health').expect(200);

    expect(response.body.data).toMatchObject({
      status: 'ok',
      service: 'fast-bag-api',
      version: '0.7.0',
      stage: 7,
      sabre: { provider: 'SIMULATED' },
      printer: { provider: 'SIMULATED' },
      database: { engine: 'sqlite', status: 'ok' },
    });
  });

  it('não expõe listagem pública de reservas de outros passageiros', async () => {
    const response = await request(app).get('/api/demo/reservations').expect(404);

    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('identifica pelo QR Code demonstrativo uma reserva com check-in realizado', async () => {
    const response = await request(app)
      .post('/api/identification/qr')
      .send({ payload: 'FASTBAG2:DEMO:FB1001' })
      .expect(200);

    const reservation = response.body.data;

    expect(reservation).toMatchObject({
      bookingCode: 'FB1001',
      passengerName: 'Ana Beatriz Souza',
      flightNumber: 'G3 1032',
      origin: { code: 'CGH', city: 'São Paulo' },
      destination: { code: 'SDU', city: 'Rio de Janeiro' },
      seat: '12A',
      reservationStatus: 'CONFIRMED',
      isDemo: true,
      eligibility: { allowed: true, reason: null },
      checkIn: { status: 'CHECKED_IN' },
      baggage: {
        totalContracted: 1,
        totalDispatched: 0,
        canDispatchMore: true,
        hasIssuedTags: false,
        requiresCounter: false,
      },
    });
    expect(typeof reservation.checkIn.checkedInAt).toBe('string');
    expect(reservation.checkIn.checkedInAt).not.toBeNull();

    expect(reservation.baggage.items).toHaveLength(1);
    expect(reservation.baggage.items[0]).toMatchObject({
      category: 'LARGE',
      label: 'Bagagem grande',
      quantityContracted: 1,
      quantityPaid: 1,
      quantityDispatched: 0,
      quantityRemaining: 1,
      unitPriceCents: 17500,
      isAvailable: true,
      maxPerReservation: 2,
      note: null,
    });

    for (const field of INTERNAL_FIELDS) {
      expect(reservation).not.toHaveProperty(field);
    }
  });

  it('aceita outros formatos de QR demonstrativo (URI e JSON)', async () => {
    const uriResponse = await request(app)
      .post('/api/identification/qr')
      .send({ payload: 'fastbag2://demo/fb1002' })
      .expect(200);
    expect(uriResponse.body.data.bookingCode).toBe('FB1002');

    const jsonResponse = await request(app)
      .post('/api/identification/qr')
      .send({ payload: JSON.stringify({ type: 'FASTBAG2_DEMO', bookingCode: 'fb1003' }) })
      .expect(200);
    expect(jsonResponse.body.data.bookingCode).toBe('FB1003');
  });

  it('rejeita QR Code não reconhecido e payload ausente', async () => {
    const invalid = await request(app)
      .post('/api/identification/qr')
      .send({ payload: 'https://exemplo.invalido/qr' })
      .expect(400);
    expect(invalid.body.error.code).toBe('INVALID_QR_PAYLOAD');

    const missing = await request(app)
      .post('/api/identification/qr')
      .send({})
      .expect(400);
    expect(missing.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('retorna 404 para QR demonstrativo válido de reserva inexistente', async () => {
    const response = await request(app)
      .post('/api/identification/qr')
      .send({ payload: 'FASTBAG2:DEMO:FB9999' })
      .expect(404);

    expect(response.body.error.code).toBe('RESERVATION_NOT_FOUND');
  });

  it('identifica pelo código de reserva digitado, sem diferenciar maiúsculas', async () => {
    const response = await request(app).get('/api/reservations/fb1002').expect(200);

    expect(response.body.data).toMatchObject({
      bookingCode: 'FB1002',
      passengerName: 'Bruno Carvalho Lima',
      reservationStatus: 'CONFIRMED',
      checkIn: { status: 'NOT_CHECKED_IN', checkedInAt: null },
      eligibility: { allowed: true, reason: null },
      baggage: { totalContracted: 1, totalDispatched: 0, canDispatchMore: true },
    });
  });

  it('sinaliza reservas canceladas e inelegíveis com o motivo do bloqueio', async () => {
    const cancelled = await request(app).get('/api/reservations/FB1006').expect(200);
    expect(cancelled.body.data.reservationStatus).toBe('CANCELLED');
    expect(cancelled.body.data.seat).toBeNull();
    expect(cancelled.body.data.eligibility.allowed).toBe(false);
    expect(cancelled.body.data.eligibility.reason).toMatch(/cancelada/i);

    const ineligible = await request(app).get('/api/reservations/FB1007').expect(200);
    expect(ineligible.body.data.reservationStatus).toBe('INELIGIBLE');
    expect(ineligible.body.data.eligibility.allowed).toBe(false);
    expect(ineligible.body.data.eligibility.reason).toMatch(/inelegível/i);
  });

  it('descreve a situação de bagagens de cada cenário do seed', async () => {
    const noBaggage = await request(app).get('/api/reservations/FB1003').expect(200);
    expect(noBaggage.body.data.baggage).toEqual({
      items: [],
      totalContracted: 0,
      totalDispatched: 0,
      canDispatchMore: false,
      hasIssuedTags: false,
      requiresCounter: false,
    });

    const twoLarge = await request(app).get('/api/reservations/FB1004').expect(200);
    const large = twoLarge.body.data.baggage.items.find(
      (item: { category: string }) => item.category === 'LARGE',
    );
    expect(large).toMatchObject({ quantityContracted: 2, quantityRemaining: 2 });
    expect(twoLarge.body.data.baggage.canDispatchMore).toBe(true);

    const counterOnly = await request(app).get('/api/reservations/FB1008').expect(200);
    expect(counterOnly.body.data.baggage).toMatchObject({
      totalContracted: 1,
      canDispatchMore: false,
      requiresCounter: true,
    });
    expect(counterOnly.body.data.baggage.items[0]).toMatchObject({
      category: 'SMALL',
      isAvailable: false,
      quantityRemaining: 0,
      note: 'Disponível apenas no balcão de atendimento.',
    });
  });

  it('valida o formato do código e retorna 404 para código inexistente', async () => {
    const invalid = await request(app).get('/api/reservations/abc').expect(400);
    expect(invalid.body.error.code).toBe('INVALID_BOOKING_CODE');

    const missing = await request(app).get('/api/reservations/FB9999').expect(404);
    expect(missing.body.error.code).toBe('RESERVATION_NOT_FOUND');
  });

  it('trata JSON malformado e rotas inexistentes', async () => {
    const malformed = await request(app)
      .post('/api/identification/qr')
      .set('Content-Type', 'application/json')
      .send('{"payload":')
      .expect(400);
    expect(malformed.body.error.code).toBe('INVALID_JSON');

    const notFound = await request(app).get('/api/etapa-que-nao-existe').expect(404);
    expect(notFound.body.error.code).toBe('NOT_FOUND');
  });

  it('mantém o seed idempotente, com voos G3 saindo de Congonhas (CGH) e partidas no futuro', () => {
    const freshDb = openDatabase(':memory:');
    const records = listReservationRecords(freshDb);
    const now = Date.now();

    expect(records).toHaveLength(8);
    expect(records.every((record) => Date.parse(record.departureAt) > now)).toBe(true);
    expect(records.every((record) => record.origin.code === 'CGH')).toBe(true);
    expect(records.every((record) => record.origin.city === 'São Paulo')).toBe(true);
    expect(records.every((record) => /^G3 \d{3,4}$/.test(record.flightNumber))).toBe(true);
    expect(new Set(records.map((record) => record.flightNumber)).size).toBe(8);
    expect(new Set(records.map((record) => record.bookingCode)).size).toBe(8);
    expect(freshDb.prepare('SELECT COUNT(*) AS count FROM Flights').get()).toEqual({ count: 8 });

    // Dois check-ins já realizados no seed (Ana e Elisa) geram check-in + cartão impresso.
    expect(freshDb.prepare('SELECT COUNT(*) AS count FROM CheckIns').get()).toEqual({ count: 2 });
    expect(freshDb.prepare('SELECT COUNT(*) AS count FROM OperationLogs').get()).toEqual({
      count: 4,
    });
    const seededEvents = freshDb
      .prepare('SELECT event_type FROM OperationLogs ORDER BY id ASC')
      .all() as Array<{ event_type: string }>;
    expect(seededEvents.map((row) => row.event_type)).toEqual([
      'CHECK_IN_COMPLETED',
      'BOARDING_PASS_PRINTED',
      'CHECK_IN_COMPLETED',
      'BOARDING_PASS_PRINTED',
    ]);

    freshDb.close();
  });
});
