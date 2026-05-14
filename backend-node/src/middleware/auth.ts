import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { decodeAccessToken } from '../utils/jwt';
import { error } from '../utils/response';

const prisma = new PrismaClient();

export interface AuthRequest extends Request {
  user?: {
    id: number;
    phone: string;
    nickname: string;
    avatar: string | null;
    status: number;
    currentFamilyId: number | null;
  };
}

export async function authMiddleware(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json(error(401, 'Missing bearer token'));
    return;
  }

  try {
    const token = authHeader.slice(7);
    const payload = decodeAccessToken(token);

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        phone: true,
        nickname: true,
        avatar: true,
        status: true,
        currentFamilyId: true,
      },
    });

    if (!user || user.status !== 1) {
      res.status(401).json(error(401, 'User unavailable'));
      return;
    }

    req.user = user;
    next();
  } catch (err) {
    res.status(401).json(error(401, err instanceof Error ? err.message : 'Invalid token'));
  }
}