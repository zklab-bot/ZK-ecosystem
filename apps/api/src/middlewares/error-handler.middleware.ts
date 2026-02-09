import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { logger } from '../core/logger';

interface AppError extends Error {
  statusCode?: number;
  code?: string;
}

export function errorHandler(
  err: AppError,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Zod validation errors
  if (err instanceof ZodError) {
    const errors = err.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
    }));

    logger.warn('Validation error', { path: req.path, errors });
    res.status(400).json({
      error: 'Validation failed',
      details: errors,
    });
    return;
  }

  // Prisma known errors
  if (err.code === 'P2002') {
    logger.warn('Unique constraint violation', { path: req.path });
    res.status(409).json({
      error: 'Resource already exists',
    });
    return;
  }

  if (err.code === 'P2025') {
    logger.warn('Record not found', { path: req.path });
    res.status(404).json({
      error: 'Resource not found',
    });
    return;
  }

  // Custom status code errors
  const statusCode = err.statusCode || 500;

  if (statusCode >= 500) {
    logger.error('Internal server error', {
      path: req.path,
      method: req.method,
      error: err.message,
      stack: err.stack,
    });
  }

  res.status(statusCode).json({
    error:
      statusCode >= 500 ? 'Internal server error' : err.message || 'An error occurred',
    ...(process.env.NODE_ENV === 'development' && {
      stack: err.stack,
      details: err.message,
    }),
  });
}
