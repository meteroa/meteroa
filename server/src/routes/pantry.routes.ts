import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest, authMiddleware } from '../middleware/auth';
import { success } from '../utils/response';
import { asyncHandler, AppError } from '../middleware/error';

const router = Router();

async function requireFamilyId(userId: number, currentFamilyId: number | null): Promise<number> {
  if (!currentFamilyId) {
    throw new AppError(400, '请先创建或加入家庭');
  }
  const member = await prisma.familyMember.findFirst({
    where: { familyId: currentFamilyId, userId },
  });
  if (!member) {
    throw new AppError(403, '无权访问当前家庭数据');
  }
  return currentFamilyId;
}

function calculateDaysLeft(expireDateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expire = new Date(expireDateStr);
  expire.setHours(0, 0, 0, 0);
  const diffTime = expire.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

function computeExpireDate(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) {
    const today = new Date();
    today.setDate(today.getDate() + days);
    return today.toISOString().slice(0, 10);
  }
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

// ── 查询家庭食材列表（默认按保质期升序排列） ────────────────
router.get(
  '/',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const statusParam = req.query.status;
    const category = req.query.category ? String(req.query.category).trim() : undefined;
    const keyword = req.query.keyword ? String(req.query.keyword).trim() : undefined;

    const where: any = { familyId };
    if (statusParam !== undefined && statusParam !== 'all') {
      where.status = parseInt(String(statusParam), 10);
    } else if (statusParam === undefined) {
      // 默认只查在库食材
      where.status = 0;
    }

    if (category && category !== 'all') {
      where.category = category;
    }

    if (keyword) {
      where.name = { contains: keyword };
    }

    const ingredients = await prisma.pantryIngredient.findMany({
      where,
      orderBy: [{ expireDate: 'asc' }, { id: 'desc' }],
    });

    // 为每个食材计算剩余保质期天数及健康状态等级
    const enriched = ingredients.map((item) => {
      const daysLeft = calculateDaysLeft(item.expireDate);
      let urgency: 'expired' | 'urgent' | 'warning' | 'fresh' = 'fresh';
      if (daysLeft < 0) urgency = 'expired';
      else if (daysLeft <= 3) urgency = 'urgent';
      else if (daysLeft <= 7) urgency = 'warning';

      return {
        ...item,
        daysLeft,
        urgency,
      };
    });

    res.json(success(enriched));
  })
);

// ── 食材库概览统计（在库、临期预警数、已过期数） ────────────
router.get(
  '/stats',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);

    const ingredients = await prisma.pantryIngredient.findMany({
      where: { familyId, status: 0 },
    });

    let expiringSoonCount = 0; // <= 3 天
    let expiredCount = 0;      // < 0 天
    let freshCount = 0;

    for (const item of ingredients) {
      const daysLeft = calculateDaysLeft(item.expireDate);
      if (daysLeft < 0) expiredCount++;
      else if (daysLeft <= 3) expiringSoonCount++;
      else freshCount++;
    }

    res.json(
      success({
        totalInStock: ingredients.length,
        expiringSoonCount,
        expiredCount,
        freshCount,
      })
    );
  })
);

// ── 手动添加食材 ─────────────────────────────────────────────
router.post(
  '/',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { name, category, quantity, unit, purchaseDate, shelfLifeDays, storageType, remark } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      throw new AppError(422, '食材名称不能为空');
    }

    const today = new Date().toISOString().slice(0, 10);
    const date = purchaseDate && /^\d{4}-\d{2}-\d{2}$/.test(purchaseDate) ? purchaseDate : today;
    const shelfLife = Number(shelfLifeDays) > 0 ? Number(shelfLifeDays) : 3;
    const expire = computeExpireDate(date, shelfLife);

    const created = await prisma.pantryIngredient.create({
      data: {
        familyId,
        userId: user.id,
        name: name.trim(),
        category: category || 'vegetable',
        quantity: String(quantity || '1'),
        unit: String(unit || '个'),
        purchaseDate: date,
        shelfLifeDays: shelfLife,
        expireDate: expire,
        storageType: storageType || 'refrigerated',
        status: 0,
        remark: remark || null,
      },
    });

    res.json(success(created));
  })
);

