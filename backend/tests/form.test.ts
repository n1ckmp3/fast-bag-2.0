import type { DatabaseSync } from 'node:sqlite';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/createApp.js';
import { openDatabase } from '../src/database/index.js';
import { isValidBookingCode } from '../src/domain/qr.js';
import { SimulatedPrinterService } from '../src/services/PrinterService/index.js';
import { SimulatedSabreIntegration } from '../src/services/SabreIntegration/index.js';

const INTERNAL_FIELDS = ['internalId', 'passengerId', 'flightId'];
const BOOKING_CODE_PATTERN = /^FB[A-HJ-NP-Z2-9]{4}$/;
const FLIGHT_NUMBER_PATTERN = /^G3 \d{4}$/;
const SEAT_PATTERN = /^\d{2}[A-F]$/;

describe('FAST BAG 2.0 — formulário público de reserva e atendimento único', () => {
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

  function count(table: string): number {
    const row = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as
      | { count: number }
      | undefined;
    return Number(row?.count ?? 0);
  }

  async function createReservation(body: Record<string, unknown>) {
    const response = await request(app).post('/api/reservations').send(body).expect(201);
    return response.body.data as {
      reservation: Record<string, unknown>;
      purchase: {
        fareCents: number;
        baggageCents: number;
        excessCents: number;
        totalCents: number;
        baggageItems: Array<{ category: string; quantity: number }>;
        excessBaggage: boolean;
      };
      qrPayload: string;
      expiresAt: string;
    };
  }

  describe('opções e criação de reserva (compra simulada)', () => {
    it('lista destinos pré-selecionados, tarifa fictícia e opção de bagagem', async () => {
      const response = await request(app).get('/api/demo/reservation-options').expect(200);
      const data = response.body.data;

      expect(data.origin).toEqual({ code: 'CGH', city: 'São Paulo' });
      expect(data.destinations).toHaveLength(8);
      expect(new Set(data.destinations.map((item: { code: string }) => item.code)).size).toBe(8);
      expect(data.destinations[0]).toEqual({ code: 'SDU', city: 'Rio de Janeiro', fareCents: 28900 });

      for (const destination of data.destinations as Array<Record<string, unknown>>) {
        expect(typeof destination.code).toBe('string');
        expect(typeof destination.city).toBe('string');
        expect(typeof destination.fareCents).toBe('number');
        expect(destination).not.toHaveProperty('daysFromToday');
        expect(destination).not.toHaveProperty('hour');
        expect(destination).not.toHaveProperty('id');
      }

      expect(data.baggageOptions).toHaveLength(3);
      expect(
        (data.baggageOptions as Array<Record<string, unknown>>).map((item) => item.category),
      ).toEqual(['SMALL', 'LARGE', 'SPECIAL']);
      expect(data.baggageOptions[0]).toMatchObject({
        category: 'SMALL',
        label: 'Bagagem pequena',
        description: 'Mala pequena de bordo · até 12 kg · 35 × 55 × 25 cm',
        priceCents: 0,
        quantity: 1,
      });
      expect(data.baggageOptions[1]).toMatchObject({
        category: 'LARGE',
        label: 'Bagagem grande',
        description: 'Mala despachada · até 23 kg · 80 × 50 × 28 cm',
        priceCents: 17500,
      });
      expect(data.baggageOptions[2]).toMatchObject({
        category: 'SPECIAL',
        label: 'Bagagem diferenciada',
        priceCents: 19500,
      });
      for (const option of data.baggageOptions as Array<Record<string, unknown>>) {
        expect(String(option.rules)).toMatch(/GOL|tarifa|kg/i);
      }
      expect(String(data.baggageOptions[2].rules)).toMatch(/pranchas|snowboard|bicicleta/i);
      expect(String(data.baggageOptions[1].rules)).toMatch(/R\$ 175/);
      expect(data.excessBaggage).toMatchObject({
        category: 'EXCESS',
        label: 'Excesso de bagagem (23 a 32 kg)',
        priceCents: 27500,
      });
      expect(String(data.excessBaggage.rules)).toMatch(/R\$ 275.*R\$ 350/);
      expect(data.disclaimer).toMatch(/compra simulada/i);
      expect(data.disclaimer).toMatch(/nenhuma cobrança/i);
    });

    it('cria reserva sem bagagem com código, voo e poltrona gerados', async () => {
      const before = await request(app).get('/api/reservations/FB1001/history').expect(200);
      expect(before.body.data.events).toHaveLength(2);

      const data = await createReservation({
        passengerName: '  Maria   Clara   da Silva ',
        destinationCode: 'sdu',
        baggageItems: [],
        excessBaggage: false,
      });

      const reservation = data.reservation as Record<string, any>;
      expect(reservation.passengerName).toBe('Maria Clara da Silva');
      expect(reservation.bookingCode).toMatch(BOOKING_CODE_PATTERN);
      expect(isValidBookingCode(reservation.bookingCode)).toBe(true);
      expect(reservation.flightNumber).toMatch(FLIGHT_NUMBER_PATTERN);
      expect(reservation.origin).toEqual({ code: 'CGH', city: 'São Paulo' });
      expect(reservation.destination).toEqual({ code: 'SDU', city: 'Rio de Janeiro' });
      expect(Date.parse(reservation.departureAt)).toBeGreaterThan(Date.now());
      expect(reservation.seat).toMatch(SEAT_PATTERN);
      expect(reservation.reservationStatus).toBe('CONFIRMED');
      expect(reservation.checkIn).toEqual({ status: 'NOT_CHECKED_IN', checkedInAt: null });
      expect(reservation.attendance).toEqual({ status: 'NOT_COMPLETED', completedAt: null });
      expect(reservation.eligibility).toEqual({ allowed: true, reason: null });
      expect(reservation.baggage).toMatchObject({
        items: [],
        totalContracted: 0,
        totalDispatched: 0,
        canDispatchMore: false,
      });
      expect(reservation.demoScenario).toMatch(/formulário.*sem bagagem/i);

      for (const field of INTERNAL_FIELDS) {
        expect(reservation).not.toHaveProperty(field);
        expect(data.purchase).not.toHaveProperty(field);
        expect(data).not.toHaveProperty(field);
      }

      expect(data.purchase).toEqual({
        fareCents: 28900,
        baggageCents: 0,
        excessCents: 0,
        totalCents: 28900,
        baggageItems: [],
        excessBaggage: false,
      });
      expect(data.qrPayload).toBe(`FASTBAG2:DEMO:${reservation.bookingCode}`);
      expect(Date.parse(data.expiresAt)).toBeGreaterThan(Date.now() + 100 * 60_000);
      expect(Date.parse(data.expiresAt)).toBeLessThan(Date.now() + 130 * 60_000);

      // A reserva existe isolada, sem logs e sem bagagem contratada.
      expect(count('Reservations')).toBe(9);
      expect(count('BaggageServices')).toBe(6);
      expect(count('BaggageTags')).toBe(0);
      expect(count('OperationLogs')).toBe(4);

      const reread = await request(app)
        .get(`/api/reservations/${reservation.bookingCode}`)
        .expect(200);
      expect(reread.body.data.passengerName).toBe('Maria Clara da Silva');

      const history = await request(app)
        .get(`/api/reservations/${reservation.bookingCode}/history`)
        .expect(200);
      expect(history.body.data.events).toEqual([]);

      // Identificação pelo QR demonstrativo também encontra a reserva criada.
      const qr = await request(app)
        .post('/api/identification/qr')
        .send({ payload: data.qrPayload })
        .expect(200);
      expect(qr.body.data.bookingCode).toBe(reservation.bookingCode);

      // Continua sem listagem pública de reservas.
      const list = await request(app).get('/api/demo/reservations').expect(404);
      expect(list.body.error.code).toBe('NOT_FOUND');

      // A reserva criada percorre o atendimento completo (sem bagagem): check-in,
      // cartão de embarque e conclusão; emitir etiqueta não se aplica.
      await request(app).post(`/api/reservations/${reservation.bookingCode}/check-in`).expect(200);
      const pass = await request(app)
        .post(`/api/reservations/${reservation.bookingCode}/boarding-pass/print`)
        .expect(200);
      expect(pass.body.data.job.passengerName).toBe('Maria Clara da Silva');
      expect(pass.body.data.printCount).toBe(1);
      const tags = await request(app)
        .post(`/api/reservations/${reservation.bookingCode}/tags`)
        .send({ items: [{ category: 'LARGE', quantity: 1 }] })
        .expect(409);
      expect(tags.body.error.code).toBe('BAGGAGE_NOT_CONTRACTED');
      await request(app)
        .post(`/api/reservations/${reservation.bookingCode}/attendance/complete`)
        .expect(200);

      const done = await request(app)
        .get(`/api/reservations/${reservation.bookingCode}`)
        .expect(200);
      expect(done.body.data.attendance.status).toBe('COMPLETED');
      expect(Date.parse(done.body.data.attendance.completedAt)).not.toBeNaN();
    });

    it('cria reserva com 1 bagagem grande paga e permite despachá-la no totem', async () => {
      const data = await createReservation({
        passengerName: 'João Pedro Álvares',
        destinationCode: 'GIG',
        baggageItems: [{ category: 'LARGE', quantity: 1 }],
        excessBaggage: false,
      });

      const reservation = data.reservation as Record<string, any>;
      expect(reservation.destination).toEqual({ code: 'GIG', city: 'Rio de Janeiro' });
      expect(reservation.demoScenario).toMatch(/formulário.*bagagem grande/i);
      expect(reservation.baggage).toMatchObject({
        totalContracted: 1,
        totalDispatched: 0,
        canDispatchMore: true,
        hasIssuedTags: false,
        requiresCounter: false,
      });
      expect(reservation.baggage.items).toEqual([
        {
          category: 'LARGE',
          label: 'Bagagem grande',
          description: 'Mala despachada · até 23 kg · 80 × 50 × 28 cm',
          quantityContracted: 1,
          quantityPaid: 1,
          quantityDispatched: 0,
          quantityRemaining: 1,
          unitPriceCents: 17500,
          isAvailable: true,
          maxPerReservation: 2,
          note: null,
        },
      ]);
      expect(data.purchase).toEqual({
        fareCents: 29900,
        baggageCents: 17500,
        excessCents: 0,
        totalCents: 47400,
        baggageItems: [{ category: 'LARGE', quantity: 1 }],
        excessBaggage: false,
      });
      expect(count('BaggageServices')).toBe(7);

      const code = reservation.bookingCode as string;
      await request(app).post(`/api/reservations/${code}/check-in`).expect(200);
      await request(app).post(`/api/reservations/${code}/boarding-pass/print`).expect(200);
      const issue = await request(app)
        .post(`/api/reservations/${code}/tags`)
        .send({ items: [{ category: 'LARGE', quantity: 1 }] })
        .expect(201);
      expect(issue.body.data.tags).toHaveLength(1);
      expect(issue.body.data.tags[0].tagCode).toMatch(/^FB2\d{7}$/);
      await request(app).post(`/api/reservations/${code}/tags/print`).expect(200);
      await request(app).post(`/api/reservations/${code}/attendance/complete`).expect(200);

      const history = await request(app).get(`/api/reservations/${code}/history`).expect(200);
      expect(
        history.body.data.events.map((event: { eventType: string }) => event.eventType),
      ).toEqual([
        'CHECK_IN_COMPLETED',
        'BOARDING_PASS_PRINTED',
        'TAGS_ISSUED',
        'TAGS_PRINTED',
        'ATTENDANCE_COMPLETED',
      ]);
    });

    it('gera códigos de reserva e números de voo únicos entre reservas criadas', async () => {
      const codes = new Set<string>();
      const flights = new Set<string>();

      const names = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elisa', 'Felipe'];
      for (let index = 0; index < 6; index += 1) {
        const data = await createReservation({
          passengerName: `Passageiro ${names[index] ?? 'Teste'}`,
          destinationCode: index % 2 === 0 ? 'SSA' : 'REC',
          baggageItems: index % 2 === 0 ? [{ category: 'LARGE', quantity: 1 }] : [],
          excessBaggage: false,
        });
        codes.add(data.reservation.bookingCode as string);
        flights.add(data.reservation.flightNumber as string);
      }

      expect(codes.size).toBe(6);
      expect(flights.size).toBe(6);
      expect(count('Reservations')).toBe(14);
      expect(count('Flights')).toBe(14);
    });

    it('valida nome, destino pré-selecionado e opção de bagagem (400)', async () => {
      const validBase = { passengerName: 'Maria Silva', destinationCode: 'SDU', baggageItems: [], excessBaggage: false };
      const invalidBodies: unknown[] = [
        {},
        { ...validBase, passengerName: '' },
        { ...validBase, passengerName: 'A' },
        { ...validBase, passengerName: 'Maria 123' },
        { ...validBase, destinationCode: 'XXX' },
        { ...validBase, destinationCode: 'GRU' },
        { passengerName: 'Maria Silva', destinationCode: 'SDU' },
        { ...validBase, baggageItems: 'LARGE' },
        { ...validBase, excessBaggage: 'sim' },
        { ...validBase, baggageItems: [{ category: 'XL', quantity: 1 }] },
        { ...validBase, baggageItems: [{ category: 'LARGE', quantity: 0 }] },
        { ...validBase, baggageItems: [{ category: 'LARGE', quantity: 3 }] },
        { ...validBase, baggageItems: [{ category: 'LARGE', quantity: '1' }] },
        { ...validBase, baggageItems: [{ category: 'LARGE', quantity: 1.5 }] },
        { ...validBase, baggageItems: [{ category: 'LARGE', quantity: 1 }, { category: 'LARGE', quantity: 1 }] },
        { ...validBase, baggageItems: [{ category: 'SMALL', quantity: 1 }], excessBaggage: true },
        { ...validBase, excessBaggage: true },
        { ...validBase, passengerName: 'M'.repeat(81) },
      ];

      for (const body of invalidBodies) {
        const response = await request(app)
          .post('/api/reservations')
          .send(body as Record<string, unknown>)
          .expect(400);
        expect(response.body.error.code, JSON.stringify(body)).toBe('VALIDATION_ERROR');
        expect(response.body.error.message.length).toBeGreaterThan(0);
      }

      const noBody = await request(app).post('/api/reservations').expect(400);
      expect(noBody.body.error.code).toBe('VALIDATION_ERROR');

      expect(count('Reservations')).toBe(8);
      expect(count('Passengers')).toBe(8);
      expect(count('Flights')).toBe(8);
    });
  });

  describe('bagagem pequena/diferenciada, excesso e expiração automática', () => {
    it('cria reserva com bagagem pequena (incluída na tarifa) e com bagagem diferenciada + excesso', async () => {
      const smallData = await createReservation({
        passengerName: 'Carla Pequena',
        destinationCode: 'SDU',
        baggageItems: [{ category: 'SMALL', quantity: 1 }],
        excessBaggage: false,
      });
      const smallRes = smallData.reservation as Record<string, any>;
      expect(smallRes.baggage.items[0]).toMatchObject({
        category: 'SMALL',
        label: 'Bagagem pequena',
        description: 'Mala pequena de bordo · até 12 kg · 35 × 55 × 25 cm',
        unitPriceCents: 0,
        quantityPaid: 1,
      });
      expect(smallData.purchase).toEqual({
        fareCents: 28900,
        baggageCents: 0,
        excessCents: 0,
        totalCents: 28900,
        baggageItems: [{ category: 'SMALL', quantity: 1 }],
        excessBaggage: false,
      });

      const specialData = await createReservation({
        passengerName: 'Pablo Diferenciado',
        destinationCode: 'GIG',
        baggageItems: [{ category: 'SPECIAL', quantity: 1 }],
        excessBaggage: true,
      });
      const specialRes = specialData.reservation as Record<string, any>;
      expect(specialRes.baggage.items[0]).toMatchObject({
        category: 'SPECIAL',
        label: 'Bagagem diferenciada',
        description: expect.stringMatching(/Pranchas, equipamentos e instrumentos/),
        unitPriceCents: 19500,
      });
      expect(specialRes.demoScenario).toMatch(/bagagem diferenciada \+ excesso 23–32 kg/);
      expect(specialData.purchase).toEqual({
        fareCents: 29900,
        baggageCents: 19500,
        excessCents: 27500,
        totalCents: 76900,
        baggageItems: [{ category: 'SPECIAL', quantity: 1 }],
        excessBaggage: true,
      });
      expect(count('BaggageServices')).toBe(8);

      const multiData = await createReservation({
        passengerName: 'Dupla Mala',
        destinationCode: 'SDU',
        baggageItems: [
          { category: 'SMALL', quantity: 2 },
          { category: 'LARGE', quantity: 1 },
        ],
        excessBaggage: false,
      });
      const multiRes = multiData.reservation as Record<string, any>;
      expect(multiRes.baggage.totalContracted).toBe(3);
      expect(multiRes.baggage.items).toHaveLength(2);
      expect(multiRes.baggage.items[0]).toMatchObject({ category: 'SMALL', quantityContracted: 2, quantityPaid: 2, quantityRemaining: 2 });
      expect(multiRes.baggage.items[1]).toMatchObject({ category: 'LARGE', quantityContracted: 1, quantityPaid: 1, quantityRemaining: 1 });
      expect(multiRes.demoScenario).toMatch(/2 bagagens pequenas, 1 bagagem grande/);
      expect(multiData.purchase).toEqual({
        fareCents: 28900,
        baggageCents: 17500,
        excessCents: 0,
        totalCents: 46400,
        baggageItems: [
          { category: 'SMALL', quantity: 2 },
          { category: 'LARGE', quantity: 1 },
        ],
        excessBaggage: false,
      });
      expect(count('BaggageServices')).toBe(10);
      expect(Date.parse(smallData.expiresAt)).toBeGreaterThan(Date.now());
    });

    it('remove reservas criadas pelo formulário depois do prazo e preserva o seed', async () => {
      const created = await createReservation({
        passengerName: 'Efêmero Expira',
        destinationCode: 'GIG',
        baggageItems: [{ category: 'LARGE', quantity: 1 }],
        excessBaggage: true,
      });
      const code = created.reservation.bookingCode as string;

      await request(app).post(`/api/reservations/${code}/check-in`).expect(200);
      await request(app).post(`/api/reservations/${code}/boarding-pass/print`).expect(200);
      await request(app)
        .post(`/api/reservations/${code}/tags`)
        .send({ items: [{ category: 'LARGE', quantity: 1 }] })
        .expect(201);
      await request(app).post(`/api/reservations/${code}/tags/print`).expect(200);
      await request(app).post(`/api/reservations/${code}/attendance/complete`).expect(200);

      expect(count('Reservations')).toBe(9);
      expect(count('BaggageTags')).toBe(1);

      // Força a expiração no banco (como se o prazo de demonstração tivesse passado).
      db.prepare('UPDATE Reservations SET expires_at = ? WHERE booking_code = ?').run(
        new Date(Date.now() - 60_000).toISOString(),
        code,
      );

      // Qualquer requisição à API dispara a limpeza das reservas expiradas.
      const after = await request(app).get(`/api/reservations/${code}`).expect(404);
      expect(after.body.error.code).toBe('RESERVATION_NOT_FOUND');
      const qr = await request(app)
        .post('/api/identification/qr')
        .send({ payload: created.qrPayload })
        .expect(404);
      expect(qr.body.error.code).toBe('RESERVATION_NOT_FOUND');

      // Nada da reserva expirada sobrou (filhos, passageiro e voo órfãos).
      expect(count('Reservations')).toBe(8);
      expect(count('Passengers')).toBe(8);
      expect(count('Flights')).toBe(8);
      expect(count('CheckIns')).toBe(2);
      expect(count('BaggageServices')).toBe(6);
      expect(count('BaggageTags')).toBe(0);
      expect(count('OperationLogs')).toBe(4);

      // O seed continua intacto e uma nova reserva criada depois não expira.
      await request(app).get('/api/reservations/FB1002').expect(200);
      const fresh = await createReservation({
        passengerName: 'Nova Válida',
        destinationCode: 'SDU',
        baggageItems: [],
        excessBaggage: false,
      });
      const freshCode = fresh.reservation.bookingCode as string;
      expect(freshCode).not.toBe(code);
      await request(app).get(`/api/reservations/${freshCode}`).expect(200);
      expect(count('Reservations')).toBe(9);
    });
  });

  describe('atendimento único por reserva (proteção contra fraude)', () => {
    it('bloqueia novas operações depois de concluir o atendimento, sem novos logs ou vias', async () => {
      const code = 'FB1002';

      // Antes de concluir: atendimento em aberto e reimpressões permitidas.
      const initial = await request(app).get(`/api/reservations/${code}`).expect(200);
      expect(initial.body.data.attendance).toEqual({
        status: 'NOT_COMPLETED',
        completedAt: null,
      });

      await request(app).post(`/api/reservations/${code}/check-in`).expect(200);
      await request(app).post(`/api/reservations/${code}/boarding-pass/print`).expect(200);
      await request(app).post(`/api/reservations/${code}/boarding-pass/print`).expect(200);
      await request(app)
        .post(`/api/reservations/${code}/tags`)
        .send({ items: [{ category: 'LARGE', quantity: 1 }] })
        .expect(201);
      await request(app).post(`/api/reservations/${code}/tags/print`).expect(200);
      await request(app).post(`/api/reservations/${code}/tags/print`).expect(200);

      const completed = await request(app)
        .post(`/api/reservations/${code}/attendance/complete`)
        .expect(200);
      const completedAt = completed.body.data.completedAt as string;

      const after = await request(app).get(`/api/reservations/${code}`).expect(200);
      expect(after.body.data.attendance).toEqual({ status: 'COMPLETED', completedAt });

      const logsBefore = count('OperationLogs');
      const tagsBefore = count('BaggageTags');
      const checkInsBefore = count('CheckIns');

      const blockedCalls = [
        request(app).post(`/api/reservations/${code}/check-in`),
        request(app).post(`/api/reservations/${code}/boarding-pass/print`),
        request(app)
          .post(`/api/reservations/${code}/tags`)
          .send({ items: [{ category: 'LARGE', quantity: 1 }] }),
        request(app).post(`/api/reservations/${code}/tags/print`),
        request(app).post(`/api/reservations/${code}/attendance/complete`),
      ];

      for (const call of blockedCalls) {
        const response = await call.expect(409);
        expect(response.body.error.code).toBe('ATTENDANCE_ALREADY_DONE');
        expect(response.body.error.message).toMatch(/já foi concluído.*não pode ser realizado novamente/i);
      }

      expect(count('OperationLogs')).toBe(logsBefore);
      expect(count('BaggageTags')).toBe(tagsBefore);
      expect(count('CheckIns')).toBe(checkInsBefore);

      const history = await request(app).get(`/api/reservations/${code}/history`).expect(200);
      expect(
        history.body.data.events.filter(
          (event: { eventType: string }) => event.eventType === 'ATTENDANCE_COMPLETED',
        ),
      ).toHaveLength(1);

      // Identificar novamente pelo QR/código devolve o estado concluído (a
      // interface bloqueia o atendimento), sem permitir novas operações.
      const qr = await request(app)
        .post('/api/identification/qr')
        .send({ payload: `FASTBAG2:DEMO:${code}` })
        .expect(200);
      expect(qr.body.data.attendance).toEqual({ status: 'COMPLETED', completedAt });
      expect(qr.body.data).not.toHaveProperty('attendance.internalId');
    });

    it('reservas recém-criadas começam com atendimento em aberto e só concluem uma vez', async () => {
      const data = await createReservation({
        passengerName: 'Lúcia Ferreira',
        destinationCode: 'CNF',
        baggageItems: [],
        excessBaggage: false,
      });
      const code = data.reservation.bookingCode as string;
      expect((data.reservation as Record<string, any>).attendance).toEqual({
        status: 'NOT_COMPLETED',
        completedAt: null,
      });

      await request(app).post(`/api/reservations/${code}/check-in`).expect(200);
      const first = await request(app)
        .post(`/api/reservations/${code}/attendance/complete`)
        .expect(200);
      const second = await request(app)
        .post(`/api/reservations/${code}/attendance/complete`)
        .expect(409);
      expect(second.body.error.code).toBe('ATTENDANCE_ALREADY_DONE');

      const history = await request(app).get(`/api/reservations/${code}/history`).expect(200);
      expect(
        history.body.data.events.filter(
          (event: { eventType: string }) => event.eventType === 'ATTENDANCE_COMPLETED',
        ),
      ).toHaveLength(1);
      expect(history.body.data.events.at(-1).createdAt).toBe(first.body.data.completedAt);
    });
  });
});
