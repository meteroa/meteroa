import { Request, Response, NextFunction } from 'express';
import { config } from '../config';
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

  // Multer 上传异常规范化：超限返回 413，其余上传参数异常返回 400
  if (err.name === 'MulterError') {
    const code = (err as Error & { code?: string }).code;
    if (code === 'LIMIT_FILE_SIZE') {
      const maxMb = Math.round(config.upload.maxFileSize / (1024 * 1024));
      res.status(413).json(error(413, `上传文件超过大小限制（最大 ${maxMb}MB）`));
      return;
    }
    res.status(400).json(error(400, `文件上传失败: ${err.message}`));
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