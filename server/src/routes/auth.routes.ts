import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { hashPassword, verifyPassword } from '../utils/password';
import { createAccessToken, decodeAccessToken } from '../utils/jwt';
import { success, error } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';
import { maskPhone } from '../utils/phone';

const router = Router();

// 登录简单内存限流：同 IP 每分钟最多 10 次尝试，防暴力破解
const loginAttempts = new Map<string, number[]>();
const LOGIN_RATE_LIMIT = 10;
const LOGIN_WINDOW_MS = 60_000;

function checkLoginRate(ip: string): boolean {
  const now = Date.now();
  const arr = (loginAttempts.get(ip) || []).filter((t) => now - t < LOGIN_WINDOW_MS);
  if (arr.length >= LOGIN_RATE_LIMIT) {
    loginAttempts.set(ip, arr);
    return false;
  }
  arr.push(now);
  loginAttempts.set(ip, arr);
  return true;
}

// 定期清理过期限流记录
setInterval(() => {
  const now = Date.now();
  for (const [ip, arr] of loginAttempts) {
    const alive = arr.filter((t) => now - t < LOGIN_WINDOW_MS);
    if (alive.length === 0) loginAttempts.delete(ip);
    else loginAttempts.set(ip, alive);
  }
}, 5 * 60_000).unref();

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
    const ip = req.ip || (req.headers['x-forwarded-for'] as string) || 'unknown';
    if (!checkLoginRate(ip)) {
      throw new AppError(429, '登录尝试过于频繁，请 1 分钟后再试');
    }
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
      take: 5,
    });

    // 候选逐一 PBKDF2 校验（最多 5 个，防止共享昵称导致重复大计算）
    let user = null as null | (typeof candidates)[number];
    for (const candidate of candidates) {
      if (verifyPassword(password, candidate.passwordHash)) {
        user = candidate;
        break;
      }
    }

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