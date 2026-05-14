import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { hashPassword, verifyPassword } from '../utils/password';
import { createAccessToken } from '../utils/jwt';
import { success, error } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';
import { maskPhone } from '../utils/phone';

const router = Router();
const prisma = new PrismaClient();

router.post(
  '/register',
  asyncHandler(async (req: Request, res: Response) => {
    const { phone, password, nickname } = req.body;

    if (!phone || phone.length < 6 || phone.length > 20) {
      throw new AppError(422, 'phone: String should have at least 6 characters');
    }
    if (!password || password.length < 6 || password.length > 50) {
      throw new AppError(422, 'password: String should have at least 6 characters');
    }
    if (!nickname || nickname.length < 1 || nickname.length > 50) {
      throw new AppError(422, 'nickname: String should have at least 1 character');
    }

    const existing = await prisma.user.findUnique({ where: { phone } });
    if (existing) {
      throw new AppError(400, 'Phone already registered');
    }

    const user = await prisma.user.create({
      data: {
        phone,
        passwordHash: hashPassword(password),
        nickname,
      },
    });

    res.json(success({ id: user.id }));
  })
);

router.post(
  '/login',
  asyncHandler(async (req: Request, res: Response) => {
    const { phone, password } = req.body;

    if (!phone || !password) {
      throw new AppError(422, 'Phone and password are required');
    }

    const user = await prisma.user.findUnique({
      where: { phone },
      select: {
        id: true,
        phone: true,
        passwordHash: true,
        nickname: true,
        avatar: true,
        currentFamilyId: true,
      },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new AppError(401, 'Invalid phone or password');
    }

    res.json(
      success({
        token: createAccessToken(user.id),
        user: {
          id: user.id,
          nickname: user.nickname,
          phone: maskPhone(user.phone),
          avatar: user.avatar,
          currentFamilyId: user.currentFamilyId,
        },
      })
    );
  })
);

export default router;