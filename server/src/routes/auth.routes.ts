import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { hashPassword, verifyPassword } from '../utils/password';
import { createAccessToken, decodeAccessToken } from '../utils/jwt';
import { success, error } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';
import { maskPhone } from '../utils/phone';

const router = Router();

/**
 * @openapi
 * /auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new user
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [phone, password, nickname]
 *             properties:
 *               phone:
 *                 type: string
 *                 minLength: 6
 *                 maxLength: 20
 *               password:
 *                 type: string
 *                 minLength: 6
 *                 maxLength: 50
 *               nickname:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 50
 *     responses:
 *       200:
 *         description: User registered successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 code: { type: number, example: 0 }
 *                 message: { type: string, example: success }
 *                 data:
 *                   type: object
 *                   properties:
 *                     id: { type: number }
 *       400:
 *         description: Phone already registered
 *       422:
 *         description: Validation error
 */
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

/**
 * @openapi
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Login with phone and password
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [phone, password]
 *             properties:
 *               phone:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 code: { type: number, example: 0 }
 *                 message: { type: string, example: success }
 *                 data:
 *                   type: object
 *                   properties:
 *                     token: { type: string }
 *                     user: { type: object }
 *       401:
 *         description: Invalid credentials
 *       422:
 *         description: Missing fields
 */
router.post(
  '/login',
  asyncHandler(async (req: Request, res: Response) => {
    const account = String(req.body.phone || req.body.username || req.body.account || '').trim();
    const password = String(req.body.password || '');

    if (!account || !password) {
      throw new AppError(422, '请输入用户名/手机号和密码');
    }

    const candidates = await prisma.user.findMany({
      where: {
        OR: [
          { phone: account },
          { nickname: account },
        ],
      },
      select: {
        id: true,
        phone: true,
        passwordHash: true,
        nickname: true,
        avatar: true,
        currentFamilyId: true,
      },
    });

    const user = candidates.find((u) => verifyPassword(password, u.passwordHash));

    if (!user) {
      throw new AppError(401, '用户名/手机号或密码错误');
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

/**
 * @openapi
 * /auth/validate:
 *   all:
 *     tags: [Auth]
 *     summary: Validate Bearer token for reverse proxy auth_request subrequest
 */
router.all('/validate', (req: Request, res: Response) => {
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json(error(401, 'Missing bearer token'));
  }
  try {
    const token = authHeader.slice(7);
    const payload = decodeAccessToken(token);
    if (!payload || !payload.sub) {
      return res.status(401).json(error(401, 'Invalid token payload'));
    }
    return res.status(200).json(success({ sub: payload.sub, role: payload.role || 'user' }));
  } catch (err: any) {
    return res.status(401).json(error(401, err?.message || 'Invalid or expired token'));
  }
});

export default router;