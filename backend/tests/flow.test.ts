import type { DatabaseSync } from 'node:sqlite';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/createApp.js';
import { openDatabase } from '../src/database/index.js';
import { SimulatedPrinterService } from '../src/services/PrinterService/index.js';
import { SimulatedSabreIntegration } from '../src/services/SabreIntegration/index.js';

const INTERNAL_FIELDS = ['internalId', 'passengerId', 'flightId'];
const TAG_CODE_PATTERN = /^FB2\d{7}$/;
const PRINT_JOB_PATTERN = /^PRT-\d{6}-\d{4}$/;

describe('FAST BAG 2.0 — fluxo de check-in, bagagens, etiquetas e histórico (Etapas 3 a 7)', () => {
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

  function countRows(table: string, bookingCode: string): number {
    const column =
      table === 'CheckIns' || table === 'BaggageTags' || table === 'BaggageServices' || table === 'OperationLogs'
        ? 'reservation_id'
        : 'id';
    const row = db
      .prepare(
        `SELECT COUNT(*) AS count FROM ${table}
         WHERE ${column} = (SELECT id FROM Reservations WHERE booking_code = ?)`,
      )
      .get(bookingCode) as { count: number } | undefined;
    return Number(row?.count ?? 0);
  }

  async function checkIn(bookingCode: string) {
    await request(app).post(`/api/reservations/${bookingCode}/check-in`).expect(200);
  }

  // ---------- Etapa 3 — check-in ----------

  describe('check-in simulado', () => {
    it('confirma o check-in, grava em CheckIns e registra o evento no histórico', async () => {
      const before = await request(app).get('/api/reservations/FB1002').expect(200);
      expect(before.body.data.checkIn).toEqual({ status: 'NOT_CHECKED_IN', checkedInAt: null });
      expect(countRows('CheckIns', 'FB1002')).toBe(0);

      const response = await request(app)
        .post('/api/reservations/FB1002/check-in')
        .expect(200);

      const reservation = response.body.data;
      expect(reservation.checkIn.status).toBe('CHECKED_IN');
      expect(typeof reservation.checkIn.checkedInAt).toBe('string');
      expect(Date.parse(reservation.checkIn.checkedInAt)).not.toBeNaN();
      expect(reservation.checkInStatus).toBe('CHECKED_IN');
      expect(reservation.baggage).toMatchObject({ totalContracted: 1, canDispatchMore: true });
      expect(reservation.eligibility).toEqual({ allowed: true, reason: null });

      for (const field of INTERNAL_FIELDS) {
        expect(reservation).not.toHaveProperty(field);
      }

      expect(countRows('CheckIns', 'FB1002')).toBe(1);
      expect(countRows('OperationLogs', 'FB1002')).toBe(1);

      const history = await request(app)
        .get('/api/reservations/FB1002/history')
        .expect(200);
      expect(history.body.data.events).toHaveLength(1);
      expect(history.body.data.events[0]).toMatchObject({
        eventType: 'CHECK_IN_COMPLETED',
        description: 'Check-in confirmado.',
        createdAt: reservation.checkIn.checkedInAt,
      });
    });

    it('recusa novo check-in para passageiro que já tem check-in (seeded ou recém-feito)', async () => {
      // Ana já vem com check-in realizado no seed.
      const seeded = await request(app).post('/api/reservations/FB1001/check-in').expect(409);
      expect(seeded.body.error.code).toBe('CHECK_IN_ALREADY_DONE');
      expect(seeded.body.error.message).toMatch(/já foi realizado/i);
      expect(countRows('CheckIns', 'FB1001')).toBe(1);

      // Bruno faz o check-in e não pode repetir.
      await checkIn('FB1002');
      const repeated = await request(app).post('/api/reservations/FB1002/check-in').expect(409);
      expect(repeated.body.error.code).toBe('CHECK_IN_ALREADY_DONE');
      expect(countRows('CheckIns', 'FB1002')).toBe(1);
    });

    it('bloqueia check-in de reservas canceladas ou inelegíveis com o motivo', async () => {
      const cancelled = await request(app).post('/api/reservations/FB1006/check-in').expect(409);
      expect(cancelled.body.error.code).toBe('RESERVATION_NOT_ELIGIBLE');
      expect(cancelled.body.error.message).toMatch(/cancelada/i);

      const ineligible = await request(app).post('/api/reservations/FB1007/check-in').expect(409);
      expect(ineligible.body.error.code).toBe('RESERVATION_NOT_ELIGIBLE');
      expect(ineligible.body.error.message).toMatch(/inelegível/i);

      expect(countRows('CheckIns', 'FB1006')).toBe(0);
      expect(countRows('CheckIns', 'FB1007')).toBe(0);
    });

    it('valida o localizador e retorna 404 para reserva inexistente', async () => {
      const invalid = await request(app).post('/api/reservations/abc/check-in').expect(400);
      expect(invalid.body.error.code).toBe('INVALID_BOOKING_CODE');

      const missing = await request(app).post('/api/reservations/FB9999/check-in').expect(404);
      expect(missing.body.error.code).toBe('RESERVATION_NOT_FOUND');
    });
  });

  // ---------- Cartão de embarque — impressão simulada ----------

  describe('cartão de embarque — impressão simulada', () => {
    it('exige check-in e reserva elegível antes de imprimir', async () => {
      const noCheckIn = await request(app)
        .post('/api/reservations/FB1002/boarding-pass/print')
        .expect(409);
      expect(noCheckIn.body.error.code).toBe('CHECK_IN_REQUIRED');
      expect(noCheckIn.body.error.message).toMatch(/check-in/i);
      expect(countRows('OperationLogs', 'FB1002')).toBe(0);

      const cancelled = await request(app)
        .post('/api/reservations/FB1006/boarding-pass/print')
        .expect(409);
      expect(cancelled.body.error.code).toBe('RESERVATION_NOT_ELIGIBLE');
      expect(countRows('OperationLogs', 'FB1006')).toBe(0);
    });

    it('imprime o cartão após o check-in, registra o job e permite reimpressão', async () => {
      await checkIn('FB1002');
      expect(countRows('OperationLogs', 'FB1002')).toBe(1);

      const first = await request(app)
        .post('/api/reservations/FB1002/boarding-pass/print')
        .expect(200);
      const data = first.body.data;

      expect(data.job).toMatchObject({
        provider: 'SIMULATED',
        passengerName: 'Bruno Carvalho Lima',
        seat: '18C',
      });
      expect(data.job.jobId).toMatch(PRINT_JOB_PATTERN);
      expect(data.job.message).toMatch(/cartão de embarque da reserva FB1002/i);
      expect(data.job.message).toMatch(/Nenhuma impressora física foi acionada/);
      expect(data.job).not.toHaveProperty('tagCodes');
      expect(Date.parse(data.job.printedAt)).not.toBeNaN();
      expect(data.printedAt).toBe(data.job.printedAt);
      expect(data.printCount).toBe(1);
      expect(data.reservation.bookingCode).toBe('FB1002');
      expect(data.reservation.checkIn.status).toBe('CHECKED_IN');
      for (const field of INTERNAL_FIELDS) {
        expect(data.job).not.toHaveProperty(field);
        expect(data.reservation).not.toHaveProperty(field);
        expect(data).not.toHaveProperty(field);
      }

      const history = await request(app).get('/api/reservations/FB1002/history').expect(200);
      expect(
        history.body.data.events.map((event: { eventType: string }) => event.eventType),
      ).toEqual(['CHECK_IN_COMPLETED', 'BOARDING_PASS_PRINTED']);
      expect(history.body.data.events[1]).toMatchObject({
        description: 'Cartão de embarque enviado para impressão simulada.',
        createdAt: data.job.printedAt,
      });
      expect(Object.keys(history.body.data.events[1]).sort()).toEqual([
        'createdAt',
        'description',
        'eventType',
      ]);

      const second = await request(app)
        .post('/api/reservations/FB1002/boarding-pass/print')
        .expect(200);
      expect(second.body.data.printCount).toBe(2);
      expect(second.body.data.job.jobId).toMatch(PRINT_JOB_PATTERN);
      expect(Date.parse(second.body.data.printedAt)).toBeGreaterThanOrEqual(
        Date.parse(data.printedAt),
      );

      const logs = db
        .prepare(
          `SELECT COUNT(*) AS count FROM OperationLogs
           WHERE event_type = 'BOARDING_PASS_PRINTED'
             AND reservation_id = (SELECT id FROM Reservations WHERE booking_code = 'FB1002')`,
        )
        .get() as { count: number };
      expect(Number(logs.count)).toBe(2);

      // A impressão do cartão não emite etiquetas de bagagem.
      expect(countRows('BaggageTags', 'FB1002')).toBe(0);
      expect(countRows('OperationLogs', 'FB1002')).toBe(3);
    });

    it('conta a via do seed e permite reimprimir o cartão de reserva já com check-in', async () => {
      const seeded = await request(app).get('/api/reservations/FB1001/history').expect(200);
      expect(seeded.body.data.events).toHaveLength(2);

      const reprint = await request(app)
        .post('/api/reservations/FB1001/boarding-pass/print')
        .expect(200);
      expect(reprint.body.data.printCount).toBe(2);
      expect(reprint.body.data.job).toMatchObject({
        passengerName: 'Ana Beatriz Souza',
        seat: '12A',
        provider: 'SIMULATED',
      });

      const history = await request(app).get('/api/reservations/FB1001/history').expect(200);
      expect(
        history.body.data.events.filter(
          (event: { eventType: string }) => event.eventType === 'BOARDING_PASS_PRINTED',
        ),
      ).toHaveLength(2);
      expect(countRows('BaggageTags', 'FB1001')).toBe(0);
    });

    it('valida o localizador e retorna 404 para reserva inexistente', async () => {
      const invalid = await request(app)
        .post('/api/reservations/abc/boarding-pass/print')
        .expect(400);
      expect(invalid.body.error.code).toBe('INVALID_BOOKING_CODE');

      const missing = await request(app)
        .post('/api/reservations/FB9999/boarding-pass/print')
        .expect(404);
      expect(missing.body.error.code).toBe('RESERVATION_NOT_FOUND');
    });
  });

  // ---------- Etapas 4 e 5 — bagagens e etiquetas ----------

  describe('bagagens e emissão de etiquetas', () => {
    it('exige check-in antes de emitir ou imprimir etiquetas', async () => {
      const issue = await request(app)
        .post('/api/reservations/FB1004/tags')
        .send({ items: [{ category: 'LARGE', quantity: 1 }] })
        .expect(409);
      expect(issue.body.error.code).toBe('CHECK_IN_REQUIRED');

      const print = await request(app)
        .post('/api/reservations/FB1004/tags/print')
        .expect(409);
      expect(print.body.error.code).toBe('CHECK_IN_REQUIRED');
      expect(countRows('BaggageTags', 'FB1004')).toBe(0);
    });

    it('emite etiquetas para bagagem paga, atualiza a reserva e registra o evento', async () => {
      await checkIn('FB1002');

      const response = await request(app)
        .post('/api/reservations/FB1002/tags')
        .send({ items: [{ category: 'LARGE', quantity: 1 }] })
        .expect(201);

      const { reservation, tags } = response.body.data;

      expect(tags).toHaveLength(1);
      expect(tags[0]).toMatchObject({
        category: 'LARGE',
        categoryLabel: 'Bagagem grande',
        sequence: 1,
        status: 'ISSUED',
      });
      expect(tags[0].tagCode).toMatch(TAG_CODE_PATTERN);
      expect(Date.parse(tags[0].issuedAt)).not.toBeNaN();
      for (const field of INTERNAL_FIELDS) {
        expect(tags[0]).not.toHaveProperty(field);
        expect(tags[0]).not.toHaveProperty(field.replace(/([A-Z])/g, '_$1').toLowerCase());
      }

      expect(reservation.bookingCode).toBe('FB1002');
      expect(reservation.baggage).toMatchObject({
        totalContracted: 1,
        totalDispatched: 1,
        canDispatchMore: false,
        hasIssuedTags: true,
        requiresCounter: false,
      });
      expect(reservation.baggage.items[0]).toMatchObject({
        quantityDispatched: 1,
        quantityRemaining: 0,
      });

      expect(countRows('BaggageTags', 'FB1002')).toBe(1);
      expect(countRows('OperationLogs', 'FB1002')).toBe(2);

      const history = await request(app).get('/api/reservations/FB1002/history').expect(200);
      expect(history.body.data.events.map((event: { eventType: string }) => event.eventType)).toEqual([
        'CHECK_IN_COMPLETED',
        'TAGS_ISSUED',
      ]);
      expect(history.body.data.events[1].description).toMatch(/1 etiqueta emitida: 1 bagagem grande/);

      const reread = await request(app).get('/api/reservations/FB1002').expect(200);
      expect(reread.body.data.baggage.canDispatchMore).toBe(false);
      expect(reread.body.data.baggage.hasIssuedTags).toBe(true);
    });

    it('respeita o limite por categoria e não emite nada quando a seleção é inválida', async () => {
      await checkIn('FB1004');

      const exceeded = await request(app)
        .post('/api/reservations/FB1004/tags')
        .send({ items: [{ category: 'LARGE', quantity: 3 }] })
        .expect(409);
      expect(exceeded.body.error.code).toBe('BAGGAGE_LIMIT_EXCEEDED');
      expect(exceeded.body.error.message).toMatch(/excede o limite disponível.*\(2\)/);
      expect(countRows('BaggageTags', 'FB1004')).toBe(0);

      const response = await request(app)
        .post('/api/reservations/FB1004/tags')
        .send({
          items: [
            { category: 'LARGE', quantity: 2 },
            { category: 'SMALL', quantity: 1 },
          ],
        })
        .expect(201);

      const { tags, reservation } = response.body.data;
      expect(tags).toHaveLength(3);
      expect(tags.map((tag: { sequence: number }) => tag.sequence)).toEqual([1, 2, 3]);
      expect(tags.map((tag: { category: string }) => tag.category)).toEqual([
        'LARGE',
        'LARGE',
        'SMALL',
      ]);
      expect(new Set(tags.map((tag: { tagCode: string }) => tag.tagCode)).size).toBe(3);
      expect(reservation.baggage).toMatchObject({
        totalContracted: 3,
        totalDispatched: 3,
        canDispatchMore: false,
        hasIssuedTags: true,
      });
      expect(countRows('BaggageTags', 'FB1004')).toBe(3);

      const again = await request(app)
        .post('/api/reservations/FB1004/tags')
        .send({ items: [{ category: 'LARGE', quantity: 1 }] })
        .expect(409);
      expect(again.body.error.code).toBe('BAGGAGE_LIMIT_EXCEEDED');
      expect(again.body.error.message).toMatch(/já foram despachadas/i);
      expect(countRows('BaggageTags', 'FB1004')).toBe(3);
    });

    it('recusa categoria não contratada, bagagem indisponível e reserva cancelada', async () => {
      await checkIn('FB1003');
      const notContracted = await request(app)
        .post('/api/reservations/FB1003/tags')
        .send({ items: [{ category: 'LARGE', quantity: 1 }] })
        .expect(409);
      expect(notContracted.body.error.code).toBe('BAGGAGE_NOT_CONTRACTED');
      expect(notContracted.body.error.message).toMatch(/não está incluída nesta reserva/i);
      expect(countRows('BaggageTags', 'FB1003')).toBe(0);

      await checkIn('FB1008');
      const unavailable = await request(app)
        .post('/api/reservations/FB1008/tags')
        .send({ items: [{ category: 'SMALL', quantity: 1 }] })
        .expect(409);
      expect(unavailable.body.error.code).toBe('BAGGAGE_UNAVAILABLE');
      expect(unavailable.body.error.message).toMatch(/balcão de atendimento/i);

      // Reserva cancelada é barrada pela elegibilidade antes de chegar ao check-in.
      const cancelled = await request(app)
        .post('/api/reservations/FB1006/tags')
        .send({ items: [{ category: 'LARGE', quantity: 1 }] })
        .expect(409);
      expect(cancelled.body.error.code).toBe('RESERVATION_NOT_ELIGIBLE');
    });

    it('valida o formato da seleção de bagagens (400) e o localizador (400/404)', async () => {
      await checkIn('FB1002');

      const invalidBodies: unknown[] = [
        {},
        { items: [] },
        { items: 'LARGE' },
        { items: [null] },
        { items: [{ category: 'XL', quantity: 1 }] },
        { items: [{ category: 'LARGE', quantity: 0 }] },
        { items: [{ category: 'LARGE', quantity: 1.5 }] },
        { items: [{ category: 'LARGE', quantity: '1' }] },
        { items: [{ category: 'LARGE', quantity: 1 }, { category: 'LARGE', quantity: 1 }] },
        {
          items: [
            { category: 'SMALL', quantity: 1 },
            { category: 'LARGE', quantity: 1 },
            { category: 'SPECIAL', quantity: 1 },
            { category: 'LARGE', quantity: 1 },
          ],
        },
      ];

      for (const body of invalidBodies) {
        const response = await request(app)
          .post('/api/reservations/FB1002/tags')
          .send(body as Record<string, unknown>)
          .expect(400);
        expect(response.body.error.code, JSON.stringify(body)).toBe('VALIDATION_ERROR');
        expect(response.body.error.message.length).toBeGreaterThan(0);
      }

      const noBody = await request(app).post('/api/reservations/FB1002/tags').expect(400);
      expect(noBody.body.error.code).toBe('VALIDATION_ERROR');

      expect(countRows('BaggageTags', 'FB1002')).toBe(0);

      const invalidCode = await request(app)
        .post('/api/reservations/abc/tags')
        .send({ items: [{ category: 'LARGE', quantity: 1 }] })
        .expect(400);
      expect(invalidCode.body.error.code).toBe('INVALID_BOOKING_CODE');

      const missing = await request(app)
        .post('/api/reservations/FB9999/tags')
        .send({ items: [{ category: 'LARGE', quantity: 1 }] })
        .expect(404);
      expect(missing.body.error.code).toBe('RESERVATION_NOT_FOUND');
    });
  });

  // ---------- Etapa 5 — impressão simulada ----------

  describe('etiquetas e impressão simulada', () => {
    it('lista as etiquetas emitidas e o estado de impressão', async () => {
      const empty = await request(app).get('/api/reservations/FB1001/tags').expect(200);
      expect(empty.body.data).toEqual({
        bookingCode: 'FB1001',
        tags: [],
        printedAt: null,
        printCount: 0,
      });

      const noTags = await request(app)
        .post('/api/reservations/FB1001/tags/print')
        .expect(409);
      expect(noTags.body.error.code).toBe('TAGS_NOT_ISSUED');

      await checkIn('FB1002');
      await request(app)
        .post('/api/reservations/FB1002/tags')
        .send({ items: [{ category: 'LARGE', quantity: 1 }] })
        .expect(201);

      const state = await request(app).get('/api/reservations/FB1002/tags').expect(200);
      expect(state.body.data.bookingCode).toBe('FB1002');
      expect(state.body.data.tags).toHaveLength(1);
      expect(state.body.data.printedAt).toBeNull();
      expect(state.body.data.printCount).toBe(0);
    });

    it('imprime de forma simulada, registra o job e permite reimpressão', async () => {
      await checkIn('FB1002');
      const issued = await request(app)
        .post('/api/reservations/FB1002/tags')
        .send({ items: [{ category: 'LARGE', quantity: 1 }] })
        .expect(201);
      const tagCode = issued.body.data.tags[0].tagCode as string;

      const first = await request(app).post('/api/reservations/FB1002/tags/print').expect(200);
      const data = first.body.data;

      expect(data.job).toMatchObject({
        provider: 'SIMULATED',
        tagCodes: [tagCode],
      });
      expect(data.job.jobId).toMatch(PRINT_JOB_PATTERN);
      expect(data.job.message).toMatch(/Impressão simulada de 1 etiqueta/);
      expect(Date.parse(data.job.printedAt)).not.toBeNaN();
      expect(data.printedAt).toBe(data.job.printedAt);
      expect(data.printCount).toBe(1);
      expect(data.tags).toHaveLength(1);
      expect(data.tags[0].tagCode).toBe(tagCode);
      expect(data.reservation.bookingCode).toBe('FB1002');
      for (const field of INTERNAL_FIELDS) {
        expect(data.reservation).not.toHaveProperty(field);
        expect(data.job).not.toHaveProperty(field);
      }

      const state = await request(app).get('/api/reservations/FB1002/tags').expect(200);
      expect(state.body.data.printCount).toBe(1);
      expect(state.body.data.printedAt).toBe(data.job.printedAt);

      const second = await request(app).post('/api/reservations/FB1002/tags/print').expect(200);
      expect(second.body.data.printCount).toBe(2);
      expect(second.body.data.job.tagCodes).toEqual([tagCode]);
      expect(Date.parse(second.body.data.printedAt)).toBeGreaterThanOrEqual(
        Date.parse(data.printedAt),
      );

      const logs = db
        .prepare(
          `SELECT COUNT(*) AS count FROM OperationLogs
           WHERE event_type = 'TAGS_PRINTED'
             AND reservation_id = (SELECT id FROM Reservations WHERE booking_code = 'FB1002')`,
        )
        .get() as { count: number };
      expect(Number(logs.count)).toBe(2);
    });

    it('valida código e reserva inexistente nas rotas de etiquetas', async () => {
      const invalid = await request(app).get('/api/reservations/abc/tags').expect(400);
      expect(invalid.body.error.code).toBe('INVALID_BOOKING_CODE');

      const missing = await request(app).get('/api/reservations/FB9999/tags').expect(404);
      expect(missing.body.error.code).toBe('RESERVATION_NOT_FOUND');

      const missingPrint = await request(app)
        .post('/api/reservations/FB9999/tags/print')
        .expect(404);
      expect(missingPrint.body.error.code).toBe('RESERVATION_NOT_FOUND');
    });
  });

  // ---------- Etapa 6 — histórico e conclusão ----------

  describe('histórico de operações e conclusão do atendimento', () => {
    it('registra o histórico completo da própria reserva, sem metadados internos', async () => {
      // Ana e Elisa já têm check-in no seed e o cartão de embarque impresso.
      const seeded = await request(app).get('/api/reservations/FB1001/history').expect(200);
      expect(seeded.body.data.bookingCode).toBe('FB1001');
      expect(seeded.body.data.events.map((event: { eventType: string }) => event.eventType)).toEqual([
        'CHECK_IN_COMPLETED',
        'BOARDING_PASS_PRINTED',
      ]);

      await checkIn('FB1002');
      await request(app)
        .post('/api/reservations/FB1002/tags')
        .send({ items: [{ category: 'LARGE', quantity: 1 }] })
        .expect(201);
      await request(app).post('/api/reservations/FB1002/tags/print').expect(200);
      await request(app).post('/api/reservations/FB1002/attendance/complete').expect(200);

      const history = await request(app).get('/api/reservations/FB1002/history').expect(200);
      const events = history.body.data.events as Array<Record<string, unknown>>;

      expect(events.map((event) => event.eventType)).toEqual([
        'CHECK_IN_COMPLETED',
        'TAGS_ISSUED',
        'TAGS_PRINTED',
        'ATTENDANCE_COMPLETED',
      ]);

      for (const event of events) {
        expect(Object.keys(event).sort()).toEqual(['createdAt', 'description', 'eventType']);
        expect(Date.parse(String(event.createdAt))).not.toBeNaN();
        expect(String(event.description).length).toBeGreaterThan(0);
      }

      // O histórico é isolado por reserva: os eventos de Bruno não aparecem em outra reserva.
      const other = await request(app).get('/api/reservations/FB1003/history').expect(200);
      expect(other.body.data.events).toEqual([]);

      expect(history.body.data).not.toHaveProperty('reservationId');
      expect(history.body.data).not.toHaveProperty('internalId');
    });

    it('exige check-in para concluir o atendimento e registra o evento de conclusão', async () => {
      const before = await request(app)
        .post('/api/reservations/FB1003/attendance/complete')
        .expect(409);
      expect(before.body.error.code).toBe('CHECK_IN_REQUIRED');

      await checkIn('FB1003');
      const response = await request(app)
        .post('/api/reservations/FB1003/attendance/complete')
        .expect(200);

      expect(response.body.data.bookingCode).toBe('FB1003');
      expect(Date.parse(response.body.data.completedAt)).not.toBeNaN();

      const history = await request(app).get('/api/reservations/FB1003/history').expect(200);
      expect(
        history.body.data.events.map((event: { eventType: string }) => event.eventType),
      ).toEqual(['CHECK_IN_COMPLETED', 'ATTENDANCE_COMPLETED']);

      const row = db
        .prepare(
          `SELECT metadata_json FROM OperationLogs
           WHERE event_type = 'ATTENDANCE_COMPLETED'
             AND reservation_id = (SELECT id FROM Reservations WHERE booking_code = 'FB1003')`,
        )
        .get() as { metadata_json: string } | undefined;
      expect(row).toBeDefined();
      expect(JSON.parse(row!.metadata_json)).toEqual({
        tagsIssued: 0,
        tagsPrinted: false,
        boardingPassPrinted: false,
      });
    });

    it('grava nos metadados da conclusão as etiquetas emitidas e impressas', async () => {
      await checkIn('FB1002');
      await request(app).post('/api/reservations/FB1002/boarding-pass/print').expect(200);
      await request(app)
        .post('/api/reservations/FB1002/tags')
        .send({ items: [{ category: 'LARGE', quantity: 1 }] })
        .expect(201);
      await request(app).post('/api/reservations/FB1002/tags/print').expect(200);
      await request(app).post('/api/reservations/FB1002/attendance/complete').expect(200);

      const row = db
        .prepare(
          `SELECT metadata_json FROM OperationLogs
           WHERE event_type = 'ATTENDANCE_COMPLETED'
             AND reservation_id = (SELECT id FROM Reservations WHERE booking_code = 'FB1002')`,
        )
        .get() as { metadata_json: string } | undefined;

      expect(row).toBeDefined();
      expect(JSON.parse(row!.metadata_json)).toEqual({
        tagsIssued: 1,
        tagsPrinted: true,
        boardingPassPrinted: true,
      });
    });

    it('valida código e reserva inexistente no histórico e na conclusão', async () => {
      const invalidHistory = await request(app).get('/api/reservations/abc/history').expect(400);
      expect(invalidHistory.body.error.code).toBe('INVALID_BOOKING_CODE');

      const missingHistory = await request(app).get('/api/reservations/FB9999/history').expect(404);
      expect(missingHistory.body.error.code).toBe('RESERVATION_NOT_FOUND');

      const invalidComplete = await request(app)
        .post('/api/reservations/abc/attendance/complete')
        .expect(400);
      expect(invalidComplete.body.error.code).toBe('INVALID_BOOKING_CODE');

      const missingComplete = await request(app)
        .post('/api/reservations/FB9999/attendance/complete')
        .expect(404);
      expect(missingComplete.body.error.code).toBe('RESERVATION_NOT_FOUND');
    });
  });
});
