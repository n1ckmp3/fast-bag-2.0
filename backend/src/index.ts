import { createApp } from './createApp.js';
import { openDatabase } from './database/index.js';
import { SimulatedPrinterService } from './services/PrinterService/index.js';
import { SimulatedSabreIntegration } from './services/SabreIntegration/index.js';

// Na Vercel (Functions) só /tmp é gravável: o SQLite de demonstração é
// recriado com o seed quando a instância "esfria".
const dbPath = process.env.DB_PATH?.trim() || '/tmp/fast-bag.sqlite';

// Na Vercel o frontend é servido pelo serviço Vite; o Express cuida só da API.
process.env.FRONTEND_DIST ??= '/tmp/sem-dist-na-vercel';

const db = openDatabase(dbPath);
const sabre = new SimulatedSabreIntegration(db);
const printer = new SimulatedPrinterService();
const app = createApp({ db, sabre, printer });

// Entrypoint detectado pela Vercel (framework Express): export default do app.
export default app;
