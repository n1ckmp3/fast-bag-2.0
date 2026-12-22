import { createApp } from './createApp.js';
import { config } from './config.js';
import { openDatabase } from './database/index.js';
import { SimulatedPrinterService } from './services/PrinterService/index.js';
import { SimulatedSabreIntegration } from './services/SabreIntegration/index.js';

const db = openDatabase(config.dbPath);
const sabre = new SimulatedSabreIntegration(db);
const printer = new SimulatedPrinterService();
const app = createApp({ db, sabre, printer });

const server = app.listen(config.port, config.host, () => {
  console.log(
    `[fast-bag-api] FAST BAG 2.0 — Etapa 7 ouvindo em http://${config.host}:${config.port}`,
  );
  console.log(
    `[fast-bag-api] SabreIntegration: ${sabre.provider} · PrinterService: ${printer.provider} · SQLite: ${config.dbPath}`,
  );
});

let shuttingDown = false;

function shutdown(signal: string): void {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;

  console.log(`[fast-bag-api] Encerrando (${signal})...`);
  server.close(() => {
    db.close();
    process.exit(0);
  });

  setTimeout(() => process.exit(1), 5_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
