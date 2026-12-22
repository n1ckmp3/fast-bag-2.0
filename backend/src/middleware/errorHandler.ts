import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../domain/errors.js';

interface BodyParserError {
  type?: string;
  status?: number;
}

/** Resposta padrão para rotas /api inexistentes. */
export function apiNotFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: 'Recurso não encontrado.' },
  });
}

/** Converte erros de aplicação, JSON inválido e falhas inesperadas em JSON estável. */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: { code: error.code, message: error.message },
    });
    return;
  }

  const parserError = error as BodyParserError | undefined;

  if (parserError?.type === 'entity.parse.failed') {
    res.status(400).json({
      error: { code: 'INVALID_JSON', message: 'Corpo da requisição em JSON inválido.' },
    });
    return;
  }

  if (parserError?.type === 'entity.too.large') {
    res.status(413).json({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Requisição maior do que o permitido.' },
    });
    return;
  }

  console.error('[fast-bag-api] Erro inesperado:', error);
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Não foi possível concluir a operação. Tente novamente.',
    },
  });
}
