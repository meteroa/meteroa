import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';
import { decodeAccessToken } from '../utils/jwt';
import { logger } from '../utils/logger';
import { error } from '../utils/response';

const inFlightKeys = new Set<string>();
let lastPruneAt = 0;
const PRUNE_INTERVAL_MS = 6 * 60 * 60 * 1000;
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

function maybePruneOldRecords(): void {
  const now = Date.now();
  if (now - lastPruneAt < PRUNE_INTERVAL_MS) return;
  lastPruneAt = now;
  const cutoff = new Date(now - RETENTION_MS).toISOString();
  prisma.idempotencyRecord
    .deleteMany({ where: { createdAt: { lt: cutoff } } })
    .catch((err) => logger.warn({ err }, 'Failed to prune old idempotency records'));
}

/**
 * 离线同步幂等防重中间件：
 * - 仅对携带 `X-Idempotency-Key` 请求头的 POST 写入生效；
 * - 结合当前 Bearer Token 的用户身份做键隔离，防止跨用户冲突；
 * - 若该键此前已成功处理（HTTP 2xx 且 code === 200），直接重放缓存响应并标记 `X-Idempotency-Replayed: true`，
 *   避免弱网超时或离线队列重试造成重复记账/重复加油。
 */
export async function idempotencyMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (req.method !== 'POST') {
    next();
    return;
  }

  const rawKey = req.header('x-idempotency-key')?.trim();
  if (!rawKey || rawKey.length > 128) {
    next();
    return;
  }

  // 仅对携带有效 Bearer Token 的请求启用重放，未认证请求直接交给下游 authMiddleware 返回 401
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }

  let userScope: string;
  try {
    const payload = decodeAccessToken(authHeader.slice(7));
    userScope = `u${payload.sub}`;
  } catch {
    next();
    return;
  }

  const scopedKey = `${userScope}:${rawKey}`;

  if (inFlightKeys.has(scopedKey)) {
    res.status(409).json(error(409, '相同同步请求正在处理中，请稍候'));
    return;
  }

  try {
    const existing = await prisma.idempotencyRecord.findUnique({
      where: { key: scopedKey },
    });
    if (existing) {
      res.setHeader('X-Idempotency-Replayed', 'true');
      try {
        res.status(existing.statusCode).json(JSON.parse(existing.responseBody));
      } catch {
        res.status(existing.statusCode).send(existing.responseBody);
      }
      return;
    }
  } catch (err) {
    logger.warn({ err, scopedKey }, 'Idempotency lookup failed, proceeding without replay');
    next();
    return;
  }

  inFlightKeys.add(scopedKey);
  const cleanup = () => inFlightKeys.delete(scopedKey);
  res.once('finish', cleanup);
  res.once('close', cleanup);

  const origJson = res.json.bind(res);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  res.json = ((body: any) => {
    const statusCode = res.statusCode || 200;
    if (statusCode >= 200 && statusCode < 300 && body && body.code === 200) {
      let serialized = '';
      try {
        serialized = JSON.stringify(body);
      } catch {
        serialized = '';
      }
      if (serialized && serialized.length <= 256 * 1024) {
        prisma.idempotencyRecord
          .upsert({
            where: { key: scopedKey },
            create: {
              key: scopedKey,
              method: req.method,
              path: req.path,
              statusCode,
              responseBody: serialized,
              createdAt: new Date().toISOString(),
            },
            update: {},
          })
          .then(() => maybePruneOldRecords())
          .catch((err) => logger.warn({ err, scopedKey }, 'Failed to persist idempotency record'));
      }
    }
    return origJson(body);
  }) as typeof res.json;

  next();
}
