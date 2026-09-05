import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';
import { decodeAccessToken } from '../utils/jwt';
import { error } from '../utils/response';

export interface AdminAuthRequest extends Request {
  admin?: { id: number; username: string; nickname: string | null };
}

export async function adminAuthMiddleware(
  req: AdminAuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json(error(401, 'Missing bearer token'));
    return;
  }
  try {
    const payload = decodeAccessToken(authHeader.slice(7));
    if (payload.role !== 'admin') {
      res.status(403).json(error(403, 'Admin access required'));
      return;
    }
    const admin = await prisma.adminUser.findUnique({ where: { id: payload.sub } });
    if (!admin) {
      res.status(401).json(error(401, 'Admin unavailable'));
      return;
    }
    req.admin = { id: admin.id, username: admin.username, nickname: admin.nickname };
    next();
  } catch (err) {
    res.status(401).json(error(401, err instanceof Error ? err.message : 'Invalid token'));
  }
}
