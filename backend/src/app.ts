import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { apiNotFoundHandler, errorHandler } from './middleware/errorHandler.js';
import { createApiRouter } from './routes/apiRouter.js';
import type { PrinterService } from './services/PrinterService/index.js';
import type { SabreIntegration } from './services/SabreIntegration/index.js';

export interface AppDependencies {
  db: DatabaseSync;
  sabre: SabreIntegration;
  printer: PrinterService;
}

/** Pasta do build do frontend (frontend/dist), relativa à raiz do projeto. */
const defaultFrontendDist = fileURLToPath(new URL('../../frontend/dist', import.meta.url));

/**
 * Cria a aplicação Express com dependências injetadas (facilita os testes).
 *
 * Quando existe um build do frontend (`frontend/dist`), o próprio Express o
 * serve junto com a API — site, formulário `/reservar` e `/api` no mesmo
 * domínio (útil para publicação em um único serviço na nuvem).
 */
export function createApp({ db, sabre, printer }: AppDependencies): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.use('/api', createApiRouter({ db, sabre, printer }));

  const frontendDist = process.env.FRONTEND_DIST?.trim() || defaultFrontendDist;
  const indexHtml = path.join(frontendDist, 'index.html');

  if (fs.existsSync(indexHtml)) {
    app.use(
      express.static(frontendDist, {
        index: false,
        maxAge: '1h',
        setHeaders(res, filePath) {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );

    // SPA: /, /reservar e demais rotas de página devolvem o index.html.
    app.get(/^(?!\/api(?:\/|$)).*/, (req, res, next) => {
      // Não devolve o index.html para caminhos de arquivo inexistentes (ex.: assets).
      if (!req.accepts('html') || path.extname(req.path) !== '') {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
    });
  }

  app.use('/api', apiNotFoundHandler);
  app.use(errorHandler);

  return app;
}
