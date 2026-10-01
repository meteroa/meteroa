import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';

const router = Router();

// 合法模块 key 集合（与移动端 config/modules.js 保持一致）
const VALID_MODULE_KEYS = new Set([
  'accounting',
  'events',
  'purchase',
  'notes',
  'todo',
  'dates',
  'health',
  'genealogy',
  'vault',
  'files',
  'messages',
  'rewards',
  'ai',
  'price_saver',
  'recipes',
  'gift_book',
]);

async function requireFamilyId(userId: number, currentFamilyId: number | null): Promise<number> {
  if (!currentFamilyId) {
    throw new AppError(400, 'Create or join a family first');
  }
  const member = await prisma.familyMember.findFirst({
    where: { familyId: currentFamilyId, userId },
  });
  if (!member) {
    throw new AppError(403, 'No access to current family');
  }
  return currentFamilyId;
}

// GET /api/modules/order - 获取家庭模块排序（无记录返回 null，客户端回退默认序）
router.get(
  '/order',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const record = await prisma.moduleOrder.findUnique({ where: { familyId } });
    if (!record) {
      res.json(success({ order: null }));
      return;
    }

    let order: string[] = [];
    try {
      order = JSON.parse(record.order);
    } catch {
      order = [];
    }

    res.json(success({ order }));
  })
);

// PUT /api/modules/order - 整体保存模块排序
router.put(
  '/order',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const { order } = req.body;
    if (!Array.isArray(order) || order.length === 0) {
      throw new AppError(422, 'order must be a non-empty array of module keys');
    }
    // 去重 + 校验合法性
    const seen = new Set<string>();
    const clean: string[] = [];
    for (const key of order) {
      if (typeof key !== 'string' || !VALID_MODULE_KEYS.has(key)) continue;
      if (seen.has(key)) continue;
      seen.add(key);
      clean.push(key);
    }
    if (clean.length === 0) {
      throw new AppError(422, 'No valid module keys provided');
    }

    const now = new Date().toISOString();
    await prisma.moduleOrder.upsert({
      where: { familyId },
      update: { order: JSON.stringify(clean), updatedAt: now },
      create: { familyId, order: JSON.stringify(clean), updatedAt: now },
    });

    res.json(success({ order: clean }));
  })
);

export default router;