// ── 更新食材信息 ─────────────────────────────────────────────
router.put(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id, 10);
    if (!id) throw new AppError(422, 'Invalid ID');

    const existing = await prisma.pantryIngredient.findFirst({ where: { id, familyId } });
    if (!existing) throw new AppError(404, '食材不存在');

    const { name, category, quantity, unit, purchaseDate, shelfLifeDays, expireDate, storageType, status, remark } = req.body;

    const data: any = {};
    if (name) data.name = String(name).trim();
    if (category) data.category = category;
    if (quantity !== undefined) data.quantity = String(quantity);
    if (unit) data.unit = unit;
    if (purchaseDate) data.purchaseDate = purchaseDate;
    if (shelfLifeDays !== undefined) data.shelfLifeDays = Number(shelfLifeDays);
    if (expireDate) data.expireDate = expireDate;
    if (storageType) data.storageType = storageType;
    if (status !== undefined) data.status = Number(status);
    if (remark !== undefined) data.remark = remark;
    data.updatedAt = new Date().toISOString();

    const updated = await prisma.pantryIngredient.update({
      where: { id },
      data,
    });

    res.json(success(updated));
  })
);

// ── 烹饪消耗或一键标记用完 ───────────────────────────────────
router.post(
  '/consume',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { id, consumeQuantity } = req.body;

    const ingredientId = parseInt(id, 10);
    if (!ingredientId) throw new AppError(422, '食材 ID 无效');

    const item = await prisma.pantryIngredient.findFirst({ where: { id: ingredientId, familyId } });
    if (!item) throw new AppError(404, '食材不存在');

    if (!consumeQuantity) {
      // 未指定数量则直接标记已用完 (status=1)
      const updated = await prisma.pantryIngredient.update({
        where: { id: ingredientId },
        data: { status: 1, updatedAt: new Date().toISOString() },
      });
      res.json(success({ action: 'finished', item: updated }));
      return;
    }

    const currentQty = parseFloat(item.quantity) || 0;
    const consume = parseFloat(consumeQuantity) || 0;
    const remaining = Math.max(0, currentQty - consume);

    const updated = await prisma.pantryIngredient.update({
      where: { id: ingredientId },
      data: {
        quantity: String(remaining),
        status: remaining <= 0 ? 1 : 0,
        updatedAt: new Date().toISOString(),
      },
    });

    res.json(success({ action: remaining <= 0 ? 'finished' : 'deducted', remaining, item: updated }));
  })
);

// ── 批量扣减或标记食材消耗 ───────────────────────────────────
router.post(
  '/consume-batch',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const { deductions } = req.body;

    if (!Array.isArray(deductions) || deductions.length === 0) {
      throw new AppError(422, '扣减清单不能为空');
    }

    const results: any[] = [];

    for (const d of deductions) {
      const ingredientId = parseInt(d.id, 10);
      if (!ingredientId) continue;

      const item = await prisma.pantryIngredient.findFirst({
        where: { id: ingredientId, familyId },
      });
      if (!item) continue;

      if (d.markFinished || !d.consumeQuantity) {
        const updated = await prisma.pantryIngredient.update({
          where: { id: ingredientId },
          data: { status: 1, quantity: '0', updatedAt: new Date().toISOString() },
        });
        results.push({ id: ingredientId, name: item.name, status: 1, action: 'finished' });
      } else {
        const currentQty = parseFloat(item.quantity) || 0;
        const consume = parseFloat(d.consumeQuantity) || 0;
        const remaining = Math.max(0, currentQty - consume);
        const updated = await prisma.pantryIngredient.update({
          where: { id: ingredientId },
          data: {
            quantity: String(remaining),
            status: remaining <= 0 ? 1 : 0,
            updatedAt: new Date().toISOString(),
          },
        });
        results.push({
          id: ingredientId,
          name: item.name,
          remaining,
          status: remaining <= 0 ? 1 : 0,
          action: remaining <= 0 ? 'finished' : 'deducted',
        });
      }
    }

    res.json(success({ processedCount: results.length, items: results }));
  })
);

// ── 删除食材 ─────────────────────────────────────────────────
router.delete(
  '/:id',
  authMiddleware,
  asyncHandler(async (req: AuthRequest, res) => {
    const user = req.user!;
    const familyId = await requireFamilyId(user.id, user.currentFamilyId);
    const id = parseInt(req.params.id, 10);
    if (!id) throw new AppError(422, 'Invalid ID');

    const item = await prisma.pantryIngredient.findFirst({ where: { id, familyId } });
    if (!item) throw new AppError(404, '食材不存在');

    await prisma.pantryIngredient.delete({ where: { id } });
    res.json(success({ deletedId: id }));
  })
);

export default router;
