import { Request, Response, NextFunction } from 'express';
import { error } from '../utils/response';
import { logger } from '../utils/logger';

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public message: string
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function errorHandler(
  err: Error | AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json(error(err.statusCode, err.message));
    return;
  }

  if (err.name === 'ValidationError') {
    res.status(422).json(error(422, err.message));
    return;
  }

  logger.error({ err }, 'Unhandled error');
  res.status(500).json(error(500, 'Internal server error'));
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}