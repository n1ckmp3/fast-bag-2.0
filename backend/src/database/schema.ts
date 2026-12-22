/**
 * Schema SQLite do protótipo.
 *
 * As tabelas cobrem o modelo completo do protótipo: passageiros, voos,
 * reservas, check-ins, bagagens contratadas, etiquetas emitidas e logs de
 * operação. Todas as etapas (identificação, check-in, bagagens, etiquetas e
 * histórico) usam este mesmo schema, sem recriação estrutural.
 */
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS Passengers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 1 CHECK (is_demo IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS Flights (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  flight_number TEXT NOT NULL UNIQUE,
  origin_code TEXT NOT NULL,
  origin_city TEXT NOT NULL,
  destination_code TEXT NOT NULL,
  destination_city TEXT NOT NULL,
  departure_at TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 1 CHECK (is_demo IN (0, 1))
);

CREATE TABLE IF NOT EXISTS Reservations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_code TEXT NOT NULL UNIQUE,
  passenger_id INTEGER NOT NULL REFERENCES Passengers(id) ON DELETE RESTRICT,
  flight_id INTEGER NOT NULL REFERENCES Flights(id) ON DELETE RESTRICT,
  seat TEXT,
  status TEXT NOT NULL DEFAULT 'CONFIRMED'
    CHECK (status IN ('CONFIRMED', 'CANCELLED', 'INELIGIBLE')),
  status_reason TEXT,
  demo_scenario TEXT NOT NULL DEFAULT '',
  is_demo INTEGER NOT NULL DEFAULT 1 CHECK (is_demo IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT
);

CREATE TABLE IF NOT EXISTS CheckIns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reservation_id INTEGER NOT NULL UNIQUE REFERENCES Reservations(id) ON DELETE CASCADE,
  checked_in_at TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 1 CHECK (is_demo IN (0, 1))
);

CREATE TABLE IF NOT EXISTS BaggageServices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reservation_id INTEGER NOT NULL REFERENCES Reservations(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('SMALL', 'LARGE', 'SPECIAL')),
  quantity_contracted INTEGER NOT NULL DEFAULT 0 CHECK (quantity_contracted >= 0),
  quantity_paid INTEGER NOT NULL DEFAULT 0 CHECK (quantity_paid >= 0),
  is_available INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1)),
  unit_price_cents INTEGER NOT NULL DEFAULT 0 CHECK (unit_price_cents >= 0),
  is_demo INTEGER NOT NULL DEFAULT 1 CHECK (is_demo IN (0, 1)),
  UNIQUE (reservation_id, category)
);

CREATE TABLE IF NOT EXISTS BaggageTags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reservation_id INTEGER NOT NULL REFERENCES Reservations(id) ON DELETE CASCADE,
  baggage_service_id INTEGER NOT NULL REFERENCES BaggageServices(id) ON DELETE RESTRICT,
  tag_code TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL CHECK (category IN ('SMALL', 'LARGE', 'SPECIAL')),
  status TEXT NOT NULL DEFAULT 'ISSUED' CHECK (status IN ('ISSUED', 'VOIDED', 'REISSUED')),
  issued_at TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 1 CHECK (is_demo IN (0, 1))
);

CREATE TABLE IF NOT EXISTS OperationLogs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reservation_id INTEGER REFERENCES Reservations(id) ON DELETE SET NULL,
  booking_code TEXT,
  event_type TEXT NOT NULL,
  description TEXT NOT NULL,
  metadata_json TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reservations_booking_code ON Reservations(booking_code);
CREATE INDEX IF NOT EXISTS idx_flights_departure_at ON Flights(departure_at);
CREATE INDEX IF NOT EXISTS idx_baggage_services_reservation ON BaggageServices(reservation_id);
CREATE INDEX IF NOT EXISTS idx_baggage_tags_reservation ON BaggageTags(reservation_id);
CREATE INDEX IF NOT EXISTS idx_operation_logs_created_at ON OperationLogs(created_at);
`;
